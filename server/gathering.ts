import { DatabaseSync } from 'node:sqlite';
import { SKILLS_DEF } from '../src/game/data';
import {
  computeNodeMaxYields, computeSkillActionTicks, DEFAULT_TICK_MS, getRaceBonuses,
  getSkillXpMultiplier, levelForXp, xpForLevel,
} from '../src/game/rules';
import { WORLD_OBJECTS } from '../src/game/worldMap';
import type { WorldObject } from '../src/game/types';
import { CharacterStore } from './characters.ts';
import { InventoryError, InventoryStore, type InventorySnapshot } from './inventory.ts';

export type GatherType = 'tree' | 'rock' | 'fish' | 'trap';
type GatherSkill = 'woodcutting' | 'mining' | 'fishing' | 'trapping';
type GatherNode = WorldObject & { type: GatherType; reqLvl: number; xp: number };

const skills: Record<GatherType, GatherSkill> = {
  tree: 'woodcutting', rock: 'mining', fish: 'fishing', trap: 'trapping',
};
const tools: Partial<Record<GatherType, string[]>> = {
  tree: ['bronze_hatchet', 'iron_hatchet', 'mithril_hatchet', 'rune_hatchet'],
  rock: ['bronze_pick', 'iron_pick', 'mithril_pick', 'rune_pick'],
  fish: ['fishing_rod'],
};

export function isGatherNode(node: WorldObject): node is WorldObject & { type: GatherType } {
  return node.type === 'tree' || node.type === 'rock' || node.type === 'fish' || node.type === 'trap';
}

export class GatheringError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GatheringError';
  }
}

export class GatheringStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly characters: CharacterStore,
    private readonly inventory: InventoryStore,
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS online_skill_xp (
        account_id TEXT NOT NULL REFERENCES online_characters(account_id),
        skill TEXT NOT NULL,
        xp INTEGER NOT NULL CHECK (xp >= 0),
        PRIMARY KEY (account_id, skill)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS online_resource_nodes (
        node_id TEXT PRIMARY KEY,
        remaining INTEGER NOT NULL CHECK (remaining >= 0),
        respawn_at INTEGER NOT NULL CHECK (respawn_at >= 0)
      ) STRICT;
    `);
  }

  getSkills(accountId: string): Record<string, { xp: number; lvl: number }> {
    this.characters.getOrCreate(accountId);
    const insert = this.db.prepare(`
      INSERT INTO online_skill_xp (account_id, skill, xp) VALUES (?, ?, ?)
      ON CONFLICT (account_id, skill) DO NOTHING
    `);
    for (const skill of SKILLS_DEF) insert.run(accountId, skill.id, xpForLevel(skill.startLvl));
    const result: Record<string, { xp: number; lvl: number }> = {};
    for (const row of this.db.prepare('SELECT skill, xp FROM online_skill_xp WHERE account_id = ?').all(accountId)) {
      if (typeof row.skill !== 'string' || typeof row.xp !== 'number' ||
          !Number.isSafeInteger(row.xp) || row.xp < 0) throw new Error('Stored online skill XP is invalid.');
      result[row.skill] = { xp: row.xp, lvl: levelForXp(row.xp) };
    }
    return result;
  }

  nodeState(nodeId: string): { remaining: number; respawnAt: number } | null {
    const row = this.db.prepare('SELECT remaining, respawn_at FROM online_resource_nodes WHERE node_id = ?').get(nodeId);
    if (!row) return null;
    if (typeof row.remaining !== 'number' || !Number.isSafeInteger(row.remaining) || row.remaining < 0 ||
        typeof row.respawn_at !== 'number' || !Number.isSafeInteger(row.respawn_at) || row.respawn_at < 0) {
      throw new Error('Stored resource node is invalid.');
    }
    return { remaining: row.remaining, respawnAt: row.respawn_at };
  }

  prepareCycle(accountId: string, nodeId: string): { node: WorldObject; durationMs: number; toolTier: number } {
    const node = this.findNode(nodeId);
    const state = this.inventory.getOrCreate(accountId);
    const { level, tier } = this.validateCycle(accountId, node, state);
    const type = node.type;
    const race = getRaceBonuses('human');
    const ticks = computeSkillActionTicks({
      skillLevel: level, reqLevel: node.reqLvl, toolTier: tier,
      baseTicks: type === 'trap' ? 4 : 5, minTicks: 2,
    });
    const speedCut = type === 'tree' || type === 'rock' ? race.gatherSpeedBonus : 0;
    return { node, durationMs: Math.max(2, ticks - speedCut) * DEFAULT_TICK_MS, toolTier: tier };
  }

  resourceStatus(nodeId: string): { remaining: number | null; respawnInMs: number } {
    const state = this.nodeState(nodeId);
    const time = this.now();
    if (!Number.isSafeInteger(time) || time < 0) throw new Error('Invalid resource clock.');
    if (!state || (state.remaining === 0 && state.respawnAt <= time)) {
      return { remaining: null, respawnInMs: 0 };
    }
    return { remaining: state.remaining, respawnInMs: Math.max(0, state.respawnAt - time) };
  }

  private findNode(nodeId: string): GatherNode {
    const node = WORLD_OBJECTS.find(object => object.id === nodeId);
    if (!node || !isGatherNode(node) || node.reqLvl === undefined || node.xp === undefined) {
      throw new GatheringError('Unknown gathering node.');
    }
    return { ...node, reqLvl: node.reqLvl, xp: node.xp };
  }

  private validateCycle(accountId: string, node: GatherNode, state: InventorySnapshot): {
    itemId: string; skill: GatherSkill; level: number; tier: number; xp: number;
  } {
    const itemId = node.type === 'trap' ? node.charmId : node.resId;
    if (!itemId || (node.type === 'trap' && !node.trapReq)) throw new Error('Gathering node configuration is invalid.');
    const skill = skills[node.type];
    const progress = this.getSkills(accountId)[skill];
    if (progress.lvl < node.reqLvl) throw new GatheringError(`Requires ${skill} level ${node.reqLvl}.`);
    const toolIds = node.type === 'trap' ? [node.trapReq!] : tools[node.type]!;
    let tier = 0;
    toolIds.forEach((id, index) => {
      if (state.inventory.some(slot => slot?.id === id && slot.qty > 0)) tier = index + 1;
    });
    if (!tier) throw new GatheringError('The required gathering tool is missing.');
    const previous = this.nodeState(node.id);
    const time = this.now();
    if (!Number.isSafeInteger(time) || time < 0) throw new Error('Invalid resource clock.');
    if (previous && previous.remaining === 0 && previous.respawnAt > time) {
      throw new GatheringError('The resource node is depleted.');
    }
    const trial = state.inventory.map(slot => slot ? { ...slot } : null);
    if (this.inventory.addToBag(trial, { id: itemId, qty: 1 }, 1) !== 1) {
      throw new InventoryError(409, 'Inventory is full.');
    }
    return { itemId, skill, level: progress.lvl, tier, xp: progress.xp };
  }

  // The gameplay service must check timing, proximity and session validity first.
  completeCycle(accountId: string, nodeId: string): {
    itemId: string; quantity: number; extraItemId?: string; skill: GatherSkill; xp: number; remaining: number;
  } {
    const node = this.findNode(nodeId);
    const type = node.type;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const state = this.inventory.getOrCreate(accountId);
      const { itemId, skill, level, tier, xp: currentXp } = this.validateCycle(accountId, node, state);
      const previous = this.nodeState(nodeId);
      const time = this.now();
      const remaining = (previous && previous.remaining > 0
        ? previous.remaining : computeNodeMaxYields(type, node.reqLvl, level, tier, this.random)) - 1;
      if (!Number.isSafeInteger(state.revision + 1)) throw new Error('Inventory revision exceeds its supported limit.');
      if (this.inventory.addToBag(state.inventory, { id: itemId, qty: 1 }, 1) !== 1) {
        throw new InventoryError(409, 'Inventory is full.');
      }
      const race = getRaceBonuses('human');
      let quantity = 1;
      const bonusChance = type === 'rock'
        ? Math.min(0.55, Math.max(0, (level - node.reqLvl) * 0.008) + (tier - 1) * 0.08 + race.smithMineBonus)
        : type === 'tree'
          ? Math.min(0.45, Math.max(0, (level - node.reqLvl) * 0.008) + (tier - 1) * 0.08)
          : type === 'fish' ? Math.min(0.4, level / 180) : 0;
      if (type !== 'trap' && this.random() < bonusChance &&
          this.inventory.addToBag(state.inventory, { id: itemId, qty: 1 }, 1) === 1) quantity++;
      let extraItemId: string | undefined;
      if (type === 'rock' && this.random() < 0.1 + tier * 0.025) {
        const gems = ['uncut_sapphire', 'uncut_emerald', 'uncut_ruby', 'uncut_diamond'];
        const gem = gems[Math.floor(this.random() * (level >= 35 ? 4 : level >= 20 ? 3 : 2))];
        if (this.inventory.addToBag(state.inventory, { id: gem, qty: 1 }, 1) === 1) extraItemId = gem;
      } else if (type === 'trap' && this.random() < 0.6) {
        const trial = state.inventory.map(slot => slot ? { ...slot } : null);
        if (this.inventory.addToBag(trial, { id: 'feather', qty: 4 }, 4) === 4) {
          state.inventory = trial;
          extraItemId = 'feather';
        }
      }
      const rawXp = type === 'rock'
        ? Math.floor(node.xp * (1 + (quantity - 1) * 0.5) * (1 + race.smithMineBonus))
        : type === 'trap' ? node.xp : Math.floor(node.xp * (1 + (quantity - 1) * 0.5));
      const xp = Math.round(rawXp * getSkillXpMultiplier(skill) * race.xpMult);
      if (!Number.isSafeInteger(currentXp + xp)) throw new Error('Online skill XP exceeds its supported limit.');
      const updated = this.db.prepare(`
        UPDATE online_inventories SET inventory = ?, revision = revision + 1
        WHERE account_id = ? AND revision = ?
      `).run(JSON.stringify(state.inventory), accountId, state.revision);
      if (updated.changes !== 1) throw new InventoryError(409, 'Inventory changed; refresh and try again.');
      this.db.prepare('UPDATE online_skill_xp SET xp = xp + ? WHERE account_id = ? AND skill = ?')
        .run(xp, accountId, skill);
      this.db.prepare(`
        INSERT INTO online_resource_nodes (node_id, remaining, respawn_at) VALUES (?, ?, ?)
        ON CONFLICT (node_id) DO UPDATE SET remaining = excluded.remaining, respawn_at = excluded.respawn_at
      `).run(nodeId, remaining, remaining === 0 ? time + node.maxCooldown * 1000 : 0);
      this.db.exec('COMMIT');
      return { itemId, quantity, ...(extraItemId ? { extraItemId } : {}), skill, xp, remaining };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}
