import { INQUISITION_SHOP_GEAR, INQUISITION_SHOP_UNIQUES, ITEMS_DEF } from './data';
import type { InventorySlot, RecipeDef } from './types';

export const INQUISITION_BROKER_LEVELS = [1, 10, 25, 50, 75, 100] as const;
export type InquisitionBrokerLevel = (typeof INQUISITION_BROKER_LEVELS)[number];
export type InquisitionCategory = 'infected' | 'standard' | 'boss';

export interface InquisitionTask {
  id: string;
  targetId: string;
  category: InquisitionCategory;
  brokerLevels: readonly InquisitionBrokerLevel[];
  count: number;
}

export interface InquisitionState {
  boards: Partial<Record<InquisitionBrokerLevel, string[]>>;
  blocked: string[];
  active: { taskId: string; brokerLevel: InquisitionBrokerLevel; progress: number; blessedWeaponId?: string } | null;
  rerollUsedAt: InquisitionBrokerLevel | null;
  upgrades?: { extraBlocks?: boolean; markBoost?: boolean; streakBoost?: boolean };
  streak?: number;
}

export const INQUISITION_UPGRADES = [
  { id: 'extraBlocks', name: 'Expanded Block List', price: 600, level: 10, description: 'Increases the block limit from 3 to 6 tasks.' },
  { id: 'markBoost', name: 'Mark Bounty', price: 1000, level: 25, description: 'Earn 25% more Marks from contracts.' },
  { id: 'streakBoost', name: 'Contract Momentum', price: 1500, level: 50, description: 'Earn 5% more Marks per consecutive completion, up to 25%.' },
] as const;
export type InquisitionUpgradeId = (typeof INQUISITION_UPGRADES)[number]['id'];

export const HAVEN_INQUISITION_TASKS: readonly InquisitionTask[] = [
  { id: 'infected_cow', targetId: 'infected_cow', category: 'infected', brokerLevels: [1], count: 5 },
  { id: 'infected_goblin', targetId: 'infected_goblin', category: 'infected', brokerLevels: [1], count: 5 },
  { id: 'infected_crab', targetId: 'infected_crab', category: 'infected', brokerLevels: [1], count: 5 },
  { id: 'haven_cow', targetId: 'pasture_cow', category: 'standard', brokerLevels: [1], count: 5 },
  { id: 'haven_goblin', targetId: 'cave_goblin', category: 'standard', brokerLevels: [1], count: 5 },
  { id: 'haven_crab', targetId: 'shellback_crab', category: 'standard', brokerLevels: [1], count: 5 },
  { id: 'haven_archer', targetId: 'mire_archer', category: 'standard', brokerLevels: [1], count: 5 },
];

export function canDamageInquisitionTarget(
  state: InquisitionState,
  tasks: readonly InquisitionTask[],
  targetId: string,
  weaponId: string | null,
  source: 'party' | 'guard',
): boolean {
  const infected = tasks.some((task) => task.category === 'infected' && task.targetId === targetId);
  if (!infected) return true;
  if (source === 'guard' || !weaponId) return false;
  const active = state.active;
  return Boolean(active?.blessedWeaponId === weaponId && tasks.some((task) =>
    task.id === active.taskId && task.category === 'infected' && task.targetId === targetId &&
    task.brokerLevels.includes(active.brokerLevel),
  ));
}

type Result = { ok: true; cost: number } | { ok: false; error: string };

const OFFER_COUNT = 6;
const CATEGORY_WEIGHTS: Record<InquisitionCategory, number> = {
  infected: 75,
  standard: 20,
  boss: 5,
};
const CATEGORIES: InquisitionCategory[] = ['infected', 'standard', 'boss'];

export function createInquisitionState(): InquisitionState {
  return { boards: {}, blocked: [], active: null, rerollUsedAt: null };
}

function eligibleTasks(tasks: readonly InquisitionTask[], broker: InquisitionBrokerLevel, blocked: readonly string[]): InquisitionTask[] {
  const excluded = new Set(blocked);
  return tasks.filter((task) => task.brokerLevels.includes(broker) && !excluded.has(task.id));
}

function randomUnit(rng: () => number): number {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('Inquisition random values must be between 0 (inclusive) and 1 (exclusive).');
  }
  return value;
}

function validateTasks(tasks: readonly InquisitionTask[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    if (!task.id || ids.has(task.id) || !task.targetId || !CATEGORIES.includes(task.category) ||
        !Number.isInteger(task.count) || task.count < 1 || task.brokerLevels.length === 0 ||
        task.brokerLevels.some((level) => !INQUISITION_BROKER_LEVELS.includes(level))) {
      throw new Error('Invalid or duplicate Inquisition task.');
    }
    ids.add(task.id);
  }
}

function chooseTask(remaining: readonly InquisitionTask[], rng: () => number): InquisitionTask {
  const available = CATEGORIES.filter((category) => remaining.some((task) => task.category === category));
  const total = available.reduce((sum, category) => sum + CATEGORY_WEIGHTS[category], 0);
  let roll = randomUnit(rng) * total;
  let chosenCategory = available[available.length - 1];
  for (const category of available) {
    roll -= CATEGORY_WEIGHTS[category];
    if (roll < 0) {
      chosenCategory = category;
      break;
    }
  }
  const matching = remaining.filter((task) => task.category === chosenCategory);
  return matching[Math.floor(randomUnit(rng) * matching.length)];
}

function validBoard(board: readonly string[], tasks: readonly InquisitionTask[], broker: InquisitionBrokerLevel, blocked: readonly string[]): boolean {
  const eligible = new Set(eligibleTasks(tasks, broker, blocked).map((task) => task.id));
  return board.length === OFFER_COUNT && new Set(board).size === OFFER_COUNT && board.every((id) => eligible.has(id));
}

export function generateInquisitionOffers(
  tasks: readonly InquisitionTask[],
  broker: InquisitionBrokerLevel,
  blocked: readonly string[],
  rng: () => number = Math.random,
): InquisitionTask[] {
  validateTasks(tasks);
  const remaining = eligibleTasks(tasks, broker, blocked);
  if (remaining.length < OFFER_COUNT) throw new Error('A broker needs at least six eligible Inquisition tasks.');

  const offers: InquisitionTask[] = [];
  while (offers.length < OFFER_COUNT) {
    const chosen = chooseTask(remaining, rng);
    offers.push(chosen);
    remaining.splice(remaining.indexOf(chosen), 1);
  }
  return offers;
}

export function openInquisitionBoard(
  state: InquisitionState,
  tasks: readonly InquisitionTask[],
  broker: InquisitionBrokerLevel,
  skillLevel: number,
  rng: () => number = Math.random,
): Result {
  if (!Number.isInteger(skillLevel) || skillLevel < broker) return { ok: false, error: 'Your Inquisition level is too low for this broker.' };
  if (state.active) return { ok: false, error: 'Finish or skip the active contract first.' };
  validateTasks(tasks);
  if (state.boards[broker] && !validBoard(state.boards[broker]!, tasks, broker, state.blocked)) {
    return { ok: false, error: 'This broker board is invalid and requires recovery.' };
  }
  if (!state.boards[broker]) {
    state.boards[broker] = generateInquisitionOffers(tasks, broker, state.blocked, rng).map((task) => task.id);
  }
  return { ok: true, cost: 0 };
}

export function rerollInquisitionBoard(
  state: InquisitionState,
  tasks: readonly InquisitionTask[],
  broker: InquisitionBrokerLevel,
  skillLevel: number,
  rng: () => number = Math.random,
): Result {
  if (!Number.isInteger(skillLevel) || skillLevel < broker) return { ok: false, error: 'Your Inquisition level is too low for this broker.' };
  if (state.active) return { ok: false, error: 'Cannot reroll while a contract is active.' };
  if (!state.boards[broker]) return { ok: false, error: 'Open the broker board before rerolling.' };
  validateTasks(tasks);
  if (!validBoard(state.boards[broker]!, tasks, broker, state.blocked)) return { ok: false, error: 'This broker board is invalid and requires recovery.' };
  if (state.rerollUsedAt !== null) return { ok: false, error: 'Complete a contract from the same or a higher broker to reroll again.' };
  const offers = generateInquisitionOffers(tasks, broker, state.blocked, rng);
  state.boards[broker] = offers.map((task) => task.id);
  state.rerollUsedAt = broker;
  return { ok: true, cost: 0 };
}

export function acceptInquisitionContract(
  state: InquisitionState,
  tasks: readonly InquisitionTask[],
  broker: InquisitionBrokerLevel,
  taskId: string,
  skillLevel: number,
  weaponId?: string | null,
): Result {
  if (!Number.isInteger(skillLevel) || skillLevel < broker) return { ok: false, error: 'Your Inquisition level is too low for this broker.' };
  if (state.active) return { ok: false, error: 'A contract is already active.' };
  validateTasks(tasks);
  if (!state.boards[broker] || !validBoard(state.boards[broker]!, tasks, broker, state.blocked)) {
    return { ok: false, error: 'This broker board is invalid or not open.' };
  }
  const task = eligibleTasks(tasks, broker, state.blocked).find((candidate) => candidate.id === taskId);
  if (!task || !state.boards[broker]?.includes(taskId)) return { ok: false, error: 'That contract is not offered by this broker.' };
  if (task.category === 'infected' && !weaponId) return { ok: false, error: 'Equip a weapon before accepting an infected contract.' };
  state.active = { taskId, brokerLevel: broker, progress: 0, ...(task.category === 'infected' && weaponId ? { blessedWeaponId: weaponId } : {}) };
  delete state.boards[broker];
  return { ok: true, cost: 0 };
}

export function recordInquisitionKill(state: InquisitionState, tasks: readonly InquisitionTask[], targetId: string): void {
  const active = state.active;
  if (!active) return;
  const task = tasks.find((candidate) => candidate.id === active.taskId && candidate.brokerLevels.includes(active.brokerLevel));
  if (task && task.targetId === targetId) active.progress = Math.min(task.count, active.progress + 1);
}

export function rebindInquisitionWeapon(state: InquisitionState, tasks: readonly InquisitionTask[], weaponId: string | null): Result {
  const active = state.active;
  const task = active && tasks.find((candidate) => candidate.id === active.taskId && candidate.brokerLevels.includes(active.brokerLevel));
  if (!active || task?.category !== 'infected') return { ok: false, error: 'There is no active infected contract to rebind.' };
  if (!weaponId) return { ok: false, error: 'Equip a weapon before rebinding the ward.' };
  active.blessedWeaponId = weaponId;
  return { ok: true, cost: 0 };
}

export function completeInquisitionContract(state: InquisitionState, tasks: readonly InquisitionTask[]): Result {
  const active = state.active;
  const task = active && tasks.find((candidate) => candidate.id === active.taskId && candidate.brokerLevels.includes(active.brokerLevel));
  if (!active || !task || active.progress < task.count) return { ok: false, error: 'The contract is not complete.' };
  if (state.rerollUsedAt !== null && active.brokerLevel >= state.rerollUsedAt) state.rerollUsedAt = null;
  state.active = null;
  state.streak = Math.min(5, (state.streak || 0) + 1);
  return { ok: true, cost: 0 };
}

interface MarkStorage {
  inventory: (InventorySlot | null)[];
  bank: (InventorySlot | null)[];
  bankPlaceholders?: boolean;
}

function spendMarks(storage: MarkStorage, amount: number): boolean {
  const slots = [...storage.inventory, ...storage.bank];
  const available = slots.reduce((total, slot) => {
    if (slot?.id !== 'broker_marks') return total;
    if (!Number.isSafeInteger(slot.qty) || slot.qty < 0) throw new Error('Invalid Broker Marks stack.');
    return total + slot.qty;
  }, 0);
  if (available < amount) return false;
  let remaining = amount;
  for (const [slots, keepPlaceholder] of [[storage.inventory, false], [storage.bank, storage.bankPlaceholders !== false]] as const) {
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const slot = slots[i];
      if (!slot || slot.id !== 'broker_marks' || slot.qty === 0) continue;
      const used = Math.min(slot.qty, remaining);
      remaining -= used;
      slot.qty -= used;
      if (slot.qty === 0 && !keepPlaceholder) slots[i] = null;
    }
  }
  return true;
}

export function buyInquisitionUpgrade(state: InquisitionState, storage: MarkStorage, upgradeId: string, skillLevel: number): Result {
  const upgrade = INQUISITION_UPGRADES.find((entry) => entry.id === upgradeId);
  if (!upgrade) return { ok: false, error: 'That upgrade is not available.' };
  if (!Number.isInteger(skillLevel) || skillLevel < upgrade.level) return { ok: false, error: `Requires Inquisition Lv.${upgrade.level}.` };
  if (state.upgrades?.[upgrade.id]) return { ok: false, error: 'That upgrade is already owned.' };
  if (!spendMarks(storage, upgrade.price)) return { ok: false, error: `Requires ${upgrade.price} Broker Marks.` };
  state.upgrades = { ...state.upgrades, [upgrade.id]: true };
  return { ok: true, cost: upgrade.price };
}

export function inquisitionMarkReward(state: InquisitionState, base: number): number {
  const boost = state.upgrades?.markBoost ? 0.25 : 0;
  const streak = state.upgrades?.streakBoost ? Math.min(5, (state.streak || 0) + 1) * 0.05 : 0;
  return Math.round(base * (1 + boost + streak));
}

export function buyInquisitionGear(storage: MarkStorage, itemId: string, skillLevel: number): Result {
  const item = [...INQUISITION_SHOP_GEAR, ...INQUISITION_SHOP_UNIQUES].find((entry) => entry.id === itemId);
  if (!item) return { ok: false, error: 'That item is not available in the Inquisition shop.' };
  if (!Number.isInteger(skillLevel) || skillLevel < item.level) {
    return { ok: false, error: `Requires Inquisition Lv.${item.level}.` };
  }
  const copy: MarkStorage = {
    inventory: storage.inventory.map((slot) => slot ? { ...slot } : null),
    bank: storage.bank.map((slot) => slot ? { ...slot } : null),
    bankPlaceholders: storage.bankPlaceholders,
  };
  if (!spendMarks(copy, item.price)) return { ok: false, error: `Requires ${item.price} Broker Marks.` };
  const empty = copy.inventory.findIndex((slot) => !slot);
  if (empty < 0) return { ok: false, error: 'Make room in your inventory before buying.' };
  copy.inventory[empty] = { id: item.id, qty: 1 };
  storage.inventory.splice(0, storage.inventory.length, ...copy.inventory);
  storage.bank.splice(0, storage.bank.length, ...copy.bank);
  return { ok: true, cost: item.price };
}

export function inquisitionRegenHp(hp: number, maxHp: number, tick: number, bootsId: string | null | undefined): number {
  if (hp <= 0 || hp >= maxHp || tick % 5 !== 0 || !bootsId || !ITEMS_DEF[bootsId]?.inquisitionRegen) return hp;
  return Math.min(maxHp, hp + maxHp * 0.01);
}

export function hasRoomAfterInquisitionRecipe(inventory: readonly (InventorySlot | null)[], recipe: RecipeDef): boolean {
  const remaining = { ...recipe.req };
  if (recipe.cost) remaining.coins = (remaining.coins || 0) + recipe.cost;
  const after = inventory.map((slot) => {
    if (!slot) return null;
    const used = Math.min(slot.qty, remaining[slot.id] || 0);
    remaining[slot.id] = (remaining[slot.id] || 0) - used;
    return slot.qty > used ? { ...slot, qty: slot.qty - used } : null;
  });
  if (Object.values(remaining).some((qty) => qty > 0)) return false;
  const output = ITEMS_DEF[recipe.out];
  if (!output) return false;
  if (output.stack && after.some((slot) => slot?.id === recipe.out)) return true;
  return after.filter((slot) => !slot).length >= (output.stack ? 1 : recipe.qty);
}

export function skipInquisitionContract(state: InquisitionState, storage: MarkStorage): Result {
  if (!state.active) return { ok: false, error: 'No contract is active.' };
  if (!spendMarks(storage, 50)) return { ok: false, error: 'Skipping requires 50 Broker Marks.' };
  state.active = null;
  state.streak = 0;
  return { ok: true, cost: 50 };
}

export function blockInquisitionTask(
  state: InquisitionState,
  tasks: readonly InquisitionTask[],
  broker: InquisitionBrokerLevel,
  taskId: string,
  skillLevel: number,
  storage: MarkStorage,
  rng: () => number = Math.random,
): Result {
  if (!Number.isInteger(skillLevel) || skillLevel < broker) return { ok: false, error: 'Your Inquisition level is too low for this broker.' };
  validateTasks(tasks);
  const task = eligibleTasks(tasks, broker, state.blocked).find((candidate) => candidate.id === taskId);
  if (!task) return { ok: false, error: 'That task cannot be blocked at this broker.' };
  const blockLimit = state.upgrades?.extraBlocks ? 6 : 3;
  if (state.blocked.length >= blockLimit) return { ok: false, error: `Your block list is full (${blockLimit} tasks).` };
  if (state.active && (state.active.taskId !== taskId || state.active.brokerLevel !== broker)) {
    return { ok: false, error: 'Finish the active contract before blocking another task.' };
  }
  for (const affectedBroker of task.brokerLevels) {
    const current = eligibleTasks(tasks, affectedBroker, state.blocked).length;
    if (current - 1 < OFFER_COUNT) {
      return { ok: false, error: 'Blocking would leave fewer than six tasks at a broker.' };
    }
  }
  const replacements: Partial<Record<InquisitionBrokerLevel, string[]>> = {};
  for (const level of INQUISITION_BROKER_LEVELS) {
    const board = state.boards[level];
    if (!board) continue;
    if (!validBoard(board, tasks, level, state.blocked)) return { ok: false, error: 'A broker board is invalid and requires recovery.' };
    if (board.includes(taskId)) {
      const candidates = eligibleTasks(tasks, level, [...state.blocked, taskId]).filter((candidate) => !board.includes(candidate.id));
      if (candidates.length === 0) return { ok: false, error: 'The blocked task cannot be replaced on a broker board.' };
      const replacement = chooseTask(candidates, rng).id;
      replacements[level] = board.map((id) => id === taskId ? replacement : id);
    }
  }
  if (!spendMarks(storage, 200)) return { ok: false, error: 'Blocking requires 200 Broker Marks.' };
  state.blocked.push(taskId);
  if (state.active?.taskId === taskId) {
    state.active = null;
    state.streak = 0;
  }
  Object.assign(state.boards, replacements);
  return { ok: true, cost: 200 };
}
