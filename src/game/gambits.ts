import type { CombatStyle } from './types';

export type GambitCategory = 'ally' | 'foe' | 'self';
export type GambitTier = 'Starter' | 'Tactical' | 'Advanced' | 'Master';

export interface GambitConditionDef {
  id: string;
  category: GambitCategory;
  label: string;
  desc: string;
  price: number;
  tier: GambitTier;
  starter?: boolean;
}

export interface GambitActionDef {
  id: string;
  label: string;
  scope: GambitCategory;
  cooldownTicks: number;
  desc: string;
  heroOnly?: boolean;
  /** Optional buff applied to target or enemy */
  buffKey?: 'protect' | 'haste' | 'bravery' | 'regen' | 'armor_break';
}

export interface GambitSlot {
  id: string;
  enabled: boolean;
  conditionId: string;
  actionId: string;
}

export interface UnitBuffState {
  protectTicks: number;
  hasteTicks: number;
  braveryTicks: number;
  regenTicks: number;
}

export interface GambitAllySnapshot {
  uid: string;
  name: string;
  isLeader: boolean;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  buffs: UnitBuffState;
  inCombat: boolean;
}

export interface GambitFoeSnapshot {
  uid: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  armor: number;
  style: CombatStyle;
  isBoss: boolean;
  isMiniBoss: boolean;
  targetUid: string | null;
  distance: number;
  armorBreakTicks: number;
  stolen: boolean;
  x: number;
  y: number;
}

export interface GambitEvalContext {
  actorUid: string;
  actorIsLeader: boolean;
  actorHp: number;
  actorMaxHp: number;
  actorSp?: number;
  actorMaxSp?: number;
  actorSpec?: number;
  actorBuffs: UnitBuffState;
  hasFood?: boolean;
  hasSpiritPotion?: boolean;
  leaderTargetUid: string | null;
  allies: GambitAllySnapshot[];
  foes: GambitFoeSnapshot[];
  actionCooldowns: Record<string, number>;
  gambits: GambitSlot[];
}

export interface GambitDecision {
  slotIndex: number;
  conditionId: string;
  actionId: string;
  targetType: 'ally' | 'foe' | 'self';
  targetUid: string;
  label: string;
}

export function createEmptyBuffs(): UnitBuffState {
  return { protectTicks: 0, hasteTicks: 0, braveryTicks: 0, regenTicks: 0 };
}

/**
 * Full Final Fantasy XII: The Zodiac Age Gambit Condition Catalog.
 * Starter basics are free (unlocked at game start); advanced & master tactical
 * conditions are sold at the Gambit Guildhall for hefty Crystal Coin prices.
 */
export const GAMBIT_CONDITIONS: GambitConditionDef[] = [
  // ===================== ALLY GAMBITS =====================
  { id: 'ally_any', category: 'ally', label: 'Ally: any', desc: 'Targets any living ally (prioritizes lowest HP ratio).', price: 0, tier: 'Starter', starter: true },
  { id: 'ally_leader', category: 'ally', label: 'Ally: party leader', desc: 'Targets the Hero (party leader) if alive.', price: 0, tier: 'Starter', starter: true },
  { id: 'ally_hp_lt_90', category: 'ally', label: 'Ally: HP < 90%', desc: 'Targets the most injured living ally under 90% HP.', price: 200, tier: 'Starter' },
  { id: 'ally_hp_lt_80', category: 'ally', label: 'Ally: HP < 80%', desc: 'Targets the most injured living ally under 80% HP.', price: 320, tier: 'Starter' },
  { id: 'ally_hp_lt_70', category: 'ally', label: 'Ally: HP < 70%', desc: 'Targets the most injured living ally under 70% HP.', price: 480, tier: 'Starter' },
  { id: 'ally_hp_lt_60', category: 'ally', label: 'Ally: HP < 60%', desc: 'Targets the most injured living ally under 60% HP.', price: 750, tier: 'Tactical' },
  { id: 'ally_hp_lt_50', category: 'ally', label: 'Ally: HP < 50%', desc: 'Targets the most injured living ally under 50% HP.', price: 0, tier: 'Starter', starter: true },
  { id: 'ally_hp_lt_40', category: 'ally', label: 'Ally: HP < 40%', desc: 'Targets the most injured living ally under 40% HP.', price: 950, tier: 'Tactical' },
  { id: 'ally_hp_lt_30', category: 'ally', label: 'Ally: HP < 30%', desc: 'Targets the most injured living ally under 30% HP.', price: 1400, tier: 'Tactical' },
  { id: 'ally_hp_lt_20', category: 'ally', label: 'Ally: HP < 20%', desc: 'Targets an ally in grave danger (<20% HP).', price: 2100, tier: 'Tactical' },
  { id: 'ally_hp_lt_10', category: 'ally', label: 'Ally: HP < 10%', desc: 'Last-second triage for an ally under 10% HP.', price: 2800, tier: 'Advanced' },
  { id: 'ally_hp_critical', category: 'ally', label: 'Ally: HP Critical', desc: 'Targets any living ally in Critical HP (<= 25%).', price: 1850, tier: 'Tactical' },
  { id: 'ally_lowest_hp', category: 'ally', label: 'Ally: lowest HP', desc: 'Targets the living ally with the lowest current HP.', price: 1200, tier: 'Tactical' },
  { id: 'ally_highest_hp', category: 'ally', label: 'Ally: highest HP', desc: 'Targets the living ally with the highest current HP.', price: 900, tier: 'Tactical' },
  { id: 'ally_lowest_max_hp', category: 'ally', label: 'Ally: lowest max HP', desc: 'Targets the living ally with the smallest max HP pool.', price: 1100, tier: 'Tactical' },
  { id: 'ally_highest_max_hp', category: 'ally', label: 'Ally: highest max HP', desc: 'Targets the living ally with the largest max HP pool.', price: 1100, tier: 'Tactical' },
  { id: 'ally_lowest_def', category: 'ally', label: 'Ally: lowest defense', desc: 'Targets the squishiest ally (lowest Armor) — ideal for Protect.', price: 3200, tier: 'Advanced' },
  { id: 'ally_highest_def', category: 'ally', label: 'Ally: highest defense', desc: 'Targets the tankiest ally (highest Armor).', price: 2600, tier: 'Advanced' },
  { id: 'ally_status_ko', category: 'ally', label: 'Ally: status = KO', desc: 'Targets a downed squadmate so Raise can immediately revive them.', price: 3800, tier: 'Advanced' },
  { id: 'ally_no_protect', category: 'ally', label: 'Ally: status ≠ Protect', desc: 'Targets a living ally lacking Protect (-25% damage taken).', price: 4800, tier: 'Advanced' },
  { id: 'ally_no_regen', category: 'ally', label: 'Ally: status ≠ Regen', desc: 'Targets a living ally lacking Regen (heal over time).', price: 5400, tier: 'Advanced' },
  { id: 'ally_no_haste', category: 'ally', label: 'Ally: status ≠ Haste', desc: 'Targets a living ally lacking Haste (faster action cadence).', price: 9500, tier: 'Master' },
  { id: 'ally_no_bravery', category: 'ally', label: 'Ally: status ≠ Bravery', desc: 'Targets a living ally lacking Bravery (+25% damage & heals).', price: 11500, tier: 'Master' },
  { id: 'ally_2_hurt', category: 'ally', label: 'Ally: 2+ allies HP < 70%', desc: 'Triggers when at least 2 allies are below 70% HP — ideal for Curaga.', price: 8500, tier: 'Master' },

  // ===================== FOE GAMBITS =====================
  { id: 'foe_leader_target', category: 'foe', label: "Foe: party leader's target", desc: 'Focus-fires the exact enemy the Hero is currently targeting.', price: 0, tier: 'Starter', starter: true },
  { id: 'foe_nearest', category: 'foe', label: 'Foe: nearest visible', desc: 'Targets the closest enemy within engagement range.', price: 0, tier: 'Starter', starter: true },
  { id: 'foe_any', category: 'foe', label: 'Foe: any', desc: 'Targets any enemy in combat range.', price: 150, tier: 'Starter' },
  { id: 'foe_furthest', category: 'foe', label: 'Foe: furthest', desc: 'Snipes the most distant enemy in range.', price: 650, tier: 'Tactical' },
  { id: 'foe_targeting_self', category: 'foe', label: 'Foe: targeting self', desc: 'Targets an enemy currently attacking this unit.', price: 550, tier: 'Starter' },
  { id: 'foe_targeting_leader', category: 'foe', label: 'Foe: targeting leader', desc: 'Targets an enemy currently attacking the Hero — great for Taunt.', price: 1600, tier: 'Tactical' },
  { id: 'foe_targeting_ally', category: 'foe', label: 'Foe: targeting ally', desc: 'Targets an enemy attacking any allied party member.', price: 1400, tier: 'Tactical' },
  { id: 'foe_not_targeting_self', category: 'foe', label: 'Foe: not targeting self', desc: 'Targets an enemy attacking someone else — premier Tank Taunt gambit.', price: 8200, tier: 'Master' },
  { id: 'foe_lowest_hp', category: 'foe', label: 'Foe: lowest HP', desc: 'Finishes off the enemy with the lowest remaining HP.', price: 1100, tier: 'Tactical' },
  { id: 'foe_highest_hp', category: 'foe', label: 'Foe: highest HP', desc: 'Targets the enemy with the highest current HP.', price: 1100, tier: 'Tactical' },
  { id: 'foe_lowest_max_hp', category: 'foe', label: 'Foe: lowest max HP', desc: 'Clears frail minions and adds first.', price: 1450, tier: 'Tactical' },
  { id: 'foe_highest_max_hp', category: 'foe', label: 'Foe: highest max HP', desc: 'Focuses the beefiest threat on the battlefield.', price: 2400, tier: 'Tactical' },
  { id: 'foe_lowest_level', category: 'foe', label: 'Foe: lowest level', desc: 'Picks off the weakest-level enemy in range.', price: 1500, tier: 'Tactical' },
  { id: 'foe_highest_level', category: 'foe', label: 'Foe: highest level (Strongest)', desc: 'Locks onto the highest-level foe — essential for Taunt & Armor Break.', price: 9800, tier: 'Master' },
  { id: 'foe_lowest_def', category: 'foe', label: 'Foe: lowest defense', desc: 'Targets the lowest-Armor enemy for maximum DPS.', price: 2900, tier: 'Advanced' },
  { id: 'foe_highest_def', category: 'foe', label: 'Foe: highest defense', desc: 'Targets the heaviest-armored enemy — ideal for Armor Break.', price: 4200, tier: 'Advanced' },
  { id: 'foe_hp_100', category: 'foe', label: 'Foe: HP = 100%', desc: 'Targets an untouched enemy at full HP — classic FFXII Steal opener!', price: 4600, tier: 'Advanced' },
  { id: 'foe_hp_gt_70', category: 'foe', label: 'Foe: HP >= 70%', desc: 'Targets healthy foes above 70% HP for opening debuffs.', price: 2200, tier: 'Tactical' },
  { id: 'foe_hp_lt_50', category: 'foe', label: 'Foe: HP < 50%', desc: 'Targets wounded enemies below half health.', price: 1900, tier: 'Tactical' },
  { id: 'foe_hp_lt_30', category: 'foe', label: 'Foe: HP < 30%', desc: 'Triggers Execute / finisher skills on dying enemies.', price: 5800, tier: 'Advanced' },
  { id: 'foe_hp_ge_500', category: 'foe', label: 'Foe: HP >= 500', desc: 'Reserves heavy skills for sturdy foes with 500+ HP.', price: 3400, tier: 'Advanced' },
  { id: 'foe_hp_ge_1500', category: 'foe', label: 'Foe: HP >= 1,500', desc: 'Reserves boss-tier abilities for titans with 1,500+ HP.', price: 6800, tier: 'Advanced' },
  { id: 'foe_boss_or_miniboss', category: 'foe', label: 'Foe: Boss or Mini-Boss', desc: 'Triggers exclusively against Bosses and Mini-Bosses.', price: 14500, tier: 'Master' },
  { id: 'foe_style_melee', category: 'foe', label: 'Foe: Melee attacker', desc: 'Targets foes using Melee combat style.', price: 1650, tier: 'Tactical' },
  { id: 'foe_style_ranged', category: 'foe', label: 'Foe: Ranged attacker', desc: 'Targets foes using Ranged combat style.', price: 1650, tier: 'Tactical' },
  { id: 'foe_style_sorcery', category: 'foe', label: 'Foe: Sorcery caster', desc: 'Targets foes using Sorcery combat style.', price: 1650, tier: 'Tactical' },
  { id: 'foe_no_armor_break', category: 'foe', label: 'Foe: status ≠ Armor Break', desc: 'Targets a foe whose armor has not been sundered yet.', price: 12000, tier: 'Master' },
  { id: 'foe_2_nearby', category: 'foe', label: 'Foe: 2+ foes nearby', desc: 'Triggers when 2 or more enemies are clustered in combat range.', price: 10500, tier: 'Master' },
  { id: 'foe_3_nearby', category: 'foe', label: 'Foe: 3+ foes nearby', desc: 'Triggers when 3 or more enemies swarm the party — prime AoE cue.', price: 18000, tier: 'Master' },

  // ===================== SELF GAMBITS =====================
  { id: 'self_any', category: 'self', label: 'Self', desc: 'Always targets this unit unconditionally.', price: 0, tier: 'Starter', starter: true },
  { id: 'self_hp_lt_80', category: 'self', label: 'Self: HP < 80%', desc: 'Triggers when this unit drops below 80% HP.', price: 350, tier: 'Starter' },
  { id: 'self_hp_lt_60', category: 'self', label: 'Self: HP < 60%', desc: 'Triggers when this unit drops below 60% HP.', price: 600, tier: 'Tactical' },
  { id: 'self_hp_lt_50', category: 'self', label: 'Self: HP < 50%', desc: 'Triggers when this unit drops below 50% HP.', price: 850, tier: 'Tactical' },
  { id: 'self_hp_lt_30', category: 'self', label: 'Self: HP < 30%', desc: 'Emergency survival trigger under 30% HP.', price: 1500, tier: 'Tactical' },
  { id: 'self_hp_critical', category: 'self', label: 'Self: HP Critical', desc: 'Emergency survival trigger at <= 25% HP.', price: 2100, tier: 'Tactical' },
  { id: 'self_sp_lt_30', category: 'self', label: 'Self: Spirit < 30%', desc: 'Hero only: drinks a Spirit Potion when Spirit drops under 30%.', price: 3600, tier: 'Advanced' },
  { id: 'self_spec_ge_50', category: 'self', label: 'Self: Special >= 50%', desc: 'Hero only: unleashes Weapon Special whenever gauge hits 50%+.', price: 15000, tier: 'Master' },
  { id: 'self_no_protect', category: 'self', label: 'Self: status ≠ Protect', desc: 'Maintains Protect (-25% incoming damage) on self.', price: 4200, tier: 'Advanced' },
  { id: 'self_no_haste', category: 'self', label: 'Self: status ≠ Haste', desc: 'Maintains Haste (faster actions) on self.', price: 8800, tier: 'Master' },
  { id: 'self_no_bravery', category: 'self', label: 'Self: status ≠ Bravery', desc: 'Maintains Bravery (+25% damage/healing) on self.', price: 10200, tier: 'Master' },
];

export const GAMBIT_CONDITION_MAP: Record<string, GambitConditionDef> = Object.fromEntries(
  GAMBIT_CONDITIONS.map((c) => [c.id, c])
);

export const DEFAULT_STARTER_GAMBITS: string[] = GAMBIT_CONDITIONS
  .filter((c) => c.starter)
  .map((c) => c.id);

/**
 * Combat Actions available in Gambit slots.
 * Each action binds cleanly to an Ally, Foe, or Self condition.
 */
export const GAMBIT_ACTIONS: GambitActionDef[] = [
  // Foe actions
  { id: 'attack', label: 'Attack', scope: 'foe', cooldownTicks: 0, desc: 'Standard weapon strike scaled purely by equipped gear.' },
  { id: 'taunt', label: 'Decoy / Taunt', scope: 'foe', cooldownTicks: 6, desc: 'Forces the target enemy to attack this unit + deals a shield slam.' },
  { id: 'power_strike', label: 'Heavy Strike', scope: 'foe', cooldownTicks: 5, desc: 'Charged strike dealing 1.55x gear damage.' },
  { id: 'armor_break', label: 'Expose (Armor Break)', scope: 'foe', cooldownTicks: 10, desc: 'Sunders enemy armor by 30% for 16 ticks so the whole squad hits harder.', buffKey: 'armor_break' },
  { id: 'cleave_aoe', label: 'Whirlwind / Nova (AoE)', scope: 'foe', cooldownTicks: 7, desc: 'Strikes target and up to 3 nearby foes for 0.85x gear damage.' },
  { id: 'execute', label: 'Mercy Stroke (Execute)', scope: 'foe', cooldownTicks: 6, desc: 'Deals 1.9x damage against enemies below 35% HP (1.0x otherwise).' },
  { id: 'steal', label: 'Steal', scope: 'foe', cooldownTicks: 8, desc: 'Pilfers bonus Crystal Coins or Aether Shards once per enemy.' },
  { id: 'hero_special', label: 'Weapon Special', scope: 'foe', cooldownTicks: 4, desc: 'Hero only: arms and unleashes a 1.65x Weapon Special (costs 50% Spec).', heroOnly: true },

  // Ally actions
  { id: 'cure', label: 'Cure', scope: 'ally', cooldownTicks: 3, desc: 'Single-target heal scaled by equipped weapon Power.' },
  { id: 'curaga', label: 'Curaga (Party Heal)', scope: 'ally', cooldownTicks: 8, desc: 'Restores HP to the entire living squad at once.' },
  { id: 'raise', label: 'Raise (Revive)', scope: 'ally', cooldownTicks: 10, desc: 'Immediately revives a KO squadmate at 55% HP.' },
  { id: 'protect', label: 'Protect', scope: 'ally', cooldownTicks: 8, desc: 'Grants Protect (-25% damage taken) for 20 ticks.', buffKey: 'protect' },
  { id: 'haste', label: 'Haste', scope: 'ally', cooldownTicks: 9, desc: 'Grants Haste (-1 tick action cooldown) for 20 ticks.', buffKey: 'haste' },
  { id: 'bravery', label: 'Bravery', scope: 'ally', cooldownTicks: 9, desc: 'Grants Bravery (+25% damage & heal output) for 20 ticks.', buffKey: 'bravery' },
  { id: 'regen', label: 'Regen', scope: 'ally', cooldownTicks: 8, desc: 'Grants Regen (continuous HP restoration every 3 ticks) for 21 ticks.', buffKey: 'regen' },

  // Self actions
  { id: 'eat_food', label: 'Use Food', scope: 'self', cooldownTicks: 2, desc: 'Hero only: eats the best cooked food in your backpack.', heroOnly: true },
  { id: 'drink_spirit', label: 'Drink Spirit Potion', scope: 'self', cooldownTicks: 3, desc: 'Hero only: drinks a Spirit Potion from your backpack.', heroOnly: true },
  { id: 'self_cure', label: 'First Aid / Cure', scope: 'self', cooldownTicks: 5, desc: 'Restores own HP scaled by equipped gear.' },
  { id: 'self_protect', label: 'Cast Protect', scope: 'self', cooldownTicks: 8, desc: 'Grants self Protect (-25% damage taken) for 20 ticks.', buffKey: 'protect' },
  { id: 'self_haste', label: 'Cast Haste', scope: 'self', cooldownTicks: 9, desc: 'Grants self Haste (-1 tick cooldown) for 20 ticks.', buffKey: 'haste' },
  { id: 'self_bravery', label: 'Cast Bravery', scope: 'self', cooldownTicks: 9, desc: 'Grants self Bravery (+25% damage & heals) for 20 ticks.', buffKey: 'bravery' },
];

export const GAMBIT_ACTION_MAP: Record<string, GambitActionDef> = Object.fromEntries(
  GAMBIT_ACTIONS.map((a) => [a.id, a])
);

export function getActionsForCondition(conditionId: string, isHero: boolean): GambitActionDef[] {
  const cond = GAMBIT_CONDITION_MAP[conditionId];
  const cat = cond ? cond.category : 'foe';
  return GAMBIT_ACTIONS.filter((a) => {
    if (a.heroOnly && !isHero) return false;
    if (cat === 'self') return a.scope === 'self';
    return a.scope === cat;
  });
}

let slotCounter = 1;
export function makeGambitSlot(conditionId: string, actionId: string, enabled = true): GambitSlot {
  return {
    id: `g_${slotCounter++}_${conditionId}_${actionId}`,
    enabled,
    conditionId,
    actionId,
  };
}

export function getDefaultClassGambits(cls: string): GambitSlot[] {
  if (cls === 'bulwark') {
    return [
      makeGambitSlot('ally_hp_lt_50', 'protect', true),
      makeGambitSlot('foe_leader_target', 'taunt', true),
      makeGambitSlot('foe_leader_target', 'attack', true),
      makeGambitSlot('foe_nearest', 'taunt', true),
      makeGambitSlot('foe_nearest', 'attack', true),
    ];
  }
  if (cls === 'cleric') {
    return [
      makeGambitSlot('ally_hp_lt_50', 'cure', true),
      makeGambitSlot('ally_leader', 'protect', true),
      makeGambitSlot('foe_leader_target', 'attack', true),
      makeGambitSlot('foe_nearest', 'attack', true),
    ];
  }
  return [
    makeGambitSlot('foe_leader_target', 'power_strike', true),
    makeGambitSlot('foe_leader_target', 'attack', true),
    makeGambitSlot('foe_nearest', 'attack', true),
  ];
}

export function getDefaultHeroGambits(): GambitSlot[] {
  return [
    makeGambitSlot('self_any', 'eat_food', false),
    makeGambitSlot('foe_leader_target', 'power_strike', true),
    makeGambitSlot('foe_leader_target', 'attack', true),
    makeGambitSlot('foe_nearest', 'attack', true),
  ];
}

export type GambitPresetId = 'tank' | 'healer' | 'striker' | 'boss_killer' | 'support';

export interface GambitPresetDef {
  id: GambitPresetId;
  name: string;
  desc: string;
}

export const GAMBIT_PRESETS: GambitPresetDef[] = [
  { id: 'tank', name: 'Tank / Taunt', desc: 'Taunts strongest & untaunted foes, keeps Protect up.' },
  { id: 'healer', name: 'Healer / Raise', desc: 'Revives KO allies, heals under 50%, Curaga on AoE.' },
  { id: 'striker', name: 'Focused DPS', desc: 'Focuses leader target, executes low-HP foes, cleaves packs.' },
  { id: 'boss_killer', name: 'Boss Breaker', desc: 'Applies Armor Break on bosses/high-HP foes, then unleashes bursts.' },
  { id: 'support', name: 'Buffer / Steal', desc: 'Maintains Haste, Bravery, Protect, and steals from fresh foes.' },
];

/**
 * Builds a smart role preset using the best gambit conditions the player has unlocked,
 * falling back cleanly to starter conditions when elite gambits haven't been purchased yet.
 */
export function buildRolePresetGambits(
  role: GambitPresetId,
  unlockedIds: string[],
  isHero = false
): GambitSlot[] {
  const has = (id: string) => unlockedIds.includes(id);
  const pick = (...candidates: string[]) => candidates.find((c) => has(c)) || candidates[candidates.length - 1];

  if (role === 'tank') {
    const slots: GambitSlot[] = [];
    if (isHero) {
      slots.push(makeGambitSlot(pick('self_hp_lt_50', 'self_hp_lt_60', 'self_any'), 'eat_food'));
    } else {
      slots.push(makeGambitSlot(pick('self_no_protect', 'self_any'), 'self_protect'));
    }
    if (has('foe_not_targeting_self')) {
      slots.push(makeGambitSlot('foe_not_targeting_self', 'taunt'));
    }
    slots.push(makeGambitSlot(pick('foe_highest_level', 'foe_targeting_leader', 'foe_leader_target'), 'taunt'));
    if (has('foe_2_nearby')) {
      slots.push(makeGambitSlot('foe_2_nearby', 'cleave_aoe'));
    }
    slots.push(makeGambitSlot(pick('foe_no_armor_break', 'foe_highest_def', 'foe_leader_target'), 'armor_break'));
    slots.push(makeGambitSlot('foe_leader_target', 'attack'));
    slots.push(makeGambitSlot('foe_nearest', 'attack'));
    return slots;
  }

  if (role === 'healer') {
    const slots: GambitSlot[] = [];
    if (has('ally_status_ko')) {
      slots.push(makeGambitSlot('ally_status_ko', 'raise'));
    }
    if (has('ally_2_hurt')) {
      slots.push(makeGambitSlot('ally_2_hurt', 'curaga'));
    }
    slots.push(makeGambitSlot(pick('ally_hp_lt_50', 'ally_hp_lt_60', 'ally_any'), 'cure'));
    if (has('ally_no_regen')) {
      slots.push(makeGambitSlot('ally_no_regen', 'regen'));
    }
    slots.push(makeGambitSlot(pick('ally_no_protect', 'ally_lowest_def', 'ally_leader'), 'protect'));
    slots.push(makeGambitSlot('foe_leader_target', 'attack'));
    slots.push(makeGambitSlot('foe_nearest', 'attack'));
    return slots;
  }

  if (role === 'boss_killer') {
    const slots: GambitSlot[] = [];
    if (isHero && has('self_hp_lt_50')) {
      slots.push(makeGambitSlot('self_hp_lt_50', 'eat_food'));
    }
    if (isHero && has('self_spec_ge_50')) {
      slots.push(makeGambitSlot('self_spec_ge_50', 'hero_special'));
    }
    slots.push(makeGambitSlot(pick('foe_no_armor_break', 'foe_boss_or_miniboss', 'foe_highest_level', 'foe_leader_target'), 'armor_break'));
    if (has('foe_hp_lt_30')) {
      slots.push(makeGambitSlot('foe_hp_lt_30', 'execute'));
    }
    slots.push(makeGambitSlot(pick('foe_boss_or_miniboss', 'foe_hp_ge_500', 'foe_leader_target'), 'power_strike'));
    slots.push(makeGambitSlot('foe_leader_target', 'attack'));
    slots.push(makeGambitSlot('foe_nearest', 'attack'));
    return slots;
  }

  if (role === 'support') {
    const slots: GambitSlot[] = [];
    if (has('ally_status_ko')) slots.push(makeGambitSlot('ally_status_ko', 'raise'));
    slots.push(makeGambitSlot('ally_hp_lt_50', 'cure'));
    if (has('ally_no_haste')) slots.push(makeGambitSlot('ally_no_haste', 'haste'));
    if (has('ally_no_bravery')) slots.push(makeGambitSlot('ally_no_bravery', 'bravery'));
    slots.push(makeGambitSlot(pick('ally_no_protect', 'ally_leader'), 'protect'));
    if (has('foe_hp_100')) slots.push(makeGambitSlot('foe_hp_100', 'steal'));
    slots.push(makeGambitSlot('foe_leader_target', 'attack'));
    slots.push(makeGambitSlot('foe_nearest', 'attack'));
    return slots;
  }

  // striker (default)
  const slots: GambitSlot[] = [];
  if (isHero && has('self_hp_lt_50')) {
    slots.push(makeGambitSlot('self_hp_lt_50', 'eat_food'));
  }
  if (isHero && has('self_spec_ge_50')) {
    slots.push(makeGambitSlot('self_spec_ge_50', 'hero_special'));
  }
  if (has('self_no_bravery')) {
    slots.push(makeGambitSlot('self_no_bravery', 'self_bravery'));
  }
  if (has('foe_hp_lt_30')) {
    slots.push(makeGambitSlot('foe_hp_lt_30', 'execute'));
  }
  if (has('foe_3_nearby')) {
    slots.push(makeGambitSlot('foe_3_nearby', 'cleave_aoe'));
  } else if (has('foe_2_nearby')) {
    slots.push(makeGambitSlot('foe_2_nearby', 'cleave_aoe'));
  }
  slots.push(makeGambitSlot('foe_leader_target', 'power_strike'));
  slots.push(makeGambitSlot('foe_leader_target', 'attack'));
  slots.push(makeGambitSlot(pick('foe_lowest_hp', 'foe_nearest'), 'attack'));
  return slots;
}

function ratio(hp: number, maxHp: number): number {
  return maxHp > 0 ? hp / maxHp : 0;
}

function matchAllyCondition(
  condId: string,
  action: GambitActionDef,
  allies: GambitAllySnapshot[]
): GambitAllySnapshot | null {
  const living = allies.filter((a) => a.alive);
  const dead = allies.filter((a) => !a.alive);

  // Raise only works on KO allies; other ally actions require living allies.
  if (action.id === 'raise') {
    if (condId === 'ally_status_ko' || condId === 'ally_any') {
      return dead[0] || null;
    }
    return null;
  }

  if (condId === 'ally_status_ko') {
    return null; // Non-raise actions shouldn't waste turns on KO allies
  }

  if (living.length === 0) return null;

  // Smart buff guard: don't recast Protect/Haste/Bravery/Regen if the target already has >3 ticks left
  const needsAction = (a: GambitAllySnapshot): boolean => {
    if (action.id === 'cure' || action.id === 'curaga') {
      return a.hp < a.maxHp;
    }
    if (action.buffKey === 'protect') return a.buffs.protectTicks <= 3;
    if (action.buffKey === 'haste') return a.buffs.hasteTicks <= 3;
    if (action.buffKey === 'bravery') return a.buffs.braveryTicks <= 3;
    if (action.buffKey === 'regen') return a.buffs.regenTicks <= 3;
    return true;
  };

  const byLowestRatio = (list: GambitAllySnapshot[]) =>
    [...list].sort((a, b) => ratio(a.hp, a.maxHp) - ratio(b.hp, b.maxHp));

  const eligible = living.filter(needsAction);
  if (eligible.length === 0) return null;

  switch (condId) {
    case 'ally_any':
      return byLowestRatio(eligible)[0] || null;
    case 'ally_leader':
      return eligible.find((a) => a.isLeader) || null;
    case 'ally_hp_lt_90':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.9))[0] || null;
    case 'ally_hp_lt_80':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.8))[0] || null;
    case 'ally_hp_lt_70':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.7))[0] || null;
    case 'ally_hp_lt_60':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.6))[0] || null;
    case 'ally_hp_lt_50':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.5))[0] || null;
    case 'ally_hp_lt_40':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.4))[0] || null;
    case 'ally_hp_lt_30':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.3))[0] || null;
    case 'ally_hp_lt_20':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.2))[0] || null;
    case 'ally_hp_lt_10':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) < 0.1))[0] || null;
    case 'ally_hp_critical':
      return byLowestRatio(eligible.filter((a) => ratio(a.hp, a.maxHp) <= 0.25))[0] || null;
    case 'ally_lowest_hp':
      return [...eligible].sort((a, b) => a.hp - b.hp)[0] || null;
    case 'ally_highest_hp':
      return [...eligible].sort((a, b) => b.hp - a.hp)[0] || null;
    case 'ally_lowest_max_hp':
      return [...eligible].sort((a, b) => a.maxHp - b.maxHp)[0] || null;
    case 'ally_highest_max_hp':
      return [...eligible].sort((a, b) => b.maxHp - a.maxHp)[0] || null;
    case 'ally_lowest_def':
      return [...eligible].sort((a, b) => a.armor - b.armor)[0] || null;
    case 'ally_highest_def':
      return [...eligible].sort((a, b) => b.armor - a.armor)[0] || null;
    case 'ally_no_protect':
      return eligible.find((a) => a.buffs.protectTicks <= 2) || null;
    case 'ally_no_regen':
      return eligible.find((a) => a.buffs.regenTicks <= 2) || null;
    case 'ally_no_haste':
      return eligible.find((a) => a.buffs.hasteTicks <= 2) || null;
    case 'ally_no_bravery':
      return eligible.find((a) => a.buffs.braveryTicks <= 2) || null;
    case 'ally_2_hurt': {
      const hurt = living.filter((a) => ratio(a.hp, a.maxHp) < 0.7);
      if (hurt.length < 2) return null;
      return byLowestRatio(hurt)[0] || null;
    }
    default:
      return null;
  }
}

function matchFoeCondition(
  condId: string,
  action: GambitActionDef,
  ctx: GambitEvalContext
): GambitFoeSnapshot | null {
  if (ctx.foes.length === 0) return null;

  const allyUids = new Set(ctx.allies.map((a) => a.uid));
  const leaderUid = ctx.allies.find((a) => a.isLeader)?.uid || 'player';

  // Action-specific smart filters so gambits don't loop uselessly:
  let pool = ctx.foes;
  if (action.id === 'steal') {
    pool = pool.filter((f) => !f.stolen);
  } else if (action.id === 'armor_break') {
    pool = pool.filter((f) => f.armorBreakTicks <= 2);
  } else if (action.id === 'taunt') {
    // Only taunt foes not already focused on this unit (unless explicitly leader's target with no other untaunted)
    const untaunted = pool.filter((f) => f.targetUid !== ctx.actorUid);
    if (untaunted.length === 0) return null;
    pool = untaunted;
  }

  if (pool.length === 0) return null;

  switch (condId) {
    case 'foe_leader_target':
      if (!ctx.leaderTargetUid) return null;
      return pool.find((f) => f.uid === ctx.leaderTargetUid) || null;
    case 'foe_nearest':
    case 'foe_any':
      return [...pool].sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_furthest':
      return [...pool].sort((a, b) => b.distance - a.distance)[0] || null;
    case 'foe_targeting_self':
      return pool.filter((f) => f.targetUid === ctx.actorUid).sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_targeting_leader':
      return pool.filter((f) => f.targetUid === leaderUid).sort((a, b) => b.level - a.level)[0] || null;
    case 'foe_targeting_ally':
      return pool.filter((f) => f.targetUid !== null && allyUids.has(f.targetUid)).sort((a, b) => b.level - a.level)[0] || null;
    case 'foe_not_targeting_self':
      return pool.filter((f) => f.targetUid !== ctx.actorUid).sort((a, b) => b.level - a.level)[0] || null;
    case 'foe_lowest_hp':
      return [...pool].sort((a, b) => a.hp - b.hp)[0] || null;
    case 'foe_highest_hp':
      return [...pool].sort((a, b) => b.hp - a.hp)[0] || null;
    case 'foe_lowest_max_hp':
      return [...pool].sort((a, b) => a.maxHp - b.maxHp)[0] || null;
    case 'foe_highest_max_hp':
      return [...pool].sort((a, b) => b.maxHp - a.maxHp)[0] || null;
    case 'foe_lowest_level':
      return [...pool].sort((a, b) => a.level - b.level)[0] || null;
    case 'foe_highest_level':
      return [...pool].sort((a, b) => b.level - a.level || b.hp - a.hp)[0] || null;
    case 'foe_lowest_def':
      return [...pool].sort((a, b) => a.armor - b.armor)[0] || null;
    case 'foe_highest_def':
      return [...pool].sort((a, b) => b.armor - a.armor)[0] || null;
    case 'foe_hp_100':
      return pool.filter((f) => f.hp >= f.maxHp).sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_hp_gt_70':
      return pool.filter((f) => ratio(f.hp, f.maxHp) >= 0.7).sort((a, b) => b.level - a.level)[0] || null;
    case 'foe_hp_lt_50':
      return pool.filter((f) => ratio(f.hp, f.maxHp) < 0.5).sort((a, b) => a.hp - b.hp)[0] || null;
    case 'foe_hp_lt_30':
      return pool.filter((f) => ratio(f.hp, f.maxHp) < 0.3).sort((a, b) => a.hp - b.hp)[0] || null;
    case 'foe_hp_ge_500':
      return pool.filter((f) => f.hp >= 500).sort((a, b) => b.hp - a.hp)[0] || null;
    case 'foe_hp_ge_1500':
      return pool.filter((f) => f.hp >= 1500).sort((a, b) => b.hp - a.hp)[0] || null;
    case 'foe_boss_or_miniboss':
      return pool.filter((f) => f.isBoss || f.isMiniBoss).sort((a, b) => b.level - a.level)[0] || null;
    case 'foe_style_melee':
      return pool.filter((f) => f.style === 'melee').sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_style_ranged':
      return pool.filter((f) => f.style === 'ranged').sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_style_sorcery':
      return pool.filter((f) => f.style === 'sorcery').sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_no_armor_break':
      return pool.filter((f) => f.armorBreakTicks <= 2).sort((a, b) => b.level - a.level || b.hp - a.hp)[0] || null;
    case 'foe_2_nearby':
      if (ctx.foes.length < 2) return null;
      return [...pool].sort((a, b) => a.distance - b.distance)[0] || null;
    case 'foe_3_nearby':
      if (ctx.foes.length < 3) return null;
      return [...pool].sort((a, b) => a.distance - b.distance)[0] || null;
    default:
      return null;
  }
}

function matchSelfCondition(condId: string, action: GambitActionDef, ctx: GambitEvalContext): boolean {
  const hpRatio = ratio(ctx.actorHp, ctx.actorMaxHp);

  // Action resource/utility guards
  if (action.id === 'eat_food' && (!ctx.hasFood || ctx.actorHp >= ctx.actorMaxHp)) return false;
  if (action.id === 'drink_spirit' && (!ctx.hasSpiritPotion || (ctx.actorSp ?? 0) >= (ctx.actorMaxSp ?? 1))) return false;
  if (action.id === 'self_cure' && ctx.actorHp >= ctx.actorMaxHp) return false;
  if (action.id === 'hero_special' && ((ctx.actorSpec ?? 0) < 50 || ctx.foes.length === 0)) return false;
  if (action.buffKey === 'protect' && ctx.actorBuffs.protectTicks > 3) return false;
  if (action.buffKey === 'haste' && ctx.actorBuffs.hasteTicks > 3) return false;
  if (action.buffKey === 'bravery' && ctx.actorBuffs.braveryTicks > 3) return false;

  switch (condId) {
    case 'self_any':
      return true;
    case 'self_hp_lt_80':
      return hpRatio < 0.8;
    case 'self_hp_lt_60':
      return hpRatio < 0.6;
    case 'self_hp_lt_50':
      return hpRatio < 0.5;
    case 'self_hp_lt_30':
      return hpRatio < 0.3;
    case 'self_hp_critical':
      return hpRatio <= 0.25;
    case 'self_sp_lt_30':
      return ctx.actorMaxSp ? ratio(ctx.actorSp ?? 0, ctx.actorMaxSp) < 0.3 : false;
    case 'self_spec_ge_50':
      return (ctx.actorSpec ?? 0) >= 50;
    case 'self_no_protect':
      return ctx.actorBuffs.protectTicks <= 2;
    case 'self_no_haste':
      return ctx.actorBuffs.hasteTicks <= 2;
    case 'self_no_bravery':
      return ctx.actorBuffs.braveryTicks <= 2;
    default:
      return false;
  }
}

/**
 * Pure FFXII Zodiac Age top-to-bottom Gambit evaluator.
 * Scans enabled rows from index 0 to N-1 and executes the first slot whose
 * condition matches a valid target and whose action is off cooldown.
 */
export function evaluateUnitGambits(ctx: GambitEvalContext): GambitDecision | null {
  for (let i = 0; i < ctx.gambits.length; i++) {
    const slot = ctx.gambits[i];
    if (!slot || !slot.enabled) continue;

    const cond = GAMBIT_CONDITION_MAP[slot.conditionId];
    const action = GAMBIT_ACTION_MAP[slot.actionId];
    if (!cond || !action) continue;
    if (action.heroOnly && !ctx.actorIsLeader) continue;

    const cd = ctx.actionCooldowns[action.id] ?? 0;
    if (cd > 0) continue;

    if (cond.category === 'ally') {
      if (action.scope !== 'ally') continue;
      const target = matchAllyCondition(cond.id, action, ctx.allies);
      if (target) {
        return {
          slotIndex: i,
          conditionId: cond.id,
          actionId: action.id,
          targetType: 'ally',
          targetUid: target.uid,
          label: `${cond.label} → ${action.label}`,
        };
      }
    } else if (cond.category === 'foe') {
      if (action.scope !== 'foe') continue;
      if (action.id === 'hero_special' && (ctx.actorSpec ?? 0) < 50) continue;
      const target = matchFoeCondition(cond.id, action, ctx);
      if (target) {
        return {
          slotIndex: i,
          conditionId: cond.id,
          actionId: action.id,
          targetType: 'foe',
          targetUid: target.uid,
          label: `${cond.label} → ${action.label}`,
        };
      }
    } else if (cond.category === 'self') {
      // Allow self_spec_ge_50 with hero_special targeting leader's target or nearest foe
      if (cond.id === 'self_spec_ge_50' && action.id === 'hero_special') {
        if ((ctx.actorSpec ?? 0) >= 50 && ctx.foes.length > 0) {
          const foe =
            (ctx.leaderTargetUid && ctx.foes.find((f) => f.uid === ctx.leaderTargetUid)) ||
            [...ctx.foes].sort((a, b) => a.distance - b.distance)[0];
          if (foe) {
            return {
              slotIndex: i,
              conditionId: cond.id,
              actionId: action.id,
              targetType: 'foe',
              targetUid: foe.uid,
              label: `${cond.label} → ${action.label}`,
            };
          }
        }
        continue;
      }

      if (action.scope !== 'self') continue;
      if (matchSelfCondition(cond.id, action, ctx)) {
        return {
          slotIndex: i,
          conditionId: cond.id,
          actionId: action.id,
          targetType: 'self',
          targetUid: ctx.actorUid,
          label: `${cond.label} → ${action.label}`,
        };
      }
    }
  }
  return null;
}
