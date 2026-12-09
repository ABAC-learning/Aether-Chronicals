import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptInquisitionContract,
  blockInquisitionTask,
  buyInquisitionGear,
  buyInquisitionUpgrade,
  canDamageInquisitionTarget,
  completeInquisitionContract,
  createInquisitionState,
  generateInquisitionOffers,
  hasRoomAfterInquisitionRecipe,
  inquisitionRegenHp,
  inquisitionMarkReward,
  HAVEN_INQUISITION_TASKS,
  openInquisitionBoard,
  recordInquisitionKill,
  rebindInquisitionWeapon,
  rerollInquisitionBoard,
  skipInquisitionContract,
  type InquisitionCategory,
  type InquisitionTask,
} from './inquisition';
import { addToBankSlots, areAllSkillsMaxed, checkCompanionEquipRequirement, checkEquipRequirement, computeUnitGearBonuses, createDefaultSave, createNewGamePlusSave, getBankTabSlots, getSkillUnlockEntries, migrateSaveData } from './rules';
import { INQUISITION_SHOP_GEAR, INQUISITION_SHOP_UNIQUES, ITEMS_DEF, MONSTERS_DEF, RECIPES_DEF } from './data';
import { isPlayerTradable } from './itemTrade';
import { createInitialMarketplace, ensureMarketItem, postBuyOrder, postSellOrder } from './marketplace';
import { buildWorldMap, createInitialEnemies, populateWorldObjects } from './worldMap';
import type { InventorySlot } from './types';

const tasks: InquisitionTask[] = (['infected', 'standard', 'boss'] as InquisitionCategory[]).flatMap((category) =>
  Array.from({ length: 7 }, (_, index) => ({
    id: `${category}_${index}`,
    targetId: `${category}_target_${index}`,
    category,
    brokerLevels: [1, 10] as const,
    count: 2,
  })),
);
const fixed = () => 0.1;

test('offer boards draw six unique tasks with 75/20/5 category boundaries', () => {
  for (const [roll, category] of [[0, 'infected'], [0.749, 'infected'], [0.75, 'standard'], [0.949, 'standard'], [0.95, 'boss']] as const) {
    let first = true;
    const offers = generateInquisitionOffers(tasks, 1, ['infected_0'], () => {
      if (first) { first = false; return roll; }
      return 0;
    });
    assert.equal(offers[0].category, category);
    assert.equal(offers.length, 6);
    assert.equal(new Set(offers.map((offer) => offer.id)).size, 6);
    assert.ok(!offers.some((offer) => offer.id === 'infected_0'));
  }
  assert.throws(() => generateInquisitionOffers(tasks.slice(0, 5), 1, []), /at least six/);
  assert.throws(() => generateInquisitionOffers([...tasks, tasks[0]], 1, []), /duplicate/);
  assert.throws(() => generateInquisitionOffers(tasks, 1, [], () => 1), RangeError);
  const limited = [tasks[0], ...tasks.filter((task) => task.category === 'standard').slice(0, 5)];
  assert.equal(generateInquisitionOffers(limited, 1, [], () => 0).filter((task) => task.category === 'standard').length, 5);
});

test('reroll is saved until a contract from the same or higher broker is completed', () => {
  const state = createInquisitionState();
  assert.equal(openInquisitionBoard(state, tasks, 10, 9, fixed).ok, false);
  assert.equal(openInquisitionBoard(state, tasks, 10, 10, fixed).ok, true);
  const firstBoard = [...state.boards[10]!];
  assert.equal(openInquisitionBoard(state, tasks, 10, 10, () => 0.99).ok, true);
  assert.deepEqual(state.boards[10], firstBoard);
  assert.equal(rerollInquisitionBoard(state, tasks, 10, 10, fixed).ok, true);
  assert.equal(openInquisitionBoard(state, tasks, 1, 10, fixed).ok, true);
  assert.equal(rerollInquisitionBoard(state, tasks, 1, 10, fixed).ok, false);

  const lowTask = state.boards[1]![0];
  assert.equal(acceptInquisitionContract(state, tasks, 1, lowTask, 10, 'bronze_scimitar').ok, true);
  const target = tasks.find((task) => task.id === lowTask)!.targetId;
  recordInquisitionKill(state, tasks, 'wrong_target');
  assert.equal(state.active?.progress, 0);
  recordInquisitionKill(state, tasks, target);
  assert.equal(completeInquisitionContract(state, tasks).ok, false);
  recordInquisitionKill(state, tasks, target);
  assert.equal(completeInquisitionContract(state, tasks).ok, true);
  assert.equal(state.rerollUsedAt, 10);
  assert.equal(rerollInquisitionBoard(state, tasks, 10, 10, fixed).ok, false);

  const highTask = state.boards[10]![0];
  assert.equal(acceptInquisitionContract(state, tasks, 10, highTask, 10, 'bronze_scimitar').ok, true);
  const highTarget = tasks.find((task) => task.id === highTask)!.targetId;
  recordInquisitionKill(state, tasks, highTarget);
  recordInquisitionKill(state, tasks, highTarget);
  assert.equal(completeInquisitionContract(state, tasks).ok, true);
  assert.equal(state.rerollUsedAt, null);
});

test('skip and block spend marks atomically and protect six-task pools', () => {
  const state = createInquisitionState();
  const storage: { inventory: (InventorySlot | null)[]; bank: (InventorySlot | null)[]; bankPlaceholders: boolean } = {
    inventory: [{ id: 'broker_marks', qty: 30 }],
    bank: [{ id: 'broker_marks', qty: 20 }],
    bankPlaceholders: true,
  };
  openInquisitionBoard(state, tasks, 1, 1, fixed);
  const selected = state.boards[1]![0];
  acceptInquisitionContract(state, tasks, 1, selected, 1, 'bronze_scimitar');
  assert.equal(skipInquisitionContract(state, { ...storage, bank: [] }).ok, false);
  assert.equal(state.active?.taskId, selected);
  assert.equal(storage.inventory[0]?.qty, 30);
  assert.deepEqual(skipInquisitionContract(state, storage), { ok: true, cost: 50 });
  assert.equal(storage.inventory[0], null);
  assert.equal(storage.bank[0]?.qty, 0);
  assert.equal(state.active, null);

  const blockState = createInquisitionState();
  const six = tasks.slice(0, 6);
  storage.bank[0]!.qty = 200;
  assert.equal(blockInquisitionTask(blockState, six, 1, six[0].id, 1, storage).ok, false);
  assert.equal(storage.bank[0]?.qty, 200);
  assert.deepEqual(blockState.blocked, []);
  const seven = tasks.slice(0, 7);
  openInquisitionBoard(blockState, seven, 1, 1, fixed);
  rerollInquisitionBoard(blockState, seven, 1, 1, fixed);
  const boardBefore = [...blockState.boards[1]!];
  const blocked = boardBefore[0];
  assert.deepEqual(blockInquisitionTask(blockState, seven, 1, blocked, 1, storage, fixed), { ok: true, cost: 200 });
  assert.equal(storage.bank[0]?.qty, 0);
  assert.deepEqual(blockState.blocked, [blocked]);
  assert.equal(blockState.boards[1]!.length, 6);
  assert.equal(new Set(blockState.boards[1]).size, 6);
  assert.deepEqual(blockState.boards[1]!.slice(1), boardBefore.slice(1));
  assert.equal(blockState.rerollUsedAt, 1);
  assert.equal(rerollInquisitionBoard(blockState, seven, 1, 1, fixed).ok, false);
  assert.equal(blockInquisitionTask(blockState, seven, 1, seven[1].id, 1, storage).ok, false);
});

test('blocking protects every affected broker and invalid boards do not refresh', () => {
  const catalog = [
    ...tasks.slice(0, 6),
    { ...tasks[6], brokerLevels: [1] as const },
  ];
  const state = createInquisitionState();
  const storage = { inventory: [{ id: 'broker_marks', qty: 200 }], bank: [] };
  assert.equal(blockInquisitionTask(state, catalog, 1, catalog[0].id, 1, storage).ok, false);
  assert.equal(storage.inventory[0].qty, 200);
  openInquisitionBoard(state, catalog, 1, 1, fixed);
  state.boards[1]![0] = 'missing';
  assert.equal(openInquisitionBoard(state, catalog, 1, 1, fixed).ok, false);
  assert.equal(rerollInquisitionBoard(state, catalog, 1, 1, fixed).ok, false);
});

test('contract state survives save migration and New Game+', () => {
  const old = createDefaultSave();
  delete old.inquisition;
  delete old.skills.inquisition;
  assert.deepEqual(migrateSaveData(old).inquisition, createInquisitionState());
  assert.equal(migrateSaveData(old).skills.inquisition.lvl, 1);
  const mastered = createDefaultSave();
  for (const [id, skill] of Object.entries(mastered.skills)) {
    if (id !== 'inquisition') skill.lvl = 100;
  }
  assert.equal(areAllSkillsMaxed(mastered.skills), true);
  const save = createDefaultSave();
  const state = save.inquisition!;
  openInquisitionBoard(state, tasks, 10, 10, fixed);
  rerollInquisitionBoard(state, tasks, 10, 10, fixed);
  acceptInquisitionContract(state, tasks, 10, state.boards[10]![0], 10, 'bronze_scimitar');
  state.blocked.push('standard_0');
  const migrated = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(migrated.inquisition, state);
  const next = createNewGamePlusSave(migrated);
  assert.deepEqual(next.inquisition, state);
  next.inquisition!.blocked.push('standard_1');
  assert.deepEqual(migrated.inquisition!.blocked, ['standard_0']);
});

test('every Haven contract has a real, nearby spawned target', () => {
  buildWorldMap();
  populateWorldObjects();
  const enemies = createInitialEnemies();
  for (const task of HAVEN_INQUISITION_TASKS) {
    assert.ok(MONSTERS_DEF[task.targetId], task.id);
    assert.ok(enemies.some((enemy) => enemy.typeId === task.targetId && Math.hypot(enemy.x - 66, enemy.y - 445) < 70), task.id);
  }
});

test('infected wards require the matching contract and equipped weapon, and never permit guard damage', () => {
  const state = createInquisitionState();
  openInquisitionBoard(state, HAVEN_INQUISITION_TASKS, 1, 1, () => 0);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'bronze_scimitar', 'party'), false);
  assert.equal(acceptInquisitionContract(state, HAVEN_INQUISITION_TASKS, 1, 'infected_cow', 1, null).ok, false);
  assert.equal(acceptInquisitionContract(state, HAVEN_INQUISITION_TASKS, 1, 'infected_cow', 1, 'bronze_scimitar').ok, true);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'bronze_scimitar', 'party'), true);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'oak_shortbow', 'party'), false);
  assert.equal(rebindInquisitionWeapon(state, HAVEN_INQUISITION_TASKS, null).ok, false);
  assert.equal(rebindInquisitionWeapon(state, HAVEN_INQUISITION_TASKS, 'oak_shortbow').ok, true);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'oak_shortbow', 'party'), true);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'bronze_scimitar', 'party'), false);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_goblin', 'bronze_scimitar', 'party'), false);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'infected_cow', 'bronze_scimitar', 'guard'), false);
  assert.equal(canDamageInquisitionTarget(state, HAVEN_INQUISITION_TASKS, 'pasture_cow', null, 'guard'), true);
});

test('broker gear purchases enforce levels and atomically spend inventory and bank marks', () => {
  const item = INQUISITION_SHOP_GEAR[0];
  const storage: { inventory: (InventorySlot | null)[]; bank: (InventorySlot | null)[]; bankPlaceholders: boolean } = {
    inventory: [{ id: 'broker_marks', qty: 100 }, null],
    bank: [{ id: 'broker_marks', qty: item.price - 100 }],
    bankPlaceholders: true,
  };
  const original = structuredClone(storage);
  assert.equal(buyInquisitionGear(storage, item.id, item.level - 1).ok, false);
  assert.equal(buyInquisitionGear(storage, 'unknown', 100).ok, false);
  assert.deepEqual(storage, original);
  assert.deepEqual(buyInquisitionGear(storage, item.id, item.level), { ok: true, cost: item.price });
  assert.deepEqual(storage.inventory[0], { id: item.id, qty: 1 });
  assert.equal(storage.bank[0]?.qty, 0);

  const full = { inventory: [{ id: 'bronze_pick', qty: 1 }], bank: [{ id: 'broker_marks', qty: item.price }] };
  assert.equal(buyInquisitionGear(full, item.id, item.level).ok, false);
  assert.equal(full.bank[0].qty, item.price);
  const scarce = { inventory: [null], bank: [{ id: 'broker_marks', qty: item.price - 1 }] };
  assert.equal(buyInquisitionGear(scarce, item.id, item.level).ok, false);
  assert.equal(scarce.bank[0].qty, item.price - 1);
});

test('broker gear smelts and trims into untradable bankable equipment', () => {
  const smelting = RECIPES_DEF.furnace.find((recipe) => recipe.out === 'black_titanium');
  assert.deepEqual(smelting?.req, { black_tar: 1 });
  const market = createInitialMarketplace(1000);
  const save = createDefaultSave();
  for (const entry of INQUISITION_SHOP_GEAR) {
    const trimmed = `${entry.id}_trimmed`;
    const recipe = RECIPES_DEF.anvil.find((candidate) => candidate.out === trimmed);
    assert.deepEqual(recipe?.req, { [entry.id]: 1, black_titanium: 3 });
    assert.equal(recipe?.lvl, entry.level);
    for (const id of [entry.id, trimmed]) {
      assert.equal(isPlayerTradable(id), false);
      assert.equal(ensureMarketItem(market, id), null);
      assert.equal(postBuyOrder(market, id, 1, 1, 1000).ok, false);
      assert.equal(postSellOrder(market, id, 1, 1, 1).ok, false);
      assert.equal(addToBankSlots(save.bank, id, 1), 1);
    }
  }
  const loaded = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.ok(INQUISITION_SHOP_GEAR.every(({ id }) =>
    loaded.bank.some((slot) => slot?.id === id) && loaded.bank.some((slot) => slot?.id === `${id}_trimmed`)));
});

test('Inquisition forging can use slots freed by its ingredients', () => {
  const smelting = RECIPES_DEF.furnace.find((recipe) => recipe.out === 'black_titanium')!;
  const entry = INQUISITION_SHOP_GEAR[0];
  const trimming = RECIPES_DEF.anvil.find((recipe) => recipe.out === `${entry.id}_trimmed`)!;

  assert.equal(hasRoomAfterInquisitionRecipe([{ id: 'black_tar', qty: 1 }], smelting), true);
  assert.equal(hasRoomAfterInquisitionRecipe([{ id: 'black_tar', qty: 2 }], smelting), false);
  assert.equal(hasRoomAfterInquisitionRecipe([
    { id: entry.id, qty: 1 },
    { id: 'black_titanium', qty: 4 },
  ], trimming), true);
  assert.equal(hasRoomAfterInquisitionRecipe([
    { id: entry.id, qty: 1 },
    { id: 'black_titanium', qty: 2 },
  ], trimming), false);
});

test('milestone uniques are purchasable, untradable and eligible for the set where applicable', () => {
  const market = createInitialMarketplace(1000);
  for (const entry of INQUISITION_SHOP_UNIQUES) {
    const storage = { inventory: [null] as (InventorySlot | null)[], bank: [{ id: 'broker_marks', qty: entry.price }] };
    assert.equal(buyInquisitionGear(storage, entry.id, entry.level - 1).ok, false);
    assert.equal(buyInquisitionGear(storage, entry.id, entry.level).ok, true);
    assert.equal(storage.inventory[0]?.id, entry.id);
    assert.equal(isPlayerTradable(entry.id), false);
    assert.equal(ensureMarketItem(market, entry.id), null);
    const def = ITEMS_DEF[entry.id];
    if (def.slot === 'mainhand' || def.slot === 'helm') {
      const equipment = {
        helm: 'inquisition_25_helm_trimmed',
        chest: 'inquisition_25_chest_trimmed',
        legs: 'inquisition_25_legs_trimmed',
        mainhand: 'inquisition_25_weapon_trimmed',
        [def.slot]: entry.id,
      };
      assert.equal(computeUnitGearBonuses(equipment).inquisitionSetPieces, 4);
    }
  }
});

test('Inquisition gear guide levels match hero and companion equip requirements', () => {
  const entries = getSkillUnlockEntries('inquisition');
  const companion = { name: 'Test Vanguard', cls: 'vanguard', lockedSkill: 'melee' as const };
  for (const item of [...INQUISITION_SHOP_GEAR, ...INQUISITION_SHOP_UNIQUES]) {
    const ids = 'source' in item ? [item.id] : [item.id, `${item.id}_trimmed`];
    for (const id of ids) {
      const def = ITEMS_DEF[id];
      assert.equal(def.inquisitionReqLvl, item.level, id);
      assert.equal(entries.find((entry) => entry.itemId === id)?.level, item.level, id);
      const skills = Object.fromEntries(['melee', 'ranged', 'sorcery', 'defence', 'devotion'].map((skill) => [skill, { xp: 0, lvl: 100 }]));
      skills.inquisition = { xp: 0, lvl: item.level - 1 };
      assert.equal(checkEquipRequirement(def, skills).skillId, 'inquisition', id);
      if (!def.style || def.style === 'melee') {
        assert.equal(checkCompanionEquipRequirement(def, companion, skills).skillId, 'inquisition', id);
      }
      skills.inquisition.lvl = item.level;
      assert.equal(checkEquipRequirement(def, skills).canEquip, true, id);
      if (!def.style || def.style === 'melee') {
        assert.equal(checkCompanionEquipRequirement(def, companion, skills).canEquip, true, id);
      }
      const combatSkill = def.style || 'defence';
      skills[combatSkill].lvl = item.level - 1;
      assert.equal(checkEquipRequirement(def, skills).canEquip, false, id);
      skills.melee.lvl = item.level - 1;
      assert.equal(checkCompanionEquipRequirement(def, companion, skills).canEquip, false, id);
    }
  }
  const skills = { melee: { xp: 0, lvl: 100 }, inquisition: { xp: 0, lvl: 1 } };
  assert.equal(checkEquipRequirement(ITEMS_DEF.iron_scimitar, skills).canEquip, true);
  skills.inquisition.lvl = 100;
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.inquisition_65_bow, companion, skills).canEquip, false);
  const bank = [{ id: 'inquisition_25_weapon', qty: 1 }];
  assert.equal(getBankTabSlots(bank, 'class:vanguard').length, 1);
});

test('milestone passives improve equipment stats and renewal boots heal exactly every five ticks', () => {
  const blade = ITEMS_DEF.inquisition_13_blade;
  const gear = computeUnitGearBonuses({ mainhand: 'inquisition_13_blade' });
  assert.equal(gear.pwr, blade.pwr! * 1.02 * 1.03);
  assert.equal(inquisitionRegenHp(50, 125, 4, 'inquisition_100_boots'), 50);
  assert.equal(inquisitionRegenHp(50, 125, 5, 'inquisition_100_boots'), 51.25);
  assert.equal(inquisitionRegenHp(124, 125, 10, 'inquisition_100_boots'), 125);
  assert.equal(inquisitionRegenHp(0, 125, 5, 'inquisition_100_boots'), 0);
  assert.equal(inquisitionRegenHp(50, 125, 5, 'steel_boots'), 50);
});

test('permanent broker upgrades spend Marks once, survive saves and reward streaks', () => {
  const state = createInquisitionState();
  const storage = { inventory: [null] as (InventorySlot | null)[], bank: [{ id: 'broker_marks', qty: 2500 }] };
  assert.equal(buyInquisitionUpgrade(state, storage, 'markBoost', 24).ok, false);
  assert.equal(storage.bank[0].qty, 2500);
  assert.equal(buyInquisitionUpgrade(state, storage, 'markBoost', 25).ok, true);
  assert.equal(buyInquisitionUpgrade(state, storage, 'markBoost', 25).ok, false);
  assert.equal(buyInquisitionUpgrade(state, storage, 'streakBoost', 50).ok, true);
  assert.equal(storage.bank[0].qty, 0);
  assert.equal(inquisitionMarkReward(state, 60), 78);
  state.streak = 4;
  assert.equal(inquisitionMarkReward(state, 60), 90);
  state.active = { taskId: tasks[0].id, brokerLevel: 1, progress: 0 };
  const skipStorage = { inventory: [{ id: 'broker_marks', qty: 50 }], bank: [] };
  assert.equal(skipInquisitionContract(state, skipStorage).ok, true);
  assert.equal(state.streak, 0);
  const save = createDefaultSave();
  save.inquisition = state;
  const migrated = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(migrated.inquisition?.upgrades, state.upgrades);
  assert.deepEqual(createNewGamePlusSave(migrated).inquisition?.upgrades, state.upgrades);
});

test('block upgrade expands the limit without bypassing the six-task safeguard', () => {
  const state = createInquisitionState();
  state.blocked = tasks.slice(0, 3).map((task) => task.id);
  const storage = { inventory: [{ id: 'broker_marks', qty: 1000 }], bank: [] };
  assert.equal(blockInquisitionTask(state, tasks, 1, tasks[3].id, 100, storage).ok, false);
  assert.equal(storage.inventory[0].qty, 1000);
  assert.equal(buyInquisitionUpgrade(state, storage, 'extraBlocks', 100).ok, true);
  assert.equal(blockInquisitionTask(state, tasks, 1, tasks[3].id, 100, storage).ok, true);
  assert.equal(storage.inventory[0].qty, 200);
});

test('trimmed equipment grants 2% per qualifying piece and 10% for all four', () => {
  const slots = ['helm', 'chest', 'legs', 'mainhand'] as const;
  const parts = ['helm', 'chest', 'legs', 'weapon'] as const;
  const baseline = Object.fromEntries(slots.map((slot, index) => [slot, `inquisition_25_${parts[index]}`]));
  const base = computeUnitGearBonuses(baseline);
  for (let count = 0; count <= 4; count++) {
    const equipment = Object.fromEntries(slots.map((slot, index) =>
      [slot, `${baseline[slot]}${index < count ? '_trimmed' : ''}`]));
    const result = computeUnitGearBonuses(equipment);
    assert.equal(result.inquisitionSetPieces, count);
    const multiplier = count === 4 ? 1.1 : 1 + count * 0.02;
    for (const stat of ['acc', 'pwr', 'arm'] as const) {
      assert.ok(Math.abs(result[stat] - base[stat] * multiplier) < 1e-9, `${count} pieces: ${stat}`);
    }
  }
  assert.equal(ITEMS_DEF.inquisition_25_helm.inquisitionSetPiece, undefined);
});
