import { ITEMS_DEF, MONSTERS_DEF } from './data';
import type { CombatStyle, EquipmentCraftedMap, EquipmentMap, EquipSlot, InventorySlot, MonsterDef } from './types';

export const MAX_THUG_GROUPS = 4;
export const MAX_THUG_GROUP_SIZE = 6;
export const THUG_GROUP_LIFETIME_SEC = 20 * 60;
export const THUG_SPAWN_INTERVAL_SEC = THUG_GROUP_LIFETIME_SEC / MAX_THUG_GROUPS;
export const DEATH_TOMBSTONE_TTL_TICKS = 2400;

const THUG_LEVELS = [1, 6, 12, 18, 24, 30, 35, 36, 42, 48, 55, 62, 63, 72, 82, 92, 102, 112, 120, 127];
const THUG_NAMES: Record<number, string[]> = {
  1: ['Gloam Cutpurse', 'Gloam Slinger', 'Gloam Hexer'],
  2: ['Dread Reaver', 'Dread Marksman', 'Dread Warlock'],
  3: ['Void Executioner', 'Void Deadeye', 'Void Archon'],
};
const STYLES: CombatStyle[] = ['melee', 'ranged', 'sorcery'];

export function isThugTypeId(typeId: string): boolean {
  return typeId.startsWith('aether_thug_');
}

function bandOfLevel(level: number): 1 | 2 | 3 {
  return level <= 35 ? 1 : level <= 62 ? 2 : 3;
}

function buildThugDef(level: number, index: number): MonsterDef {
  const band = bandOfLevel(level);
  const style = STYLES[index % 3];
  const hp = Math.round(60 + level * 14 + level * level * 0.12);
  return {
    id: `aether_thug_${level}`,
    name: THUG_NAMES[band][index % 3],
    level,
    hp,
    style,
    maxHit: Math.max(2, Math.round(2 + level * 0.55)),
    acc: Math.round(8 + level * 1.1),
    arm: Math.round(4 + level * 0.8),
    xp: Math.round(30 + level * 12),
    aggressive: true,
    respawnTicks: 9999,
    color: band === 1 ? '#5b3a8f' : band === 2 ? '#4a2478' : '#2e1065',
    accent: band === 1 ? '#c084fc' : band === 2 ? '#f472b6' : '#fb7185',
    size: 12,
    drops: { always: [], common: [], uncommon: [], rare: [] },
  };
}

THUG_LEVELS.forEach((lvl, i) => {
  MONSTERS_DEF[`aether_thug_${lvl}`] = buildThugDef(lvl, i);
});

/** Returns the thug type whose level is nearest the requested level. */
export function pickThugTypeId(level: number): string {
  let best = THUG_LEVELS[0];
  for (const l of THUG_LEVELS) {
    if (Math.abs(l - level) < Math.abs(best - level)) best = l;
  }
  return `aether_thug_${best}`;
}

let gearPool: { id: string; reqLvl: number }[] | null = null;
function getGearPool() {
  if (!gearPool) {
    gearPool = Object.entries(ITEMS_DEF)
      .filter(([, d]) => d.cat === 'equip' && d.slot && !d.rare && !d.uniqueTier && !d.aura)
      .map(([id, d]) => ({ id, reqLvl: d.reqLvl ?? 0 }));
  }
  return gearPool;
}

/** Gear a thug carries: 1-3 pieces whose requirement sits just below the thug's level. */
export function rollThugGear(level: number, rng: () => number = Math.random): string[] {
  const pool = getGearPool();
  const eligible = pool.filter((g) => g.reqLvl <= level && g.reqLvl >= level - 18);
  const fallback = pool.filter((g) => g.reqLvl <= level).sort((a, b) => b.reqLvl - a.reqLvl).slice(0, 8);
  const source = eligible.length >= 3 ? eligible : fallback.length ? fallback : pool.slice(0, 8);
  const count = 1 + Math.floor(rng() * 3);
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(source[Math.floor(rng() * source.length)].id);
  return out;
}

export function rollThugGroupSize(level: number, rng: () => number = Math.random): number {
  const max = Math.min(MAX_THUG_GROUP_SIZE, 2 + bandOfLevel(level) + Math.floor(level / 40));
  return 1 + Math.floor(rng() * max);
}

/**
 * Strips equipment and bag contents for an Aether Zone death. Bank and Crystal Coins ('coins') are kept.
 * Mutates the arguments and returns what was lost.
 */
export function stripAetherDeathLoot(
  inventory: (InventorySlot | null)[],
  equipment: EquipmentMap,
  equipmentCrafted?: EquipmentCraftedMap,
): { id: string; qty: number }[] {
  const lost: { id: string; qty: number }[] = [];
  for (let i = 0; i < inventory.length; i++) {
    const slot = inventory[i];
    if (!slot || slot.id === 'coins') continue;
    lost.push({ id: slot.id, qty: slot.qty });
    inventory[i] = null;
  }
  for (const key of Object.keys(equipment) as EquipSlot[]) {
    const id = equipment[key];
    if (!id) continue;
    lost.push({ id, qty: 1 });
    equipment[key] = null;
    if (equipmentCrafted) delete equipmentCrafted[key];
  }
  return lost;
}
