import {
  FANTASY_FIRST_NAMES,
  FANTASY_SURNAMES,
  INQUISITION_SHOP_GEAR,
  INQUISITION_SHOP_UNIQUES,
  ITEMS_DEF,
  MAX_SKILL_LEVEL,
  MONSTERS_DEF,
  PETS_DEF,
  RACES_DEF,
  RECIPES_DEF,
  SKILLS_DEF,
  STANDARD_TIERS,
  SQUAD_CLASSES,
  WAYPOINTS_DEF,
} from './data';
import {
  DEFAULT_STARTER_GAMBITS,
  getDefaultClassGambits,
  getDefaultHeroGambits,
} from './gambits';
import { createInitialMarketplace, migrateMarketplaceState } from './marketplace';
import { HOUSES, isHouseInterior, OUTFITS } from './housing';
import { createInquisitionState, INQUISITION_UPGRADES } from './inquisition';
import type {
  AlignedUVRect,
  CharacterAppearance,
  CombatStyle,
  CompanionSkillId,
  EquipSlot,
  EquipmentCraftedMap,
  InventorySlot,
  EquipmentMap,
  FaceMeshTopology,
  ItemDef,
  RaceDef,
  RaceId,
  RecipeDef,
  SaveData,
  SkillUnlockEntry,
  SkillUnlockIngredient,
  SquadMemberSave,
  TutorialState,
  WeatherBiome,
  WeatherKind,
  WeatherState,
  WildlifeEntity,
  WildlifeSpecies,
} from './types';

export const ALL_EQUIP_SLOTS: EquipSlot[] = [
  'helm',
  'cloak',
  'amulet',
  'mainhand',
  'chest',
  'offhand',
  'legs',
  'gloves',
  'boots',
  'ring',
];

export const TOTAL_PARTY_SLOTS = 6;
export const COMPANION_UNLOCK_LEVELS = [10, 25, 35, 50, 70] as const;
export const GAMBIT_UNLOCK_LEVEL = 10;
export const DEFAULT_TICK_MS = 450;
export const MAX_BANK_SLOTS = 500;
export const MAX_BANK_STACK_QTY = 100_000;
export const MAX_BANK_COIN_STACK_QTY = 2_000_000_000;

export function getBankStackLimit(itemId: string): number {
  return itemId === 'coins' ? MAX_BANK_COIN_STACK_QTY : MAX_BANK_STACK_QTY;
}

export function addToBankSlots(
  bank: (InventorySlot | null)[],
  itemId: string,
  qty: number,
  handcrafted = false,
): number {
  const amount = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
  if (!amount) return 0;
  while (bank.length < MAX_BANK_SLOTS) bank.push(null);

  let remaining = amount;
  const stackLimit = getBankStackLimit(itemId);
  for (const slot of bank) {
    if (!slot || slot.id !== itemId || slot.qty <= 0 || Boolean(slot.handcrafted) !== handcrafted) continue;
    const added = Math.min(remaining, Math.max(0, stackLimit - slot.qty));
    slot.qty += added;
    remaining -= added;
    if (!remaining) return amount;
  }

  while (remaining > 0) {
    let emptyIndex = bank.findIndex(
      (slot) => slot && slot.qty <= 0 && slot.id === itemId && Boolean(slot.handcrafted) === handcrafted,
    );
    if (emptyIndex < 0) emptyIndex = bank.findIndex((slot) => !slot);
    if (emptyIndex < 0) break;
    const slotQty = Math.min(remaining, stackLimit);
    bank[emptyIndex] = { id: itemId, qty: slotQty, handcrafted: handcrafted || undefined };
    remaining -= slotQty;
  }
  return amount - remaining;
}

function normalizeBankSlots(slots: readonly (InventorySlot | null)[]): (InventorySlot | null)[] {
  const normalized: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  for (const slot of slots) {
    if (!slot || !ITEMS_DEF[slot.id]) continue;
    const qty = Number.isFinite(slot.qty) ? Math.floor(slot.qty) : 0;
    if (qty <= 0) {
      const emptyIndex = normalized.findIndex((entry) => !entry);
      if (emptyIndex >= 0) normalized[emptyIndex] = { ...slot, qty: 0 };
      continue;
    }
    addToBankSlots(normalized, slot.id, qty, Boolean(slot.handcrafted));
  }
  return normalized;
}

export function stackBankSlots(bank: readonly (InventorySlot | null)[]): (InventorySlot | null)[] | null {
  const stacked: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  const placeholders: InventorySlot[] = [];
  for (const slot of bank) {
    if (!slot) continue;
    if (slot.qty <= 0) {
      placeholders.push(slot);
    } else if (addToBankSlots(stacked, slot.id, slot.qty, Boolean(slot.handcrafted)) !== slot.qty) {
      return null;
    }
  }
  for (const slot of placeholders) {
    if (stacked.some((entry) => entry?.id === slot.id && Boolean(entry.handcrafted) === Boolean(slot.handcrafted))) continue;
    const index = stacked.indexOf(null);
    if (index < 0) return null;
    stacked[index] = { ...slot, qty: 0 };
  }
  return stacked;
}

export function topUpAllItems(
  inventory: (InventorySlot | null)[],
  bank: (InventorySlot | null)[],
  target: number,
): { updated: number; incomplete: number } {
  let updated = 0;
  let incomplete = 0;
  for (const [id, def] of Object.entries(ITEMS_DEF)) {
    if (id === 'tin_ore') continue;
    const owned = [...inventory, ...bank].reduce((total, slot) => total + (slot?.id === id ? Math.max(0, slot.qty) : 0), 0);
    let remaining = Math.max(0, target - owned);
    if (!remaining) continue;
    const needed = remaining;
    const bagStack = def.stack ? inventory.find((slot) => slot?.id === id) : undefined;
    if (bagStack) {
      bagStack.qty += remaining;
      remaining = 0;
    } else {
      remaining -= addToBankSlots(bank, id, remaining);
      if (remaining > 0 && def.stack) {
        const emptyIndex = inventory.indexOf(null);
        if (emptyIndex >= 0) {
          inventory[emptyIndex] = { id, qty: remaining };
          remaining = 0;
        }
      }
    }
    if (remaining < needed) updated++;
    if (remaining > 0) incomplete++;
  }
  return { updated, incomplete };
}

const NON_COMBAT_SKILL_IDS = new Set([
  'woodcutting',
  'mining',
  'smithing',
  'fishing',
  'cooking',
  'crafting',
  'trapping',
  'taming',
]);

export function getSkillXpMultiplier(skillId: string): number {
  return NON_COMBAT_SKILL_IDS.has(skillId) ? 4 : 1;
}

export function computeCombatLevelFromSkills(skills: Record<string, { xp: number; lvl: number }>): number {
  const s = skills || {};
  const off = Math.max(s.melee?.lvl || 1, s.ranged?.lvl || 1, s.sorcery?.lvl || 1);
  const def = s.defence?.lvl || 1;
  const hp = s.health?.lvl || 10;
  const dev = s.devotion?.lvl || 1;
  return Math.max(3, Math.floor((def + hp + Math.floor(dev / 2)) * 0.25 + off * 0.65));
}

export function isGambitSystemUnlocked(combatLevel: number): boolean {
  return combatLevel >= GAMBIT_UNLOCK_LEVEL;
}

export function isCompanionUnlocked(member: Pick<SquadMemberSave, 'unlockLevel'>, combatLevel: number): boolean {
  return combatLevel >= (member.unlockLevel || 10);
}

export function getUnlockedCompanions(squad: SquadMemberSave[], combatLevel: number): SquadMemberSave[] {
  return squad.filter((m) => isCompanionUnlocked(m, combatLevel));
}

export interface EquipRequirementResult {
  canEquip: boolean;
  skillId: CombatStyle | 'defence' | 'devotion' | 'inquisition' | null;
  skillName: string;
  requiredLevel: number;
  currentLevel: number;
  reason?: string;
}

const COMBAT_SKILL_LABELS: Record<CompanionSkillId, string> = {
  melee: 'Melee',
  ranged: 'Ranged',
  sorcery: 'Sorcery',
  defence: 'Defence',
  devotion: 'Devotion',
};

function checkInquisitionEquipRequirement(
  itemDef: ItemDef,
  skills: Record<string, { xp: number; lvl: number }>,
): EquipRequirementResult | null {
  const requiredLevel = itemDef.inquisitionReqLvl ?? 0;
  const currentLevel = skills.inquisition?.lvl ?? 1;
  if (currentLevel >= requiredLevel) return null;
  return {
    canEquip: false, skillId: 'inquisition', skillName: 'Inquisition', requiredLevel, currentLevel,
    reason: `Requires Inquisition Lv.${requiredLevel} (you are Lv.${currentLevel})`,
  };
}

/**
 * Combat skill levels (Melee, Ranged, Sorcery, Defence) reflect ONLY
 * equippable gear requirements — they do not directly grant damage or armor.
 */
export function checkEquipRequirement(
  itemDef: ItemDef | null | undefined,
  skills: Record<string, { xp: number; lvl: number }>,
): EquipRequirementResult {
  const req = itemDef?.reqLvl ?? 0;
  if (!itemDef || itemDef.cat !== 'equip') {
    return { canEquip: true, skillId: null, skillName: '', requiredLevel: req, currentLevel: 100 };
  }
  if (req <= 1) {
    return checkInquisitionEquipRequirement(itemDef, skills) ??
      { canEquip: true, skillId: null, skillName: '', requiredLevel: req, currentLevel: 100 };
  }
  const skillId: CombatStyle | 'defence' = itemDef.style ? itemDef.style : 'defence';
  const currentLevel = skills[skillId]?.lvl ?? 1;
  const canEquip = currentLevel >= req;
  if (canEquip) {
    const inquisition = checkInquisitionEquipRequirement(itemDef, skills);
    if (inquisition) return inquisition;
  }
  return {
    canEquip,
    skillId,
    skillName: COMBAT_SKILL_LABELS[skillId],
    requiredLevel: req,
    currentLevel,
    reason: canEquip ? undefined : `Requires ${COMBAT_SKILL_LABELS[skillId]} Lv.${req} (you are Lv.${currentLevel})`,
  };
}

const SHARED_ACCESSORY_SLOTS = new Set<EquipSlot>(['amulet', 'ring', 'cloak', 'boots', 'gloves']);

export function getCompanionClassLock(cls: string, fallbackSkill?: CompanionSkillId): {
  cls: string;
  label: string;
  role: string;
  style: CombatStyle;
  lockedSkill: CompanionSkillId;
} {
  const def = SQUAD_CLASSES[cls];
  if (def) {
    return {
      cls,
      label: def.label,
      role: def.role,
      style: def.style,
      lockedSkill: def.lockedSkill,
    };
  }
  const skill = fallbackSkill || 'melee';
  const style: CombatStyle =
    skill === 'ranged' ? 'ranged' : skill === 'sorcery' || skill === 'devotion' ? 'sorcery' : 'melee';
  return {
    cls: cls || 'vanguard',
    label: 'Vanguard',
    role: 'Melee Striker',
    style,
    lockedSkill: skill,
  };
}

/**
 * Enforces each companion's permanent combat class & weapon-style lock:
 * - Off-style weapons and style-tagged combat offhands are strictly blocked.
 * - Shared accessories (amulet, ring, cloak, boots, gloves) and non-style armor remain allowed.
 * - Gear tier requirements scale against the companion's locked main skill
 *   (Vanguard -> Melee, Marksman -> Ranged, Arcanist -> Sorcery, Bulwark -> Defence, Cleric -> Devotion).
 */
export function checkCompanionEquipRequirement(
  itemDef: ItemDef | null | undefined,
  member: Pick<SquadMemberSave, 'name' | 'cls' | 'lockedSkill'>,
  skills: Record<string, { xp: number; lvl: number }>,
): EquipRequirementResult {
  if (!itemDef || itemDef.cat !== 'equip') {
    return { canEquip: false, skillId: null, skillName: '', requiredLevel: 1, currentLevel: 1, reason: 'Not equippable.' };
  }
  const classLock = getCompanionClassLock(member.cls, member.lockedSkill);
  const lockedSkill = classLock.lockedSkill;
  const expectedStyle = classLock.style;
  const isSharedAccessory = Boolean(itemDef.slot && SHARED_ACCESSORY_SLOTS.has(itemDef.slot) && !itemDef.style);
  const itemCombatStyle: CombatStyle | undefined =
    itemDef.style || (itemDef.slot === 'offhand' && itemDef.shape === 'tome' ? 'sorcery' : undefined);
  if (!isSharedAccessory && itemCombatStyle && itemCombatStyle !== expectedStyle) {
    return {
      canEquip: false,
      skillId: lockedSkill,
      skillName: COMBAT_SKILL_LABELS[lockedSkill],
      requiredLevel: itemDef.reqLvl ?? 1,
      currentLevel: skills[lockedSkill]?.lvl ?? 1,
      reason: `${member.name} (${classLock.label}) is locked to ${expectedStyle.toUpperCase()} weapons & combat offhands.`,
    };
  }
  const req = itemDef.reqLvl ?? 1;
  const currentLevel = skills[lockedSkill]?.lvl ?? 1;
  const canEquip = req <= 1 || currentLevel >= req;
  if (canEquip) {
    const inquisition = checkInquisitionEquipRequirement(itemDef, skills);
    if (inquisition) return inquisition;
  }
  return {
    canEquip,
    skillId: lockedSkill,
    skillName: COMBAT_SKILL_LABELS[lockedSkill],
    requiredLevel: req,
    currentLevel,
    reason: canEquip
      ? undefined
      : `${member.name} requires ${COMBAT_SKILL_LABELS[lockedSkill]} Lv.${req} to equip this tier (current Lv.${currentLevel}).`,
  };
}

export interface UnitGearStatsSummary {
  acc: number;
  pwr: number;
  arm: number;
  speed: number;
  range: number;
  style: CombatStyle;
  dropLuck: number;
  craftedCount: number;
  equippedCount: number;
  totalSlots: number;
  isFullHandcraftedSet: boolean;
  craftedDmgMult: number;
  craftedResistBonus: number;
  inquisitionSetPieces: number;
}

/**
 * Computes total unit gear stats with Handcrafted Artisan mastery:
 * - Each handcrafted piece grants +10% to its Accuracy, Power, and Armor/Resist.
 * - Wearing handcrafted gear in ALL 10 equipment slots upgrades the bonus to +20%
 *   across all damage, accuracy, armor, and damage resistance.
 */
export function computeUnitGearBonuses(
  equipment?: Partial<EquipmentMap>,
  equipmentCrafted?: EquipmentCraftedMap,
): UnitGearStatsSummary {
  const eq = equipment || {};
  let acc = 0;
  let pwr = 0;
  let arm = 0;
  let speed = 3;
  let range = 1;
  let style: CombatStyle = 'melee';
  let dropLuck = 0;
  let craftedCount = 0;
  let equippedCount = 0;
  let craftedDefSlots = 0;
  let totalDefSlots = 0;
  let weaponCrafted = false;
  let inquisitionAcc = 0;
  let inquisitionPwr = 0;
  let inquisitionArm = 0;

  for (const slot of ALL_EQUIP_SLOTS) {
    const id = eq[slot];
    if (!id || !ITEMS_DEF[id]) continue;
    equippedCount++;
    if (equipmentCrafted?.[slot]) craftedCount++;
  }
  const isFullHandcraftedSet = craftedCount === ALL_EQUIP_SLOTS.length;

  for (const slot of ALL_EQUIP_SLOTS) {
    const id = eq[slot];
    const def = id ? ITEMS_DEF[id] : null;
    if (!def) continue;
    const isCrafted = !!equipmentCrafted?.[slot];
    const pieceMult = isFullHandcraftedSet ? 1.2 : isCrafted ? 1.1 : 1.0;

    acc += Math.round((def.acc || 0) * pieceMult);
    pwr += Math.round((def.pwr || 0) * pieceMult);
    arm += Math.round((def.arm || 0) * pieceMult);
    dropLuck += def.dropLuck || 0;
    inquisitionAcc += def.inquisitionBonus?.acc || 0;
    inquisitionPwr += def.inquisitionBonus?.pwr || 0;
    inquisitionArm += def.inquisitionBonus?.arm || 0;

    if (slot === 'mainhand') {
      if (def.speed) speed = def.speed;
      if (def.range) range = def.range;
      if (def.style) style = def.style;
      weaponCrafted = isCrafted;
    } else if ((def.arm || 0) > 0) {
      totalDefSlots++;
      if (isCrafted) craftedDefSlots++;
    }
  }

  const setPieces = (['helm', 'chest', 'legs', 'mainhand'] as const).filter((slot) => {
    const id = eq[slot];
    return Boolean(id && ITEMS_DEF[id]?.slot === slot && ITEMS_DEF[id].inquisitionSetPiece);
  }).length;
  const setMultiplier = 1 + (setPieces === 4 ? 0.1 : setPieces * 0.02);
  acc *= setMultiplier * (1 + inquisitionAcc);
  pwr *= setMultiplier * (1 + inquisitionPwr);
  arm *= setMultiplier * (1 + inquisitionArm);

  const craftedDmgMult = isFullHandcraftedSet ? 1.2 : weaponCrafted || craftedCount >= 3 ? 1.1 : 1.0;
  const craftedResistBonus = isFullHandcraftedSet
    ? 0.2
    : totalDefSlots > 0 && craftedDefSlots > 0
      ? Number((0.1 * (craftedDefSlots / totalDefSlots)).toFixed(4))
      : 0;

  return {
    acc,
    pwr,
    arm,
    speed,
    range,
    style,
    dropLuck,
    craftedCount,
    equippedCount,
    totalSlots: ALL_EQUIP_SLOTS.length,
    isFullHandcraftedSet,
    craftedDmgMult,
    craftedResistBonus,
    inquisitionSetPieces: setPieces,
  };
}

/**
 * Pure gear-only player/unit offensive calculation.
 * Damage and accuracy scale strictly from equipped gear Power/Accuracy,
 * combat triangle, stance, handcrafted mastery, buffs, and weapon specials.
 */
export function computeGearCombatOutput(params: {
  gearAcc: number;
  gearPwr: number;
  triangleMult: number;
  stanceAccMult: number;
  stanceDmgMult: number;
  buffAccMult?: number;
  buffDmgMult?: number;
  specMult?: number;
}): { accRoll: number; maxHit: number } {
  const accMult = params.triangleMult * params.stanceAccMult * (params.buffAccMult ?? 1);
  const dmgMult = params.triangleMult * params.stanceDmgMult * (params.buffDmgMult ?? 1) * (params.specMult ?? 1);
  const accRoll = (16 + Math.max(0, params.gearAcc) * 1.45) * accMult;
  const maxHit = Math.max(3, Math.floor((4 + Math.max(0, params.gearPwr) * 0.82) * dmgMult));
  return { accRoll, maxHit };
}

/**
 * Estimates expected OSRS-style Time-To-Kill (in seconds at 0.6s classic tick)
 * for a player + active companions fighting a monster of a given tier.
 */
export function estimateCombatTtkSeconds(params: {
  monsterId: string;
  playerGear: UnitGearStatsSummary;
  companionGears?: { cls: string; gear: UnitGearStatsSummary }[];
  isMultiZone?: boolean;
  tickSec?: number;
}): number {
  const mon = MONSTERS_DEF[params.monsterId];
  if (!mon) return 0;
  const tickSec = params.tickSec ?? 0.6;
  const pTri = getTriangleMultiplier(params.playerGear.style, mon.style);
  const pOut = computeGearCombatOutput({
    gearAcc: params.playerGear.acc,
    gearPwr: params.playerGear.pwr,
    triangleMult: pTri,
    stanceAccMult: 1,
    stanceDmgMult: 1,
    buffDmgMult: params.playerGear.craftedDmgMult,
  });
  const pHitChance = Math.min(0.95, Math.max(0.28, pOut.accRoll / (pOut.accRoll + mon.arm * 1.15 + 14)));
  const pAvgDmgPerSwing = pHitChance * ((1 + pOut.maxHit) * 0.5);
  let totalDmgPerTick = pAvgDmgPerSwing / Math.max(2, params.playerGear.speed || 3);

  const isMulti = params.isMultiZone ?? Boolean(mon.isBoss || mon.isMiniBoss);
  const zoneScale = isMulti ? 1.0 : 0.48;
  for (const comp of params.companionGears || []) {
    if (comp.cls === 'cleric') {
      // Cleric primarily heals during hard fights, weaving smites ~35% of cycles
      const smite = (3 + comp.gear.pwr * 0.45) * zoneScale * comp.gear.craftedDmgMult * 0.35;
      totalDmgPerTick += smite / 4;
      continue;
    }
    const cStyle: CombatStyle = comp.cls === 'marksman' ? 'ranged' : comp.cls === 'arcanist' ? 'sorcery' : 'melee';
    const cTri = getTriangleMultiplier(cStyle, mon.style);
    const cHitChance = Math.min(0.95, Math.max(0.36, 0.6 + (comp.gear.acc - mon.arm * 0.65) * 0.011));
    const roleMult = comp.cls === 'bulwark' ? 0.72 : comp.cls === 'vanguard' ? 1.12 : 1.0;
    const maxRaw = (4.0 + comp.gear.pwr * 0.68) * cTri * roleMult * zoneScale * comp.gear.craftedDmgMult;
    const avgDmg = cHitChance * (1 + maxRaw * 0.5);
    totalDmgPerTick += avgDmg / Math.max(2, comp.gear.speed || 3);
  }
  const ticks = mon.hp / Math.max(0.25, totalDmgPerTick);
  return Number((ticks * tickSec).toFixed(1));
}

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 1; l < level; l++) {
    const tier = Math.max(0, Math.floor(l / 10) - 1);
    const progressionFactor = 3 * Math.pow(2, tier);
    total += Math.floor((15 * l + 32 * Math.pow(2, l / 12.5)) * progressionFactor);
  }
  return total;
}

function legacyXpForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let currentLevel = 1; currentLevel < level; currentLevel++) {
    total += Math.floor(15 * currentLevel + 32 * Math.pow(2, currentLevel / 12.5));
  }
  return total;
}

function migrateLegacySkillXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  let oldLevel = 1;
  for (let level = 2; level <= MAX_SKILL_LEVEL; level++) {
    if (safeXp >= legacyXpForLevel(level)) oldLevel = level;
    else break;
  }
  if (oldLevel >= MAX_SKILL_LEVEL) return xpForLevel(MAX_SKILL_LEVEL);
  const oldFloor = legacyXpForLevel(oldLevel);
  const oldCeiling = legacyXpForLevel(oldLevel + 1);
  const progress = oldCeiling > oldFloor ? (safeXp - oldFloor) / (oldCeiling - oldFloor) : 0;
  const newFloor = xpForLevel(oldLevel);
  const newCeiling = xpForLevel(oldLevel + 1);
  return Math.round(newFloor + Math.max(0, Math.min(1, progress)) * (newCeiling - newFloor));
}

export function levelForXp(xp: number): number {
  let lvl = 1;
  for (let l = 2; l <= MAX_SKILL_LEVEL; l++) {
    if (xp >= xpForLevel(l)) lvl = l;
    else break;
  }
  return lvl;
}

export function getTriangleMultiplier(atkStyle: CombatStyle, defStyle: CombatStyle): number {
  if (atkStyle === 'melee' && defStyle === 'ranged') return 1.5;
  if (atkStyle === 'ranged' && defStyle === 'sorcery') return 1.5;
  if (atkStyle === 'sorcery' && defStyle === 'melee') return 1.5;
  if (defStyle === 'melee' && atkStyle === 'ranged') return 0.75;
  if (defStyle === 'ranged' && atkStyle === 'sorcery') return 0.75;
  if (defStyle === 'sorcery' && atkStyle === 'melee') return 0.75;
  return 1.0;
}

export function rollMonsterLoot(
  monsterId: string,
  luckBonus = 0,
  rngFn: () => number = Math.random,
): { items: { id: string; qty: number; fromRareTable?: boolean }[]; pet: string | null } {
  const rand = rngFn;
  const m = MONSTERS_DEF[monsterId];
  if (!m) return { items: [], pet: null };
  const rareDrops = m.drops.rare.filter((entry) => ITEMS_DEF[entry.id]?.cat !== 'cosmetic');
  const results: { id: string; qty: number; fromRareTable?: boolean }[] = [];
  for (const id of m.drops.always) {
    results.push({ id, qty: 1, fromRareTable: false });
  }
  const luck = 1 + luckBonus;
  const roll = rand();
  let pool = null;
  let rolledRareTable = false;
  if (rareDrops.length && roll < (m.isBoss ? 0.14 : 0.032) * luck) {
    pool = rareDrops;
    rolledRareTable = true;
  } else if (m.drops.uncommon.length && roll < (m.isBoss ? 0.42 : 0.18) * luck) {
    pool = m.drops.uncommon;
  } else if (m.drops.common.length) {
    pool = m.drops.common;
  }
  if (pool && pool.length) {
    const totalW = pool.reduce((s, e) => s + (e.w || 1), 0);
    let pick = rand() * totalW;
    for (const entry of pool) {
      pick -= entry.w || 1;
      if (pick <= 0) {
        const q =
          entry.qty[0] === entry.qty[1]
            ? entry.qty[0]
            : entry.qty[0] + Math.floor(rand() * (entry.qty[1] - entry.qty[0] + 1));
        results.push({ id: entry.id, qty: q, fromRareTable: rolledRareTable });
        break;
      }
    }
  }
  let pet: string | null = null;
  if (m.drops.pet && rand() * m.drops.pet.rate < luck) {
    pet = m.drops.pet.id;
  }
  if (rand() < 0.001) {
    const eligible = OUTFITS.filter((outfit) => m.level >= outfit.minLevel);
    let pick = rand() * eligible.reduce((sum, outfit) => sum + outfit.weight, 0);
    for (const outfit of eligible) {
      pick -= outfit.weight;
      if (pick < 0) {
        results.push({ id: outfit.id, qty: 1, fromRareTable: false });
        break;
      }
    }
  }
  return { items: results, pet };
}

export function findPathAStar(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  width: number,
  height: number,
  isWalkableFn: (x: number, y: number) => boolean,
  maxExpanded = 1800,
): { x: number; y: number }[] | null {
  if (sx === tx && sy === ty) return [];
  const key = (x: number, y: number) => y * width + x;
  const open: { x: number; y: number; g: number; f: number }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) },
  ];
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>();
  gScore.set(key(sx, sy), 0);
  const closed = new Set<number>();
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let expanded = 0;

  while (open.length > 0 && expanded < maxExpanded) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open.splice(bestIdx, 1)[0];
    const ck = key(cur.x, cur.y);
    if (cur.x === tx && cur.y === ty) {
      const path: { x: number; y: number }[] = [];
      let trace: number | undefined = ck;
      while (trace !== undefined && cameFrom.has(trace)) {
        const px = trace % width;
        const py = Math.floor(trace / width);
        path.push({ x: px, y: py });
        trace = cameFrom.get(trace);
      }
      path.reverse();
      return path;
    }
    closed.add(ck);
    expanded++;

    for (let d = 0; d < 4; d++) {
      const nx = cur.x + dirs[d][0];
      const ny = cur.y + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isWalkableFn(nx, ny) && !(nx === tx && ny === ty)) continue;
      const ng = cur.g + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || ng < prevG) {
        cameFrom.set(nk, ck);
        gScore.set(nk, ng);
        const h = Math.abs(tx - nx) + Math.abs(ty - ny);
        const existing = open.find((o) => o.x === nx && o.y === ny);
        if (existing) {
          existing.g = ng;
          existing.f = ng + h;
        } else {
          open.push({ x: nx, y: ny, g: ng, f: ng + h });
        }
      }
    }
  }
  return null;
}

export function generateRandomFantasyName(rngFn: () => number = Math.random): string {
  const first = FANTASY_FIRST_NAMES[Math.floor(rngFn() * FANTASY_FIRST_NAMES.length)];
  const last = FANTASY_SURNAMES[Math.floor(rngFn() * FANTASY_SURNAMES.length)];
  return `${first} ${last}`;
}

export function getRaceBonuses(race?: RaceId): RaceDef {
  return RACES_DEF[race && RACES_DEF[race] ? race : 'human'];
}

export function createDefaultAppearance(overrides?: Partial<CharacterAppearance>): CharacterAppearance {
  const raceId: RaceId = overrides?.race && RACES_DEF[overrides.race] ? overrides.race : 'human';
  const rDef = RACES_DEF[raceId];
  return Object.assign(
    {
      race: raceId,
      bodyType: 'male' as const,
      skin: rDef.defaultSkin,
      earStyle: rDef.defaultEar,
      faceShape: 'classic' as const,
      noseStyle: rDef.defaultNose,
      lipStyle: rDef.defaultLipStyle,
      lipColor: rDef.defaultLipColor,
      eyeColor: rDef.defaultEyeColor,
      hairStyle: 'short',
      hairColor: '#5c3a21',
      facialHair: 'none',
      chestScale: 1.0,
      hipScale: 1.0,
      outfitColor: '#2563eb',
      outfitStyle: 'adventurer' as const,
      expression: 'neutral' as const,
    },
    overrides || {},
  );
}

export function createEmptyEquipment(overrides?: Partial<EquipmentMap>): EquipmentMap {
  return Object.assign(
    {
      helm: null,
      cloak: null,
      amulet: null,
      mainhand: null,
      chest: null,
      offhand: null,
      legs: null,
      gloves: null,
      boots: null,
      ring: null,
    },
    overrides || {},
  );
}

export function formatQty(n: number): string {
  const num = Number(n) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(num);
}

export type StackQtyTier = 'yellow' | 'green' | 'blue' | 'white';

export function getStackQtyTier(n: number): StackQtyTier {
  const num = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (num >= 1_000_000_000) return 'white';
  if (num >= 1_000_000) return 'blue';
  if (num >= 100_000) return 'green';
  return 'yellow';
}

export function formatStackQty(n: number): string {
  const num = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  const compact = (unit: number, suffix: string) =>
    `${(Math.floor((num / unit) * 10) / 10).toFixed(1).replace(/\.0$/, '')}${suffix}`;
  if (num >= 1_000_000_000) return compact(1_000_000_000, 'B');
  if (num >= 1_000_000) return compact(1_000_000, 'M');
  if (num >= 100_000) return compact(1_000, 'K');
  return num.toLocaleString('en-US');
}

export function createDefaultSave(): SaveData {
  const skills: Record<string, { xp: number; lvl: number }> = {};
  for (const s of SKILLS_DEF) {
    skills[s.id] = { xp: xpForLevel(s.startLvl), lvl: s.startLvl };
  }
  const inv: SaveData['inventory'] = Array.from({ length: 28 }, () => null);
  inv[0] = { id: 'coins', qty: 120 };
  inv[1] = { id: 'bronze_pick', qty: 1 };
  inv[2] = { id: 'fishing_rod', qty: 1 };
  inv[3] = { id: 'bird_snare', qty: 1 };
  inv[4] = { id: 'shrimp', qty: 4 };

  const bank: SaveData['bank'] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  bank[0] = { id: 'aether_shard', qty: 8 };
  bank[1] = { id: 'feather', qty: 30 };
  bank[2] = { id: 'chisel', qty: 1 };
  bank[3] = { id: 'needle_thread', qty: 1 };
  bank[4] = { id: 'carving_knife', qty: 1 };
  bank[5] = { id: 'box_trap', qty: 1 };
  bank[6] = { id: 'spirit_potion', qty: 2 };

  const startFog = createFogGrid(512, 512);
  revealFogCircle(startFog, 512, 512, 48, 463, 22);

  return {
    version: 8,
    playerName: 'Alden',
    playerClass: 'vanguard',
    playerAppearance: createDefaultAppearance(),
    player: {
      x: 48,
      y: 463,
      hp: 100,
      sp: 30,
      runEnergy: 100,
      runEnabled: true,
      spec: 100,
      specArmed: false,
      autoRetaliate: true,
      stance: 'balanced',
    },
    skills,
    inventory: inv,
    equipment: createEmptyEquipment({
      cloak: 'traveler_cloak',
      mainhand: 'bronze_scimitar',
      offhand: 'bronze_kiteshield',
      boots: 'leather_boots',
    }),
    equipmentCrafted: {},
    loadouts: [
      {
        name: 'Melee',
        gear: createEmptyEquipment({
          cloak: 'traveler_cloak',
          mainhand: 'bronze_scimitar',
          offhand: 'bronze_kiteshield',
          boots: 'leather_boots',
        }),
      },
      {
        name: 'Ranged',
        gear: createEmptyEquipment({
          cloak: 'traveler_cloak',
          mainhand: 'oak_shortbow',
          boots: 'leather_boots',
        }),
      },
      {
        name: 'Sorcery',
        gear: createEmptyEquipment({
          cloak: 'traveler_cloak',
          mainhand: 'apprentice_staff',
          boots: 'leather_boots',
        }),
      },
    ],
    bank,
    squad: [
      {
        id: 'u1',
        name: 'Sir Kaelen',
        cls: 'vanguard',
        unlockLevel: 10,
        lockedSkill: 'melee',
        appearance: createDefaultAppearance({
          race: 'human',
          bodyType: 'male',
          skin: '#f4c7a1',
          hairStyle: 'short',
          hairColor: '#a16207',
          facialHair: 'goatee',
          outfitColor: '#b91c1c',
          outfitStyle: 'noble',
        }),
        equipment: createEmptyEquipment({ mainhand: 'iron_scimitar', offhand: 'iron_kiteshield' }),
        equipmentCrafted: {},
        gambitsEnabled: true,
        gambits: getDefaultClassGambits('vanguard'),
      },
      {
        id: 'u2',
        name: 'Lyra Swiftbow',
        cls: 'marksman',
        unlockLevel: 25,
        lockedSkill: 'ranged',
        appearance: createDefaultAppearance({
          race: 'elf',
          bodyType: 'female',
          skin: '#fde2c8',
          earStyle: 'elf',
          noseStyle: 'upturned',
          lipStyle: 'full',
          lipColor: '#e0867e',
          eyeColor: '#10b981',
          hairStyle: 'ponytail',
          hairColor: '#eab308',
          facialHair: 'none',
          chestScale: 1.25,
          hipScale: 1.2,
          outfitColor: '#15803d',
          outfitStyle: 'ranger',
        }),
        equipment: createEmptyEquipment({ mainhand: 'ash_shortbow', chest: 'studded_body' }),
        equipmentCrafted: {},
        gambitsEnabled: true,
        gambits: getDefaultClassGambits('marksman'),
      },
      {
        id: 'u3',
        name: 'Veyra Ashrune',
        cls: 'arcanist',
        unlockLevel: 35,
        lockedSkill: 'sorcery',
        appearance: createDefaultAppearance({
          race: 'vampire',
          bodyType: 'female',
          skin: '#e7e5f2',
          earStyle: 'vampire',
          noseStyle: 'aquiline',
          lipStyle: 'fanged',
          lipColor: '#9f1239',
          eyeColor: '#dc2626',
          hairStyle: 'wavy',
          hairColor: '#130d1d',
          facialHair: 'none',
          chestScale: 1.35,
          hipScale: 1.25,
          outfitColor: '#7e22ce',
          outfitStyle: 'mystic',
        }),
        equipment: createEmptyEquipment({ mainhand: 'fire_staff', chest: 'mystic_robe' }),
        equipmentCrafted: {},
        gambitsEnabled: true,
        gambits: getDefaultClassGambits('arcanist'),
      },
      {
        id: 'u4',
        name: 'Bram Ironwall',
        cls: 'bulwark',
        unlockLevel: 50,
        lockedSkill: 'defence',
        appearance: createDefaultAppearance({
          race: 'dwarf',
          bodyType: 'male',
          skin: '#d9a473',
          noseStyle: 'broad',
          hairStyle: 'braids',
          hairColor: '#b45309',
          facialHair: 'fullbeard',
          chestScale: 1.3,
          hipScale: 1.2,
          outfitColor: '#334155',
          outfitStyle: 'noble',
        }),
        equipment: createEmptyEquipment({ mainhand: 'rune_greatsword', offhand: 'rune_kiteshield', helm: 'rune_helm' }),
        equipmentCrafted: {},
        gambitsEnabled: true,
        gambits: getDefaultClassGambits('bulwark'),
      },
      {
        id: 'u5',
        name: 'Sister Elara',
        cls: 'cleric',
        unlockLevel: 70,
        lockedSkill: 'devotion',
        appearance: createDefaultAppearance({
          race: 'elf',
          bodyType: 'female',
          skin: '#e2ece9',
          earStyle: 'high_elf',
          lipStyle: 'full',
          lipColor: '#e288a4',
          eyeColor: '#38bdf8',
          hairStyle: 'braids',
          hairColor: '#e2e8f0',
          facialHair: 'none',
          chestScale: 1.15,
          hipScale: 1.1,
          outfitColor: '#b45309',
          outfitStyle: 'mystic',
        }),
        equipment: createEmptyEquipment({ mainhand: 'voidweave_staff', offhand: 'astral_codex' }),
        equipmentCrafted: {},
        gambitsEnabled: true,
        gambits: getDefaultClassGambits('cleric'),
      },
    ],
    unlockedGambits: [...DEFAULT_STARTER_GAMBITS],
    playerGambitsEnabled: false,
    playerGambits: getDefaultHeroGambits(),
    gambitGuideSeen: false,
    pets: [{ uid: 'pet_starter_1', id: 'scarlet_swift', level: 1, xp: 0, stars: 1 }],
    activePetUid: 'pet_starter_1',
    daycare: [null, null, null],
    collectionLog: { 'pet:scarlet_swift': 1 },
    unlockedWaypoints: ['haven'],
    activeBounty: null,
    inquisition: createInquisitionState(),
    exploredFog: encodeFogGrid(startFog),
    bankPlaceholders: true,
    cosmeticUnlocks: [],
    houseId: null,
    equippedOutfit: null,
    tutorial: createDefaultTutorialState(),
    marketplace: createInitialMarketplace(),
    settings: { autoSave: true, muted: false, tickMs: DEFAULT_TICK_MS, autoLoot: false },
    newGamePlusCount: 0,
  };
}

export function areAllSkillsMaxed(skills: Record<string, { xp: number; lvl: number }>): boolean {
  return SKILLS_DEF.filter((skill) => skill.id !== 'inquisition').every((skill) => (skills[skill.id]?.lvl || 1) >= MAX_SKILL_LEVEL);
}

export function createNewGamePlusSave(current: SaveData): SaveData {
  const next = createDefaultSave();
  next.playerName = current.playerName;
  next.playerClass = current.playerClass;
  next.playerAppearance = current.playerAppearance;
  next.skills = Object.fromEntries(
    SKILLS_DEF.map((skill) => [skill.id, { ...(current.skills[skill.id] || next.skills[skill.id]) }]),
  );
  next.cosmeticUnlocks = [...(current.cosmeticUnlocks || [])];
  next.houseId = current.houseId || null;
  next.equippedOutfit = current.equippedOutfit || null;
  if (current.inquisition) {
    next.inquisition = {
      boards: Object.fromEntries(Object.entries(current.inquisition.boards).map(([level, board]) => [level, [...board]])),
      blocked: [...current.inquisition.blocked],
      active: current.inquisition.active ? { ...current.inquisition.active } : null,
      rerollUsedAt: current.inquisition.rerollUsedAt,
      ...(current.inquisition.upgrades ? { upgrades: { ...current.inquisition.upgrades } } : {}),
      ...(current.inquisition.streak !== undefined ? { streak: current.inquisition.streak } : {}),
    };
  }
  next.settings = { ...current.settings };
  next.newGamePlusCount = (current.newGamePlusCount || 0) + 1;
  return next;
}

export function migrateSaveData(raw: Partial<SaveData> | null | undefined): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;
  const rawSquad = Array.isArray(raw.squad) ? raw.squad : [];
  const migratedSquad = def.squad.map((base, idx) => {
    const match =
      rawSquad.find((u) => u && u.cls === base.cls) ||
      rawSquad.find((u) => u && u.id === base.id) ||
      rawSquad[idx];
    return {
      id: base.id,
      name: typeof match?.name === 'string' && match.name.trim() ? match.name : base.name,
      cls: base.cls,
      unlockLevel: base.unlockLevel,
      lockedSkill: base.lockedSkill,
      appearance: createDefaultAppearance(Object.assign({}, base.appearance, match?.appearance || {})),
      equipment: createEmptyEquipment(Object.assign({}, base.equipment, match?.equipment || {})),
      equipmentCrafted: Object.assign({}, match?.equipmentCrafted || {}),
      gambitsEnabled: typeof match?.gambitsEnabled === 'boolean' ? match.gambitsEnabled : true,
      gambits: Array.isArray(match?.gambits) && match.gambits.length > 0 ? match.gambits : getDefaultClassGambits(base.cls),
    };
  });
  const rawLoadouts = Array.isArray(raw.loadouts) && raw.loadouts.length === 3 ? raw.loadouts : def.loadouts;
  const migratedLoadouts = rawLoadouts.map((ld, i) => ({
    name: (ld && ld.name) || def.loadouts[i].name,
    gear: createEmptyEquipment(Object.assign({}, ld?.gear || def.loadouts[i].gear)),
  }));
  const isLegacyWorld = (raw.version || 1) < 5;
  const validWpIds = new Set(WAYPOINTS_DEF.map((w) => w.id));
  const rawWps = Array.isArray(raw.unlockedWaypoints)
    ? raw.unlockedWaypoints.filter((id) => validWpIds.has(id))
    : [];
  const mergedPlayer = Object.assign({}, def.player, raw.player || {});
  mergedPlayer.stance = normalizeCombatStance(mergedPlayer.stance);
  if (isLegacyWorld || mergedPlayer.x < 2 || mergedPlayer.x >= 510 || mergedPlayer.y < 2 || mergedPlayer.y >= 510) {
    mergedPlayer.x = def.player.x;
    mergedPlayer.y = def.player.y;
  }
  if (isHouseInterior(mergedPlayer.x, mergedPlayer.y) && !HOUSES.some((house) => house.id === raw.houseId)) {
    mergedPlayer.x = def.player.x;
    mergedPlayer.y = def.player.y;
  }

  const fog = isLegacyWorld || !raw.exploredFog
    ? decodeFogGrid(def.exploredFog, 512, 512)
    : decodeFogGrid(raw.exploredFog, 512, 512);
  if (!isHouseInterior(mergedPlayer.x, mergedPlayer.y)) {
    revealFogCircle(fog, 512, 512, Math.round(mergedPlayer.x), Math.round(mergedPlayer.y), 18);
  }

  const unlockedSet = new Set<string>(DEFAULT_STARTER_GAMBITS);
  if (Array.isArray(raw.unlockedGambits)) {
    for (const id of raw.unlockedGambits) {
      if (typeof id === 'string') unlockedSet.add(id);
    }
  }

  const mergedSettings = Object.assign({}, def.settings, raw.settings || {});
  mergedSettings.tickMs = DEFAULT_TICK_MS;
  const migratedBank = (() => {
    const bank = raw.bank;
    if (!Array.isArray(bank) || bank.length < 80) return def.bank;
    const bankNeedsNormalization =
      bank.length > MAX_BANK_SLOTS ||
      bank.some((slot) => slot && slot.qty > getBankStackLimit(slot.id));
    if (bankNeedsNormalization) return normalizeBankSlots(bank);
    return Array.from({ length: MAX_BANK_SLOTS }, (_, index) => bank[index] || null);
  })();

  const merged: SaveData = {
    version: 8,
    playerName: typeof raw.playerName === 'string' && raw.playerName.trim() ? raw.playerName : def.playerName,
    playerClass: raw.playerClass || def.playerClass,
    playerAppearance: createDefaultAppearance(raw.playerAppearance || {}),
    player: mergedPlayer,
    skills: Object.assign({}, def.skills),
    inventory: Array.isArray(raw.inventory) && raw.inventory.length === 28 ? raw.inventory : def.inventory,
    equipment: Object.assign({}, def.equipment, raw.equipment || {}),
    equipmentCrafted: Object.assign({}, raw.equipmentCrafted || {}),
    loadouts: migratedLoadouts,
    bank: migratedBank,
    squad: migratedSquad,
    unlockedGambits: Array.from(unlockedSet),
    playerGambitsEnabled: typeof raw.playerGambitsEnabled === 'boolean' ? raw.playerGambitsEnabled : false,
    playerGambits: Array.isArray(raw.playerGambits) && raw.playerGambits.length > 0 ? raw.playerGambits : def.playerGambits,
    gambitGuideSeen: typeof raw.gambitGuideSeen === 'boolean' ? raw.gambitGuideSeen : false,
    pets: Array.isArray(raw.pets) ? raw.pets : def.pets,
    activePetUid: raw.activePetUid !== undefined ? raw.activePetUid : def.activePetUid,
    daycare: Array.isArray(raw.daycare) && raw.daycare.length === 3 ? raw.daycare : def.daycare,
    collectionLog: raw.collectionLog && typeof raw.collectionLog === 'object' ? raw.collectionLog : def.collectionLog,
    unlockedWaypoints: rawWps.length ? (rawWps.includes('haven') ? rawWps : ['haven', ...rawWps]) : def.unlockedWaypoints,
    activeBounty: raw.activeBounty && typeof raw.activeBounty === 'object' ? raw.activeBounty : null,
    inquisition: raw.inquisition ?? createInquisitionState(),
    completedQuestIds: Array.isArray(raw.completedQuestIds) ? raw.completedQuestIds : [],
    exploredFog: encodeFogGrid(fog),
    bankPlaceholders: typeof raw.bankPlaceholders === 'boolean' ? raw.bankPlaceholders : true,
    cosmeticUnlocks: Array.isArray(raw.cosmeticUnlocks) ? raw.cosmeticUnlocks.filter((s) => typeof s === 'string') : [],
    houseId: HOUSES.some((house) => house.id === raw.houseId) ? raw.houseId : null,
    equippedOutfit: Array.isArray(raw.cosmeticUnlocks) && OUTFITS.some((outfit) => outfit.id === raw.equippedOutfit && raw.cosmeticUnlocks?.includes(outfit.id))
      ? raw.equippedOutfit : null,
    tutorial:
      raw.tutorial && typeof raw.tutorial === 'object'
        ? {
            active: !!raw.tutorial.active,
            completed: !!raw.tutorial.completed,
            dismissed: !!raw.tutorial.dismissed,
            stepIndex: typeof raw.tutorial.stepIndex === 'number' ? raw.tutorial.stepIndex : 0,
            subFlags: Object.assign({}, raw.tutorial.subFlags || {}),
          }
        : createDefaultTutorialState(),
    marketplace: migrateMarketplaceState(raw.marketplace),
    settings: mergedSettings,
    newGamePlusCount: Math.max(0, Math.floor(raw.newGamePlusCount || 0)),
  };
  // Migrate legacy tin_ore stacks into consolidated copper_ore (Bronze Ore)
  const migrateLegacyTinSlots = (slots: (InventorySlot | null)[]) => {
    const out = slots.map((s) => (s ? { ...s } : null));
    let bronzeIdx = out.findIndex((s) => s && s.id === 'copper_ore');
    for (let i = 0; i < out.length; i++) {
      const slot = out[i];
      if (!slot || slot.id !== 'tin_ore') continue;
      if (bronzeIdx >= 0 && out[bronzeIdx]) {
        out[bronzeIdx]!.qty += slot.qty;
        out[i] = null;
      } else {
        out[i] = { ...slot, id: 'copper_ore' };
        bronzeIdx = i;
      }
    }
    return out;
  };
  merged.inventory = migrateLegacyTinSlots(merged.inventory);
  merged.bank = migrateLegacyTinSlots(merged.bank);

  if (raw.skills) {
    for (const s of SKILLS_DEF) {
      if (raw.skills[s.id] && typeof raw.skills[s.id].xp === 'number') {
        const xp = (raw.version || 1) < 8 ? migrateLegacySkillXp(raw.skills[s.id].xp) : raw.skills[s.id].xp;
        merged.skills[s.id] = { xp, lvl: levelForXp(xp) };
      }
    }
  }
  return merged;
}

// === RENDERING ENGINE PURE MATH: UV ALIGNMENT, FACIAL MESH TOPOLOGY, MIPMAPPING ===

/**
 * Computes texel-center aligned UV coordinates inside a padded atlas cell.
 * Guarantees zero UV seam bleeding across neighboring cells even with trilinear mipmapping.
 */
export function computeAlignedCellUV(
  col: number,
  row: number,
  cellW: number,
  cellH: number,
  atlasW: number,
  atlasH: number,
  padPx = 2,
  contentW = cellW - padPx * 2,
  contentH = cellH - padPx * 2,
): AlignedUVRect {
  const px0 = col * cellW + padPx;
  const py0 = row * cellH + padPx;
  const px1 = px0 + contentW;
  const py1 = py0 + contentH;
  // Half-texel inset keeps bilinear & mipmap taps strictly inside the extruded gutter
  const halfU = 0.5 / atlasW;
  const halfV = 0.5 / atlasH;
  return {
    u0: px0 / atlasW + halfU,
    v0: py0 / atlasH + halfV,
    u1: px1 / atlasW - halfU,
    v1: py1 / atlasH - halfV,
  };
}

/**
 * Builds a 3x3 subdivided facial quad-grid topology (16 vertices, 18 triangles).
 * Perimeter vertices have pinWeight = 0.0 so they lock rigidly to the head silhouette,
 * while the 4 interior facial vertices (eyes/brow/mouth zone) have pinWeight = 1.0,
 * preventing any edge clipping during blink, talking, or combat facial animations.
 */
export function buildCharacterFaceMeshTopology(): FaceMeshTopology {
  const cols = 3;
  const rows = 3;
  const vx = [0.0, 0.28, 0.72, 1.0];
  const vy = [0.0, 0.25, 0.75, 1.0];
  const vertexCount = (cols + 1) * (rows + 1); // 16
  const positions = new Float32Array(vertexCount * 2);
  const uvs = new Float32Array(vertexCount * 2);
  const pinWeights = new Float32Array(vertexCount);

  let ptr = 0;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = vx[c];
      const y = vy[r];
      positions[ptr * 2] = x;
      positions[ptr * 2 + 1] = y;
      uvs[ptr * 2] = x;
      uvs[ptr * 2 + 1] = y;
      const isInterior = c > 0 && c < cols && r > 0 && r < rows;
      pinWeights[ptr] = isInterior ? 1.0 : 0.0;
      ptr++;
    }
  }

  const triangleCount = cols * rows * 2; // 18
  const indices = new Uint16Array(triangleCount * 3);
  let iPtr = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = r * (cols + 1) + c;
      const tr = tl + 1;
      const bl = (r + 1) * (cols + 1) + c;
      const br = bl + 1;
      // Consistent CCW winding order
      indices[iPtr++] = tl;
      indices[iPtr++] = bl;
      indices[iPtr++] = tr;
      indices[iPtr++] = tr;
      indices[iPtr++] = bl;
      indices[iPtr++] = br;
    }
  }

  return { positions, uvs, pinWeights, indices, vertexCount, triangleCount };
}

/**
 * Generates a single downsampled mipmap level using premultiplied-alpha box filtering.
 * Prevents dark fringes around transparent sprite cutouts at distant camera zoom levels.
 */
export function generateMipmapLevelRGBA(
  src: Uint8Array,
  srcW: number,
  srcH: number,
): { data: Uint8Array; width: number; height: number } {
  const dstW = Math.max(1, srcW >> 1);
  const dstH = Math.max(1, srcH >> 1);
  const dst = new Uint8Array(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const sy0 = y * 2;
    const sy1 = Math.min(srcH - 1, sy0 + 1);
    for (let x = 0; x < dstW; x++) {
      const sx0 = x * 2;
      const sx1 = Math.min(srcW - 1, sx0 + 1);

      let pr = 0;
      let pg = 0;
      let pb = 0;
      let sa = 0;
      const coords = [
        (sy0 * srcW + sx0) * 4,
        (sy0 * srcW + sx1) * 4,
        (sy1 * srcW + sx0) * 4,
        (sy1 * srcW + sx1) * 4,
      ];
      for (let k = 0; k < 4; k++) {
        const idx = coords[k];
        const a = src[idx + 3] / 255;
        pr += src[idx] * a;
        pg += src[idx + 1] * a;
        pb += src[idx + 2] * a;
        sa += a;
      }

      const dIdx = (y * dstW + x) * 4;
      const avgA = sa * 0.25;
      if (sa > 0.0001) {
        dst[dIdx] = Math.min(255, Math.round(pr / sa));
        dst[dIdx + 1] = Math.min(255, Math.round(pg / sa));
        dst[dIdx + 2] = Math.min(255, Math.round(pb / sa));
        dst[dIdx + 3] = Math.min(255, Math.round(avgA * 255));
      } else {
        dst[dIdx] = 0;
        dst[dIdx + 1] = 0;
        dst[dIdx + 2] = 0;
        dst[dIdx + 3] = 0;
      }
    }
  }

  return { data: dst, width: dstW, height: dstH };
}

/**
 * Resolves continuous sub-tile movement with axis-separated obstacle sliding.
 * Prevents corner snagging and keeps 60fps WASD/click-move smooth.
 */
export function resolveSmoothStep(
  curX: number,
  curY: number,
  dirX: number,
  dirY: number,
  dt: number,
  speedTilesPerSec: number,
  isBlockedTileFn: (tx: number, ty: number) => boolean,
  mapW: number,
  mapH: number,
): { x: number; y: number; moved: boolean } {
  const len = Math.hypot(dirX, dirY);
  if (len <= 0.0001 || dt <= 0) {
    return { x: curX, y: curY, moved: false };
  }
  const nx = (dirX / len) * speedTilesPerSec * dt;
  const ny = (dirY / len) * speedTilesPerSec * dt;
  const margin = 0.24;

  const canOccupy = (px: number, py: number) => {
    const minTx = Math.floor(px + 0.5 - margin);
    const maxTx = Math.floor(px + 0.5 + margin);
    const minTy = Math.floor(py + 0.5 - margin);
    const maxTy = Math.floor(py + 0.5 + margin);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (tx < 1 || ty < 1 || tx >= mapW - 1 || ty >= mapH - 1) return false;
        if (isBlockedTileFn(tx, ty)) return false;
      }
    }
    return true;
  };

  let outX = curX;
  let outY = curY;
  const tryX = Math.max(1, Math.min(mapW - 2, curX + nx));
  if (canOccupy(tryX, outY)) {
    outX = tryX;
  }
  const tryY = Math.max(1, Math.min(mapH - 2, outY + ny));
  if (canOccupy(outX, tryY)) {
    outY = tryY;
  }
  const moved = Math.hypot(outX - curX, outY - curY) > 1e-5;
  return { x: outX, y: outY, moved };
}

export interface SquadActionResult {
  kind: 'heal' | 'attack';
  amount: number;
  cooldownTicks: number;
  tauntsEnemy: boolean;
  mitigationBonus: number;
  projectileColor: string | null;
  splashRatio: number;
}

/**
 * Gear-only tactical combat helper for squad actions.
 * Combat skill levels ONLY unlock equippable gear tiers — damage and healing
 * scale purely from equipped gear Power & Accuracy (never raw skill levels).
 */
export function computeSquadRoleAction(params: {
  cls: string;
  combatLevel?: number;
  sorceryLevel?: number;
  gearPwr: number;
  gearAcc: number;
  gearSpeed: number;
  enemyArm: number;
  enemyStyle: CombatStyle;
  isMultiZone: boolean;
  lowestAllyHpPct: number;
  rng?: () => number;
}): SquadActionResult {
  const rand = params.rng || Math.random;
  const zoneScale = params.isMultiZone ? 1.0 : 0.48;

  if (params.cls === 'cleric') {
    const needsHeal = params.lowestAllyHpPct < 0.78;
    if (needsHeal) {
      const healBase = 5 + Math.max(0, params.gearPwr) * 0.34;
      return {
        kind: 'heal',
        amount: Math.max(3, Math.round(healBase * (params.isMultiZone ? 1.0 : 0.65))),
        cooldownTicks: 6,
        tauntsEnemy: false,
        mitigationBonus: 0,
        projectileColor: '#22c55e',
        splashRatio: 0,
      };
    }
    const smite = Math.max(1, Math.round((3 + Math.max(0, params.gearPwr) * 0.45) * zoneScale));
    return {
      kind: 'attack',
      amount: smite,
      cooldownTicks: 4,
      tauntsEnemy: false,
      mitigationBonus: 0,
      projectileColor: '#fde047',
      splashRatio: 0,
    };
  }

  const clsStyle: CombatStyle =
    params.cls === 'marksman' ? 'ranged' : params.cls === 'arcanist' ? 'sorcery' : 'melee';
  const tri = getTriangleMultiplier(clsStyle, params.enemyStyle);
  const hitChance = Math.min(0.95, Math.max(0.36, 0.60 + (params.gearAcc - params.enemyArm * 0.65) * 0.011));
  const landsHit = rand() <= hitChance;

  const rolePowerMult =
    params.cls === 'bulwark' ? 0.72 : params.cls === 'vanguard' ? 1.12 : 1.0;
  const maxRaw = (4.0 + Math.max(0, params.gearPwr) * 0.68) * tri * rolePowerMult * zoneScale;
  const rolled = landsHit ? Math.max(1, Math.round(1 + rand() * maxRaw)) : 0;

  return {
    kind: 'attack',
    amount: rolled,
    cooldownTicks: Math.max(2, params.gearSpeed || 3),
    tauntsEnemy: params.cls === 'bulwark',
    mitigationBonus: params.cls === 'bulwark' ? 0.10 : 0,
    projectileColor: params.cls === 'marksman' ? '#84cc16' : params.cls === 'arcanist' ? '#38bdf8' : null,
    splashRatio: params.cls === 'arcanist' && params.isMultiZone ? 0.35 : 0,
  };
}

export interface EnemyDamageResult {
  hit: boolean;
  dmg: number;
  underArmored: boolean;
  expectedArm: number;
}

export function getArmorTier(equipment?: Partial<EquipmentMap>): number {
  const slots: EquipSlot[] = ['helm', 'chest', 'legs'];
  const total = slots.reduce((sum, slot) => {
    const id = equipment?.[slot];
    const item = id ? ITEMS_DEF[id] : undefined;
    return sum + (item?.slot === slot ? item.tier || 0 : 0);
  }, 0);
  return Math.round(total / slots.length);
}

export function getArmorTierPenalty(enemyLevel: number, armorTier: number): { tiersBelow: number; extraDamagePercent: number } {
  const monsterTier = STANDARD_TIERS.reduce((tier, entry) => enemyLevel >= entry.req ? entry.t : tier, 1);
  const tiersBelow = Math.max(0, monsterTier - armorTier);
  return { tiersBelow, extraDamagePercent: tiersBelow * 10 };
}

export function getArmorWarningColor(tiersBelow: number): string | null {
  if (tiersBelow <= 0) return null;
  const colors = ['#4ade80', '#a3e635', '#facc15', '#fb923c', '#f97316', '#ef4444'];
  return colors[Math.min(tiersBelow, colors.length) - 1];
}

/**
 * Pure gear-only enemy hit & damage resolution.
 * Defence skill level ONLY unlocks higher-tier armor; mitigation and evasion
 * come strictly from equipped Armor (`targetArmor`), Wards, Protect, and Bulwark.
 */
export function computeEnemyIncomingDamage(params: {
  enemyLevel: number;
  enemyAcc: number;
  enemyMaxHit: number;
  isMiniBoss?: boolean;
  isBoss?: boolean;
  isMinion?: boolean;
  targetArmor: number;
  targetArmorTier: number;
  targetDefenceLvl?: number;
  hasProtectionWard: boolean;
  hasProtectBuff?: boolean;
  bulwarkBonus?: number;
  craftedResistBonus?: number;
  damageScale?: number;
  rng?: () => number;
}): EnemyDamageResult {
  const rand = params.rng || Math.random;
  const threatScale = params.damageScale ?? (params.isBoss || params.isMiniBoss || params.isMinion ? 1 : 4);
  const expectedArm = Math.max(
    8,
    params.enemyLevel * 2.3 + (params.isBoss ? 22 : params.isMiniBoss ? 14 : 0),
  );
  // Gear-only defense: Defence skill level unlocks armor tiers and adds 0 raw mitigation
  const effDef = Math.max(0, params.targetArmor);
  const penalty = getArmorTierPenalty(params.enemyLevel, params.targetArmorTier);
  const hitChance = Math.min(
    0.96,
    Math.max(0.28, 0.72 + (params.enemyAcc - effDef * 0.62) * 0.009),
  );

  if (rand() > hitChance) {
    return { hit: false, dmg: 0, underArmored: penalty.tiersBelow > 0, expectedArm };
  }

  const ratio = effDef / expectedArm;
  let mit = 0;

  if (ratio >= 1.0) {
    mit = Math.min(0.56, 0.24 + (ratio - 1.0) * 0.28);
  } else if (ratio >= 0.75) {
    mit = (ratio - 0.75) * 0.96;
  } else {
    mit = 0;
  }

  if (params.targetArmor >= 15 && params.bulwarkBonus) {
    mit = Math.min(0.62, mit + params.bulwarkBonus);
  }

  const raw = Math.max(1, Math.ceil(params.enemyMaxHit * (0.42 + rand() * 0.58)));
  let dmg = raw * (1 + penalty.extraDamagePercent / 100) * (1 - mit) * threatScale;
  if (params.craftedResistBonus && params.craftedResistBonus > 0) {
    dmg *= 1 - Math.min(0.25, params.craftedResistBonus);
  }
  if (params.hasProtectionWard) dmg *= 0.35;
  if (params.hasProtectBuff) dmg *= 0.75;

  return {
    hit: true,
    dmg: Math.max(1, Math.round(dmg)),
    underArmored: penalty.tiersBelow > 0,
    expectedArm,
  };
}

export type CombatStanceId = 'balanced' | 'heavy' | 'rapid' | 'precise';

export interface CombatStanceModifiers {
  id: CombatStanceId;
  name: string;
  desc: string;
  speedDelta: number;
  damageMult: number;
  accMult: number;
  critBonus: number;
}

export function normalizeCombatStance(raw: string | undefined | null): CombatStanceId {
  if (raw === 'heavy' || raw === 'aggressive') return 'heavy';
  if (raw === 'rapid') return 'rapid';
  if (raw === 'precise' || raw === 'accurate') return 'precise';
  return 'balanced';
}

export function computeCombatStanceModifiers(raw: string | undefined | null): CombatStanceModifiers {
  const id = normalizeCombatStance(raw);
  if (id === 'heavy') {
    return {
      id: 'heavy',
      name: 'Heavy',
      desc: '+32% dmg · +1t slower · -10% acc',
      speedDelta: 1,
      damageMult: 1.32,
      accMult: 0.90,
      critBonus: 0,
    };
  }
  if (id === 'rapid') {
    return {
      id: 'rapid',
      name: 'Rapid',
      desc: '-1t faster · -28% dmg · -8% acc',
      speedDelta: -1,
      damageMult: 0.72,
      accMult: 0.92,
      critBonus: 0,
    };
  }
  if (id === 'precise') {
    return {
      id: 'precise',
      name: 'Precise',
      desc: '+28% acc · +8% crit · -10% dmg',
      speedDelta: 0,
      damageMult: 0.90,
      accMult: 1.28,
      critBonus: 0.08,
    };
  }
  return {
    id: 'balanced',
    name: 'Balanced',
    desc: 'Steady speed, power & accuracy',
    speedDelta: 0,
    damageMult: 1.0,
    accMult: 1.0,
    critBonus: 0,
  };
}

export interface EnemyRegenParams {
  hp: number;
  maxHp: number;
  alive: boolean;
  inCombat: boolean;
  ticksSinceCombat: number;
  graceTicks?: number;
  intervalTicks?: number;
  regenPct?: number;
}

export interface EnemyRegenResult {
  healed: number;
  nextHp: number;
  reachedFull: boolean;
}

/**
 * Pure out-of-combat regeneration calculation for mobs & bosses.
 * Waits for a short grace delay after leaving combat, then pulses % max-HP
 * healing on a fixed cadence so disengaged foes cannot be infinitely chipped.
 */
export function computeEnemyOutOfCombatRegen(params: EnemyRegenParams): EnemyRegenResult {
  if (!params.alive || params.hp <= 0 || params.hp >= params.maxHp) {
    return {
      healed: 0,
      nextHp: params.hp,
      reachedFull: params.alive && params.hp >= params.maxHp,
    };
  }
  const grace = params.graceTicks ?? 12;
  const interval = params.intervalTicks ?? 4;
  const pct = params.regenPct ?? 0.08;

  if (params.inCombat || params.ticksSinceCombat < grace) {
    return { healed: 0, nextHp: params.hp, reachedFull: false };
  }
  if ((params.ticksSinceCombat - grace) % interval !== 0) {
    return { healed: 0, nextHp: params.hp, reachedFull: false };
  }

  const step = Math.max(2, Math.ceil(params.maxHp * pct));
  const nextHp = Math.min(params.maxHp, params.hp + step);
  return {
    healed: nextHp - params.hp,
    nextHp,
    reachedFull: nextHp >= params.maxHp,
  };
}

export interface WorldHitCandidate {
  kind: 'enemy' | 'loot' | 'object';
  id: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/**
 * World-pixel bounding hit-tester so mobs, loot, and stores are easy to click
 * regardless of single-tile grid edges.
 */
export function hitTestWorldTarget(
  wx: number,
  wy: number,
  candidates: WorldHitCandidate[],
): WorldHitCandidate | null {
  const priority: Record<WorldHitCandidate['kind'], number> = {
    enemy: 0,
    loot: 1,
    object: 2,
  };
  let best: WorldHitCandidate | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const dx = Math.abs(wx - c.cx) / Math.max(1, c.rx);
    const dy = Math.abs(wy - c.cy) / Math.max(1, c.ry);
    if (dx <= 1 && dy <= 1) {
      const distNorm = Math.hypot(dx, dy);
      const score = priority[c.kind] * 10 + distNorm;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
  }
  return best;
}

/**
 * Line-of-sight string-pulling over an A* tile path so click-to-move
 * travels in clean direct vectors instead of staircase 90-degree corners.
 */
export function smoothPathWaypoints(
  startX: number,
  startY: number,
  path: { x: number; y: number }[],
  isBlocked: (tx: number, ty: number) => boolean,
): { x: number; y: number }[] {
  if (path.length <= 2) return path;
  const result: { x: number; y: number }[] = [];
  let ax = startX;
  let ay = startY;
  let idx = 0;

  const hasClearLine = (x0: number, y0: number, x1: number, y1: number) => {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(dist * 3));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const r = 0.28;
      if (
        isBlocked(Math.round(sx - r), Math.round(sy - r)) ||
        isBlocked(Math.round(sx + r), Math.round(sy - r)) ||
        isBlocked(Math.round(sx - r), Math.round(sy + r)) ||
        isBlocked(Math.round(sx + r), Math.round(sy + r))
      ) {
        return false;
      }
    }
    return true;
  };

  while (idx < path.length) {
    let furthest = idx;
    for (let j = path.length - 1; j > idx; j--) {
      if (hasClearLine(ax, ay, path[j].x, path[j].y)) {
        furthest = j;
        break;
      }
    }
    const wp = path[furthest];
    result.push(wp);
    ax = wp.x;
    ay = wp.y;
    idx = furthest + 1;
  }
  return result;
}

// === FOG OF WAR & 2D SPRITESHEET ANIMATION PURE LOGIC ===

export function createFogGrid(w: number, h: number): Uint8Array {
  return new Uint8Array(w * h);
}

/**
 * Reveals a circular radius on the Fog of War grid.
 * Returns true if at least one newly explored tile flipped from hidden to revealed.
 */
export function revealFogCircle(
  fog: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const r2 = radius * radius;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(w - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(h - 1, Math.ceil(cy + radius));
  let revealedAny = false;
  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        const idx = y * w + x;
        if (fog[idx] === 0) {
          fog[idx] = 1;
          revealedAny = true;
        }
      }
    }
  }
  return revealedAny;
}

export function encodeFogGrid(fog: Uint8Array): string {
  const byteCount = Math.ceil(fog.length / 8);
  let hex = '';
  for (let b = 0; b < byteCount; b++) {
    let val = 0;
    const base = b * 8;
    for (let bit = 0; bit < 8 && base + bit < fog.length; bit++) {
      if (fog[base + bit]) val |= 1 << bit;
    }
    hex += val.toString(16).padStart(2, '0');
  }
  return hex;
}

export function decodeFogGrid(str: string | undefined, w: number, h: number): Uint8Array {
  const fog = new Uint8Array(w * h);
  if (!str || typeof str !== 'string') return fog;
  const maxBytes = Math.min(Math.ceil(fog.length / 8), Math.floor(str.length / 2));
  for (let b = 0; b < maxBytes; b++) {
    const val = parseInt(str.slice(b * 2, b * 2 + 2), 16);
    if (Number.isNaN(val)) continue;
    const base = b * 8;
    for (let bit = 0; bit < 8 && base + bit < fog.length; bit++) {
      if ((val & (1 << bit)) !== 0) fog[base + bit] = 1;
    }
  }
  return fog;
}

/**
 * Selects the 4-frame spritesheet pose index:
 * 0 = idle poise, 1 = walk stride A, 2 = walk stride B, 3 = attack lunge.
 */
export function selectSpriteAnimFrame(
  isMoving: boolean,
  atkAnim: number,
  nowSec: number,
  seed = 0,
): 0 | 1 | 2 | 3 {
  if (atkAnim > 0) return 3;
  if (isMoving) {
    return (Math.floor(nowSec * 7.5 + seed) & 1) === 0 ? 1 : 2;
  }
  return 0;
}

export const MIN_CAMERA_ZOOM = 0.5;
export const MAX_CAMERA_ZOOM = 2.2;

/**
 * Caps camera zoom cleanly so maximum zoom-out never drops below 0.5x,
 * maintaining crisp readability and stable frame performance.
 */
export function clampCameraZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1.15;
  return Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, Number(zoom.toFixed(3))));
}

/**
 * Classic deliberate cooking pacing: 3.6s to 4.2s per item (~8-9 ticks at 450ms,
 * or ~6-7 ticks at 600ms), smoothly tightening from 4.2s to 3.6s with mastery.
 */
export function computeCookingActionTicks(
  skillLevel: number,
  reqLevel: number,
  tickMs = DEFAULT_TICK_MS,
): number {
  const safeTickMs = Math.max(100, tickMs);
  const lvlOver = Math.max(0, skillLevel - Math.max(1, reqLevel));
  const durationSec = Math.max(3.6, 4.2 - Math.min(0.6, lvlOver * 0.015));
  return Math.max(6, Math.round((durationSec * 1000) / safeTickMs));
}

export function getFishingSpotVisualState(obj: {
  type?: string;
  depleted?: boolean;
  cooldown?: number;
}): 'active' | 'depleted' {
  if (obj.type !== 'fish') return 'active';
  return obj.depleted ? 'depleted' : 'active';
}

/**
 * RuneScape-style non-combat skilling action duration (in game ticks).
 * Never instant (always >= minTicks); higher-tier nodes scale meaningfully longer,
 * while higher skill levels and upgraded tools speed up gathering progressively.
 */
export function computeSkillActionTicks(params: {
  skillLevel: number;
  reqLevel: number;
  toolTier?: number;
  baseTicks?: number;
  minTicks?: number;
}): number {
  const base = params.baseTicks ?? 6;
  const minT = Math.max(2, params.minTicks ?? 2);
  const lvlOver = Math.max(0, params.skillLevel - Math.max(1, params.reqLevel));
  const toolBonus = Math.max(0, (params.toolTier ?? 1) - 1) * 0.6;
  // Higher-tier nodes (Lv.10..90) scale steadily longer instead of completing instantly
  const tierDifficulty = Math.floor(Math.max(0, params.reqLevel - 1) / 15); // +0..6 ticks
  const raw = base + tierDifficulty - lvlOver * 0.085 - toolBonus;
  return Math.max(minT, Math.min(base + 7, Math.round(raw)));
}

/**
 * Computes multi-yield resource capacity before a tree, ore vein, fishing spot, or trap
 * depletes (always >= 2 logs/ores/fish, scaling upward slightly with skill mastery).
 */
export function computeNodeMaxYields(
  nodeType: 'tree' | 'rock' | 'fish' | 'trap',
  reqLvl: number,
  skillLvl: number,
  toolTier = 1,
  rng: () => number = Math.random,
): number {
  const lvlBonus = Math.floor(Math.max(0, skillLvl - reqLvl) / 18);
  const tierBonus = toolTier >= 3 ? 1 : 0;
  let minY = 3;
  let maxY = 5;
  if (nodeType === 'tree') {
    minY = 3;
    maxY = 6;
  } else if (nodeType === 'rock') {
    minY = 3;
    maxY = 5;
  } else if (nodeType === 'fish') {
    minY = 4;
    maxY = 7;
  } else if (nodeType === 'trap') {
    minY = 2;
    maxY = 4;
  }
  const hi = Math.min(10, maxY + lvlBonus + tierBonus);
  const lo = Math.min(hi, minY + Math.floor(lvlBonus / 2));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export interface MobThreatStyle {
  color: string;
  threatLabel: 'Trivial' | 'Easy' | 'Fair' | 'Risky' | 'Deadly';
  diff: number;
}

/**
 * OSRS-inspired mob & boss level-difference text coloring:
 * Green = easy kill, Yellow = even fight, Orange = dangerous, Red = very likely to kill you.
 */
export function getMobLevelDiffStyle(
  enemyLevel: number,
  playerCombatLevel: number,
  isBoss = false,
): MobThreatStyle {
  const effectiveEnemy = enemyLevel + (isBoss ? 5 : 0);
  const diff = effectiveEnemy - playerCombatLevel;
  if (diff <= -8) return { color: '#22c55e', threatLabel: 'Trivial', diff };
  if (diff <= -3) return { color: '#86efac', threatLabel: 'Easy', diff };
  if (diff <= 3) return { color: '#fde047', threatLabel: 'Fair', diff };
  if (diff <= 8) return { color: '#fb923c', threatLabel: 'Risky', diff };
  return { color: '#ef4444', threatLabel: 'Deadly', diff };
}

export interface SortedStationRecipe {
  recipe: RecipeDef;
  origIdx: number;
  unlocked: boolean;
  hasMats: boolean;
  ready: boolean;
}

/**
 * Auto-sorts Forge, Anvil, Workbench, Tanning & Cooking recipes:
 * 1. Ready-to-craft (level unlocked + materials in bag) pinned to the TOP, sorted by level ascending.
 * 2. Remaining recipes below, sorted by level ascending (unlocked before level-locked on ties).
 */
export function sortStationRecipes(
  recipes: RecipeDef[],
  skills: Record<string, { lvl: number }>,
  hasMaterialsFn: (r: RecipeDef) => boolean,
): SortedStationRecipe[] {
  const mapped: SortedStationRecipe[] = recipes.map((recipe, origIdx) => {
    const skLvl = skills[recipe.skill]?.lvl ?? 1;
    const unlocked = skLvl >= recipe.lvl;
    const hasMats = hasMaterialsFn(recipe);
    return {
      recipe,
      origIdx,
      unlocked,
      hasMats,
      ready: unlocked && hasMats,
    };
  });
  return mapped.sort((a, b) => {
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    if (a.recipe.lvl !== b.recipe.lvl) return a.recipe.lvl - b.recipe.lvl;
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    return a.origIdx - b.origIdx;
  });
}

export interface GuardTargetCandidate {
  uid: string;
  x: number;
  y: number;
  alive: boolean;
}

/**
 * Selects the highest-priority intruding mob for a City/Outpost Area Guard to intercept.
 * Guards engage any alive mob within `aggroRange` of their gate post (or encroaching on a
 * protected town tile) as long as the mob is within `leashRange` of the guard's post.
 */
export function selectGuardTarget<T extends GuardTargetCandidate>(
  guard: { homeX: number; homeY: number; x: number; y: number; aggroRange: number; leashRange: number },
  enemies: T[],
  isProtectedTileFn?: (x: number, y: number) => boolean,
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const e of enemies) {
    if (!e.alive) continue;
    const distFromPost = Math.hypot(e.x - guard.homeX, e.y - guard.homeY);
    if (distFromPost > guard.leashRange) continue;
    const encroachingTown = isProtectedTileFn ? isProtectedTileFn(e.x, e.y) : false;
    if (!encroachingTown && distFromPost > guard.aggroRange) continue;
    // Prioritize mobs actually breaching the town perimeter, then closest to the gate post
    const score = (encroachingTown ? 0 : 100) + distFromPost;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

/**
 * Computes decisive halberd/blade damage dealt by a Lv.10+ City/Outpost Guard to an intruding mob.
 */
export function computeGuardStrikeDamage(
  guardLevel: number,
  guardMaxHit: number,
  enemyArm: number,
  rng: () => number = Math.random,
): number {
  const effectiveMax = Math.max(8, Math.round(guardMaxHit + Math.max(0, guardLevel - 10) * 0.45));
  const armorMitigation = Math.max(0.55, 1 - Math.max(0, enemyArm) / (120 + guardLevel * 4));
  const roll = 0.55 + rng() * 0.45;
  return Math.max(4, Math.round(effectiveMax * armorMitigation * roll));
}

/**
 * City & Outpost Area Guards cannot be slayed or harmed by mobs — always returns 0 damage.
 */
export function computeDamageToGuard(): number {
  return 0;
}

/**
 * Diminishing XP returns when slaying/hitting mobs that are 10 or more levels below
 * the player's combat level. Keeps appropriate-tier zones rewarding while preventing
 * low-level farming exploits.
 */
export function computeDiminishingCombatXp(
  rawXp: number,
  playerCombatLevel: number,
  mobLevel: number,
): { xp: number; multiplier: number; diminished: boolean; levelGap: number } {
  const safeRaw = Math.max(0, Math.round(rawXp));
  const levelGap = Math.max(0, Math.floor(playerCombatLevel) - Math.floor(mobLevel));
  if (levelGap < 10) {
    return { xp: safeRaw, multiplier: 1.0, diminished: false, levelGap };
  }
  const excess = levelGap - 10;
  // At 10 levels below -> 60% XP, decaying 15% per additional level down to a 5% minimum floor
  const multiplier = Math.max(0.05, Number((0.6 * Math.pow(0.85, excess)).toFixed(3)));
  const xp = safeRaw > 0 ? Math.max(1, Math.round(safeRaw * multiplier)) : 0;
  return { xp, multiplier, diminished: true, levelGap };
}

/**
 * Balanced RPG combat XP per hit across direct Hero strikes, squad companion assists,
 * and Training Dummy swings. Applies low-level diminishing returns consistently so
 * combat leveling feels earned instead of skyrocketing in a few kills.
 */
export function computeCombatHitXp(params: {
  dmg: number;
  source: 'player' | 'companion' | 'dummy';
  playerCombatLevel: number;
  mobLevel: number;
}): {
  primaryXp: number;
  defenceXp: number;
  healthXp: number;
  petXp: number;
  multiplier: number;
  diminished: boolean;
} {
  const safeDmg = Math.max(0, params.dmg);
  if (safeDmg <= 0) {
    return { primaryXp: 0, defenceXp: 0, healthXp: 0, petXp: 0, multiplier: 1, diminished: false };
  }
  const effectiveMobLv = params.source === 'dummy' ? 1 : params.mobLevel;
  if (params.source === 'companion') {
    const rawAssist = Math.max(1, Math.round(safeDmg * 0.18));
    const dim = computeDiminishingCombatXp(rawAssist, params.playerCombatLevel, effectiveMobLv);
    return {
      primaryXp: dim.xp,
      defenceXp: 0,
      healthXp: 0,
      petXp: 0,
      multiplier: dim.multiplier,
      diminished: dim.diminished,
    };
  }
  if (params.source === 'dummy') {
    const rawPrimary = Math.max(1, Math.round(safeDmg * 0.35));
    const rawHealth = Math.max(1, Math.round(safeDmg * 0.12));
    const pDim = computeDiminishingCombatXp(rawPrimary, params.playerCombatLevel, effectiveMobLv);
    const hDim = computeDiminishingCombatXp(rawHealth, params.playerCombatLevel, effectiveMobLv);
    return {
      primaryXp: pDim.xp,
      defenceXp: 0,
      healthXp: hDim.xp,
      petXp: 0,
      multiplier: pDim.multiplier,
      diminished: pDim.diminished,
    };
  }
  const rawPrimary = Math.max(1, Math.round(safeDmg * 0.75));
  const rawDefence = Math.max(1, Math.round(safeDmg * 0.22));
  const rawHealth = Math.max(1, Math.round(safeDmg * 0.30));
  const rawPet = Math.max(1, Math.round(safeDmg * 0.35));
  const pDim = computeDiminishingCombatXp(rawPrimary, params.playerCombatLevel, effectiveMobLv);
  const dDim = computeDiminishingCombatXp(rawDefence, params.playerCombatLevel, effectiveMobLv);
  const hDim = computeDiminishingCombatXp(rawHealth, params.playerCombatLevel, effectiveMobLv);
  const petDim = computeDiminishingCombatXp(rawPet, params.playerCombatLevel, effectiveMobLv);
  return {
    primaryXp: pDim.xp,
    defenceXp: dDim.xp,
    healthXp: hDim.xp,
    petXp: petDim.xp,
    multiplier: pDim.multiplier,
    diminished: pDim.diminished,
  };
}

// === DYNAMIC WEATHER SYSTEM (PURE LOGIC) ===

export interface WeatherDef {
  id: WeatherKind;
  label: string;
  hudColor: string;
  icon: string;
  skyWash: [number, number, number, number]; // [r, g, b, alpha]
  precipKind: 'none' | 'sunbeams' | 'rain' | 'storm' | 'snow' | 'mist';
  baseWindX: number;
  density: number;
  announcement: string;
}

export const WEATHER_DEFS: Record<WeatherKind, WeatherDef> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    hudColor: '#fde047',
    icon: '☀',
    skyWash: [255, 224, 130, 0.08],
    precipKind: 'sunbeams',
    baseWindX: 18,
    density: 18,
    announcement: 'Warm golden sunlight breaks over Aetherglen.',
  },
  clear: {
    id: 'clear',
    label: 'Clear Skies',
    hudColor: '#bae6fd',
    icon: '🌤',
    skyWash: [186, 230, 253, 0.025],
    precipKind: 'none',
    baseWindX: 12,
    density: 10,
    announcement: 'The skies clear into crisp, calm daylight.',
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast',
    hudColor: '#cbd5e1',
    icon: '☁',
    skyWash: [58, 72, 102, 0.14],
    precipKind: 'none',
    baseWindX: -24,
    density: 12,
    announcement: 'Cool grey clouds gather across the horizon.',
  },
  mist: {
    id: 'mist',
    label: 'Rolling Mist',
    hudColor: '#a5f3fc',
    icon: '🌫',
    skyWash: [148, 178, 198, 0.16],
    precipKind: 'mist',
    baseWindX: 28,
    density: 14,
    announcement: 'A silvery mist drifts softly over the terrain.',
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    hudColor: '#60a5fa',
    icon: '🌧',
    skyWash: [30, 52, 92, 0.2],
    precipKind: 'rain',
    baseWindX: -95,
    density: 85,
    announcement: 'A steady rainfall begins to patter across the land.',
  },
  storm: {
    id: 'storm',
    label: 'Thunderstorm',
    hudColor: '#818cf8',
    icon: '⛈',
    skyWash: [18, 28, 62, 0.29],
    precipKind: 'storm',
    baseWindX: -165,
    density: 130,
    announcement: 'Dark storm clouds roll in with thunder and driving rain!',
  },
  snow: {
    id: 'snow',
    label: 'Snowfall',
    hudColor: '#e0f2fe',
    icon: '❄',
    skyWash: [165, 206, 240, 0.14],
    precipKind: 'snow',
    baseWindX: -32,
    density: 92,
    announcement: 'Gentle snowflakes begin to drift down from the sky.',
  },
};

const WEATHER_BIOME_WEIGHTS: Record<WeatherBiome, { kind: WeatherKind; w: number }[]> = {
  temperate: [
    { kind: 'sunny', w: 28 },
    { kind: 'clear', w: 22 },
    { kind: 'overcast', w: 14 },
    { kind: 'rain', w: 20 },
    { kind: 'storm', w: 7 },
    { kind: 'mist', w: 6 },
    { kind: 'snow', w: 3 },
  ],
  snow: [
    { kind: 'snow', w: 46 },
    { kind: 'overcast', w: 20 },
    { kind: 'clear', w: 16 },
    { kind: 'mist', w: 12 },
    { kind: 'sunny', w: 6 },
  ],
  swamp: [
    { kind: 'mist', w: 30 },
    { kind: 'rain', w: 28 },
    { kind: 'overcast', w: 20 },
    { kind: 'storm', w: 14 },
    { kind: 'clear', w: 8 },
  ],
  volcanic: [
    { kind: 'overcast', w: 30 },
    { kind: 'clear', w: 24 },
    { kind: 'storm', w: 22 },
    { kind: 'sunny', w: 16 },
    { kind: 'mist', w: 8 },
  ],
  rift: [
    { kind: 'mist', w: 30 },
    { kind: 'storm', w: 28 },
    { kind: 'overcast', w: 24 },
    { kind: 'snow', w: 10 },
    { kind: 'clear', w: 8 },
  ],
};

export function getWeatherBiomeForTile(tileId: number, zoneName = ''): WeatherBiome {
  const lower = zoneName.toLowerCase();
  if (tileId === 11 || lower.includes('frost') || lower.includes('glacier') || lower.includes('celestial')) {
    return 'snow';
  }
  if (tileId === 7 || tileId === 8 || lower.includes('ember') || lower.includes('caldera') || lower.includes('volcan')) {
    return 'volcanic';
  }
  if (tileId === 13 || lower.includes('rift') || lower.includes('astral') || lower.includes('void')) {
    return 'rift';
  }
  if (tileId === 6 || lower.includes('marsh') || lower.includes('mire') || lower.includes('reed') || lower.includes('bog')) {
    return 'swamp';
  }
  return 'temperate';
}

export function createInitialWeatherState(
  initialKind: WeatherKind = 'sunny',
  durationSec = 65,
): WeatherState {
  const def = WEATHER_DEFS[initialKind] || WEATHER_DEFS.sunny;
  return {
    current: def.id,
    previous: def.id,
    transition: 1,
    intensity: 0.85,
    secondsRemaining: Math.max(15, durationSec),
    lightningFlash: 0,
    windX: def.baseWindX,
  };
}

export function pickNextWeather(
  biome: WeatherBiome,
  previous: WeatherKind,
  rng: () => number = Math.random,
): WeatherKind {
  const pool = WEATHER_BIOME_WEIGHTS[biome] || WEATHER_BIOME_WEIGHTS.temperate;
  const filtered = pool.filter((e) => e.kind !== previous);
  const candidates = filtered.length > 0 ? filtered : pool;
  const totalW = candidates.reduce((sum, e) => sum + e.w, 0);
  let pick = rng() * totalW;
  for (const entry of candidates) {
    pick -= entry.w;
    if (pick <= 0) return entry.kind;
  }
  return candidates[0].kind;
}

export function stepWeatherState(
  state: WeatherState,
  biome: WeatherBiome,
  dtSec: number,
  rng: () => number = Math.random,
  locked = false,
): { state: WeatherState; changedTo: WeatherKind | null } {
  const dt = Math.max(0, Math.min(5, dtSec));
  let current = state.current;
  let previous = state.previous;
  let transition = Math.min(1, state.transition + dt / 4.5);
  let secondsRemaining = locked ? state.secondsRemaining : state.secondsRemaining - dt;
  let intensity = state.intensity;
  let lightningFlash = Math.max(0, state.lightningFlash - dt * 2.4);
  let changedTo: WeatherKind | null = null;

  if (!locked && secondsRemaining <= 0) {
    const nextKind = pickNextWeather(biome, current, rng);
    previous = current;
    current = nextKind;
    transition = 0;
    intensity = 0.72 + rng() * 0.28;
    secondsRemaining = 55 + rng() * 45;
    changedTo = nextKind;
  }

  if (current === 'storm' && transition > 0.4 && lightningFlash <= 0.02 && rng() < dt * 0.14) {
    lightningFlash = 0.78 + rng() * 0.22;
  }

  const targetWind = WEATHER_DEFS[current].baseWindX * (0.8 + intensity * 0.35);
  const windLerp = Math.min(1, dt * 1.4);
  const windX = state.windX + (targetWind - state.windX) * windLerp;

  return {
    state: {
      current,
      previous,
      transition,
      intensity,
      secondsRemaining,
      lightningFlash,
      windX,
    },
    changedTo,
  };
}

export const VALID_NON_CRAFT_MODALS = [
  'shop',
  'bank',
  'daycare',
  'customizer',
  'bounty',
  'inquisition',
  'waypoint',
  'worldmap',
  'gambits',
  'gambit_shop',
  'exchange',
] as const;

/**
 * Validates that an NPC's station action routes to a real modal or crafting station
 * (prevents broken routes like the legacy 'forge' key that had no matching recipe list).
 */
export function isValidNpcStationRoute(routeId: string, craftStationKeys: string[]): boolean {
  if ((VALID_NON_CRAFT_MODALS as readonly string[]).includes(routeId)) return true;
  return craftStationKeys.includes(routeId);
}

// =============================================================================
// AMBIENT WILDERNESS WILDLIFE SIMULATION (NON-HOSTILE)
// =============================================================================

export function isFlyingWildlife(species: WildlifeSpecies): boolean {
  return (
    species === 'butterfly_monarch' ||
    species === 'butterfly_azure' ||
    species === 'butterfly_luna' ||
    species === 'songbird_blue' ||
    species === 'songbird_cardinal' ||
    species === 'songbird_goldfinch'
  );
}

export function isButterflySpecies(species: WildlifeSpecies): boolean {
  return species === 'butterfly_monarch' || species === 'butterfly_azure' || species === 'butterfly_luna';
}

export function isSongbirdSpecies(species: WildlifeSpecies): boolean {
  return species === 'songbird_blue' || species === 'songbird_cardinal' || species === 'songbird_goldfinch';
}

/**
 * Pure simulation step for a single non-hostile wilderness wildlife creature.
 * - Butterflies drift gracefully in smooth aerial arcs over meadows & glades.
 * - Songbirds hop along clearings and take periodic fluttering flights.
 * - Deer, stags, snow deer, and rabbits graze leisurely and gently bound away
 *   if the player approaches closely, while always staying within their territory.
 */
export function stepWildlifeEntity(
  w: WildlifeEntity,
  dt: number,
  playerX: number,
  playerY: number,
  canStandAt: (tx: number, ty: number) => boolean,
  rng: () => number = Math.random,
): void {
  const clampedDt = Math.min(0.1, Math.max(0.001, dt));
  const isButterfly = isButterflySpecies(w.species);
  const isBird = isSongbirdSpecies(w.species);
  const distToPlayer = Math.hypot(w.x - playerX, w.y - playerY);

  // Butterflies drift continuously in gentle airy curves
  if (isButterfly) {
    w.state = 'flutter';
    w.stateTimer -= clampedDt;
    const dx = w.targetX - w.x;
    const dy = w.targetY - w.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.25 || w.stateTimer <= 0) {
      const a = rng() * Math.PI * 2;
      const r = 0.8 + rng() * w.wanderRadius;
      w.targetX = w.homeX + Math.cos(a) * r;
      w.targetY = w.homeY + Math.sin(a) * r;
      w.stateTimer = 2.0 + rng() * 3.0;
    } else {
      const step = Math.min(d, w.speed * clampedDt);
      const nx = w.x + (dx / d) * step;
      const ny = w.y + (dy / d) * step;
      w.x = nx;
      w.y = ny;
      if (Math.abs(dx) > 0.04) w.facing = dx >= 0 ? 1 : -1;
    }
    w.altitude = 9 + Math.sin(w.stateTimer * 3.8 + w.animSeed * 2.1) * 4.5;
    return;
  }

  // Gentle flee response when player approaches ground wildlife or perched songbirds
  const fleeDist = isBird ? 2.1 : 2.6;
  if (distToPlayer < fleeDist && w.state !== 'flee') {
    const awayAngle = Math.atan2(w.y - playerY, w.x - playerX) + (rng() - 0.5) * 0.7;
    const fleeRadius = isBird ? 4.8 : 4.2;
    let tx = w.x + Math.cos(awayAngle) * fleeRadius;
    let ty = w.y + Math.sin(awayAngle) * fleeRadius;
    // Gently pull back toward home territory if wandering far
    const distHome = Math.hypot(tx - w.homeX, ty - w.homeY);
    if (distHome > w.wanderRadius * 1.45) {
      const homeAngle = Math.atan2(w.homeY - w.y, w.homeX - w.x) + (rng() - 0.5) * 0.8;
      tx = w.x + Math.cos(homeAngle) * fleeRadius;
      ty = w.y + Math.sin(homeAngle) * fleeRadius;
    }
    if (isBird || canStandAt(Math.round(tx), Math.round(ty))) {
      w.state = 'flee';
      w.targetX = tx;
      w.targetY = ty;
      w.stateTimer = isBird ? 1.8 : 2.2;
      if (Math.abs(tx - w.x) > 0.04) w.facing = tx >= w.x ? 1 : -1;
    }
  }

  w.stateTimer -= clampedDt;

  if (w.state === 'idle') {
    w.altitude = Math.max(0, w.altitude - clampedDt * 24);
    if (w.stateTimer <= 0) {
      // Pick a fresh wander destination within territory
      for (let attempt = 0; attempt < 5; attempt++) {
        const a = rng() * Math.PI * 2;
        const r = 1.0 + rng() * w.wanderRadius;
        const tx = w.homeX + Math.cos(a) * r;
        const ty = w.homeY + Math.sin(a) * r;
        if (isBird || canStandAt(Math.round(tx), Math.round(ty))) {
          w.targetX = tx;
          w.targetY = ty;
          w.state = isBird && rng() < 0.6 ? 'flutter' : 'move';
          w.stateTimer = 2.4 + rng() * 3.4;
          if (Math.abs(tx - w.x) > 0.04) w.facing = tx >= w.x ? 1 : -1;
          break;
        }
      }
      if (w.state === 'idle') {
        w.stateTimer = 1.8 + rng() * 2.5;
      }
    }
    return;
  }

  const dx = w.targetX - w.x;
  const dy = w.targetY - w.y;
  const d = Math.hypot(dx, dy);
  const moveMult = w.state === 'flee' ? 1.85 : w.state === 'flutter' ? 1.45 : 1.0;

  if (d < 0.14 || w.stateTimer <= 0) {
    w.state = 'idle';
    w.stateTimer = isBird ? 1.4 + rng() * 3.0 : 2.5 + rng() * 4.5;
    if (!isBird) w.altitude = 0;
    return;
  }

  const step = Math.min(d, w.speed * moveMult * clampedDt);
  const nx = w.x + (dx / d) * step;
  const ny = w.y + (dy / d) * step;
  if (isBird || canStandAt(Math.round(nx), Math.round(ny))) {
    w.x = nx;
    w.y = ny;
    if (Math.abs(dx) > 0.04) w.facing = dx >= 0 ? 1 : -1;
  } else {
    w.state = 'idle';
    w.stateTimer = 1.2 + rng() * 2.0;
  }

  if (isBird) {
    const targetAlt = w.state === 'flutter' || w.state === 'flee' ? 13 : 2;
    w.altitude += (targetAlt - w.altitude) * Math.min(1, clampedDt * 6.5);
  } else {
    w.altitude = 0;
  }
}

// =============================================================================
// INTERACTIVE SKILL GUIDE & LEVEL UNLOCKS CATALOG (ALL 14 SKILLS)
// =============================================================================

export const STATION_LABELS: Record<string, string> = {
  furnace: 'Smelting Furnace',
  anvil: 'Blacksmith Anvil',
  workbench: 'Artisan Workbench',
  tanning: 'Tanning Rack',
  cooking: 'Cooking Hearth',
};

const LEGACY_ALIAS_ITEM_IDS = new Set([
  'leather_vambraces',
  'dragonhide_body',
  'dragonhide_chaps',
  'dragonhide_vambs',
  'dragonhide_cowl',
]);

export function findCraftRecipeForItem(
  itemId: string,
): { station: string; stationLabel: string; recipe: RecipeDef } | null {
  for (const [station, list] of Object.entries(RECIPES_DEF)) {
    for (const r of list) {
      if (r.out === itemId) {
        return {
          station,
          stationLabel: STATION_LABELS[station] || station,
          recipe: r,
        };
      }
    }
  }
  return null;
}

function toIngredientList(req: Record<string, number>): SkillUnlockIngredient[] {
  return Object.entries(req).map(([itemId, qty]) => ({ itemId, qty }));
}

function getSkillName(skillId: string): string {
  return SKILLS_DEF.find((s) => s.id === skillId)?.name || skillId;
}

const WOODCUTTING_NODES: { lvl: number; name: string; itemId: string; xp: number; tool: string; zone: string }[] = [
  { lvl: 1, name: 'Oak Tree', itemId: 'oak_logs', xp: 18, tool: 'Any Hatchet', zone: 'Haven Courtyard & Outskirts' },
  { lvl: 10, name: 'Silverleaf Tree', itemId: 'willow_logs', xp: 32, tool: 'Any Hatchet', zone: 'South Haven Pond' },
  { lvl: 20, name: 'Ash Tree', itemId: 'ash_logs', xp: 52, tool: 'Iron Hatchet+ recommended', zone: 'Westwood Roads' },
  { lvl: 30, name: 'Duskwood Tree', itemId: 'yew_logs', xp: 78, tool: 'Cobaltite Hatchet+ recommended', zone: 'Westwood Deep Glade' },
  { lvl: 40, name: 'Ironwood Tree', itemId: 'ironwood_logs', xp: 108, tool: 'Cobaltite Hatchet+ recommended', zone: 'Reedhaven Approaches' },
  { lvl: 50, name: 'Elderwood Tree', itemId: 'elder_logs', xp: 145, tool: 'Aetherite Hatchet recommended', zone: 'SW Elder Canopy' },
  { lvl: 60, name: 'Bloodwood Tree', itemId: 'bloodwood_logs', xp: 190, tool: 'Aetherite Hatchet recommended', zone: 'Abyssal Fen Fringe' },
  { lvl: 70, name: 'Obsidian Timber', itemId: 'obsidian_logs', xp: 245, tool: 'Aetherite Hatchet recommended', zone: 'Obsidian Caldera Edge' },
  { lvl: 80, name: 'Celestial Pine', itemId: 'celestial_logs', xp: 315, tool: 'Aetherite Hatchet recommended', zone: 'Celestial Peaks' },
  { lvl: 90, name: 'Aether Greatwood', itemId: 'aether_logs', xp: 395, tool: 'Aetherite Hatchet recommended', zone: 'Astral Rift Wilds' },
];

const MINING_NODES: { lvl: number; name: string; itemId: string; xp: number; tool: string; zone: string }[] = [
  { lvl: 1, name: 'Bronze Vein', itemId: 'copper_ore', xp: 18, tool: 'Any Pickaxe', zone: 'Haven Courtyard & East Hills' },
  { lvl: 10, name: 'Iron Vein', itemId: 'iron_ore', xp: 32, tool: 'Any Pickaxe', zone: 'West Haven Quarry' },
  { lvl: 20, name: 'Coal Seam', itemId: 'coal_ore', xp: 48, tool: 'Iron Pickaxe+ recommended', zone: 'Eastbridge Crags' },
  { lvl: 25, name: 'Gold Vein', itemId: 'gold_ore', xp: 62, tool: 'Iron Pickaxe+ recommended', zone: 'Eastbridge Ridge' },
  { lvl: 30, name: 'Cobaltite Vein', itemId: 'mithril_ore', xp: 78, tool: 'Cobaltite Pickaxe+ recommended', zone: 'Duskwatch Outpost' },
  { lvl: 40, name: 'Verdantite Vein', itemId: 'adamant_ore', xp: 108, tool: 'Cobaltite Pickaxe+ recommended', zone: 'Frostveil Cliffs' },
  { lvl: 50, name: 'Aetherite Vein', itemId: 'runite_ore', xp: 148, tool: 'Aetherite Pickaxe recommended', zone: 'Emberforge Ridge' },
  { lvl: 60, name: 'Orichalcum Vein', itemId: 'orichalcum_ore', xp: 195, tool: 'Aetherite Pickaxe recommended', zone: 'SE Volcanic Crags' },
  { lvl: 70, name: 'Dragonstone Vein', itemId: 'dragonstone_ore', xp: 250, tool: 'Aetherite Pickaxe recommended', zone: 'Obsidian Caldera' },
  { lvl: 80, name: 'Celestial Ore Vein', itemId: 'celestial_ore', xp: 320, tool: 'Aetherite Pickaxe recommended', zone: 'Celestial Peaks' },
  { lvl: 90, name: 'Aetherium Rift Vein', itemId: 'aetherium_ore', xp: 410, tool: 'Aetherite Pickaxe recommended', zone: 'Astral Rift' },
];

const FISHING_NODES: { lvl: number; name: string; itemId: string; xp: number; zone: string }[] = [
  { lvl: 1, name: 'Minnow Shoal', itemId: 'raw_shrimp', xp: 18, zone: 'Haven Courtyard Pond & Meadow' },
  { lvl: 15, name: 'Silverfin Rapids', itemId: 'raw_trout', xp: 42, zone: 'Eastbridge River' },
  { lvl: 30, name: 'Reef Crab Shoal', itemId: 'raw_lobster', xp: 74, zone: 'North River Bend' },
  { lvl: 50, name: 'Azure Marlin Deep', itemId: 'raw_swordfish', xp: 130, zone: 'Reedhaven Marsh Lagoon' },
  { lvl: 75, name: 'Astral Koi Vortex', itemId: 'raw_astral_koi', xp: 260, zone: 'Abyssal Fen Waters' },
];

const TRAPPING_NODES: { lvl: number; name: string; itemId: string; charmId: string; trapReq: string; xp: number; zone: string }[] = [
  { lvl: 1, name: 'Scarlet Swift Track', itemId: 'feather', charmId: 'crimson_charm', trapReq: 'bird_snare', xp: 24, zone: 'SW Haven Meadow' },
  { lvl: 18, name: 'Bog Salamander Burrow', itemId: 'reptile_hide', charmId: 'emerald_charm', trapReq: 'box_trap', xp: 52, zone: 'Southwatch Marsh' },
  { lvl: 35, name: 'Ruin Stalker Den', itemId: 'wyrm_hide', charmId: 'sapphire_charm', trapReq: 'box_trap', xp: 92, zone: 'Duskwatch Ruins' },
  { lvl: 55, name: 'Basalt Hound Track', itemId: 'draconic_scales', charmId: 'obsidian_charm', trapReq: 'box_trap', xp: 155, zone: 'Emberforge Badlands' },
  { lvl: 70, name: 'Crystal Drake Roost', itemId: 'drake_scales', charmId: 'prismatic_charm', trapReq: 'box_trap', xp: 225, zone: 'Bloodwood Reach' },
  { lvl: 80, name: 'Ancient Treant Grove', itemId: 'treant_bark', charmId: 'heartwood_charm', trapReq: 'box_trap', xp: 310, zone: 'Celestial Pine Frontier' },
  { lvl: 90, name: 'Astral Wyrm Nest', itemId: 'astral_wyrm_hide', charmId: 'astral_charm', trapReq: 'box_trap', xp: 420, zone: 'Aether Rift Frontier' },
];

export const DEVOTION_AURAS_DEF = [
  { k: 'steel', name: 'Ward of Steel', req: 1, desc: 'Blocks 70% incoming Melee damage', c: '#ef4444' },
  { k: 'valor', name: "Valor's Edge", req: 1, desc: '+15% Melee Accuracy & Power', c: '#f97316' },
  { k: 'hawkeye', name: 'Hawkeye Focus', req: 4, desc: '+15% Ranged Accuracy & Power', c: '#84cc16' },
  { k: 'arrows', name: 'Ward of Arrows', req: 5, desc: 'Blocks 70% incoming Ranged damage', c: '#22c55e' },
  { k: 'arcane', name: 'Arcane Surge', req: 8, desc: '+15% Sorcery Accuracy & Power', c: '#a855f7' },
  { k: 'wards', name: 'Ward of Wards', req: 10, desc: 'Blocks 70% incoming Sorcery damage', c: '#38bdf8' },
  { k: 'bulwark', name: 'Iron Bulwark', req: 12, desc: '+20% total Armor rating', c: '#94a3b8' },
];

const HEALTH_MILESTONES: { lvl: number; name: string; summary: string; detail: string; itemId?: string }[] = [
  { lvl: 10, name: 'Novice Vitality (100 Max HP)', summary: 'Starting Constitution baseline', detail: 'Every Health level grants +10 Max HP and improves food recovery efficiency.', itemId: 'shrimp' },
  { lvl: 20, name: 'Seasoned Resilience (200 Max HP)', summary: 'Ready for Duskwatch Outpost raids', detail: 'Roast Silverfin Trout (+14 HP) and Seared Beef sustain mid-tier skirmishes.', itemId: 'trout' },
  { lvl: 35, name: 'Hardened Vanguard (350 Max HP)', summary: 'Survives Frostveil Yeti & Golems', detail: 'Pair Steamed Reef Crab (+20 HP) with handcrafted gear armor resistance.', itemId: 'lobster' },
  { lvl: 50, name: 'Bastion Endurance (500 Max HP)', summary: 'Emberforge & Reedhaven survivability', detail: 'Grilled Azure Marlin (+28 HP) keeps tanks standing through heavy boss bursts.', itemId: 'swordfish' },
  { lvl: 75, name: 'Titan Constitution (750 Max HP)', summary: 'Outer Frontier boss threshold', detail: 'Astral Koi Fillet (+38 HP) provides premier burst healing in Lv.70–95 zones.', itemId: 'astral_koi' },
  { lvl: 95, name: 'Immortal Sovereign (950+ Max HP)', summary: 'Endgame Astral Rift readiness', detail: 'Maximum vitality to withstand Crimson Sovereign and Astral Rift Guardian phases.', itemId: 'regalia_of_eternal' },
];

const skillGuideCache = new Map<string, SkillUnlockEntry[]>();

/**
 * Builds the level-sorted unlock guide for each skill,
 * including exact crafting station, ingredients, tools, and cross-referenced
 * crafting recipes for combat gear.
 */
export function getSkillUnlockEntries(skillId: string): SkillUnlockEntry[] {
  const cached = skillGuideCache.get(skillId);
  if (cached) return cached;

  const entries: SkillUnlockEntry[] = [];

  if (skillId === 'inquisition') {
    entries.push(
      { id: 'inquisition:broker', skillId, level: 1, name: 'Haven Broker', category: 'Contracts', summary: 'Take contracts at the Haven Bounty Guild.' },
      { id: 'inquisition:ward', skillId, level: 1, name: 'Weapon Ward', category: 'Contracts', summary: 'A matching contract binds your equipped weapon against infected creatures.' },
      { id: 'inquisition:marks', skillId, level: 1, name: 'Broker Marks', category: 'Rewards', summary: 'Complete contracts to earn untradable Broker Marks.' },
      { id: 'inquisition:tar', skillId, level: 1, name: 'Black Tar', category: 'Rewards', summary: 'Infected creatures drop Black Tar while on task.' },
    );
    for (const item of INQUISITION_SHOP_GEAR) {
      for (const trimmed of [false, true]) {
        const itemId = `${item.id}${trimmed ? '_trimmed' : ''}`;
        const def = ITEMS_DEF[itemId];
        const craftInfo = trimmed ? findCraftRecipeForItem(itemId) : null;
        entries.push({
          id: `inquisition:equip:${itemId}`, skillId, level: item.level, name: def.name,
          category: trimmed ? 'Black Titanium Gear' : 'Broker Gear',
          summary: trimmed ? `Anvil · Smithing Lv.${item.level} · 3 Black Titanium` : `Broker Shop · ${item.price} Marks`,
          itemId,
          otherReqs: [`Hero equip: ${def.style ? getSkillName(def.style) : 'Defence'} Lv.${def.reqLvl}`],
          ...(craftInfo ? { craftHint: {
            stationLabel: craftInfo.stationLabel, craftSkillId: craftInfo.recipe.skill,
            craftSkillName: getSkillName(craftInfo.recipe.skill), craftLvl: craftInfo.recipe.lvl,
            xp: craftInfo.recipe.xp, ingredients: toIngredientList(craftInfo.recipe.req),
          } } : {}),
        });
      }
    }
    for (const item of INQUISITION_SHOP_UNIQUES) {
      const def = ITEMS_DEF[item.id];
      entries.push({
        id: `inquisition:equip:${item.id}`, skillId, level: item.level, name: def.name,
        category: 'Milestone Uniques', summary: `Broker Shop · ${item.price} Marks · ${item.passive}`,
        itemId: item.id, otherReqs: [`Hero equip: ${def.style ? getSkillName(def.style) : 'Defence'} Lv.${def.reqLvl}`],
      });
    }
    for (const upgrade of INQUISITION_UPGRADES) {
      entries.push({
        id: `inquisition:upgrade:${upgrade.id}`, skillId, level: upgrade.level, name: upgrade.name,
        category: 'Upgrades', summary: `Broker Shop · ${upgrade.price} Marks`, detailText: upgrade.description,
      });
    }
  } else if (skillId === 'smithing' || skillId === 'crafting' || skillId === 'cooking' || skillId === 'taming') {
    for (const [station, recipes] of Object.entries(RECIPES_DEF)) {
      const stationLabel = STATION_LABELS[station] || station;
      for (const r of recipes) {
        if (r.skill !== skillId) continue;
        const outDef = ITEMS_DEF[r.out];
        if (!outDef) continue;

        let category = stationLabel;
        if (skillId === 'smithing') {
          if (station === 'furnace') category = 'Smelting';
          else if (outDef.cat === 'tool') category = 'Tools';
          else if (outDef.slot === 'mainhand') category = 'Weapons';
          else if (outDef.slot) category = 'Armor';
          else category = 'Components';
        } else if (skillId === 'crafting') {
          if (station === 'tanning') category = 'Tanning';
          else if (station === 'furnace') category = 'Jewelry';
          else if (outDef.style === 'ranged' || outDef.shape === 'bow' || outDef.shape === 'arrows' || outDef.shape === 'shafts') category = 'Woodcraft & Bows';
          else if (outDef.style === 'sorcery' || outDef.shape === 'staff' || outDef.shape === 'tome' || outDef.name.includes('Robe') || outDef.name.includes('Hat') || outDef.name.includes('Skirt')) category = 'Arcane & Robes';
          else if (outDef.slot) category = 'Hide & Garments';
          else category = 'Gems & Utility';
        } else if (skillId === 'cooking') {
          category = 'Cooking';
        } else if (skillId === 'taming') {
          category = 'Binding Pouches';
        }

        const otherReqs: string[] = [`Station: ${stationLabel}`];
        if (r.cost) otherReqs.push(`Fee: ${r.cost} Crystal Coins`);
        if (outDef.reqLvl && outDef.reqLvl > 1) {
          const eq = checkEquipRequirement(outDef, {});
          if (eq.skillName) otherReqs.push(`Equip Req: ${eq.skillName} Lv.${outDef.reqLvl}`);
        }
        if (outDef.petId && PETS_DEF[outDef.petId]) {
          const pDef = PETS_DEF[outDef.petId];
          otherReqs.push(`Summons: ${pDef.name} (${pDef.perk})`);
        }

        entries.push({
          id: `${skillId}:${station}:${r.out}`,
          skillId,
          level: r.lvl,
          name: r.qty > 1 ? `${outDef.name} ×${r.qty}` : outDef.name,
          category,
          summary: `${stationLabel} · +${r.xp} XP${r.cost ? ` · ${r.cost} CC` : ''}`,
          itemId: r.out,
          petId: outDef.petId,
          station,
          stationLabel,
          xp: r.xp,
          qty: r.qty,
          goldCost: r.cost,
          ingredients: toIngredientList(r.req),
          otherReqs,
        });
      }
    }

    if (skillId === 'taming') {
      entries.push({
        id: 'taming:daycare',
        skillId: 'taming',
        level: 1,
        name: 'Pet Daycare & Star Upgrades',
        category: 'Sanctuary',
        summary: 'Haven Pet Sanctuary · Passive Familiar XP',
        petId: 'scarlet_swift',
        otherReqs: ['Station: Pet Sanctuary Daycare in Haven Capital'],
        detailText: 'Deposit familiars in the Haven Daycare Pen to earn passive XP and fuse duplicate pouches into higher-star familiars.',
      });
      entries.push({
        id: 'taming:mini_sovereign',
        skillId: 'taming',
        level: 85,
        name: 'Mini Crimson Sovereign',
        category: 'Raid Familiar',
        summary: 'Rare Raid Drop · +15% All Damage & Drop Luck',
        petId: 'mini_sovereign',
        otherReqs: ['Dropped by Crimson Sovereign (Obsidian Caldera Lv.85+)'],
        detailText: 'Ultimate raid familiar with Sovereign Wrath tri-elemental blast + 12 Spirit restore.',
      });
    }
  } else if (skillId === 'melee' || skillId === 'ranged' || skillId === 'sorcery' || skillId === 'defence') {
    for (const [itemId, def] of Object.entries(ITEMS_DEF)) {
      if (LEGACY_ALIAS_ITEM_IDS.has(itemId)) continue;
      if (def.cat !== 'equip' || !def.slot) continue;
      const itemSkill = def.style ? def.style : 'defence';
      if (itemSkill !== skillId) continue;

      const craftInfo = findCraftRecipeForItem(itemId);
      const lvl = def.reqLvl || 1;
      const category = def.uniqueTier
        ? 'Milestone Uniques'
        : def.slot === 'mainhand'
          ? 'Weapons'
          : def.slot === 'offhand'
            ? 'Offhand & Ammo'
            : 'Armor';

      const statsParts: string[] = [];
      if (def.acc) statsParts.push(`Acc +${def.acc}`);
      if (def.pwr) statsParts.push(`Pwr +${def.pwr}`);
      if (def.arm) statsParts.push(`Arm +${def.arm}`);

      const otherReqs: string[] = [`Equip Slot: ${def.slot.toUpperCase()}`];
      if (craftInfo) {
        otherReqs.push(`Craftable at ${craftInfo.stationLabel} (${getSkillName(craftInfo.recipe.skill)} Lv.${craftInfo.recipe.lvl})`);
      } else {
        otherReqs.push('Obtained from Monster Drops, Bosses, or Shops');
      }

      entries.push({
        id: `${skillId}:equip:${itemId}`,
        skillId,
        level: lvl,
        name: def.name,
        category,
        summary: statsParts.join(' · ') || `Tier ${def.tier || 1} Gear`,
        itemId,
        otherReqs,
        craftHint: craftInfo
          ? {
              stationLabel: craftInfo.stationLabel,
              craftSkillId: craftInfo.recipe.skill,
              craftSkillName: getSkillName(craftInfo.recipe.skill),
              craftLvl: craftInfo.recipe.lvl,
              xp: craftInfo.recipe.xp,
              goldCost: craftInfo.recipe.cost,
              ingredients: toIngredientList(craftInfo.recipe.req),
            }
          : undefined,
      });
    }
  } else if (skillId === 'woodcutting') {
    for (const n of WOODCUTTING_NODES) {
      entries.push({
        id: `woodcutting:${n.itemId}`,
        skillId,
        level: n.lvl,
        name: n.name,
        category: 'Trees',
        summary: `+${n.xp} XP · ${n.zone}`,
        itemId: n.itemId,
        xp: n.xp,
        otherReqs: [`Tool: ${n.tool}`, `Found in: ${n.zone}`],
        detailText: 'Trees yield multiple logs before falling. Higher Woodcutting levels and stronger hatchets chop significantly faster.',
      });
    }
  } else if (skillId === 'mining') {
    for (const n of MINING_NODES) {
      entries.push({
        id: `mining:${n.itemId}`,
        skillId,
        level: n.lvl,
        name: n.name,
        category: 'Ore Veins',
        summary: `+${n.xp} XP · ${n.zone}`,
        itemId: n.itemId,
        xp: n.xp,
        otherReqs: [`Tool: ${n.tool}`, `Found in: ${n.zone}`],
        detailText: 'Ore veins yield multiple ores before depleting. Higher Mining levels and upgraded pickaxes mine faster.',
      });
    }
  } else if (skillId === 'fishing') {
    for (const n of FISHING_NODES) {
      entries.push({
        id: `fishing:${n.itemId}`,
        skillId,
        level: n.lvl,
        name: n.name,
        category: 'Fishing Spots',
        summary: `+${n.xp} XP · ${n.zone}`,
        itemId: n.itemId,
        xp: n.xp,
        otherReqs: ['Tool: Fishing Rod (sold at General Store)', `Found in: ${n.zone}`],
        detailText: 'Cast at shimmering shoals along ponds, rivers, and lagoons to catch raw fish for Cooking.',
      });
    }
  } else if (skillId === 'trapping') {
    for (const n of TRAPPING_NODES) {
      const toolDef = ITEMS_DEF[n.trapReq];
      const charmDef = ITEMS_DEF[n.charmId];
      entries.push({
        id: `trapping:${n.itemId}:${n.lvl}`,
        skillId,
        level: n.lvl,
        name: n.name,
        category: 'Hunting Grounds',
        summary: `+${n.xp} XP · ${n.zone}`,
        itemId: n.itemId,
        xp: n.xp,
        ingredients: [{ itemId: n.trapReq, qty: 1 }],
        otherReqs: [
          `Required Tool: ${toolDef?.name || n.trapReq}`,
          `Bonus Charm Drop: ${charmDef?.name || n.charmId}`,
          `Found in: ${n.zone}`,
        ],
        detailText: 'Set traps at wildlife tracks to harvest hides, feathers, and Taming charms.',
      });
    }
  } else if (skillId === 'devotion') {
    for (const a of DEVOTION_AURAS_DEF) {
      entries.push({
        id: `devotion:aura:${a.k}`,
        skillId,
        level: a.req,
        name: a.name,
        category: 'Devotion Auras',
        summary: a.desc,
        auraColor: a.c,
        otherReqs: ['Activate in the Devotion tab (consumes Spirit Points)', 'Recharge Spirit at any Shrine of Devotion or with Spirit Potions'],
        detailText: a.desc,
      });
    }
    const boneOffers: { id: string; lvl: number; xp: number; note: string }[] = [
      { id: 'bones', lvl: 1, xp: 16, note: 'Bury from Bag (+16 XP) or offer at Shrine (+32 XP)' },
      { id: 'big_bones', lvl: 15, xp: 48, note: 'Bury from Bag (+48 XP) or offer at Shrine (+96 XP)' },
      { id: 'dragon_bones', lvl: 45, xp: 130, note: 'Bury from Bag (+130 XP) or offer at Shrine (+260 XP)' },
    ];
    for (const b of boneOffers) {
      const def = ITEMS_DEF[b.id];
      entries.push({
        id: `devotion:bone:${b.id}`,
        skillId,
        level: b.lvl,
        name: def?.name || b.id,
        category: 'Shrine Offerings',
        summary: `+${b.xp} XP (+${b.xp * 2} XP at Shrine)`,
        itemId: b.id,
        xp: b.xp,
        otherReqs: [b.note],
        detailText: 'Offer bones at the Shrine of Devotion in Haven Capital for double Devotion XP.',
      });
    }
  } else if (skillId === 'health') {
    for (const m of HEALTH_MILESTONES) {
      entries.push({
        id: `health:ms:${m.lvl}`,
        skillId,
        level: m.lvl,
        name: m.name,
        category: 'Vitality Milestones',
        summary: m.summary,
        itemId: m.itemId,
        otherReqs: ['Trained automatically through all combat encounters'],
        detailText: m.detail,
      });
    }
  }

  entries.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  skillGuideCache.set(skillId, entries);
  return entries;
}

const bankSkillItemCache = new Map<string, { items: Set<string>; levels: Map<string, number> }>();
let bankItemLevels: Map<string, number> | undefined;

function getBankSkillItems(skillId: string): { items: Set<string>; levels: Map<string, number> } {
  const cached = bankSkillItemCache.get(skillId);
  if (cached) return cached;

  const items = new Set<string>();
  const levels = new Map<string, number>();
  for (const entry of getSkillUnlockEntries(skillId)) {
    if (entry.itemId) {
      items.add(entry.itemId);
      levels.set(entry.itemId, Math.min(levels.get(entry.itemId) ?? entry.level, entry.level));
    }
    for (const ingredient of entry.ingredients || []) items.add(ingredient.itemId);
  }
  for (const [id, def] of Object.entries(ITEMS_DEF)) {
    if (
      (skillId === 'woodcutting' && (def.cat === 'logs' || (def.cat === 'tool' && def.shape === 'axe'))) ||
      (skillId === 'mining' && (def.cat === 'ore' || (def.cat === 'tool' && def.shape === 'pick'))) ||
      (skillId === 'fishing' && id === 'fishing_rod') ||
      (skillId === 'cooking' && id === 'burnt_food') ||
      (skillId === 'trapping' && (def.cat === 'charm' || id === 'bird_snare' || id === 'box_trap')) ||
      (skillId === 'taming' && (def.cat === 'charm' || def.cat === 'pouch')) ||
      (skillId === 'crafting' && (id === 'chisel' || id === 'needle_thread' || id === 'carving_knife')) ||
      (skillId === 'devotion' && def.cat === 'potion') ||
      (skillId === 'health' && def.cat === 'food')
    ) items.add(id);
  }
  const result = { items, levels };
  bankSkillItemCache.set(skillId, result);
  return result;
}

const BANK_ITEM_TYPE_NAMES: Record<string, string> = {
  bow: 'Bows', arrows: 'Arrows', greatsword: 'Greatswords', scimitar: 'Scimitars',
  staff: 'Staves', tome: 'Spellbooks', shield: 'Shields', helm: 'Helmets',
  chest: 'Chest Armor', legs: 'Leg Armor', gloves: 'Gloves', boots: 'Boots',
  cloak: 'Cloaks', ring: 'Rings', amulet: 'Amulets', pick: 'Pickaxes',
  axe: 'Hatchets', rod: 'Fishing Rods', snare: 'Snares', boxtrap: 'Box Traps',
  chisel: 'Chisels', needle: 'Needles', knife: 'Knives', shard: 'Shards and Cores',
  feather: 'Feathers', shafts: 'Arrow Shafts', arrowheads: 'Arrowheads',
  uncutgem: 'Uncut Gems', gem: 'Cut Gems',
};

const BANK_ITEM_CATEGORY_NAMES: Record<string, string> = {
  ore: 'Ores', bar: 'Ingots', logs: 'Logs', hide: 'Hides', leather: 'Leather',
  rawfood: 'Raw Food', food: 'Cooked Food', bones: 'Bones', charm: 'Charms',
  pouch: 'Pouches', potion: 'Potions', junk: 'Junk', teleport: 'Teleport Items',
  cosmetic: 'Cosmetics', currency: 'Currency',
};

export function getBankItemType(itemId: string): string {
  const def = ITEMS_DEF[itemId];
  if (!def) return 'Other';
  if (def.cat === 'equip' || def.cat === 'tool' || def.cat === 'material' || def.cat === 'gem') {
    return BANK_ITEM_TYPE_NAMES[def.shape] || def.name;
  }
  return BANK_ITEM_CATEGORY_NAMES[def.cat] || def.cat;
}

function getBankItemLevel(itemId: string, skillId?: string): number {
  const def = ITEMS_DEF[itemId];
  if (def.tier !== undefined) return def.tier;
  if (def.reqLvl !== undefined) return def.reqLvl;
  const skillLevel = skillId ? getBankSkillItems(skillId).levels.get(itemId) : undefined;
  if (skillLevel !== undefined) return skillLevel;
  if (!bankItemLevels) {
    bankItemLevels = new Map();
    for (const skill of SKILLS_DEF) {
      for (const [id, level] of getBankSkillItems(skill.id).levels) {
        bankItemLevels.set(id, Math.min(bankItemLevels.get(id) ?? level, level));
      }
    }
  }
  return bankItemLevels.get(itemId) ?? 0;
}

export function getBankTabSlots(
  bank: readonly (InventorySlot | null)[],
  tab: string,
): { slot: InventorySlot | null; index: number }[] {
  const slots = bank.map((slot, index) => ({ slot, index }));
  if (tab === 'all') return slots;

  const [kind, id] = tab.split(':');
  let visibleSlots: { slot: InventorySlot | null; index: number }[];
  if (kind === 'class' && SQUAD_CLASSES[id]) {
    const cls = SQUAD_CLASSES[id];
    const member = { name: cls.label, cls: id, lockedSkill: cls.lockedSkill };
    const skills = {
      [cls.lockedSkill]: { xp: 0, lvl: MAX_SKILL_LEVEL },
      inquisition: { xp: 0, lvl: MAX_SKILL_LEVEL },
    };
    visibleSlots = slots.filter(({ slot }) => slot && checkCompanionEquipRequirement(ITEMS_DEF[slot.id], member, skills).canEquip);
  } else if (kind === 'skill' && SKILLS_DEF.some((skill) => skill.id === id)) {
    const { items } = getBankSkillItems(id);
    visibleSlots = slots.filter(({ slot }) => slot && items.has(slot.id));
  } else return [];

  return visibleSlots.sort((a, b) => {
    const aId = a.slot!.id;
    const bId = b.slot!.id;
    const aDef = ITEMS_DEF[aId];
    const bDef = ITEMS_DEF[bId];
    return getBankItemType(aId).localeCompare(getBankItemType(bId)) ||
      getBankItemLevel(aId, kind === 'skill' ? id : undefined) - getBankItemLevel(bId, kind === 'skill' ? id : undefined) ||
      (aDef.reqLvl || 0) - (bDef.reqLvl || 0) ||
      aDef.name.localeCompare(bDef.name) || a.index - b.index;
  });
}

// =============================================================================
// FTUE STARTER TUTORIAL & CLASSIC LEVEL-UP BANNER HELPERS
// =============================================================================

export interface TutorialStepDef {
  id: string;
  title: string;
  instruction: string;
  hint: string;
  pointerTargetSelector: string | null;
  pointerLabel: string;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'movement_camera',
    title: '1. Movement & Camera',
    instruction: 'Walk around Haven Square (WASD or click ground) and test Camera Zoom (+ / - or scroll wheel).',
    hint: 'Need: Move across the square + adjust camera zoom.',
    pointerTargetSelector: '#btn-zoom-in',
    pointerLabel: 'Camera Zoom',
  },
  {
    id: 'forge_hatchet',
    title: '2. Mine Bronze Ore & Forge a Hatchet',
    instruction: 'You need a Hatchet before chopping trees! Mine Bronze Ore west of the Square, smelt a Bronze Ingot at the Furnace, then forge a Bronze Hatchet at the Anvil.',
    hint: 'Step A: Mine Bronze Ore -> Step B: Smelt Bronze Ingot -> Step C: Smith Bronze Hatchet.',
    pointerTargetSelector: 'button[data-tab="inventory"]',
    pointerLabel: 'Bag (Pickaxe)',
  },
  {
    id: 'chop_tree',
    title: '3. Chop Timber for Firewood',
    instruction: 'With your freshly forged Bronze Hatchet in your Bag, click the Courtyard Oak Tree to harvest Oak Logs.',
    hint: 'Watch the circular radial timer overhead while chopping.',
    pointerTargetSelector: 'button[data-tab="skills"]',
    pointerLabel: 'Skills Panel',
  },
  {
    id: 'catch_fish',
    title: '4. Catch Fresh Fish',
    instruction: 'Before cooking, catch raw food! Click the Minnow Pond in the side training courtyard to catch a Raw River Minnow.',
    hint: 'Your Fishing Rod is ready in your Bag — click the sparkling Minnow Shoal.',
    pointerTargetSelector: 'button[data-tab="inventory"]',
    pointerLabel: 'Bag (Rod)',
  },
  {
    id: 'fire_and_cook',
    title: '5. Kindle a Fire & Cook',
    instruction: 'Open your Bag and click Oak Logs to kindle a Crackling Campfire, then click the Campfire to cook your Raw River Minnow.',
    hint: 'First click Oak Logs in your Bag to light a Campfire.',
    pointerTargetSelector: 'button[data-tab="inventory"]',
    pointerLabel: 'Open Bag',
  },
  {
    id: 'gear_check',
    title: '6. Inspect Gear & Skills',
    instruction: 'Open the Gear tab to see Handcrafted Mastery (+10% per crafted piece, +20% for a full 10/10 crafted set), then open the Skills tab.',
    hint: 'Click the Gear tab first, then click the Skills tab.',
    pointerTargetSelector: 'button[data-tab="equipment"]',
    pointerLabel: 'Gear',
  },
  {
    id: 'combat_basics',
    title: '7. Combat & Special Attack',
    instruction: 'Click the Combat Training Dummy SW of the Waypoint to engage auto-attack, then fire a Special Attack (Spacebar or Combat tab).',
    hint: 'Reach Combat Lv.10 later to recruit Sir Kaelen (Vanguard) & unlock Tactical Gambits!',
    pointerTargetSelector: 'button[data-tab="combat"]',
    pointerLabel: 'Combat & Spec',
  },
  {
    id: 'inquisition_intro',
    title: '8. Your First Inquisition Contract',
    instruction: 'Meet Broker Vesper in the Bounty Guild northeast of Haven Square. Accept a contract, defeat its targets, and return to claim your reward.',
    hint: 'Speak to Vesper inside the Bounty Guild, beside the contract board.',
    pointerTargetSelector: null,
    pointerLabel: '',
  },
];

export function recordInquisitionTutorialEvent(
  tutorial: TutorialState,
  event: 'meet_inquisition_broker' | 'claim_inquisition_contract',
): boolean {
  if (!tutorial.active || tutorial.completed || tutorial.dismissed) return false;
  if (event === 'meet_inquisition_broker') tutorial.subFlags.metInquisitionBroker = true;
  else tutorial.subFlags.claimedInquisitionContract = true;
  return Boolean(tutorial.subFlags.metInquisitionBroker && tutorial.subFlags.claimedInquisitionContract);
}

export function createDefaultTutorialState(): TutorialState {
  return {
    active: true,
    completed: false,
    dismissed: false,
    stepIndex: 0,
    subFlags: {},
  };
}

export function getTutorialPointerTarget(
  step: TutorialStepDef | undefined,
  subFlags: TutorialState['subFlags'] | undefined,
  hasArmSpecBtn = false,
): { selector: string; label: string } | null {
  if (!step) return null;
  const flags = subFlags || {};
  if (step.id === 'gear_check') {
    if (!flags.checkedGear) {
      return { selector: 'button[data-tab="equipment"]', label: 'Gear' };
    }
    if (!flags.checkedSkills) {
      return { selector: 'button[data-tab="skills"]', label: 'Skills' };
    }
  }
  if (step.id === 'combat_basics' && hasArmSpecBtn) {
    return { selector: '#btn-arm-spec', label: 'Special Attack' };
  }
  if (!step.pointerTargetSelector) return null;
  return { selector: step.pointerTargetSelector, label: step.pointerLabel };
}

export function computeCenteredPointerLayout(
  rect: { left: number; top: number; bottom: number; width: number; height: number },
  viewportWidth: number,
  labelWidth = 72,
  edgePad = 8,
): { arrowX: number; labelOffsetX: number; below: boolean; topY: number } {
  const arrowX = Math.round(rect.left + rect.width / 2);
  const halfLabel = Math.ceil(Math.max(24, labelWidth) / 2);
  const minCenter = edgePad + halfLabel;
  const maxCenter = Math.max(minCenter, viewportWidth - edgePad - halfLabel);
  const clampedLabelCenter = Math.max(minCenter, Math.min(maxCenter, arrowX));
  const labelOffsetX = Math.round(clampedLabelCenter - arrowX);
  const below = rect.top < 54;
  const topY = below ? Math.round(rect.bottom + 5) : Math.round(rect.top - 4);
  return { arrowX, labelOffsetX, below, topY };
}

export type LevelUpMilestoneTier = 'standard' | 'milestone' | 'grand';

export function getLevelUpMilestoneTier(newLevel: number): LevelUpMilestoneTier {
  if (newLevel >= 50 && (newLevel % 25 === 0 || newLevel >= 99)) return 'grand';
  if (newLevel % 10 === 0 || newLevel === 5) return 'milestone';
  return 'standard';
}

export function getLevelUpUnlocksSummary(skillId: string, newLevel: number): string {
  const entries = getSkillUnlockEntries(skillId);
  const exact = entries.filter((e) => e.level === newLevel);
  if (exact.length > 0) {
    const names = exact.slice(0, 3).map((e) => e.name);
    const extra = exact.length > 3 ? ` +${exact.length - 3} more` : '';
    return `Unlocked: ${names.join(', ')}${extra}`;
  }
  const next = entries.find((e) => e.level > newLevel);
  if (next) {
    return `Next milestone at Lv.${next.level}: ${next.name}`;
  }
  return 'Mastery increased — click this skill in your Skills tab to inspect all unlocks.';
}

// === TIERED SKILLING RESOURCE RESPAWN TIMERS (10s base + 5s per tier above) ===
const RESOURCE_TIER_ORDER: Record<'tree' | 'rock' | 'fish' | 'trap', string[]> = {
  tree: [
    'oak_logs',       // Tier 0 -> 10s
    'willow_logs',    // Tier 1 -> 15s
    'ash_logs',       // Tier 2 -> 20s
    'yew_logs',       // Tier 3 -> 25s
    'ironwood_logs',  // Tier 4 -> 30s
    'elder_logs',     // Tier 5 -> 35s
    'bloodwood_logs', // Tier 6 -> 40s
    'obsidian_logs',  // Tier 7 -> 45s
    'celestial_logs', // Tier 8 -> 50s
    'aether_logs',    // Tier 9 -> 55s
  ],
  rock: [
    'copper_ore',      // Tier 0 (Bronze Ore) -> 10s
    'iron_ore',        // Tier 1 -> 15s
    'coal_ore',        // Tier 2 -> 20s
    'gold_ore',        // Tier 3 -> 25s
    'mithril_ore',     // Tier 4 (Cobaltite) -> 30s
    'adamant_ore',     // Tier 5 (Verdantite) -> 35s
    'runite_ore',      // Tier 6 (Aetherite) -> 40s
    'orichalcum_ore',  // Tier 7 -> 45s
    'dragonstone_ore', // Tier 8 -> 50s
    'celestial_ore',   // Tier 9 -> 55s
    'aetherium_ore',   // Tier 10 -> 60s
  ],
  fish: [
    'raw_shrimp',     // Tier 0 (River Minnow) -> 10s
    'raw_trout',      // Tier 1 (Silverfin) -> 15s
    'raw_lobster',    // Tier 2 (Reef Crab) -> 20s
    'raw_swordfish',  // Tier 3 (Azure Marlin) -> 25s
    'raw_astral_koi', // Tier 4 (Astral Koi) -> 30s
  ],
  trap: [
    'feather',         // Tier 0 -> 10s
    'reptile_hide',    // Tier 1 -> 15s
    'wyrm_hide',       // Tier 2 -> 20s
    'draconic_scales', // Tier 3 -> 25s
    'drake_scales',    // Tier 4 -> 30s
    'treant_bark',     // Tier 5 -> 35s
    'astral_wyrm_hide', // Tier 6 -> 40s
  ],
};

export function getResourceRespawnSeconds(
  type: 'tree' | 'rock' | 'fish' | 'trap',
  resId?: string,
  reqLvl = 1,
): number {
  const order = RESOURCE_TIER_ORDER[type];
  if (order && resId) {
    const idx = order.indexOf(resId);
    if (idx >= 0) return 10 + idx * 5;
  }
  const fallbackTier = Math.max(0, Math.floor((Math.max(1, reqLvl) - 1) / 10));
  return 10 + fallbackTier * 5;
}

// === GROUND LOOT VALUE & RARE TABLE TIER CLASSIFICATION ===
export type GroundLootTier = 'normal' | 'valuable' | 'rare';

export const VALUABLE_DROP_GOLD_THRESHOLD = 250;
export const RARE_DROP_GOLD_THRESHOLD = 1000;

export interface GroundLootClassification {
  tier: GroundLootTier;
  totalValue: number;
  label: string;
  glowColor: string;
  beamColor: string;
  accentColor: string;
}

export function classifyGroundLootTier(
  itemId: string,
  qty = 1,
  fromRareTable = false,
): GroundLootClassification {
  const it = ITEMS_DEF[itemId];
  const safeQty = Math.max(1, Math.floor(qty || 1));
  const unitVal = itemId === 'coins' ? 1 : it?.value || 0;
  const totalValue = unitVal * safeQty;
  const isRareItem =
    fromRareTable ||
    Boolean(it?.rare) ||
    it?.cat === 'cosmetic' ||
    Boolean(it?.uniqueTier) ||
    totalValue >= RARE_DROP_GOLD_THRESHOLD;

  if (isRareItem) {
    return {
      tier: 'rare',
      totalValue,
      label: fromRareTable ? 'RARE TABLE DROP!' : 'RARE DROP!',
      glowColor: '#c084fc',
      beamColor: '#facc15',
      accentColor: '#e879f9',
    };
  }
  if (totalValue >= VALUABLE_DROP_GOLD_THRESHOLD) {
    return {
      tier: 'valuable',
      totalValue,
      label: 'VALUABLE DROP!',
      glowColor: '#f59e0b',
      beamColor: '#fde047',
      accentColor: '#fbbf24',
    };
  }
  return {
    tier: 'normal',
    totalValue,
    label: '',
    glowColor: it?.color || '#eab308',
    beamColor: '',
    accentColor: '#e2e8f0',
  };
}







