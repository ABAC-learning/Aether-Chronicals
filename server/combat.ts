import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { ITEMS_DEF, MONSTERS_DEF, PETS_DEF } from '../src/game/data';
import {
  computeCombatHitXp, computeCombatLevelFromSkills, computeUnitGearBonuses, DEFAULT_TICK_MS,
  getRaceBonuses, getSkillXpMultiplier, createDefaultSave, rollMonsterLoot,
} from '../src/game/rules';
import type { CombatStyle, EnemyEntity, InventorySlot } from '../src/game/types';
import { GatheringStore } from './gathering.ts';
import { InventoryError, InventoryStore } from './inventory.ts';

type Spawn = Pick<EnemyEntity, 'typeId' | 'homeX' | 'homeY'>;
type Loot = ReturnType<typeof rollMonsterLoot>;

function isValidLoot(loot: unknown): loot is Loot {
  if (!loot || typeof loot !== 'object' || !('items' in loot) || !Array.isArray(loot.items) ||
      !('pet' in loot) || (loot.pet !== null && (typeof loot.pet !== 'string' || !PETS_DEF[loot.pet]))) return false;
  return loot.items.every(item => item && typeof item === 'object' && typeof item.id === 'string' &&
    Object.prototype.hasOwnProperty.call(ITEMS_DEF, item.id) && Number.isSafeInteger(item.qty) && item.qty > 0 &&
    (item.fromRareTable === undefined || typeof item.fromRareTable === 'boolean'));
}

export class CombatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CombatError';
  }
}

export class CombatStore {
  private readonly spawns = new Map<string, Spawn>();
  private readonly baseDropLuck: number;

  constructor(
    private readonly db: DatabaseSync,
    private readonly skills: GatheringStore,
    private readonly inventory: InventoryStore,
    spawns: readonly Spawn[],
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {
    const initial = createDefaultSave();
    this.baseDropLuck = computeUnitGearBonuses(initial.equipment, initial.equipmentCrafted).dropLuck +
      getRaceBonuses('human').dropLuckBonus;
    for (const spawn of spawns) {
      if (!MONSTERS_DEF[spawn.typeId] || !Number.isSafeInteger(spawn.homeX) || !Number.isSafeInteger(spawn.homeY)) {
        throw new Error('Invalid enemy spawn.');
      }
      const id = CombatStore.spawnId(spawn);
      if (this.spawns.has(id)) throw new Error('Duplicate enemy spawn.');
      this.spawns.set(id, { ...spawn });
    }
    db.exec(`
      CREATE TABLE IF NOT EXISTS online_enemy_state (
        enemy_id TEXT PRIMARY KEY,
        hp INTEGER NOT NULL CHECK (hp >= 0),
        respawn_at INTEGER NOT NULL CHECK (respawn_at >= 0)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS online_enemy_contributions (
        id INTEGER PRIMARY KEY,
        enemy_id TEXT NOT NULL,
        account_id TEXT NOT NULL REFERENCES online_characters(account_id),
        damage INTEGER NOT NULL CHECK (damage > 0),
        UNIQUE (enemy_id, account_id)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS online_enemy_rewards (
        id INTEGER PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES online_characters(account_id),
        enemy_id TEXT NOT NULL,
        loot TEXT NOT NULL
      ) STRICT;
    `);
    db.exec('BEGIN IMMEDIATE');
    try {
      const columns = db.prepare('PRAGMA table_info(online_enemy_rewards)').all();
      if (!columns.some(column => column.name === 'claim_key')) {
        db.exec('ALTER TABLE online_enemy_rewards ADD COLUMN claim_key TEXT');
      }
      const update = db.prepare('UPDATE online_enemy_rewards SET claim_key = ? WHERE id = ? AND claim_key IS NULL');
      for (const row of db.prepare('SELECT id FROM online_enemy_rewards WHERE claim_key IS NULL').all()) {
        if (typeof row.id !== 'number' || !Number.isSafeInteger(row.id)) throw new Error('Stored combat reward is invalid.');
        update.run(randomUUID(), row.id);
      }
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS online_enemy_reward_claim_key ON online_enemy_rewards(claim_key)');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  static spawnId(spawn: Spawn): string {
    return `${spawn.typeId}:${spawn.homeX}:${spawn.homeY}`;
  }

  nearby(x: number, y: number, radius: number) {
    return [...this.spawns.entries()]
      .filter(([, spawn]) => Math.hypot(spawn.homeX - x, spawn.homeY - y) <= radius)
      .map(([id]) => this.state(id));
  }

  state(enemyId: string) {
    const spawn = this.requireSpawn(enemyId);
    const def = MONSTERS_DEF[spawn.typeId];
    const row = this.db.prepare('SELECT hp, respawn_at FROM online_enemy_state WHERE enemy_id = ?').get(enemyId);
    if (row && (typeof row.hp !== 'number' || !Number.isSafeInteger(row.hp) || row.hp < 0 || row.hp > def.hp ||
        typeof row.respawn_at !== 'number' || !Number.isSafeInteger(row.respawn_at) || row.respawn_at < 0 ||
        (row.hp > 0 && row.respawn_at !== 0) || (row.hp === 0 && row.respawn_at === 0))) {
      throw new Error('Stored enemy state is invalid.');
    }
    const time = this.time();
    const respawnAt = row && typeof row.respawn_at === 'number' ? row.respawn_at : 0;
    const respawned = row && row.hp === 0 && respawnAt <= time;
    const hp = row && !respawned && typeof row.hp === 'number' ? row.hp : def.hp;
    return {
      id: enemyId, typeId: spawn.typeId, x: spawn.homeX, y: spawn.homeY,
      hp, maxHp: def.hp, respawnInMs: hp === 0 ? Math.max(0, respawnAt - time) : 0,
    };
  }

  rewards(accountId: string): Array<{ claimKey: string; enemyId: string; loot: Loot }> {
    return this.db.prepare(
      'SELECT claim_key, enemy_id, loot FROM online_enemy_rewards WHERE account_id = ? ORDER BY id',
    ).all(accountId).map(row => {
      if (typeof row.claim_key !== 'string' || !this.validClaimKey(row.claim_key) ||
          typeof row.enemy_id !== 'string' || typeof row.loot !== 'string') {
        throw new Error('Stored combat reward is invalid.');
      }
      const loot: unknown = JSON.parse(row.loot);
      if (!isValidLoot(loot)) throw new Error('Stored combat reward is invalid.');
      return { claimKey: row.claim_key, enemyId: row.enemy_id, loot };
    });
  }

  rewardLocation(accountId: string, claimKey: string): { x: number; y: number } {
    const reward = this.requireReward(accountId, claimKey);
    const coordinates = /:(-?\d+):(-?\d+)$/.exec(reward.enemyId);
    if (!coordinates) throw new Error('Stored reward location is invalid.');
    const x = Number(coordinates[1]);
    const y = Number(coordinates[2]);
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new Error('Stored reward location is invalid.');
    return { x, y };
  }

  // The caller must validate the session and proximity to rewardLocation first.
  collectItem(accountId: string, claimKey: string, index: number, quantity: number, revision: number):
    { moved: number; remaining: number; inventory: (InventorySlot | null)[]; revision: number } {
    if (!Number.isSafeInteger(index) || index < 0 || !Number.isSafeInteger(quantity) || quantity <= 0 ||
        !Number.isSafeInteger(revision) || revision < 0 || !Number.isSafeInteger(revision + 1)) {
      throw new InventoryError(400, 'Invalid reward item, quantity or inventory revision.');
    }
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const reward = this.requireReward(accountId, claimKey);
      const item = reward.loot.items[index];
      if (!item) throw new InventoryError(409, 'That reward item is no longer available.');
      const state = this.inventory.getOrCreate(accountId);
      if (state.revision !== revision) throw new InventoryError(409, 'Inventory changed; refresh and try again.');
      const moved = this.inventory.addToBag(state.inventory, { id: item.id, qty: item.qty }, Math.min(quantity, item.qty));
      if (moved === 0) throw new InventoryError(409, 'Inventory is full.');
      item.qty -= moved;
      const remaining = item.qty;
      if (remaining === 0) reward.loot.items.splice(index, 1);
      const updated = this.db.prepare(`
        UPDATE online_inventories SET inventory = ?, revision = revision + 1
        WHERE account_id = ? AND revision = ?
      `).run(JSON.stringify(state.inventory), accountId, revision);
      if (updated.changes !== 1) throw new InventoryError(409, 'Inventory changed; refresh and try again.');
      const result = reward.loot.items.length === 0 && reward.loot.pet === null
        ? this.db.prepare('DELETE FROM online_enemy_rewards WHERE claim_key = ? AND account_id = ?').run(claimKey, accountId)
        : this.db.prepare('UPDATE online_enemy_rewards SET loot = ? WHERE claim_key = ? AND account_id = ?')
          .run(JSON.stringify(reward.loot), claimKey, accountId);
      if (result.changes !== 1) throw new InventoryError(409, 'That reward is no longer available.');
      const saved = this.inventory.getOrCreate(accountId);
      this.db.exec('COMMIT');
      return { moved, remaining, inventory: saved.inventory, revision: saved.revision };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  // Only a future authoritative combat service may call this, after calculating
  // damage and validating the player's session, position, weapon and cooldown.
  recordHit(accountId: string, enemyId: string, damage: number, style: CombatStyle) {
    if (!Number.isSafeInteger(damage) || damage <= 0 ||
        !(['melee', 'ranged', 'sorcery'] as string[]).includes(style)) {
      throw new CombatError('Invalid combat hit.');
    }
    const spawn = this.requireSpawn(enemyId);
    const def = MONSTERS_DEF[spawn.typeId];
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const current = this.state(enemyId);
      if (current.hp === 0) throw new CombatError('The enemy is defeated.');
      const stored = this.db.prepare('SELECT hp FROM online_enemy_state WHERE enemy_id = ?').get(enemyId);
      if (stored && stored.hp === 0) {
        this.db.prepare('DELETE FROM online_enemy_contributions WHERE enemy_id = ?').run(enemyId);
      }
      const progress = this.skills.getSkills(accountId);
      const applied = Math.min(damage, current.hp);
      const hitXp = computeCombatHitXp({
        dmg: applied, source: 'player', playerCombatLevel: computeCombatLevelFromSkills(progress),
        mobLevel: def.level,
      });
      const race = getRaceBonuses('human');
      const changes: Array<[string, number]> = [
        [style, hitXp.primaryXp], ['defence', hitXp.defenceXp], ['health', hitXp.healthXp],
      ];
      const updateXp = this.db.prepare('UPDATE online_skill_xp SET xp = xp + ? WHERE account_id = ? AND skill = ?');
      for (const [skill, raw] of changes) {
        const xp = Math.round(raw * getSkillXpMultiplier(skill) * race.xpMult);
        if (!Number.isSafeInteger(progress[skill].xp + xp)) throw new Error('Online skill XP exceeds its supported limit.');
        if (updateXp.run(xp, accountId, skill).changes !== 1) throw new Error('Online skill record is missing.');
      }
      this.db.prepare(`
        INSERT INTO online_enemy_contributions (enemy_id, account_id, damage) VALUES (?, ?, ?)
        ON CONFLICT (enemy_id, account_id) DO UPDATE SET damage = damage + excluded.damage
      `).run(enemyId, accountId, applied);
      const hp = current.hp - applied;
      const respawnAt = hp === 0 ? this.time() + def.respawnTicks * DEFAULT_TICK_MS : 0;
      if (!Number.isSafeInteger(respawnAt)) throw new Error('Invalid enemy respawn time.');
      this.db.prepare(`
        INSERT INTO online_enemy_state (enemy_id, hp, respawn_at) VALUES (?, ?, ?)
        ON CONFLICT (enemy_id) DO UPDATE SET hp = excluded.hp, respawn_at = excluded.respawn_at
      `).run(enemyId, hp, respawnAt);
      let winner: string | null = null;
      if (hp === 0) {
        const top = this.db.prepare(`
          SELECT account_id FROM online_enemy_contributions
          WHERE enemy_id = ? ORDER BY damage DESC, id ASC LIMIT 1
        `).get(enemyId);
        if (!top || typeof top.account_id !== 'string') throw new Error('Enemy contribution is missing.');
        winner = top.account_id;
        const loot = rollMonsterLoot(spawn.typeId, this.baseDropLuck, this.random);
        if (loot.items.length > 0 || loot.pet !== null) {
          this.db.prepare('INSERT INTO online_enemy_rewards (account_id, enemy_id, loot, claim_key) VALUES (?, ?, ?, ?)')
            .run(winner, enemyId, JSON.stringify(loot), randomUUID());
        }
        this.db.prepare('DELETE FROM online_enemy_contributions WHERE enemy_id = ?').run(enemyId);
      }
      this.db.exec('COMMIT');
      return { damage: applied, hp, winner };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private requireSpawn(enemyId: string): Spawn {
    const spawn = this.spawns.get(enemyId);
    if (!spawn) throw new CombatError('Unknown enemy.');
    return spawn;
  }

  private requireReward(accountId: string, claimKey: string): { enemyId: string; loot: Loot } {
    if (!this.validClaimKey(claimKey)) throw new InventoryError(400, 'Invalid reward key.');
    const row = this.db.prepare(`
      SELECT enemy_id, loot FROM online_enemy_rewards WHERE account_id = ? AND claim_key = ?
    `).get(accountId, claimKey);
    if (!row) throw new InventoryError(409, 'That reward is no longer available.');
    if (typeof row.enemy_id !== 'string' || typeof row.loot !== 'string') throw new Error('Stored combat reward is invalid.');
    const loot: unknown = JSON.parse(row.loot);
    if (!isValidLoot(loot)) throw new Error('Stored combat reward is invalid.');
    return { enemyId: row.enemy_id, loot };
  }

  private validClaimKey(key: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key);
  }

  private time(): number {
    const time = this.now();
    if (!Number.isSafeInteger(time) || time < 0) throw new Error('Invalid combat clock.');
    return time;
  }
}
