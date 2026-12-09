import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_EQUIP_SLOTS,
  addToBankSlots,
  areAllSkillsMaxed,
  buildCharacterFaceMeshTopology,
  checkCompanionEquipRequirement,
  checkEquipRequirement,
  clampCameraZoom,
  COMPANION_UNLOCK_LEVELS,
  computeAlignedCellUV,
  computeCombatHitXp,
  computeCombatLevelFromSkills,
  computeCombatStanceModifiers,
  computeCookingActionTicks,
  computeDamageToGuard,
  computeDiminishingCombatXp,
  computeEnemyIncomingDamage,
  computeEnemyOutOfCombatRegen,
  computeGearCombatOutput,
  computeGuardStrikeDamage,
  computeNodeMaxYields,
  computeSkillActionTicks,
  computeSquadRoleAction,
  computeUnitGearBonuses,
  createDefaultAppearance,
  createDefaultSave,
  createNewGamePlusSave,
  createDefaultTutorialState,
  createFogGrid,
  createInitialWeatherState,
  decodeFogGrid,
  DEFAULT_TICK_MS,
  encodeFogGrid,
  classifyGroundLootTier,
  computeCenteredPointerLayout,
  estimateCombatTtkSeconds,
  findPathAStar,
  formatStackQty,
  GAMBIT_UNLOCK_LEVEL,
  generateMipmapLevelRGBA,
  getArmorTier,
  getArmorTierPenalty,
  getArmorWarningColor,
  getCompanionClassLock,
  getBankTabSlots,
  getFishingSpotVisualState,
  getLevelUpMilestoneTier,
  getLevelUpUnlocksSummary,
  getMobLevelDiffStyle,
  getRaceBonuses,
  getStackQtyTier,
  getSkillXpMultiplier,
  getResourceRespawnSeconds,
  getSkillUnlockEntries,
  getTriangleMultiplier,
  getTutorialPointerTarget,
  getUnlockedCompanions,
  getWeatherBiomeForTile,
  hitTestWorldTarget,
  isButterflySpecies,
  isCompanionUnlocked,
  isGambitSystemUnlocked,
  isSongbirdSpecies,
  isValidNpcStationRoute,
  levelForXp,
  MAX_CAMERA_ZOOM,
  MAX_BANK_SLOTS,
  MAX_BANK_STACK_QTY,
  MAX_BANK_COIN_STACK_QTY,
  migrateSaveData,
  MIN_CAMERA_ZOOM,
  normalizeCombatStance,
  pickNextWeather,
  recordInquisitionTutorialEvent,
  resolveSmoothStep,
  revealFogCircle,
  rollMonsterLoot,
  selectGuardTarget,
  selectSpriteAnimFrame,
  smoothPathWaypoints,
  stackBankSlots,
  sortStationRecipes,
  stepWeatherState,
  stepWildlifeEntity,
  TOTAL_PARTY_SLOTS,
  topUpAllItems,
  TUTORIAL_STEPS,
  WEATHER_DEFS,
  xpForLevel,
} from './rules';
import {
  buildSparklineSvg,
  cancelMarketOrder,
  collectMarketOrder,
  createInitialMarketplace,
  ensureMarketItem,
  getMarketPriceChangePct,
  isMarketplaceUnlocked,
  MARKET_CATALOG_IDS,
  migrateMarketplaceState,
  postBuyOrder,
  postSellOrder,
  tickMarketplacePrices,
} from './marketplace';
import {
  buildRolePresetGambits,
  createEmptyBuffs,
  DEFAULT_STARTER_GAMBITS,
  evaluateUnitGambits,
  GAMBIT_CONDITIONS,
} from './gambits';
import { APPEARANCE_PALETTES, BOUNTIES_DEF, ITEMS_DEF, MONSTERS_DEF, PETS_DEF, RACES_DEF, RECIPES_DEF, SKILLS_DEF, SQUAD_CLASSES, WAYPOINTS_DEF } from './data';
import { isPlayerTradable } from './itemTrade';
import { equipOutfit, getOutfitVisuals, HOUSES, HOUSE_INTERIOR, HOUSE_PRICE, OUTFITS, purchaseHouse } from './housing';
import {
  MAX_THUG_GROUP_SIZE,
  pickThugTypeId,
  rollThugGear,
  rollThugGroupSize,
  stripAetherDeathLoot,
} from './aether';
import { TOWN_CENTERS, levelAt } from './worldLayout';
import { getItemSvg, getPetSvg, getSkillSvg } from './svgIcons';
import type { EquipSlot, InventorySlot, RaceId, RecipeDef } from './types';
import {
  AETHER_GATES,
  BOSS_SANCTUARIES,
  createAmbientWildlife,
  createCityGuards,
  createInitialEnemies,
  createTownNpcs,
  getAetherBand,
  getAetherThugLevel,
  getTile,
  getZoneAt,
  isInAetherZone,
  isInsideBossSanctuary,
  isStationOrBlockedTile,
  isWalkable,
  MAINLAND_SIZE,
  MAP_H,
  MAP_W,
  relocateFromTrainingFence,
  TRAINING_COURTYARD_BOUNDS,
  WORLD_BUILDINGS,
  WORLD_CENTER_X,
  WORLD_CENTER_Y,
  WORLD_OBJECTS,
  T_PLAZA,
  T_FENCE,
  T_ROAD,
  T_SAND,
  T_WATER,
} from './worldMap';

test('Trapping and taming progress to level 90 with a spawned node, charm and pouch per tier', () => {
  const traps = WORLD_OBJECTS.filter((o) => o.type === 'trap');
  for (const lvl of [1, 18, 35, 55, 70, 80, 90]) {
    const nodes = traps.filter((o) => o.reqLvl === lvl);
    assert.ok(nodes.length > 0, `trap node at ${lvl}`);
    for (const n of nodes) {
      assert.ok(n.charmId && ITEMS_DEF[n.charmId], 'charm defined');
      assert.ok(n.trapReq && ITEMS_DEF[n.trapReq], 'trap item defined');
    }
  }
  const pouches = RECIPES_DEF.pouches ?? RECIPES_DEF.workbench.filter((r) => r.skill === 'taming');
  const taming = pouches.filter((r) => r.skill === 'taming');
  assert.ok(Math.max(...taming.map((r) => r.lvl)) >= 80);
  for (const r of taming) {
    const pet = ITEMS_DEF[r.out].petId;
    assert.ok(pet && PETS_DEF[pet], `pet for ${r.out}`);
  }
});
test('XP and level curve progression', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(levelForXp(0), 1);
  assert.equal(xpForLevel(2), 146, 'Early levels require about four level-2 cow kills');
  assert.equal(xpForLevel(21) - xpForLevel(20), Math.floor((15 * 20 + 32 * Math.pow(2, 20 / 12.5)) * 6));
  assert.equal(xpForLevel(31) - xpForLevel(30), Math.floor((15 * 30 + 32 * Math.pow(2, 30 / 12.5)) * 12));
  const xp25 = xpForLevel(25);
  assert.ok(xp25 > 0);
  assert.equal(levelForXp(xp25), 25);
  assert.equal(levelForXp(xp25 - 1), 24);
});

test('Stack quantity formatting and color tiers honor the requested thresholds', () => {
  assert.equal(formatStackQty(99_999), '99,999');
  assert.equal(formatStackQty(100_000), '100K');
  assert.equal(formatStackQty(999_999), '999.9K');
  assert.equal(formatStackQty(1_000_000), '1M');
  assert.equal(formatStackQty(999_999_999), '999.9M');
  assert.equal(formatStackQty(1_000_000_000), '1B');
  assert.equal(getStackQtyTier(99_999), 'yellow');
  assert.equal(getStackQtyTier(100_000), 'green');
  assert.equal(getStackQtyTier(1_000_000), 'blue');
  assert.equal(getStackQtyTier(1_000_000_000), 'white');
});

test('Non-combat skills receive 4x XP while combat skills and Devotion stay unchanged', () => {
  for (const skillId of ['woodcutting', 'mining', 'smithing', 'fishing', 'cooking', 'crafting', 'trapping', 'taming']) {
    assert.equal(getSkillXpMultiplier(skillId), 4, `${skillId} should receive quadruple XP`);
  }
  for (const skillId of ['health', 'melee', 'ranged', 'sorcery', 'defence', 'devotion']) {
    assert.equal(getSkillXpMultiplier(skillId), 1, `${skillId} should retain its current XP rate`);
  }
});

test('Legacy XP migration preserves skill level and progress; New Game+ requires mastery', () => {
  const fresh = createDefaultSave();
  const legacyXp = 30;
  const migrated = migrateSaveData({
    ...fresh,
    version: 7,
    skills: { ...fresh.skills, melee: { xp: legacyXp, lvl: 1 } },
  });
  assert.equal(migrated.skills.melee.lvl, 1);
  assert.ok(migrated.skills.melee.xp > 0);
  assert.ok(migrated.skills.melee.xp < xpForLevel(2));
  assert.equal(areAllSkillsMaxed(fresh.skills), false);

  const mastered = {
    ...fresh,
    skills: Object.fromEntries(Object.keys(fresh.skills).map((id) => [id, { xp: xpForLevel(100), lvl: 100 }])),
    newGamePlusCount: 2,
  };
  assert.equal(areAllSkillsMaxed(mastered.skills), true);
  const next = createNewGamePlusSave(mastered);
  assert.equal(next.newGamePlusCount, 3);
  assert.equal(next.skills.melee.lvl, 100);
  assert.equal(next.playerName, mastered.playerName);
  assert.equal(next.inventory[0]?.id, 'coins');
  assert.equal(next.inventory[0]?.qty, 120);
});

test('Combat triangle multipliers', () => {
  assert.equal(getTriangleMultiplier('melee', 'ranged'), 1.5);
  assert.equal(getTriangleMultiplier('ranged', 'sorcery'), 1.5);
  assert.equal(getTriangleMultiplier('sorcery', 'melee'), 1.5);
  assert.equal(getTriangleMultiplier('ranged', 'melee'), 0.75);
  assert.equal(getTriangleMultiplier('melee', 'melee'), 1.0);
});

test('A* pathfinding avoids obstacles and reaches destination', () => {
  const blocked = new Set(['2,1', '2,2', '2,3']);
  const path = findPathAStar(1, 2, 3, 2, 6, 6, (x, y) => !blocked.has(`${x},${y}`));
  assert.ok(path && path.length > 2);
  assert.deepEqual(path[path.length - 1], { x: 3, y: 2 });
  for (const step of path) {
    assert.equal(blocked.has(`${step.x},${step.y}`), false);
  }
});

test('Monster loot roll includes guaranteed drops', () => {
  const loot = rollMonsterLoot('pasture_cow', 0, () => 0.5);
  const ids = loot.items.map((i) => i.id);
  assert.ok(ids.includes('bones'));
  assert.ok(ids.includes('raw_cowhide'));
  assert.ok(ids.includes('raw_beef'));
});

test('Default save and migration preserve required fields, 6-char roster (1 Hero + 5 Companions), 512x512 spawn, and starter gambits', () => {
  const def = createDefaultSave();
  assert.equal(def.inventory.length, 28);
  assert.equal(def.bank.length, MAX_BANK_SLOTS);
  assert.equal(def.squad.length, 5);
  assert.equal(1 + def.squad.length, TOTAL_PARTY_SLOTS);
  assert.deepEqual({ x: def.player.x, y: def.player.y }, { x: 48, y: 463 });
  assert.ok(def.unlockedGambits && def.unlockedGambits.length >= DEFAULT_STARTER_GAMBITS.length);
  assert.ok(def.playerGambits && def.playerGambits.length >= 2);
  for (const sq of def.squad) {
    assert.ok(Array.isArray(sq.gambits) && sq.gambits.length >= 2);
  }

  const base = createDefaultSave();
  const migrated = migrateSaveData({ playerName: 'TestHero', version: 4, player: { ...base.player, x: 80, y: 79 } });
  assert.equal(migrated.playerName, 'TestHero');
  assert.equal(migrated.squad.length, 5);
  assert.equal(migrated.unlockedWaypoints[0], 'haven');
  assert.ok(migrated.version >= 6);
  assert.deepEqual({ x: migrated.player.x, y: migrated.player.y }, { x: 48, y: 463 });
  assert.ok(migrated.exploredFog && migrated.exploredFog.length > 0);
  assert.ok(migrated.unlockedGambits && migrated.unlockedGambits.includes('foe_leader_target'));
});

test('New clothing styles survive saving and migration for the hero and companions', () => {
  const save = createDefaultSave();
  save.playerAppearance.outfitStyle = 'corsair';
  save.squad[0].appearance.outfitStyle = 'moonlit';

  const migrated = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.equal(migrated.playerAppearance.outfitStyle, 'corsair');
  assert.equal(migrated.squad[0].appearance.outfitStyle, 'moonlit');
  assert.equal(migrateSaveData({}).playerAppearance.outfitStyle, 'adventurer');
});

test('Face shapes persist for the hero and companions while older saves use the classic shape', () => {
  const save = createDefaultSave();
  save.playerAppearance.faceShape = 'heart';
  save.squad[0].appearance.faceShape = 'square';
  const migrated = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.equal(migrated.playerAppearance.faceShape, 'heart');
  assert.equal(migrated.squad[0].appearance.faceShape, 'square');
  const oldSave = JSON.parse(JSON.stringify(save));
  delete oldSave.playerAppearance.faceShape;
  delete oldSave.squad[0].appearance.faceShape;
  const legacy = migrateSaveData(oldSave);
  assert.equal(legacy.playerAppearance.faceShape, 'classic');
  assert.equal(legacy.squad[0].appearance.faceShape, 'classic');
  assert.equal(createDefaultAppearance({ bodyType: 'female' }).faceShape, 'classic');
});

test('Save migration preserves an expanded bank for the all-items cheat', () => {
  const save = createDefaultSave();
  save.bank[0] = { id: 'aether_shard', qty: 250_000 };
  const migrated = migrateSaveData(save);
  assert.equal(migrated.bank.length, MAX_BANK_SLOTS);
  const shardStacks = migrated.bank.filter((slot) => slot?.id === 'aether_shard');
  assert.equal(shardStacks.reduce((total, slot) => total + (slot?.qty || 0), 0), 250_000);
  assert.ok(shardStacks.every((slot) => (slot?.qty || 0) <= MAX_BANK_STACK_QTY));
});

test('Bank slots enforce capacity and split stacks at 100,000 items', () => {
  const bank: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  const inserted = addToBankSlots(bank, 'aether_shard', 250_000);
  assert.equal(inserted, 250_000);
  assert.deepEqual(
    bank.filter((slot) => slot?.id === 'aether_shard').map((slot) => slot?.qty),
    [MAX_BANK_STACK_QTY, MAX_BANK_STACK_QTY, 50_000],
  );
  assert.equal(addToBankSlots(bank, 'feather', 100_000), 100_000);
  assert.equal(bank.length, MAX_BANK_SLOTS);

  const fullBank = Array.from({ length: MAX_BANK_SLOTS }, (_, index) => ({
    id: `item_${index}`,
    qty: 1,
  }));
  assert.equal(addToBankSlots(fullBank, 'aether_shard', 1), 0);
});

test('A 200-slot bank migrates with enough room for every item type', () => {
  const entries = Object.entries(ITEMS_DEF);
  const initialEntries = entries.filter(([id]) => id !== 'tin_ore').slice(0, 200);
  const initialIds = new Set(initialEntries.map(([id]) => id));
  const save = createDefaultSave();
  save.bank = initialEntries.map(([id]) => ({ id, qty: 1 }));

  const migrated = migrateSaveData(save);
  assert.equal(migrated.bank.length, MAX_BANK_SLOTS);
  for (const [id] of initialEntries) {
    assert.ok(migrated.bank.some((slot) => slot?.id === id && slot.qty === 1), id);
  }
  for (const [id] of entries.filter(([id]) => !initialIds.has(id))) {
    assert.equal(addToBankSlots(migrated.bank, id, 1), 1, id);
  }
  assert.equal(migrated.bank.filter(Boolean).length, entries.length);
  assert.ok(migrated.bank.some((slot) => slot === null));
});

test('A full bank can still accept items into an existing stack', () => {
  const bank: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, (_, index) => ({
    id: `item_${index}`,
    qty: 1,
  }));
  bank[0] = { id: 'shrimp', qty: 1 };
  assert.equal(addToBankSlots(bank, 'shrimp', MAX_BANK_STACK_QTY), MAX_BANK_STACK_QTY - 1);
  assert.equal(bank[0]?.qty, MAX_BANK_STACK_QTY);
  assert.equal(addToBankSlots(bank, 'shrimp', 1), 0);
});

test('Crystal Coin bank stacks hold up to two billion and split overflow', () => {
  const bank: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  bank[0] = { id: 'coins', qty: 100_000 };
  assert.equal(addToBankSlots(bank, 'coins', MAX_BANK_COIN_STACK_QTY), MAX_BANK_COIN_STACK_QTY);
  assert.deepEqual(bank.slice(0, 2), [
    { id: 'coins', qty: MAX_BANK_COIN_STACK_QTY },
    { id: 'coins', qty: 100_000, handcrafted: undefined },
  ]);

  const fullBank = Array.from({ length: MAX_BANK_SLOTS }, (_, index) => ({ id: `item_${index}`, qty: 1 }));
  fullBank[0] = { id: 'coins', qty: MAX_BANK_COIN_STACK_QTY - 1 };
  assert.equal(addToBankSlots(fullBank, 'coins', 2), 1);
  assert.equal(fullBank[0].qty, MAX_BANK_COIN_STACK_QTY);
});

test('Inquisition materials stack in the bank and cannot be traded or listed', () => {
  const ids = ['broker_marks', 'black_tar', 'black_titanium'];
  const save = createDefaultSave();
  const market = createInitialMarketplace(1000);
  for (const id of ids) {
    assert.equal(ITEMS_DEF[id].stack, true);
    assert.equal(isPlayerTradable(id), false);
    assert.equal(market.items[id], undefined);
    assert.equal(ensureMarketItem(market, id), null);
    assert.equal(postBuyOrder(market, id, 1, 1, 1000).ok, false);
    assert.equal(postSellOrder(market, id, 1, 1, 1).ok, false);
    assert.equal(addToBankSlots(save.bank, id, 100_001), 100_001);
  }
  const migrated = migrateSaveData(save);
  for (const id of ids) {
    assert.deepEqual(migrated.bank.filter((slot) => slot?.id === id).map((slot) => slot?.qty), [100_000, 1]);
    assert.ok(getBankTabSlots(migrated.bank, 'all').some(({ slot }) => slot?.id === id));
  }
  assert.equal(isPlayerTradable('coins'), true);
});

test('Save migration preserves large coin stacks and splits those above the coin limit', () => {
  const save = createDefaultSave();
  save.bank[0] = { id: 'coins', qty: MAX_BANK_COIN_STACK_QTY + 1 };
  const migrated = migrateSaveData(save);
  assert.deepEqual(migrated.bank.filter((slot) => slot?.id === 'coins').map((slot) => slot?.qty), [
    MAX_BANK_COIN_STACK_QTY,
    1,
  ]);

  save.bank[0] = { id: 'coins', qty: 1_000_000_000 };
  const preserved = migrateSaveData(save);
  assert.equal(preserved.bank[0]?.qty, 1_000_000_000);
});

test('Equipment stacks in the bank without mixing handcrafted variants', () => {
  const bank: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => null);
  bank[0] = { id: 'bronze_pick', qty: 1, handcrafted: true };
  bank[1] = { id: 'bronze_pick', qty: 0 };
  assert.equal(addToBankSlots(bank, 'bronze_pick', 10_000), 10_000);
  assert.equal(addToBankSlots(bank, 'bronze_pick', 2, true), 2);
  assert.equal(bank[0]?.qty, 3);
  assert.equal(bank[1]?.qty, 10_000);
  assert.equal(bank.filter(Boolean).length, 2);

  const migrated = createDefaultSave();
  migrated.bank[0] = { id: 'bronze_pick', qty: MAX_BANK_STACK_QTY + 1, handcrafted: true };
  assert.deepEqual(
    migrateSaveData(migrated).bank.filter((slot) => slot?.id === 'bronze_pick').map((slot) => slot?.qty),
    [MAX_BANK_STACK_QTY, 1],
  );
});

test('Bank stacking preserves item quantities, crafted variants and placeholders', () => {
  const bank: (InventorySlot | null)[] = [
    { id: 'bronze_pick', qty: 60_000 },
    { id: 'bronze_pick', qty: 40_001 },
    { id: 'bronze_pick', qty: 2, handcrafted: true },
    { id: 'bronze_pick', qty: 3, handcrafted: true },
    { id: 'iron_pick', qty: 0, handcrafted: true },
    { id: 'iron_pick', qty: 0 },
  ];
  const stacked = stackBankSlots(bank);
  assert.ok(stacked);
  assert.deepEqual(stacked.filter((slot) => slot?.id === 'bronze_pick').map((slot) => [slot?.qty, Boolean(slot?.handcrafted)]), [
    [MAX_BANK_STACK_QTY, false], [1, false], [5, true],
  ]);
  assert.deepEqual(stacked.filter((slot) => slot?.id === 'iron_pick').map((slot) => Boolean(slot?.handcrafted)), [true, false]);
  assert.equal(bank[0]?.qty, 60_000);
});

test('All-items command tops up owned items without reducing totals or filling the bag with gear', () => {
  const save = createDefaultSave();
  save.inventory[4] = { id: 'shrimp', qty: 12 };
  save.bank[0] = { id: 'bronze_pick', qty: 5, handcrafted: true };
  save.bank[1] = { id: 'aether_shard', qty: 20_000 };
  const result = topUpAllItems(save.inventory, save.bank, 10_000);
  assert.equal(result.incomplete, 0);
  assert.equal(save.inventory[4]?.qty, 10_000);
  assert.equal(save.bank.find((slot) => slot?.id === 'aether_shard')?.qty, 20_000);
  assert.equal(save.bank.find((slot) => slot?.id === 'bronze_pick' && slot.handcrafted)?.qty, 5);
  assert.equal(save.bank.find((slot) => slot?.id === 'bronze_pick' && !slot.handcrafted)?.qty, 9_994);
  for (const id of Object.keys(ITEMS_DEF).filter((itemId) => itemId !== 'tin_ore')) {
    const total = [...save.inventory, ...save.bank].reduce((sum, slot) => sum + (slot?.id === id ? slot.qty : 0), 0);
    assert.ok(total >= 10_000, id);
  }
  assert.deepEqual(topUpAllItems(save.inventory, save.bank, 10_000), { updated: 0, incomplete: 0 });
});

test('All-items command reports item types that cannot fit', () => {
  const inventory = Array.from({ length: 28 }, (_, index) => ({ id: `bag_${index}`, qty: 1 }));
  const bank = Array.from({ length: MAX_BANK_SLOTS }, (_, index) => ({ id: `bank_${index}`, qty: 1 }));
  bank[0] = { id: 'bronze_pick', qty: 1 };
  const result = topUpAllItems(inventory, bank, 10_000);
  assert.equal(bank[0].qty, 10_000);
  assert.equal(result.updated, 1);
  assert.ok(result.incomplete > 0);
});

test('Bank class views show compatible shared gear in tier order without changing slots', () => {
  const bank: (InventorySlot | null)[] = [
    { id: 'godslayer_claymore', qty: 1 },
    { id: 'embercore_staff', qty: 1 },
    null,
    { id: 'leather_boots', qty: 0 },
    { id: 'vanguard_sunblade', qty: 1 },
    { id: 'galehunter_longbow', qty: 1 },
  ];
  assert.deepEqual(getBankTabSlots(bank, 'class:vanguard').map(({ index }) => index), [3, 4, 0]);
  assert.deepEqual(getBankTabSlots(bank, 'class:bulwark').map(({ index }) => index), [3, 4, 0]);
  assert.deepEqual(getBankTabSlots(bank, 'class:arcanist').map(({ index }) => index), [3, 1]);
  assert.deepEqual(getBankTabSlots(bank, 'class:cleric').map(({ index }) => index), [3, 1]);
  assert.deepEqual(getBankTabSlots(bank, 'class:marksman').map(({ index }) => index), [3, 5]);
  assert.deepEqual(getBankTabSlots(bank, 'all').map(({ slot }) => slot), bank);
});

test('Bank skill views include relevant resources, recipes and tools across skills', () => {
  const bank: (InventorySlot | null)[] = [
    { id: 'oak_logs', qty: 5 },
    { id: 'raw_shrimp', qty: 2 },
    { id: 'shrimp', qty: 1 },
    { id: 'fishing_rod', qty: 1 },
    { id: 'bronze_pick', qty: 1 },
    { id: 'coins', qty: 1 },
  ];
  const ids = (tab: string) => getBankTabSlots(bank, `skill:${tab}`).map(({ slot }) => slot?.id);
  assert.deepEqual(ids('woodcutting'), ['oak_logs']);
  assert.ok(ids('crafting').includes('oak_logs'));
  assert.deepEqual(ids('fishing'), ['fishing_rod', 'raw_shrimp']);
  assert.deepEqual(ids('cooking'), ['shrimp', 'raw_shrimp']);
  assert.deepEqual(ids('mining'), ['bronze_pick']);
  assert.equal(getBankTabSlots(bank, 'skill:unknown').length, 0);
});

test('Bank views group item types and sort each group by tier or skill level', () => {
  const bank: (InventorySlot | null)[] = [
    { id: 'yew_longbow', qty: 1 },
    { id: 'rune_arrows', qty: 1 },
    { id: 'ash_logs', qty: 1 },
    { id: 'iron_arrows', qty: 1 },
    { id: 'oak_shortbow', qty: 1 },
    { id: 'oak_logs', qty: 1 },
    { id: 'bronze_arrows', qty: 1 },
    { id: 'willow_logs', qty: 1 },
  ];
  const ids = (tab: string) => getBankTabSlots(bank, tab).map(({ slot }) => slot?.id);
  const ranged = ['bronze_arrows', 'iron_arrows', 'rune_arrows', 'oak_shortbow', 'yew_longbow'];
  assert.deepEqual(ids('skill:ranged'), ranged);
  assert.deepEqual(ids('class:marksman'), ranged);
  assert.deepEqual(ids('skill:woodcutting'), ['oak_logs', 'willow_logs', 'ash_logs']);
  assert.equal(bank[0]?.id, 'yew_longbow');
});

test('Fog of War reveal and round-trip encoding preserve explored coordinates', () => {
  const grid = createFogGrid(40, 40);
  assert.equal(grid[10 * 40 + 10], 0);
  revealFogCircle(grid, 40, 40, 20, 20, 5);
  assert.equal(grid[20 * 40 + 20], 1);
  assert.equal(grid[20 * 40 + 25], 1);
  assert.equal(grid[0], 0);

  const encoded = encodeFogGrid(grid);
  const decoded = decodeFogGrid(encoded, 40, 40);
  assert.equal(decoded[20 * 40 + 20], 1);
  assert.equal(decoded[20 * 40 + 25], 1);
  assert.equal(decoded[0], 0);
});

test('Sprite animation frame selector handles attack, walk stride, and idle cadence', () => {
  assert.equal(selectSpriteAnimFrame(false, 0.2, 1.0, 0), 3);
  assert.equal(selectSpriteAnimFrame(true, 0.15, 1.0, 0), 3);
  const f1 = selectSpriteAnimFrame(true, 0, 0.0, 0);
  const f2 = selectSpriteAnimFrame(true, 0, 0.2, 0);
  assert.notEqual(f1, f2);
  assert.ok(f1 === 1 || f1 === 2);
  assert.ok(f2 === 1 || f2 === 2);
});

test('1536x1536 world keeps the 512x512 mainland and all waypoints sit inside bounds', () => {
  assert.equal(MAP_W, 1536);
  assert.equal(MAP_H, 1536);
  assert.equal(MAINLAND_SIZE, 512);
  assert.ok(MAP_W * MAP_H >= 10 * (160 * 160), 'Map area must be >= 10x old 160x160 map');
  assert.ok(MONSTERS_DEF.pasture_cow.hp >= 35 && MONSTERS_DEF.pasture_cow.hp <= 120);
  assert.equal(MONSTERS_DEF.pasture_cow.respawnTicks, 48);
  assert.ok(MONSTERS_DEF.crimson_sovereign.hp >= 2200);
  assert.ok(WAYPOINTS_DEF.length >= 13);
  for (const wp of WAYPOINTS_DEF) {
    assert.ok(wp.x >= 0 && wp.x < MAP_W && wp.y >= 0 && wp.y < MAP_H);
  }
});

test('Aether Zone has three level bands, open gates, landmarks, thug gear and a death-loss rule that spares the bank and Crystal Coins', () => {
  assert.equal(isInAetherZone(300, 300), false);
  assert.equal(isInAetherZone(600, 100), true);
  assert.equal(getAetherBand(520, 100).band, 1);
  assert.equal(getAetherBand(900, 900).band, 2);
  assert.equal(getAetherBand(1400, 1400).band, 3);
  assert.ok(getAetherThugLevel(513, 513) <= 2);
  assert.ok(getAetherThugLevel(1535, 1535) >= 120);
  assert.ok(getAetherThugLevel(1000, 1000) > getAetherThugLevel(700, 700));
  assert.equal(getZoneAt(700, 700).safe, false);
  for (const gate of AETHER_GATES) {
    assert.ok(isWalkable(gate.x, gate.y), `${gate.id} must be open`);
    assert.ok(isWalkable(gate.x + (gate.side === 'east' ? 3 : 0), gate.y + (gate.side === 'south' ? 3 : 0)));
  }
  const landmarks = WORLD_OBJECTS.filter((o) => o.type === 'landmark');
  assert.ok(landmarks.length >= 16, `Expected 16 landmarks, got ${landmarks.length}`);
  assert.ok(landmarks.some((o) => o.resId === 'black_maw' && isInAetherZone(o.x, o.y)));

  assert.equal(MONSTERS_DEF[pickThugTypeId(1)].level, 1);
  assert.equal(MONSTERS_DEF[pickThugTypeId(500)].level, 127);
  for (const lvl of [20, 50, 100]) {
    const gear = rollThugGear(lvl);
    assert.ok(gear.length >= 1 && gear.length <= 3);
    for (const id of gear) assert.equal(ITEMS_DEF[id].cat, 'equip');
    const size = rollThugGroupSize(lvl);
    assert.ok(size >= 1 && size <= MAX_THUG_GROUP_SIZE);
  }

  const save = createDefaultSave();
  save.inventory[0] = { id: 'coins', qty: 500 };
  save.inventory[1] = { id: 'cooked_shrimp', qty: 7 };
  save.equipment.mainhand = 'iron_scimitar';
  save.bank[0] = { id: 'copper_ore', qty: 3 };
  const lost = stripAetherDeathLoot(save.inventory, save.equipment, save.equipmentCrafted);
  assert.ok(lost.some((l) => l.id === 'cooked_shrimp' && l.qty === 7));
  assert.ok(lost.some((l) => l.id === 'iron_scimitar'));
  assert.equal(lost.some((l) => l.id === 'coins'), false);
  assert.equal(save.inventory[0]?.id, 'coins');
  assert.equal(save.equipment.mainhand, null);
  assert.equal(save.bank[0]?.id, 'copper_ore');
});

test('UV cell alignment applies exact half-texel inset within gutter bounds', () => {
  const uv = computeAlignedCellUV(1, 2, 64, 64, 512, 512, 2, 46, 54);
  const eps = 1e-6;
  assert.ok(Math.abs(uv.u0 - (66 / 512 + 0.5 / 512)) < eps);
  assert.ok(Math.abs(uv.v0 - (130 / 512 + 0.5 / 512)) < eps);
  assert.ok(Math.abs(uv.u1 - (112 / 512 - 0.5 / 512)) < eps);
  assert.ok(Math.abs(uv.v1 - (184 / 512 - 0.5 / 512)) < eps);
  assert.ok(uv.u0 < uv.u1 && uv.v0 < uv.v1);
  assert.ok(uv.u0 > 64 / 512 && uv.u1 < 128 / 512);
});

test('Character face mesh topology pins perimeter vertices to prevent clipping', () => {
  const mesh = buildCharacterFaceMeshTopology();
  assert.equal(mesh.vertexCount, 16);
  assert.equal(mesh.triangleCount, 18);
  assert.equal(mesh.indices.length, 54);

  let interiorAnimatedCount = 0;
  let perimeterPinnedCount = 0;
  for (let i = 0; i < mesh.vertexCount; i++) {
    const x = mesh.positions[i * 2];
    const y = mesh.positions[i * 2 + 1];
    const w = mesh.pinWeights[i];
    const isBoundary = x === 0 || x === 1 || y === 0 || y === 1;
    if (isBoundary) {
      assert.equal(w, 0.0, `Boundary vertex ${i} must have pinWeight 0`);
      perimeterPinnedCount++;
    } else {
      assert.equal(w, 1.0, `Interior facial vertex ${i} must have pinWeight 1`);
      interiorAnimatedCount++;
    }
    assert.ok(mesh.uvs[i * 2] >= 0 && mesh.uvs[i * 2] <= 1);
    assert.ok(mesh.uvs[i * 2 + 1] >= 0 && mesh.uvs[i * 2 + 1] <= 1);
  }
  assert.equal(perimeterPinnedCount, 12);
  assert.equal(interiorAnimatedCount, 4);
});

test('Premultiplied mipmap downsample avoids dark fringes on transparent borders', () => {
  const src = new Uint8Array([
    255, 255, 255, 255,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0,
  ]);
  const mip = generateMipmapLevelRGBA(src, 2, 2);
  assert.equal(mip.width, 1);
  assert.equal(mip.height, 1);
  assert.equal(mip.data[0], 255);
  assert.equal(mip.data[1], 255);
  assert.equal(mip.data[2], 255);
  assert.equal(mip.data[3], 64);
});

test('resolveSmoothStep moves smoothly and slides along blocked walls without snagging', () => {
  const blocked = (x: number, y: number) => x === 6 && y >= 4 && y <= 8;
  const openMove = resolveSmoothStep(5, 5, 1, 0, 0.016, 5, blocked, 20, 20);
  assert.ok(openMove.moved);
  assert.ok(Math.abs(openMove.x - 5.08) < 1e-4);
  assert.equal(openMove.y, 5);

  const wallSlide = resolveSmoothStep(5.24, 5, 1, 1, 0.1, 5, blocked, 20, 20);
  assert.ok(wallSlide.moved);
  assert.equal(wallSlide.x, 5.24);
  assert.ok(wallSlide.y > 5.2);
});

test('Combat stats reflect ONLY gear equip requirements — raw skill levels do not alter damage or mitigation', () => {
  const ironSword = ITEMS_DEF.iron_scimitar;
  const steelPlate = ITEMS_DEF.steel_platebody;
  assert.ok(ironSword && ironSword.reqLvl && ironSword.reqLvl >= 10);
  assert.ok(steelPlate && steelPlate.reqLvl && steelPlate.reqLvl >= 20);

  // Equip requirement checks gate gear strictly by skill level
  const blockedSword = checkEquipRequirement(ironSword, { melee: { xp: 0, lvl: 1 }, defence: { xp: 0, lvl: 1 } });
  assert.equal(blockedSword.canEquip, false);
  assert.equal(blockedSword.skillId, 'melee');

  const allowedSword = checkEquipRequirement(ironSword, { melee: { xp: 0, lvl: ironSword.reqLvl }, defence: { xp: 0, lvl: 1 } });
  assert.equal(allowedSword.canEquip, true);

  const blockedPlate = checkEquipRequirement(steelPlate, { melee: { xp: 0, lvl: 50 }, defence: { xp: 0, lvl: 5 } });
  assert.equal(blockedPlate.canEquip, false);
  assert.equal(blockedPlate.skillId, 'defence');

  // Gear combat output scales purely from gear stats
  const lowGear = computeGearCombatOutput({
    gearAcc: 10,
    gearPwr: 12,
    triangleMult: 1.0,
    stanceAccMult: 1.0,
    stanceDmgMult: 1.0,
  });
  const highGear = computeGearCombatOutput({
    gearAcc: 65,
    gearPwr: 72,
    triangleMult: 1.0,
    stanceAccMult: 1.0,
    stanceDmgMult: 1.0,
  });
  assert.ok(highGear.maxHit > lowGear.maxHit * 2.5);
  assert.ok(highGear.accRoll > lowGear.accRoll * 2.5);

  // Squad attack & heal outputs are identical at Lv.1 vs Lv.99 with the same gear
  const sqLv1 = computeSquadRoleAction({
    cls: 'vanguard',
    combatLevel: 1,
    sorceryLevel: 1,
    gearPwr: 28,
    gearAcc: 26,
    gearSpeed: 3,
    enemyArm: 18,
    enemyStyle: 'ranged',
    isMultiZone: true,
    lowestAllyHpPct: 1.0,
    rng: () => 0.5,
  });
  const sqLv99 = computeSquadRoleAction({
    cls: 'vanguard',
    combatLevel: 99,
    sorceryLevel: 99,
    gearPwr: 28,
    gearAcc: 26,
    gearSpeed: 3,
    enemyArm: 18,
    enemyStyle: 'ranged',
    isMultiZone: true,
    lowestAllyHpPct: 1.0,
    rng: () => 0.5,
  });
  assert.equal(sqLv1.amount, sqLv99.amount);

  const clericLv1 = computeSquadRoleAction({
    cls: 'cleric',
    combatLevel: 1,
    sorceryLevel: 1,
    gearPwr: 24,
    gearAcc: 20,
    gearSpeed: 3,
    enemyArm: 20,
    enemyStyle: 'melee',
    isMultiZone: true,
    lowestAllyHpPct: 0.4,
  });
  const clericLv99 = computeSquadRoleAction({
    cls: 'cleric',
    combatLevel: 99,
    sorceryLevel: 99,
    gearPwr: 24,
    gearAcc: 20,
    gearSpeed: 3,
    enemyArm: 20,
    enemyStyle: 'melee',
    isMultiZone: true,
    lowestAllyHpPct: 0.4,
  });
  assert.equal(clericLv1.kind, 'heal');
  assert.equal(clericLv1.amount, clericLv99.amount);

  // Incoming damage ignores raw Defence level and scales purely from equipped Armor + Protect buff
  const yeti = MONSTERS_DEF.frostfang_yeti;
  const def1 = computeEnemyIncomingDamage({
    enemyLevel: yeti.level,
    enemyAcc: yeti.acc,
    enemyMaxHit: yeti.maxHit,
    isMiniBoss: true,
    targetArmor: 60,
    targetArmorTier: 3,
    targetDefenceLvl: 1,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  const def99 = computeEnemyIncomingDamage({
    enemyLevel: yeti.level,
    enemyAcc: yeti.acc,
    enemyMaxHit: yeti.maxHit,
    isMiniBoss: true,
    targetArmor: 60,
    targetArmorTier: 3,
    targetDefenceLvl: 99,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  assert.equal(def1.dmg, def99.dmg);

  const withProtect = computeEnemyIncomingDamage({
    enemyLevel: yeti.level,
    enemyAcc: yeti.acc,
    enemyMaxHit: yeti.maxHit,
    isMiniBoss: true,
    targetArmor: 60,
    targetArmorTier: 3,
    hasProtectionWard: false,
    hasProtectBuff: true,
    rng: () => 0.45,
  });
  assert.ok(withProtect.dmg < def1.dmg, 'Protect buff should reduce incoming damage');
});

test('computeEnemyIncomingDamage shreds unarmored/under-tiered units while rewarding Steel/Cobaltite upgrades', () => {
  const yeti = MONSTERS_DEF.frostfang_yeti;
  const warlord = MONSTERS_DEF.ruin_warlord;

  const nakedVsYeti = computeEnemyIncomingDamage({
    enemyLevel: yeti.level,
    enemyAcc: yeti.acc,
    enemyMaxHit: yeti.maxHit,
    isMiniBoss: true,
    targetArmor: 0,
    targetArmorTier: 0,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  assert.equal(nakedVsYeti.hit, true);
  assert.equal(nakedVsYeti.underArmored, true);
  assert.ok(nakedVsYeti.dmg >= 22);

  const cobaltVsYeti = computeEnemyIncomingDamage({
    enemyLevel: yeti.level,
    enemyAcc: yeti.acc,
    enemyMaxHit: yeti.maxHit,
    isMiniBoss: true,
    targetArmor: 143,
    targetArmorTier: 4,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  assert.equal(cobaltVsYeti.underArmored, false);
  assert.ok(cobaltVsYeti.dmg < nakedVsYeti.dmg * 0.65);

  const bronzeVsWarlord = computeEnemyIncomingDamage({
    enemyLevel: warlord.level,
    enemyAcc: warlord.acc,
    enemyMaxHit: warlord.maxHit,
    isMiniBoss: true,
    targetArmor: 21,
    targetArmorTier: 1,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  const steelVsWarlord = computeEnemyIncomingDamage({
    enemyLevel: warlord.level,
    enemyAcc: warlord.acc,
    enemyMaxHit: warlord.maxHit,
    isMiniBoss: true,
    targetArmor: 112,
    targetArmorTier: 3,
    hasProtectionWard: false,
    rng: () => 0.45,
  });
  assert.equal(bronzeVsWarlord.underArmored, true);
  assert.equal(steelVsWarlord.underArmored, false);
  assert.ok(bronzeVsWarlord.dmg > steelVsWarlord.dmg * 1.45);
});

test('Armor tier uses the rounded average of helm, chest and legs, including empty slots', () => {
  assert.equal(getArmorTier({}), 0);
  assert.equal(getArmorTier({ helm: 'iron_helm', chest: 'iron_platebody', legs: 'bronze_platelegs' }), 2);
  assert.equal(getArmorTier({ helm: 'iron_helm', chest: 'bronze_platebody', legs: 'bronze_platelegs' }), 1);
});

test('Armor skull severity and damage use the same 10%-per-tier penalty', () => {
  assert.deepEqual(getArmorTierPenalty(9, 1), { tiersBelow: 0, extraDamagePercent: 0 });
  assert.deepEqual(getArmorTierPenalty(10, 1), { tiersBelow: 1, extraDamagePercent: 10 });
  assert.deepEqual(getArmorTierPenalty(75, 2), { tiersBelow: 6, extraDamagePercent: 60 });
  assert.equal(getArmorWarningColor(0), null);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(getArmorWarningColor), [
    '#4ade80', '#a3e635', '#facc15', '#fb923c', '#f97316', '#ef4444',
  ]);
  assert.equal(getArmorWarningColor(7), getArmorWarningColor(6));

  const hit = (tier: number) => {
    const values = [0, 1];
    return computeEnemyIncomingDamage({
      enemyLevel: 75,
      enemyAcc: 100,
      enemyMaxHit: 100,
      isBoss: true,
      targetArmor: 0,
      targetArmorTier: tier,
      hasProtectionWard: false,
      rng: () => values.shift() ?? 1,
    });
  };
  assert.equal(hit(8).dmg, 100);
  assert.equal(hit(7).dmg, 110);
  assert.equal(hit(2).dmg, 160);
});

test('ordinary mobs deal quadruple baseline damage while bosses, minibosses, and minions keep their current scale', () => {
  const attack = {
    enemyLevel: 4,
    enemyAcc: 10,
    enemyMaxHit: 6,
    targetArmor: 30,
    targetArmorTier: 1,
    hasProtectionWard: false,
    rng: () => 0.5,
  };
  const ordinary = computeEnemyIncomingDamage(attack);
  const ordinaryBaseline = computeEnemyIncomingDamage({ ...attack, damageScale: 1 });
  const ordinaryPrevious = computeEnemyIncomingDamage({ ...attack, damageScale: 2 });
  assert.ok(ordinary.dmg >= ordinaryBaseline.dmg * 3.8);
  assert.ok(ordinary.dmg >= ordinaryPrevious.dmg * 1.8, 'The new scale should at least double current ordinary-mob damage');

  for (const specialKind of ['isBoss', 'isMiniBoss', 'isMinion'] as const) {
    const special = computeEnemyIncomingDamage({ ...attack, [specialKind]: true });
    const specialBaseline = computeEnemyIncomingDamage({ ...attack, [specialKind]: true, damageScale: 1 });
    assert.equal(special.dmg, specialBaseline.dmg, `${specialKind} damage should remain unchanged`);
  }
});

test('FFXII Gambit System evaluates top-to-bottom priority, respects cooldowns/buffs/steal, and prices elite gambits steeply', () => {
  // Catalog includes full FFXII breadth with steep Master pricing
  assert.ok(GAMBIT_CONDITIONS.length >= 55);
  const highestLvl = GAMBIT_CONDITIONS.find((c) => c.id === 'foe_highest_level');
  const bossCond = GAMBIT_CONDITIONS.find((c) => c.id === 'foe_boss_or_miniboss');
  assert.ok(highestLvl && highestLvl.price >= 8000);
  assert.ok(bossCond && bossCond.price >= 12000);

  const baseAllies = [
    { uid: 'player', name: 'Hero', isLeader: true, hp: 45, maxHp: 100, armor: 50, alive: true, buffs: createEmptyBuffs(), inCombat: true },
    { uid: 'sq_0', name: 'Rowan', isLeader: false, hp: 0, maxHp: 120, armor: 80, alive: false, buffs: createEmptyBuffs(), inCombat: true },
    { uid: 'sq_1', name: 'Lyra', isLeader: false, hp: 90, maxHp: 100, armor: 30, alive: true, buffs: { ...createEmptyBuffs(), protectTicks: 15 }, inCombat: true },
  ];
  const baseFoes = [
    { uid: 'f1', name: 'Goblin', level: 4, hp: 20, maxHp: 40, armor: 5, style: 'melee' as const, isBoss: false, isMiniBoss: false, targetUid: 'player', distance: 2.0, armorBreakTicks: 0, stolen: false, x: 250, y: 250 },
    { uid: 'f2', name: 'Ruin Warlord', level: 25, hp: 300, maxHp: 300, armor: 40, style: 'melee' as const, isBoss: false, isMiniBoss: true, targetUid: 'player', distance: 3.0, armorBreakTicks: 0, stolen: false, x: 251, y: 250 },
  ];

  const gambits = [
    { id: 's1', enabled: true, conditionId: 'ally_status_ko', actionId: 'raise' },
    { id: 's2', enabled: true, conditionId: 'ally_hp_lt_50', actionId: 'cure' },
    { id: 's3', enabled: true, conditionId: 'foe_highest_level', actionId: 'taunt' },
    { id: 's4', enabled: true, conditionId: 'foe_leader_target', actionId: 'attack' },
  ];

  // 1. Top priority: Ally KO -> Raise
  const d1 = evaluateUnitGambits({
    actorUid: 'sq_1',
    actorIsLeader: false,
    actorHp: 90,
    actorMaxHp: 100,
    actorBuffs: createEmptyBuffs(),
    leaderTargetUid: 'f1',
    allies: baseAllies,
    foes: baseFoes,
    actionCooldowns: {},
    gambits,
  });
  assert.equal(d1?.actionId, 'raise');
  assert.equal(d1?.targetUid, 'sq_0');

  // 2. When Raise is on cooldown -> falls through to Ally HP < 50% -> Cure Hero
  const d2 = evaluateUnitGambits({
    actorUid: 'sq_1',
    actorIsLeader: false,
    actorHp: 90,
    actorMaxHp: 100,
    actorBuffs: createEmptyBuffs(),
    leaderTargetUid: 'f1',
    allies: baseAllies,
    foes: baseFoes,
    actionCooldowns: { raise: 6 },
    gambits,
  });
  assert.equal(d2?.actionId, 'cure');
  assert.equal(d2?.targetUid, 'player');

  // 3. When Raise & Cure are on cooldown -> Taunts highest-level foe (Ruin Warlord f2)
  const d3 = evaluateUnitGambits({
    actorUid: 'sq_1',
    actorIsLeader: false,
    actorHp: 90,
    actorMaxHp: 100,
    actorBuffs: createEmptyBuffs(),
    leaderTargetUid: 'f1',
    allies: baseAllies,
    foes: baseFoes,
    actionCooldowns: { raise: 6, cure: 2 },
    gambits,
  });
  assert.equal(d3?.actionId, 'taunt');
  assert.equal(d3?.targetUid, 'f2');

  // 4. Disabled slot is skipped and falls through to Attack leader's target (f1)
  const d4 = evaluateUnitGambits({
    actorUid: 'sq_1',
    actorIsLeader: false,
    actorHp: 90,
    actorMaxHp: 100,
    actorBuffs: createEmptyBuffs(),
    leaderTargetUid: 'f1',
    allies: baseAllies,
    foes: baseFoes,
    actionCooldowns: { raise: 6, cure: 2 },
    gambits: gambits.map((g) => (g.id === 's3' ? { ...g, enabled: false } : g)),
  });
  assert.equal(d4?.actionId, 'attack');
  assert.equal(d4?.targetUid, 'f1');

  // 5. Steal guard skips already-stolen foes; Protect guard skips buffed ally
  const d5 = evaluateUnitGambits({
    actorUid: 'sq_1',
    actorIsLeader: false,
    actorHp: 90,
    actorMaxHp: 100,
    actorBuffs: createEmptyBuffs(),
    leaderTargetUid: 'f1',
    allies: [baseAllies[2]], // Lyra already has protectTicks: 15
    foes: [{ ...baseFoes[0], stolen: true }],
    actionCooldowns: {},
    gambits: [
      { id: 'p1', enabled: true, conditionId: 'ally_any', actionId: 'protect' },
      { id: 'st1', enabled: true, conditionId: 'foe_any', actionId: 'steal' },
      { id: 'a1', enabled: true, conditionId: 'foe_any', actionId: 'attack' },
    ],
  });
  assert.equal(d5?.actionId, 'attack');

  // 6. Role presets respect unlocked gambits
  const tankPreset = buildRolePresetGambits('tank', DEFAULT_STARTER_GAMBITS, false);
  assert.ok(tankPreset.length >= 2);
  for (const s of tankPreset) {
    assert.ok(DEFAULT_STARTER_GAMBITS.includes(s.conditionId));
  }
});

test('512x512 world layout has zero building collisions, Gambit Guildhall in Haven, and strict distance-tiered mob spawns', () => {
  // 1. Gambit Guildhall station exists inside Haven Capital & no stray fence tiles (10) in woodland biomes
  const havenGambitShop = WORLD_OBJECTS.find(
    (o) => o.station === 'gambit_shop' && Math.hypot(o.x - WORLD_CENTER_X, o.y - WORLD_CENTER_Y) < 35,
  );
  assert.ok(havenGambitShop, 'Haven Capital must contain a Gambit Guildhall shop');
  let fenceTileCount = 0;
  for (let y = 0; y < MAP_H; y += 2) {
    for (let x = 0; x < MAP_W; x += 2) {
      const b = TRAINING_COURTYARD_BOUNDS;
      if (getTile(x, y) === T_FENCE && (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY)) fenceTileCount++;
    }
  }
  assert.equal(fenceTileCount, 0, 'Woodland terrain must use T_FOREST (17), never fence tile 10');

  // 2. Town paving and streets form a distinct, connected layout
  assert.equal(getTile(25, 441), T_PLAZA, 'Haven should have distinct paved plaza blocks');
  assert.equal(getTile(48, 448), T_ROAD, 'Haven avenues should remain distinct from plazas');
  assert.equal(getTile(39, 453), T_ROAD, 'Haven bank entrance should connect to the avenue');
  assert.equal(getTile(TOWN_CENTERS.westwood.x, TOWN_CENTERS.westwood.y), T_ROAD, 'Hamlet streets should connect through the town center');
  assert.equal(getTile(TOWN_CENTERS.duskwatch.x, TOWN_CENTERS.duskwatch.y), T_ROAD, 'Outpost streets should connect through the gates');

  // 3. Buildings never overlap or touch (minimum 1-tile gap)
  for (let i = 0; i < WORLD_BUILDINGS.length; i++) {
    const a = WORLD_BUILDINGS[i];
    for (let j = i + 1; j < WORLD_BUILDINGS.length; j++) {
      const b = WORLD_BUILDINGS[j];
      const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
      const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
      assert.ok(gapX >= 1 || gapY >= 1, `Buildings ${a.id} and ${b.id} must have >=1 tile gap`);
    }
  }

  // 4. Every object sits on valid terrain and is reachable from at least one adjacent walkable tile
  assert.ok(WORLD_OBJECTS.length >= 140);
  for (const o of WORLD_OBJECTS) {
    const t = getTile(o.x, o.y);
    if (o.type === 'fish') {
      assert.equal(t, 2, `Fishing spot ${o.id} must sit on water tile`);
    } else {
      assert.ok(t !== 2 && t !== 5 && t !== 8 && t !== 16, `Object ${o.id} sits on blocked tile ${t}`);
    }
    const adjWalkable = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => !isStationOrBlockedTile(o.x + dx, o.y + dy));
    assert.equal(adjWalkable, true, `Object ${o.id} at (${o.x},${o.y}) must be reachable`);
  }

  // 5. All 13 Waypoints have walkable access
  for (const wp of WAYPOINTS_DEF) {
    const t = getTile(wp.x, wp.y);
    assert.notEqual(t, 2);
    assert.notEqual(t, 5);
    assert.notEqual(t, 8);
    const hasAdjWalkable = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => !isStationOrBlockedTile(wp.x + dx, wp.y + dy));
    assert.equal(hasAdjWalkable, true, `Waypoint ${wp.id} must have walkable access`);
  }

  // 6. Strict Distance-Tiered Mob Spawns: NEVER Lv.38+ (or even Lv.13+) right outside Haven!
  const enemies = createInitialEnemies();
  assert.ok(enemies.length >= 160, `Expected rich 512x512 enemy population, got ${enemies.length}`);

  let starterRingCount = 0;
  let highTierOuterCount = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const def = MONSTERS_DEF[e.typeId];
    assert.ok(def, `Unknown monster ${e.typeId}`);
    assert.ok(!getZoneAt(e.x, e.y).safe, `Mob ${e.typeId} spawned in safe zone at (${e.x},${e.y})`);
    assert.equal(isStationOrBlockedTile(e.x, e.y), false, `Mob ${e.typeId} spawned on blocked tile`);

    const distFromCenter = Math.hypot(e.x - WORLD_CENTER_X, e.y - WORLD_CENTER_Y);
    const localLevel = levelAt(e.x, e.y);
    if (distFromCenter < 60) {
      starterRingCount++;
      assert.ok(
        def.level <= 12,
        `High-level mob ${def.name} (Lv.${def.level}) spawned too close to Haven at dist ${distFromCenter.toFixed(1)}`,
      );
    }
    if (!def.isBoss && !def.isMiniBoss) {
      assert.ok(
        def.level <= localLevel + 4,
        `Lv.${def.level} ${def.name} is too strong for local level ${localLevel} at (${e.x},${e.y})`,
      );
    }
    if (def.level >= 70) {
      highTierOuterCount++;
      assert.ok(
        distFromCenter >= 300,
        `Endgame Lv.${def.level} ${def.name} must spawn in a deep corner (>=300 tiles), found at ${distFromCenter.toFixed(1)}`,
      );
    }

    for (let j = i + 1; j < enemies.length; j++) {
      const dist = Math.hypot(e.x - enemies[j].x, e.y - enemies[j].y);
      assert.ok(dist >= 3.0, `Mobs ${e.typeId} and ${enemies[j].typeId} too close (${dist.toFixed(1)})`);
    }
  }
  assert.ok(starterRingCount >= 18, `Expected starter Lv.2-10 mobs around Haven, got ${starterRingCount}`);
  assert.ok(highTierOuterCount >= 16, `Expected outer frontier Lv.70+ mobs, got ${highTierOuterCount}`);
});

test('hitTestWorldTarget prioritizes enemies and matches generous bounding radius', () => {
  const picked = hitTestWorldTarget(118, 108, [
    { kind: 'object', id: 'shop', cx: 100, cy: 100, rx: 34, ry: 34 },
    { kind: 'enemy', id: 'cow1', cx: 100, cy: 100, rx: 28, ry: 28 },
  ]);
  assert.equal(picked?.id, 'cow1');

  const edgeShop = hitTestWorldTarget(128, 125, [
    { kind: 'object', id: 'shop', cx: 100, cy: 100, rx: 34, ry: 34 },
  ]);
  assert.equal(edgeShop?.id, 'shop');
});

test('smoothPathWaypoints straightens open stair-step paths into direct lines', () => {
  const stair = [
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
    { x: 3, y: 2 },
  ];
  const straight = smoothPathWaypoints(0, 0, stair, () => false);
  assert.deepEqual(straight, [{ x: 3, y: 2 }]);
});

test('computeEnemyOutOfCombatRegen waits for grace delay, pulses % HP out of combat, and caps at maxHp', () => {
  const inCombat = computeEnemyOutOfCombatRegen({
    hp: 100,
    maxHp: 400,
    alive: true,
    inCombat: true,
    ticksSinceCombat: 20,
  });
  assert.equal(inCombat.healed, 0);
  assert.equal(inCombat.nextHp, 100);

  const beforeGrace = computeEnemyOutOfCombatRegen({
    hp: 100,
    maxHp: 400,
    alive: true,
    inCombat: false,
    ticksSinceCombat: 11,
  });
  assert.equal(beforeGrace.healed, 0);

  const atGrace = computeEnemyOutOfCombatRegen({
    hp: 100,
    maxHp: 400,
    alive: true,
    inCombat: false,
    ticksSinceCombat: 12,
  });
  assert.equal(atGrace.healed, 32);
  assert.equal(atGrace.nextHp, 132);
  assert.equal(atGrace.reachedFull, false);

  const finishHeal = computeEnemyOutOfCombatRegen({
    hp: 2250,
    maxHp: 2350,
    alive: true,
    inCombat: false,
    ticksSinceCombat: 16,
  });
  assert.equal(finishHeal.healed, 100);
  assert.equal(finishHeal.nextHp, 2350);
  assert.equal(finishHeal.reachedFull, true);
});

test('computeCombatStanceModifiers provides balanced trade-offs and migrates legacy stances', () => {
  const bal = computeCombatStanceModifiers('balanced');
  const hvy = computeCombatStanceModifiers('heavy');
  const rap = computeCombatStanceModifiers('rapid');
  const prc = computeCombatStanceModifiers('precise');

  assert.equal(bal.speedDelta, 0);
  assert.equal(bal.damageMult, 1.0);
  assert.ok(hvy.damageMult > 1.25 && hvy.speedDelta > 0 && hvy.accMult < 1.0);
  assert.ok(rap.speedDelta < 0 && rap.damageMult < 0.8 && rap.accMult < 1.0);
  assert.ok(prc.accMult > 1.2 && prc.critBonus > 0 && prc.damageMult < 1.0);

  assert.equal(normalizeCombatStance('defensive'), 'balanced');
  assert.equal(normalizeCombatStance('longrange'), 'balanced');
  assert.equal(normalizeCombatStance('aggressive'), 'heavy');
  assert.equal(normalizeCombatStance('accurate'), 'precise');
});

test('Teleport Crystal is defined and craftable at Crafting Lv.35 on the Workbench', () => {
  const crystal = ITEMS_DEF.teleport_crystal;
  assert.ok(crystal, 'teleport_crystal must exist in ITEMS_DEF');
  assert.equal(crystal.cat, 'teleport');
  assert.equal(crystal.stack, true);

  const wbRecipe = RECIPES_DEF.workbench.find((r) => r.out === 'teleport_crystal');
  assert.ok(wbRecipe, 'teleport_crystal recipe must exist in RECIPES_DEF.workbench');
  assert.equal(wbRecipe.skill, 'crafting');
  assert.equal(wbRecipe.lvl, 35);
  assert.ok(wbRecipe.xp > 0);
});

test('computeSkillActionTicks is never instant and speeds up with higher skill level and tool tier', () => {
  const lv1Bronze = computeSkillActionTicks({ skillLevel: 1, reqLevel: 1, toolTier: 1, baseTicks: 5, minTicks: 2 });
  const lv25Bronze = computeSkillActionTicks({ skillLevel: 25, reqLevel: 1, toolTier: 1, baseTicks: 5, minTicks: 2 });
  const lv60Rune = computeSkillActionTicks({ skillLevel: 60, reqLevel: 1, toolTier: 4, baseTicks: 5, minTicks: 2 });

  assert.ok(lv1Bronze >= 5, `Lv.1 gathering should take realistic ticks, got ${lv1Bronze}`);
  assert.ok(lv25Bronze < lv1Bronze, 'Higher skill level must reduce action ticks');
  assert.ok(lv60Rune <= lv25Bronze, 'High level + top tool must be at least as fast');
  assert.ok(lv60Rune >= 2, 'Skilling must never become instant (minTicks >= 2)');
});

test('computeNodeMaxYields ensures trees, rocks, fish, and traps give multiple yields before depleting', () => {
  const minTree = computeNodeMaxYields('tree', 1, 1, 1, () => 0);
  const maxTree = computeNodeMaxYields('tree', 1, 50, 4, () => 0.99);
  const minRock = computeNodeMaxYields('rock', 1, 1, 1, () => 0);
  const minFish = computeNodeMaxYields('fish', 1, 1, 1, () => 0);
  const minTrap = computeNodeMaxYields('trap', 1, 1, 1, () => 0);

  assert.ok(minTree >= 3, `Trees must yield >=3 logs before depleting, got ${minTree}`);
  assert.ok(maxTree > minTree, 'Higher level/tool mastery should grant richer multi-yield nodes');
  assert.ok(minRock >= 3, `Ore veins must yield >=3 ores before depleting, got ${minRock}`);
  assert.ok(minFish >= 3, `Fishing spots must yield >=3 catches before moving, got ${minFish}`);
  assert.ok(minTrap >= 2, `Trapping grounds must yield >=2 catches before depleting, got ${minTrap}`);
});

test('getMobLevelDiffStyle highlights easy mobs green, even mobs yellow, risky orange, and deadly mobs/bosses red', () => {
  const trivial = getMobLevelDiffStyle(2, 20, false);
  const easy = getMobLevelDiffStyle(16, 20, false);
  const fair = getMobLevelDiffStyle(20, 20, false);
  const risky = getMobLevelDiffStyle(26, 20, false);
  const deadly = getMobLevelDiffStyle(35, 20, false);
  const bossAhead = getMobLevelDiffStyle(25, 20, true);

  assert.equal(trivial.color, '#22c55e');
  assert.equal(easy.color, '#86efac');
  assert.equal(fair.color, '#fde047');
  assert.equal(risky.color, '#fb923c');
  assert.equal(deadly.color, '#ef4444');
  assert.equal(bossAhead.color, '#ef4444');
});

test('sortStationRecipes pins available-to-craft recipes to the top sorted by level, then remaining sorted by level', () => {
  const sample: RecipeDef[] = [
    { out: 'mithril_bar', qty: 1, lvl: 35, xp: 60, skill: 'smithing', req: { mithril_ore: 1 } },
    { out: 'bronze_bar', qty: 1, lvl: 1, xp: 15, skill: 'smithing', req: { copper_ore: 1 } },
    { out: 'steel_bar', qty: 1, lvl: 20, xp: 40, skill: 'smithing', req: { iron_ore: 1 } },
    { out: 'iron_bar', qty: 1, lvl: 10, xp: 25, skill: 'smithing', req: { iron_ore: 1 } },
  ];
  const skills = { smithing: { xp: 0, lvl: 25 } };
  const hasMats = (r: { out: string }) => r.out === 'steel_bar' || r.out === 'bronze_bar';

  const sorted = sortStationRecipes(sample, skills, hasMats);
  // Ready recipes first, sorted by lvl asc: bronze_bar (Lv.1), steel_bar (Lv.20)
  assert.equal(sorted[0].recipe.out, 'bronze_bar');
  assert.equal(sorted[0].ready, true);
  assert.equal(sorted[0].origIdx, 1);

  assert.equal(sorted[1].recipe.out, 'steel_bar');
  assert.equal(sorted[1].ready, true);
  assert.equal(sorted[1].origIdx, 2);

  // Unavailable/locked recipes below, sorted by lvl asc: iron_bar (Lv.10), mithril_bar (Lv.35)
  assert.equal(sorted[2].recipe.out, 'iron_bar');
  assert.equal(sorted[2].ready, false);
  assert.equal(sorted[2].origIdx, 3);

  assert.equal(sorted[3].recipe.out, 'mithril_bar');
  assert.equal(sorted[3].ready, false);
  assert.equal(sorted[3].origIdx, 0);
});

test('createCityGuards stations Lv.10+ guards outside Haven, Hamlets, and Outposts on valid walkable tiles', () => {
  const guards = createCityGuards();
  assert.ok(guards.length >= 30, `Expected at least 30 city/outpost guards, got ${guards.length}`);

  const regions = new Set<string>();
  for (const g of guards) {
    assert.ok(g.level >= 10, `Guard ${g.name} must be Lv.10+, got Lv.${g.level}`);
    assert.ok(g.hp > 0 && g.hp === g.maxHp, `Guard ${g.name} must start at full HP`);
    assert.equal(isWalkable(g.x, g.y), true, `Guard ${g.uid} at (${g.x},${g.y}) must stand on walkable terrain`);
    assert.equal(
      isStationOrBlockedTile(g.x, g.y),
      false,
      `Guard ${g.uid} at (${g.x},${g.y}) must not stand on a blocked/station tile`,
    );
    regions.add(g.regionId);
  }
  assert.ok(regions.has('haven'), 'Haven Capital must have gate guards');
  assert.ok(regions.has('duskwatch'), 'Duskwatch Outpost must have guards');
  assert.ok(regions.has('frostveil'), 'Frostveil Outpost must have guards');
  assert.ok(regions.has('reedhaven'), 'Reedhaven Outpost must have guards');
  assert.ok(regions.has('emberforge'), 'Emberforge Outpost must have guards');
});

test('City guard AI prioritizes intruding mobs, deals scaling damage, and is completely immortal against mobs', () => {
  const guard = {
    x: 256,
    y: 229,
    homeX: 256,
    homeY: 229,
    aggroRange: 9,
    leashRange: 14,
  };

  // Protected safe-zone intrusion prioritized over a slightly closer outer mob
  const intruding = { uid: 'mob_intrude', x: 256, y: 233, alive: true };
  const outside = { uid: 'mob_out', x: 256, y: 226, alive: true };
  const farAway = { uid: 'mob_far', x: 256, y: 205, alive: true };
  const deadMob = { uid: 'mob_dead', x: 256, y: 230, alive: false };

  const picked = selectGuardTarget(
    guard,
    [deadMob, farAway, outside, intruding],
    (_x, y) => y >= 232,
  );
  assert.equal(picked?.uid, 'mob_intrude');

  // Without intrusion, picks closest live mob within aggro/leash range
  const pickedNormal = selectGuardTarget(guard, [deadMob, farAway, outside]);
  assert.equal(pickedNormal?.uid, 'mob_out');

  // Far-away mob outside leash/aggro is ignored
  const pickedNone = selectGuardTarget(guard, [deadMob, farAway]);
  assert.equal(pickedNone, null);

  // Guard strike damage scales cleanly and stays positive
  const lv15Dmg = computeGuardStrikeDamage(15, 22, 10, () => 0.6);
  const lv60Dmg = computeGuardStrikeDamage(60, 74, 10, () => 0.6);
  assert.ok(lv15Dmg >= 5, `Lv.15 guard should hit decisively, got ${lv15Dmg}`);
  assert.ok(lv60Dmg > lv15Dmg * 2, `Lv.60 outpost guard should hit much harder than Lv.15 guard`);

  // Guards CANNOT be slayed or damaged by mobs (always 0)
  assert.equal(computeDamageToGuard(), 0);
});

test('Expanded world mob population populates previously barren cardinal highways and mid-ring corridors', () => {
  const enemies = createInitialEnemies();
  assert.ok(enemies.length >= 340, `Expected rich expanded mob density (>=340), got ${enemies.length}`);

  const westCorridor = enemies.filter((e) => e.x < 215 && e.x > 110 && Math.abs(e.y - 256) <= 45);
  const eastCorridor = enemies.filter((e) => e.x > 297 && e.x < 402 && Math.abs(e.y - 256) <= 45);
  const northCorridor = enemies.filter((e) => e.y < 215 && e.y > 110 && Math.abs(e.x - 256) <= 45);
  const southCorridor = enemies.filter((e) => e.y > 297 && e.y < 402 && Math.abs(e.x - 256) <= 45);

  assert.ok(westCorridor.length >= 16, `West corridor should be populated, got ${westCorridor.length}`);
  assert.ok(eastCorridor.length >= 16, `East corridor should be populated, got ${eastCorridor.length}`);
  assert.ok(northCorridor.length >= 16, `North corridor should be populated, got ${northCorridor.length}`);
  assert.ok(southCorridor.length >= 16, `South corridor should be populated, got ${southCorridor.length}`);
});

test('computeDiminishingCombatXp gives 100% XP within 9 levels and smoothly decays at 10+ levels below player', () => {
  const fullSame = computeDiminishingCombatXp(100, 20, 20);
  assert.equal(fullSame.xp, 100);
  assert.equal(fullSame.multiplier, 1);
  assert.equal(fullSame.diminished, false);

  const fullGap9 = computeDiminishingCombatXp(100, 20, 11);
  assert.equal(fullGap9.xp, 100);
  assert.equal(fullGap9.diminished, false);

  const dimGap10 = computeDiminishingCombatXp(100, 20, 10);
  assert.equal(dimGap10.diminished, true);
  assert.equal(dimGap10.levelGap, 10);
  assert.equal(dimGap10.xp, 60);

  const dimGap15 = computeDiminishingCombatXp(100, 25, 10);
  assert.equal(dimGap15.diminished, true);
  assert.ok(dimGap15.xp < dimGap10.xp && dimGap15.xp >= 5);

  const dimFloor = computeDiminishingCombatXp(100, 70, 2);
  assert.equal(dimFloor.diminished, true);
  assert.equal(dimFloor.multiplier, 0.05);
  assert.equal(dimFloor.xp, 5);
});

test('All 6 playable races expose distinct gameplay bonuses and expanded face/ear/lip/nose/outfit defaults', () => {
  const raceIds: RaceId[] = ['human', 'elf', 'orc', 'vampire', 'dwarf', 'dragonkin'];
  for (const id of raceIds) {
    const r = getRaceBonuses(id);
    assert.equal(r.id, id);
    assert.ok(r.name.length > 0 && r.bonusSummary.length > 5);
    const app = createDefaultAppearance({ race: id });
    assert.equal(app.race, id);
    assert.equal(app.earStyle, RACES_DEF[id].defaultEar);
    assert.equal(app.noseStyle, RACES_DEF[id].defaultNose);
    assert.equal(app.lipStyle, RACES_DEF[id].defaultLipStyle);
    assert.ok(app.lipColor && app.eyeColor && app.outfitStyle);
  }
  assert.ok(getRaceBonuses('human').xpMult > 1.0);
  assert.ok(getRaceBonuses('elf').rangedMult > 1.0 && getRaceBonuses('elf').gatherSpeedBonus >= 1);
  assert.ok(getRaceBonuses('orc').meleeMult > 1.0 && getRaceBonuses('orc').maxHpMult > 1.0);
  assert.ok(getRaceBonuses('vampire').lifestealPct > 0 && getRaceBonuses('vampire').sorceryMult > 1.0);
  assert.ok(getRaceBonuses('dwarf').armorBonus > 0 && getRaceBonuses('dwarf').smithMineBonus > 0);
  assert.ok(getRaceBonuses('dragonkin').dropLuckBonus > 0 && getRaceBonuses('dragonkin').meleeMult > 1.0);
  assert.ok(APPEARANCE_PALETTES.earStyles.some((e) => e.id === 'elf'));
  assert.ok(APPEARANCE_PALETTES.lipStyles.length >= 5 && APPEARANCE_PALETTES.lipColors.length >= 6);
  assert.ok(APPEARANCE_PALETTES.noseStyles.length >= 5 && APPEARANCE_PALETTES.outfitStyles.length >= 4);
});

test('createTownNpcs populates Haven, Hamlets & Outposts with valid gear, verified station routes, and non-interactive ambient townsfolk', () => {
  const npcs = createTownNpcs();
  const craftKeys = Object.keys(RECIPES_DEF);
  assert.ok(npcs.length >= 24, `Expected at least 24 living-world town NPCs, got ${npcs.length}`);
  const interactiveNpcs = npcs.filter((n) => n.interactive);
  const ambientNpcs = npcs.filter((n) => !n.interactive);
  assert.ok(interactiveNpcs.length >= 14, `Expected >= 14 interactive NPCs, got ${interactiveNpcs.length}`);
  assert.ok(ambientNpcs.length >= 8, `Expected >= 8 non-interactive ambient townsfolk, got ${ambientNpcs.length}`);

  const races = new Set<string>();
  const regions = new Set<string>();
  for (const npc of npcs) {
    assert.equal(isWalkable(npc.x, npc.y), true, `NPC ${npc.name} at (${npc.x},${npc.y}) must stand on walkable terrain`);
    assert.equal(isStationOrBlockedTile(npc.x, npc.y), false, `NPC ${npc.name} must not collide with a station/wall`);
    assert.ok(npc.barks.length >= 2, `NPC ${npc.name} needs lively ambient barks`);
    if (npc.interactive) {
      assert.ok(npc.dialogue.length >= 1, `Interactive NPC ${npc.name} needs dialogue`);
    }
    // Every equipped item ID on every NPC must exist in ITEMS_DEF
    for (const [slot, itemId] of Object.entries(npc.equipment)) {
      if (itemId) {
        assert.ok(ITEMS_DEF[itemId], `NPC ${npc.name} has nonexistent ${slot} item '${itemId}'`);
      }
    }
    // Every NPC station action must route to a real modal or RECIPES_DEF crafting station
    const actions = npc.stationActions || (npc.stationAction ? [{ id: npc.stationAction, label: npc.stationAction }] : []);
    for (const act of actions) {
      assert.equal(
        isValidNpcStationRoute(act.id, craftKeys),
        true,
        `NPC ${npc.name} has broken station route '${act.id}' (must be valid modal or RECIPES_DEF key)`,
      );
    }
    races.add(npc.appearance.race);
    regions.add(npc.regionId);
  }
  // Explicitly verify Master Smiths route to furnace & anvil instead of legacy broken 'forge'
  const brogda = npcs.find((n) => n.name.includes('Brogda'));
  assert.ok(brogda && brogda.interactive);
  assert.deepEqual(
    (brogda.stationActions || []).map((a) => a.id),
    ['furnace', 'anvil'],
  );
  const vesper = npcs.find((npc) => npc.name === 'Broker Vesper');
  assert.ok(vesper && vesper.interactive && vesper.regionId === 'haven');
  assert.deepEqual(vesper.stationActions?.map((action) => action.id), ['inquisition', 'bounty']);
  assert.ok(Math.hypot(vesper.homeX - 66, vesper.homeY - 445) <= 3, 'Vesper should stand beside the Haven board');
  assert.ok(races.size >= 5, `Expected multi-race townfolk, got ${races.size} races`);
  assert.ok(regions.has('haven'), 'Haven Capital must have bustling NPCs');
  assert.ok(regions.size >= 6, `Expected NPCs across Haven, Hamlets, and Outposts, got ${regions.size} regions`);
});

test('Dynamic weather state machine transitions smoothly over time and adapts to region biomes', () => {
  assert.equal(getWeatherBiomeForTile(11, 'Frostveil'), 'snow');
  assert.equal(getWeatherBiomeForTile(6, 'Mire Marsh'), 'swamp');
  assert.equal(getWeatherBiomeForTile(7, 'Obsidian Caldera'), 'volcanic');
  assert.equal(getWeatherBiomeForTile(0, 'Haven Capital'), 'temperate');

  // Verify periodic transition fires once timer expires and picks a new weather state
  let ws = createInitialWeatherState('sunny', 20);
  assert.equal(ws.current, 'sunny');
  assert.equal(ws.transition, 1);

  let changed: string | null = null;
  for (let i = 0; i < 10; i++) {
    const res = stepWeatherState(ws, 'temperate', 2.5, () => 0.72);
    ws = res.state;
    if (res.changedTo) changed = res.changedTo;
  }
  assert.ok(changed !== null, 'Weather should periodically change once duration expires');
  assert.notEqual(changed, 'sunny', 'Weather transition should pick a distinct next state');
  assert.ok(WEATHER_DEFS[ws.current], 'New weather must exist in WEATHER_DEFS');
  assert.ok(ws.transition > 0 && ws.transition <= 1, 'Weather transition must smoothly progress');

  // Snow biome heavily favors snow when transitioning away from clear
  const snowPick = pickNextWeather('snow', 'clear', () => 0.1);
  assert.equal(snowPick, 'snow');
});

test('Pet catalog contains 25 pets with only 3 legendaries and bounded rarity boosts', () => {
  const pets = Object.values(PETS_DEF);
  assert.equal(pets.length, 25);
  assert.equal(pets.filter((pet) => pet.rarity === 'legendary').length, 3);
  assert.ok(pets.every((pet) => pet.damageBoost >= 0.01 && pet.damageBoost <= 0.05));
  assert.ok(pets.every((pet) => pet.rarity !== 'legendary' || pet.legendaryEffect));
});

test('Overhauled SVG gear, item, and pet icons render detailed 32x32 shaded graphics with zero invalid tokens', () => {
  const itemIds = Object.keys(ITEMS_DEF);
  assert.ok(itemIds.length >= 100, `Expected full item catalog, got ${itemIds.length}`);
  for (const id of itemIds) {
    const svg = getItemSvg(id);
    assert.ok(svg.startsWith('<svg ') && svg.includes('xmlns="http://www.w3.org/2000/svg"') && svg.includes('viewBox="0 0 32 32"'), `Item '${id}' must use detailed 32x32 standalone SVG`);
    assert.ok(svg.includes('<defs>'), `Item '${id}' must include shaded gradient <defs>`);
    assert.ok(!svg.includes('undefined') && !svg.includes('NaN'), `Item '${id}' SVG contains invalid token`);
  }
  for (const petId of Object.keys(PETS_DEF)) {
    const svg = getPetSvg(petId);
    assert.ok(svg.startsWith('<svg viewBox="0 0 32 32"'), `Pet '${petId}' must use detailed 32x32 SVG`);
    assert.ok(svg.includes('<defs>'), `Pet '${petId}' must include shaded gradient <defs>`);
  }
});

test('createAmbientWildlife populates wilderness biomes with non-hostile deer, songbirds, butterflies, and rabbits on valid tiles', () => {
  const wildlife = createAmbientWildlife();
  assert.ok(wildlife.length >= 140, `Expected rich ambient wilderness population (>=140), got ${wildlife.length}`);

  const speciesCounts = new Map<string, number>();
  for (const w of wildlife) {
    speciesCounts.set(w.species, (speciesCounts.get(w.species) || 0) + 1);
    assert.ok(w.x >= 2 && w.x < MAP_W - 2 && w.y >= 2 && w.y < MAP_H - 2);
    assert.equal(isWalkable(Math.round(w.x), Math.round(w.y)), true, `Wildlife ${w.uid} (${w.species}) must spawn on walkable ground`);
    assert.equal(
      isStationOrBlockedTile(Math.round(w.x), Math.round(w.y)),
      false,
      `Wildlife ${w.uid} (${w.species}) must not spawn inside a building/station`,
    );
  }
  assert.ok((speciesCounts.get('deer') || 0) >= 15, 'Should spawn woodland deer');
  assert.ok((speciesCounts.get('stag') || 0) >= 8, 'Should spawn woodland stags');
  assert.ok((speciesCounts.get('snow_deer') || 0) >= 6, 'Should spawn frost-region snow deer');
  assert.ok(
    (speciesCounts.get('songbird_blue') || 0) +
      (speciesCounts.get('songbird_cardinal') || 0) +
      (speciesCounts.get('songbird_goldfinch') || 0) >=
      30,
    'Should spawn songbirds across groves and meadows',
  );
  assert.ok(
    (speciesCounts.get('butterfly_monarch') || 0) +
      (speciesCounts.get('butterfly_azure') || 0) +
      (speciesCounts.get('butterfly_luna') || 0) >=
      30,
    'Should spawn butterflies across meadows and glades',
  );
  assert.ok((speciesCounts.get('rabbit') || 0) >= 12, 'Should spawn meadow rabbits');
});

test('stepWildlifeEntity animates airborne butterflies/songbirds and makes ground deer gently flee approaching players', () => {
  const canStand = () => true;

  // Butterfly drifts continuously with positive altitude
  const bfly = {
    uid: 'w_test_bfly',
    species: 'butterfly_monarch' as const,
    x: 224,
    y: 246,
    homeX: 224,
    homeY: 246,
    targetX: 226,
    targetY: 245,
    facing: 1 as const,
    state: 'flutter' as const,
    stateTimer: 1.5,
    speed: 1.4,
    wanderRadius: 6,
    animSeed: 0.25,
    altitude: 0.3,
  };
  assert.equal(isButterflySpecies(bfly.species), true);
  assert.equal(isSongbirdSpecies(bfly.species), false);
  for (let i = 0; i < 20; i++) {
    stepWildlifeEntity(bfly, 0.05, 100, 100, canStand, () => 0.4);
  }
  assert.ok(bfly.altitude > 0.15, `Butterfly should stay airborne, got alt=${bfly.altitude}`);
  assert.ok(Math.hypot(bfly.x - 224, bfly.y - 246) > 0.2, 'Butterfly should flutter smoothly along its path');

  // Grazing deer spook and flee away from a nearby player
  const deer = {
    uid: 'w_test_deer',
    species: 'deer' as const,
    x: 225,
    y: 246,
    homeX: 225,
    homeY: 246,
    targetX: 225,
    targetY: 246,
    facing: 1 as const,
    state: 'idle' as const,
    stateTimer: 4,
    speed: 1.5,
    wanderRadius: 8,
    animSeed: 0.5,
    altitude: 0,
  };
  stepWildlifeEntity(deer, 0.05, 224, 246, canStand, () => 0.5);
  assert.equal(deer.state, 'flee', 'Deer should spook into flee state when player approaches within 2.6 tiles');
  const startDist = Math.hypot(deer.x - 224, deer.y - 246);
  for (let i = 0; i < 15; i++) {
    stepWildlifeEntity(deer, 0.05, 224, 246, canStand, () => 0.5);
  }
  const endDist = Math.hypot(deer.x - 224, deer.y - 246);
  assert.ok(endDist > startDist + 0.5, 'Spooked deer should dart away from the player');
});

test('All skills have valid shaded SVG icons and sorted Skill Unlock Guide entries with verified craft ingredients', () => {
  assert.equal(SKILLS_DEF.length, 15);
  for (const sk of SKILLS_DEF) {
    const svg = getSkillSvg(sk.id, 18);
    assert.ok(svg.startsWith('<svg viewBox="0 0 32 32"'), `Skill '${sk.id}' must return 32x32 SVG`);
    assert.ok(svg.includes('width="18"') && svg.includes('height="18"'), `Skill '${sk.id}' SVG should honor size`);
    assert.ok(!svg.includes('undefined') && !svg.includes('NaN'), `Skill '${sk.id}' SVG contains invalid token`);

    const entries = getSkillUnlockEntries(sk.id);
    assert.ok(entries.length >= 4, `Skill '${sk.id}' should list meaningful level unlocks, got ${entries.length}`);

    // Verify ascending level order and valid item/ingredient IDs
    let prevLvl = 0;
    for (const e of entries) {
      assert.ok(e.level >= prevLvl, `Skill '${sk.id}' unlock '${e.name}' out of level order (${e.level} < ${prevLvl})`);
      prevLvl = e.level;
      if (e.itemId) {
        assert.ok(ITEMS_DEF[e.itemId], `Skill '${sk.id}' unlock references unknown item '${e.itemId}'`);
      }
      if (e.ingredients) {
        for (const ing of e.ingredients) {
          assert.ok(ITEMS_DEF[ing.itemId], `Skill '${sk.id}' ingredient '${ing.itemId}' missing from ITEMS_DEF`);
          assert.ok(ing.qty >= 1);
        }
      }
      if (e.craftHint) {
        for (const ing of e.craftHint.ingredients) {
          assert.ok(ITEMS_DEF[ing.itemId], `Skill '${sk.id}' craftHint ingredient '${ing.itemId}' missing from ITEMS_DEF`);
        }
      }
    }
  }

  // Spot-check Crafting Lv.35 Teleport Crystal and Melee cross-referenced Smithing craftHint
  const craftingEntries = getSkillUnlockEntries('crafting');
  const tele = craftingEntries.find((e) => e.itemId === 'teleport_crystal');
  assert.ok(tele && tele.level === 35, 'Crafting guide must include Lv.35 Teleport Crystal');
  assert.ok(tele.ingredients && tele.ingredients.length >= 2, 'Teleport Crystal must list its crafting ingredients');
  assert.equal(tele.stationLabel, 'Artisan Workbench');

  const meleeEntries = getSkillUnlockEntries('melee');
  const bronzeScim = meleeEntries.find((e) => e.itemId === 'bronze_scimitar');
  assert.ok(bronzeScim && bronzeScim.craftHint, 'Combat weapon unlocks should cross-reference how to craft them');
  assert.equal(bronzeScim.craftHint.craftSkillId, 'smithing');
  assert.ok(bronzeScim.craftHint.ingredients.some((i) => i.itemId === 'bronze_bar'));
});

test('clampCameraZoom strictly enforces 0.5x max zoom-out floor and 2.2x zoom-in ceiling', () => {
  assert.equal(MIN_CAMERA_ZOOM, 0.5);
  assert.equal(MAX_CAMERA_ZOOM, 2.2);
  assert.equal(clampCameraZoom(0.25), 0.5);
  assert.equal(clampCameraZoom(0.4), 0.5);
  assert.equal(clampCameraZoom(0.49), 0.5);
  assert.equal(clampCameraZoom(0.5), 0.5);
  assert.equal(clampCameraZoom(1.35), 1.35);
  assert.equal(clampCameraZoom(3.5), 2.2);
  assert.equal(clampCameraZoom(Number.NaN), 1.15);
});

test('Cooking timer runs 3.6s–4.2s per item and higher-tier skilling nodes scale longer in duration', () => {
  for (const tickMs of [450, 300, 600]) {
    const lowTicks = computeCookingActionTicks(1, 1, tickMs);
    const highTicks = computeCookingActionTicks(75, 1, tickMs);
    const lowSec = (lowTicks * tickMs) / 1000;
    const highSec = (highTicks * tickMs) / 1000;
    assert.ok(lowSec >= 3.6 && lowSec <= 4.3, `Expected Lv.1 cooking ~3.6-4.2s at ${tickMs}ms tick, got ${lowSec}s`);
    assert.ok(highSec >= 3.5 && highSec <= lowSec, `Higher cooking level should stay deliberate (3.6-4.2s) and not slower, got ${highSec}s`);
  }

  // Higher-tier Woodcutting/Mining nodes must take meaningfully longer than Lv.1 nodes at equal skill margin
  const copperTicks = computeSkillActionTicks({ skillLevel: 1, reqLevel: 1, toolTier: 1, baseTicks: 5, minTicks: 2 });
  const runiteTicks = computeSkillActionTicks({ skillLevel: 50, reqLevel: 50, toolTier: 1, baseTicks: 5, minTicks: 2 });
  assert.ok(runiteTicks > copperTicks, `High-tier Lv.50 ore (${runiteTicks}t) should take longer than Lv.1 copper (${copperTicks}t)`);
});

test('Marketplace unlocks at combat level 50, not at an individual combat skill level', () => {
  const skills = {
    melee: { xp: 0, lvl: 72 },
    defence: { xp: 0, lvl: 1 },
    health: { xp: 0, lvl: 10 },
    devotion: { xp: 0, lvl: 1 },
  };
  assert.equal(computeCombatLevelFromSkills(skills), 49);
  assert.equal(isMarketplaceUnlocked(computeCombatLevelFromSkills(skills)), false);
  skills.melee.lvl = 73;
  assert.equal(computeCombatLevelFromSkills(skills), 50);
  assert.equal(isMarketplaceUnlocked(computeCombatLevelFromSkills(skills)), true);
});

test('Aetherglen Marketplace supports instant trades, limit order escrow, price ticks, collection, and cancellation', () => {
  const mkt = createInitialMarketplace(1000);
  assert.ok(Object.keys(mkt.items).length >= 50, 'Marketplace catalog should stock 50+ tradeable items');
  for (const id of MARKET_CATALOG_IDS) {
    assert.ok(ITEMS_DEF[id], `Catalog item '${id}' must exist in ITEMS_DEF`);
  }

  const oak = mkt.items.oak_logs;
  assert.ok(oak && oak.history.length >= 8);
  const spark = buildSparklineSvg(oak.history);
  assert.ok(spark.startsWith('<svg') && spark.includes('<polyline'), 'Sparkline must render valid SVG polyline');
  assert.equal(typeof getMarketPriceChangePct(oak), 'number');

  // Instant Buy at askPrice
  const instBuy = postBuyOrder(mkt, 'oak_logs', 3, oak.askPrice, 5000, 2000);
  assert.equal(instBuy.ok, true);
  assert.equal(instBuy.immediateFilled, 3);
  const colBuy = collectMarketOrder(mkt, instBuy.order!.id);
  assert.equal(colBuy.itemsCollected, 3);
  assert.equal(colBuy.removed, true);

  // Limit Buy order below ask -> held in escrow, then fills on market tick or refunds cleanly on cancel
  const limitBuy = postBuyOrder(mkt, 'iron_ore', 4, Math.max(1, mkt.items.iron_ore.price - 4), 5000, 3000);
  assert.equal(limitBuy.ok, true);
  assert.equal(limitBuy.immediateFilled, 0);
  assert.ok(limitBuy.order!.escrowGold > 0);
  const refunded = cancelMarketOrder(mkt, limitBuy.order!.id);
  assert.equal(refunded.refundGold, limitBuy.goldSpent);

  // Instant Sell at bidPrice
  const instSell = postSellOrder(mkt, 'shrimp', 2, mkt.items.shrimp.bidPrice, 5, 4000);
  assert.equal(instSell.ok, true);
  assert.equal(instSell.immediateFilled, 2);
  const colSell = collectMarketOrder(mkt, instSell.order!.id);
  assert.equal(colSell.goldCollected, mkt.items.shrimp.bidPrice * 2);

  // Limit Sell order close to bid fills during market ticks
  const targetBid = mkt.items.mithril_bar.bidPrice;
  const limSell = postSellOrder(mkt, 'mithril_bar', 2, targetBid + 1, 10, 5000);
  assert.equal(limSell.ok, true);
  let filledCount = 0;
  for (let t = 0; t < 12; t++) {
    const tick = tickMarketplacePrices(mkt, () => 0.55, 6000 + t * 1000);
    filledCount += tick.filledOrders.length;
  }
  assert.ok(filledCount >= 1 || limSell.order!.filledQty > 0, 'Near-market limit sell order should match during price ticks');
});

test('untradable items cannot be listed or matched, and old escrow can still be recovered', () => {
  const id = 'test_untradable_contract_item';
  ITEMS_DEF[id] = { ...ITEMS_DEF.shrimp };
  MARKET_CATALOG_IDS.push(id);
  try {
    const market = createInitialMarketplace(1000);
    const oldOrder = postSellOrder(market, id, 2, 100_000, 4, 2000);
    assert.ok(oldOrder.ok && oldOrder.order);
    ITEMS_DEF[id].tradable = false;
    assert.equal(createInitialMarketplace(1000).items[id], undefined);
    assert.equal(ensureMarketItem(market, id), null);
    assert.equal(postBuyOrder(market, id, 1, 100, 1000).ok, false);
    assert.equal(postSellOrder(market, id, 1, 1, 1).ok, false);
    tickMarketplacePrices(market, () => 0.5);
    assert.equal(oldOrder.order.filledQty, 0);
    const migrated = migrateMarketplaceState(market, 3000);
    assert.equal(migrated.items[id], undefined);
    const refund = cancelMarketOrder(migrated, oldOrder.order.id);
    assert.equal(refund.refundItems, 2);
    assert.equal(refund.itemId, id);
  } finally {
    MARKET_CATALOG_IDS.pop();
    delete ITEMS_DEF[id];
  }
});

test('Level-Up Banner tiers/unlocks and the Starter Guide enforce logical dependency order', () => {
  assert.equal(getLevelUpMilestoneTier(2), 'standard');
  assert.equal(getLevelUpMilestoneTier(10), 'milestone');
  assert.equal(getLevelUpMilestoneTier(50), 'grand');
  assert.equal(getLevelUpMilestoneTier(99), 'grand');

  const craft35 = getLevelUpUnlocksSummary('crafting', 35);
  assert.ok(craft35.includes('Teleport Crystal'), `Lv.35 Crafting banner should highlight Teleport Crystal, got '${craft35}'`);
  const cook15 = getLevelUpUnlocksSummary('cooking', 15);
  assert.ok(cook15.length > 10);

  assert.equal(TUTORIAL_STEPS.length, 8);
  assert.deepEqual(
    TUTORIAL_STEPS.map((s) => s.id),
    ['movement_camera', 'forge_hatchet', 'chop_tree', 'catch_fish', 'fire_and_cook', 'gear_check', 'combat_basics', 'inquisition_intro'],
  );
  for (const step of TUTORIAL_STEPS) {
    assert.ok(
      step.title.length > 0 &&
        step.instruction.length > 0 &&
        (step.id === 'inquisition_intro' || (typeof step.pointerTargetSelector === 'string' && step.pointerTargetSelector.length > 0)),
    );
  }
  const tut = createDefaultTutorialState();
  assert.equal(tut.active, true);
  assert.equal(tut.stepIndex, 0);

  // Fresh save must NOT pre-gift hatchet or raw fish so the guide teaches mining -> forging -> chopping -> fishing -> cooking in strict order
  const freshSave = createDefaultSave();
  assert.ok(freshSave.inventory.some((s) => s && s.id === 'bronze_pick'), 'Starter bag must provide Bronze Pickaxe');
  assert.ok(freshSave.inventory.some((s) => s && s.id === 'fishing_rod'), 'Starter bag must provide Fishing Rod');
  assert.equal(freshSave.inventory.some((s) => s && s.id === 'bronze_hatchet'), false, 'Hatchet must be forged during Step 2');
  assert.equal(freshSave.inventory.some((s) => s && s.id === 'raw_shrimp'), false, 'Raw River Minnow must be caught during Step 4');
  assert.equal(freshSave.bankPlaceholders, true);
  assert.ok(freshSave.marketplace && Object.keys(freshSave.marketplace.items).length >= 50);
});

test('Inquisition introduction remembers broker and contract progress in either order without reopening old guides', () => {
  for (const events of [
    ['meet_inquisition_broker', 'claim_inquisition_contract'],
    ['claim_inquisition_contract', 'meet_inquisition_broker'],
  ] as const) {
    const save = createDefaultSave();
    save.tutorial!.stepIndex = 3;
    assert.equal(recordInquisitionTutorialEvent(save.tutorial!, events[0]), false);
    const loaded = migrateSaveData(JSON.parse(JSON.stringify(save)));
    assert.equal(recordInquisitionTutorialEvent(loaded.tutorial!, events[1]), true);
    assert.equal(loaded.tutorial!.stepIndex, 3, 'Early progress must not skip the current step');
  }
  for (const state of [
    { active: false, completed: true, dismissed: false },
    { active: false, completed: false, dismissed: true },
  ]) {
    const save = createDefaultSave();
    Object.assign(save.tutorial!, state, { stepIndex: 6 });
    const loaded = migrateSaveData(JSON.parse(JSON.stringify(save)));
    assert.equal(recordInquisitionTutorialEvent(loaded.tutorial!, 'meet_inquisition_broker'), false);
    assert.equal(recordInquisitionTutorialEvent(loaded.tutorial!, 'claim_inquisition_contract'), false);
    assert.deepEqual(loaded.tutorial!.subFlags, {});
    assert.equal(loaded.tutorial!.stepIndex, 6);
    assert.equal(loaded.tutorial!.completed, state.completed);
    assert.equal(loaded.tutorial!.dismissed, state.dismissed);
  }
  const oldFinalStep = createDefaultSave();
  oldFinalStep.tutorial!.stepIndex = 6;
  const loaded = migrateSaveData(JSON.parse(JSON.stringify(oldFinalStep)));
  assert.equal(TUTORIAL_STEPS[loaded.tutorial!.stepIndex].id, 'combat_basics');
  assert.equal(TUTORIAL_STEPS[loaded.tutorial!.stepIndex + 1].id, 'inquisition_intro');
});

test('Rare Cosmetic Tokens have valid medallion SVGs and use the independent cosmetic roll', () => {
  const tokenIds = [
    'cosmetic_token_royal',
    'cosmetic_token_verdant',
    'cosmetic_token_starlight',
    'cosmetic_token_crimson',
  ];
  for (const id of tokenIds) {
    const def = ITEMS_DEF[id];
    assert.ok(def && def.cat === 'cosmetic' && def.rare === true, `${id} must be a rare cosmetic item`);
    const svg = getItemSvg(id, 30);
    assert.ok(svg.startsWith('<svg ') && svg.includes('viewBox="0 0 32 32"') && !svg.includes('NaN'), `${id} must render a clean 32x32 SVG`);
    const inOrdinaryTable = Object.values(MONSTERS_DEF).some((m) =>
      [...m.drops.common, ...m.drops.uncommon, ...m.drops.rare].some((d) => d.id === id),
    );
    assert.equal(inOrdinaryTable, false, `${id} must not bypass the cosmetic roll`);
    assert.ok(OUTFITS.some((outfit) => outfit.id === id));
  }
});

test('Cosmetic drops occur on exactly one in 1000 rolls and scale by monster level', () => {
  function cosmeticRoll(monsterId: string, chance: number, selection = 0.5, luck = 0) {
    let count = 0;
    rollMonsterLoot(monsterId, luck, () => { count++; return 0.5; });
    let call = 0;
    return rollMonsterLoot(monsterId, luck, () => {
      call++;
      return call === count ? chance : call === count + 1 ? selection : 0.5;
    }).items.filter((item) => ITEMS_DEF[item.id]?.cat === 'cosmetic').map((item) => item.id);
  }
  for (const monsterId of ['pasture_cow', 'crimson_sovereign']) {
    let drops = 0;
    for (let i = 0; i < 1000; i++) drops += cosmeticRoll(monsterId, (i + 0.5) / 1000).length;
    assert.equal(drops, 1, monsterId);
    assert.equal(cosmeticRoll(monsterId, 0.001).length, 0);
    assert.equal(cosmeticRoll(monsterId, 0.000999).length, 1);
  }
  assert.deepEqual(cosmeticRoll('pasture_cow', 0, 0.999), ['cosmetic_token_verdant']);
  assert.deepEqual(cosmeticRoll('shadow_cultist', 0, 0.999), ['cosmetic_token_verdant']);
  assert.deepEqual(cosmeticRoll('ruin_berserker', 0, 0.999), ['cosmetic_token_royal']);
  assert.deepEqual(cosmeticRoll('mire_croc', 0, 0.999), ['cosmetic_token_royal']);
  assert.deepEqual(cosmeticRoll('bog_matriarch', 0, 0.999), ['cosmetic_token_starlight']);
  assert.deepEqual(cosmeticRoll('dread_hydra', 0, 0.999), ['cosmetic_token_starlight']);
  assert.deepEqual(cosmeticRoll('storm_wyvern', 0, 0.999), ['cosmetic_token_crimson']);
  const boss = 'crimson_sovereign';
  assert.deepEqual([0.1, 0.6, 0.8, 0.95].map((pick) => cosmeticRoll(boss, 0, pick)[0]), OUTFITS.map((outfit) => outfit.id));
  assert.equal(cosmeticRoll(boss, 0.001, 0.95, 10).length, 0, 'Luck must not change cosmetic odds');
});

test('House purchases replace only the owned home and do not charge on failure or repurchase', () => {
  const save = createDefaultSave();
  let coins = HOUSE_PRICE * 2;
  const spend = (amount: number) => {
    if (coins < amount) return false;
    coins -= amount;
    return true;
  };
  assert.equal(purchaseHouse(save, 'invalid', spend), 'invalid');
  assert.equal(purchaseHouse(save, 'haven', spend), 'purchased');
  assert.equal(purchaseHouse(save, 'haven', spend), 'owned');
  assert.equal(coins, HOUSE_PRICE);
  assert.equal(purchaseHouse(save, 'frostveil', spend), 'purchased');
  assert.equal(save.houseId, 'frostveil');
  assert.equal(purchaseHouse(save, 'haven', spend), 'insufficient');
  assert.equal(save.houseId, 'frostveil');
  assert.equal(coins, 0);
});

test('Wardrobe preserves redeemed crests, only wears unlocked outfits, and never changes real gear', () => {
  const save = createDefaultSave();
  save.cosmeticUnlocks = ['cosmetic_token_royal'];
  save.houseId = 'haven';
  const actualGear = { ...save.equipment };
  assert.equal(equipOutfit(save, 'cosmetic_token_crimson'), false);
  assert.equal(equipOutfit(save, 'cosmetic_token_royal'), true);
  const visuals = getOutfitVisuals(save);
  assert.equal(visuals.appearance.outfitStyle, 'noble');
  assert.notDeepEqual(visuals.equipment, actualGear);
  assert.deepEqual(save.equipment, actualGear);
  const loaded = migrateSaveData(JSON.parse(JSON.stringify(save)));
  assert.equal(loaded.houseId, 'haven');
  assert.equal(loaded.equippedOutfit, 'cosmetic_token_royal');
  assert.deepEqual(loaded.cosmeticUnlocks, ['cosmetic_token_royal']);
  const ngPlus = createNewGamePlusSave(loaded);
  assert.equal(ngPlus.houseId, 'haven');
  assert.equal(ngPlus.equippedOutfit, 'cosmetic_token_royal');
  assert.equal(equipOutfit(loaded, null), true);
  assert.equal(getOutfitVisuals(loaded).equipment, loaded.equipment);
  assert.equal(migrateSaveData({ ...save, cosmeticUnlocks: [] }).equippedOutfit, null);
});

test('All seven houses and their walkable protected interior services are reachable', () => {
  assert.equal(HOUSES.length, 7);
  const start = { x: HOUSE_INTERIOR.spawnX, y: HOUSE_INTERIOR.spawnY };
  assert.equal(getZoneAt(start.x, start.y).safe, true);
  for (const house of HOUSES) {
    const entrance = WORLD_OBJECTS.find((obj) => obj.id === `house_${house.id}`);
    assert.ok(entrance, house.id);
    assert.equal(isStationOrBlockedTile(house.x, house.y - 1), false, house.id);
    const building = WORLD_BUILDINGS.find((entry) => entry.id === house.building);
    assert.equal(building?.name, 'Player House');
  }
  for (const id of ['wardrobe', 'bank', 'waypoint', 'gambits', 'mirror', 'hearth', 'shrine', 'daycare', 'exit']) {
    const obj = WORLD_OBJECTS.find((entry) => entry.id === `house_${id}`);
    assert.ok(obj, id);
    const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = obj.x + dx;
      const y = obj.y + dy;
      return !isStationOrBlockedTile(x, y) && findPathAStar(start.x, start.y, x, y, MAP_W, MAP_H, (px, py) => !isStationOrBlockedTile(px, py)) !== null;
    });
    assert.ok(adjacent, `${id} must be accessible`);
  }
  assert.equal(isWalkable(HOUSE_INTERIOR.minX, HOUSE_INTERIOR.spawnY), false);
  const oldSave = createDefaultSave();
  oldSave.player.x = start.x;
  oldSave.player.y = start.y;
  assert.notEqual(migrateSaveData(oldSave).player.x, start.x, 'Old saves in the reserved area must not be trapped');
});

test('Haven Capital includes Marketplace pavilion, Starter Bronze Veins, Minnow Pond, Courtyard Oak, Dummy, and Broker Aurelius', () => {
  const ex = WORLD_OBJECTS.find((o) => o.id === 'exchange_haven');
  const dummy = WORLD_OBJECTS.find((o) => o.id === 'haven_dummy');
  const oak = WORLD_OBJECTS.find((o) => o.id === 'haven_starter_oak');
  const bronze1 = WORLD_OBJECTS.find((o) => o.id === 'haven_starter_copper');
  const bronze2 = WORLD_OBJECTS.find((o) => o.id === 'haven_starter_bronze_2');
  const pond = WORLD_OBJECTS.find((o) => o.id === 'haven_starter_fish');
  assert.ok(ex && ex.station === 'exchange', 'Haven must include Marketplace pavilion');
  assert.ok(dummy && dummy.type === 'dummy', 'Haven must include FTUE Combat Training Dummy');
  assert.ok(oak && oak.type === 'tree' && oak.maxCooldown === 10, 'Haven must include FTUE Courtyard Oak Tree with 10s respawn');
  assert.ok(bronze1 && bronze1.type === 'rock' && bronze1.resId === 'copper_ore' && bronze1.maxCooldown === 10, 'Haven must include FTUE Courtyard Bronze Vein with 10s respawn');
  assert.ok(bronze2 && bronze2.type === 'rock' && bronze2.resId === 'copper_ore' && bronze2.maxCooldown === 10, 'Haven must include 2nd FTUE Courtyard Bronze Vein');
  assert.ok(pond && pond.type === 'fish' && pond.maxCooldown === 10, 'Haven must include FTUE Courtyard Minnow Pond with 10s respawn');
  assert.deepEqual([dummy?.x, dummy?.y], [42, 472], 'Training dummy should be grouped in the side courtyard');
  assert.deepEqual([oak?.x, oak?.y], [41, 476], 'Courtyard oak should sit with the gathering nodes');
  assert.deepEqual([bronze1?.x, bronze1?.y, bronze2?.x, bronze2?.y], [39, 476, 43, 476], 'Bronze veins should flank the courtyard oak');
  assert.deepEqual([pond?.x, pond?.y], [39, 472], 'Minnow pond should anchor the courtyard shore');
  assert.equal(getTile(39, 472), T_WATER);
  assert.equal(getTile(41, 472), T_SAND);
  assert.equal(getTile(42, 470), T_ROAD, 'Courtyard should connect to the main square');

  const npcs = createTownNpcs();
  const broker = npcs.find((n) => n.name.includes('Aurelius'));
  assert.ok(broker && broker.interactive, 'Broker Aurelius must exist in Haven');
  assert.ok(
    (broker.stationActions || []).some((a) => a.id === 'exchange'),
    'Broker Aurelius must route cleanly to the Marketplace',
  );
  assert.equal(isValidNpcStationRoute('exchange', Object.keys(RECIPES_DEF)), true);
});

test('Training courtyard has two accessible gates and keeps Ignis and old saves clear of its fence', () => {
  const b = TRAINING_COURTYARD_BOUNDS;
  const gateX = (b.minX + b.maxX) / 2;
  for (let y = b.minY; y <= b.maxY; y++) {
    for (let x = b.minX; x <= b.maxX; x++) {
      if (x !== b.minX && x !== b.maxX && y !== b.minY && y !== b.maxY) continue;
      const isGate = (y === b.minY && (x === gateX || x === gateX + 1)) ||
        (y === b.maxY && (x === gateX - 1 || x === gateX));
      assert.equal(getTile(x, y) === T_FENCE, !isGate, `Unexpected perimeter tile at ${x},${y}`);
      if (!isGate) {
        const safe = relocateFromTrainingFence(x, y);
        assert.ok(!isStationOrBlockedTile(safe.x, safe.y), `Save on fence at ${x},${y} must be moved to a safe tile`);
      }
    }
  }
  const walkable = (x: number, y: number) => !isStationOrBlockedTile(x, y);
  const interior = { x: gateX, y: b.minY + 4 };
  assert.deepEqual(relocateFromTrainingFence(interior.x, interior.y), interior);
  for (const outsideY of [b.minY - 1, b.maxY + 1]) {
    assert.ok(findPathAStar(gateX, outsideY, interior.x, interior.y, MAP_W, MAP_H, walkable), 'Both gates must connect to the courtyard');
  }
  for (const id of ['haven_dummy', 'haven_starter_oak', 'haven_starter_copper', 'haven_starter_bronze_2', 'haven_starter_fish']) {
    const obj = WORLD_OBJECTS.find((entry) => entry.id === id);
    assert.ok(obj);
    const reachable = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = obj.x + dx;
      const y = obj.y + dy;
      return walkable(x, y) && findPathAStar(interior.x, interior.y, x, y, MAP_W, MAP_H, walkable) !== null;
    });
    assert.ok(reachable, `${id} must be reachable for training`);
  }
  const ignis = createTownNpcs().find((npc) => npc.name === 'Ignis Scaleweaver');
  assert.ok(ignis);
  assert.ok(ignis.homeX - ignis.patrolRadius > b.maxX, 'Ignis must not patrol into the courtyard');
});

test('Zero OSRS-adjacent names appear in player-facing items, skills, waypoints, bounties, world objects, or tutorial text', () => {
  const forbidden = /\b(Grand Exchange|Mithril|Adamant|Adamantite|Runite|Scimitar|Willow|Yew|Fletching|Ring of Wealth|Amulet of Fury|Ranger Boots|Granite Shield|Obsidian Cape|Rune Waypoint|Sovereign Slayer)\b/i;
  for (const item of Object.values(ITEMS_DEF)) {
    assert.equal(forbidden.test(item.name), false, `Item name '${item.name}' contains OSRS-adjacent term`);
  }
  for (const sk of SKILLS_DEF) {
    assert.equal(forbidden.test(sk.name), false, `Skill name '${sk.name}' contains OSRS-adjacent term`);
  }
  for (const wp of WAYPOINTS_DEF) {
    assert.equal(forbidden.test(wp.name), false, `Waypoint name '${wp.name}' contains OSRS-adjacent term`);
  }
  for (const b of BOUNTIES_DEF) {
    assert.equal(forbidden.test(b.name), false, `Bounty '${b.name}' contains OSRS-adjacent term`);
  }
  for (const o of WORLD_OBJECTS) {
    assert.equal(forbidden.test(o.label), false, `World object '${o.label}' contains OSRS-adjacent term`);
  }
  for (const step of TUTORIAL_STEPS) {
    assert.equal(forbidden.test(step.title) || forbidden.test(step.instruction), false, `Tutorial '${step.title}' contains OSRS-adjacent term`);
  }
});

test('All 10 equip slots are craftable and Handcrafted Gear grants +10% per piece and +20% for a Full 10/10 Crafted Set', () => {
  const allRecipes = Object.values(RECIPES_DEF).flat();
  const craftableSlots = new Set<EquipSlot>();
  for (const r of allRecipes) {
    const def = ITEMS_DEF[r.out];
    if (def?.slot) craftableSlots.add(def.slot);
  }
  for (const slot of ALL_EQUIP_SLOTS) {
    assert.ok(craftableSlots.has(slot), `Equip slot '${slot}' must have at least one craftable recipe`);
  }
  assert.ok(
    RECIPES_DEF.anvil.some((r) => r.out === 'bronze_hatchet' && r.lvl === 1),
    'Bronze Hatchet must be forgeable at Smithing Lv.1 for the Starter Guide',
  );

  // Build a full 10-slot gear set from real craftable items
  const eq: Partial<Record<EquipSlot, string | null>> = {
    helm: 'steel_helm',
    cloak: 'traveler_cloak',
    amulet: 'emerald_amulet',
    mainhand: 'steel_scimitar',
    chest: 'steel_platebody',
    offhand: 'steel_kiteshield',
    legs: 'steel_platelegs',
    gloves: 'leather_vambs',
    boots: 'steel_boots',
    ring: 'sapphire_ring',
  };
  const noneCrafted = computeUnitGearBonuses(eq, {});
  const partialCrafted = computeUnitGearBonuses(eq, { mainhand: true, chest: true, helm: true });
  const fullCraftedMap: Partial<Record<EquipSlot, boolean>> = {};
  for (const s of ALL_EQUIP_SLOTS) fullCraftedMap[s] = true;
  const fullCrafted = computeUnitGearBonuses(eq, fullCraftedMap);

  assert.equal(noneCrafted.craftedCount, 0);
  assert.equal(noneCrafted.isFullHandcraftedSet, false);
  assert.equal(noneCrafted.craftedDmgMult, 1.0);
  assert.equal(noneCrafted.craftedResistBonus, 0);

  assert.equal(partialCrafted.craftedCount, 3);
  assert.equal(partialCrafted.isFullHandcraftedSet, false);
  assert.ok(partialCrafted.acc > noneCrafted.acc && partialCrafted.pwr > noneCrafted.pwr && partialCrafted.arm > noneCrafted.arm);
  assert.ok(partialCrafted.craftedDmgMult > 1.0 && partialCrafted.craftedDmgMult < 1.15);
  assert.ok(partialCrafted.craftedResistBonus > 0 && partialCrafted.craftedResistBonus < 0.15);

  assert.equal(fullCrafted.craftedCount, 10);
  assert.equal(fullCrafted.isFullHandcraftedSet, true);
  assert.equal(fullCrafted.craftedDmgMult, 1.2);
  assert.equal(fullCrafted.craftedResistBonus, 0.2);
  assert.ok(fullCrafted.arm > partialCrafted.arm);

  // Verify handcrafted resistance reduces incoming enemy damage on a connecting hit
  const dmgNoCraft = computeEnemyIncomingDamage({
    enemyLevel: 45,
    enemyAcc: 95,
    enemyMaxHit: 36,
    isMiniBoss: true,
    targetArmor: fullCrafted.arm,
    targetArmorTier: getArmorTier(eq),
    hasProtectionWard: false,
    craftedResistBonus: 0,
    rng: () => 0.25,
  });
  const dmgFullCraft = computeEnemyIncomingDamage({
    enemyLevel: 45,
    enemyAcc: 95,
    enemyMaxHit: 36,
    isMiniBoss: true,
    targetArmor: fullCrafted.arm,
    targetArmorTier: getArmorTier(eq),
    hasProtectionWard: false,
    craftedResistBonus: fullCrafted.craftedResistBonus,
    rng: () => 0.25,
  });
  assert.equal(dmgNoCraft.hit, true);
  assert.equal(dmgFullCraft.hit, true);
  assert.ok(dmgFullCraft.dmg < dmgNoCraft.dmg, 'Full 10/10 handcrafted +20% resistance must reduce incoming damage');
});

test('6-character party unlocks companions at Lv.10/25/35/50/70 (Vanguard at Lv.10, Marksman at Lv.25, Cleric at Lv.70), keeps Hero flexible, and locks companions to their combat style while allowing shared accessories', () => {
  const save = createDefaultSave();
  assert.equal(TOTAL_PARTY_SLOTS, 6);
  assert.equal(save.squad.length, 5);
  assert.deepEqual([...COMPANION_UNLOCK_LEVELS], [10, 25, 35, 50, 70]);
  assert.deepEqual(
    save.squad.map((u) => u.unlockLevel),
    [10, 25, 35, 50, 70],
  );
  assert.equal(GAMBIT_UNLOCK_LEVEL, 10);
  assert.equal(isGambitSystemUnlocked(9), false);
  assert.equal(isGambitSystemUnlocked(10), true);

  assert.equal(getUnlockedCompanions(save.squad, 3).length, 0);
  assert.equal(getUnlockedCompanions(save.squad, 10).length, 1);
  assert.equal(getUnlockedCompanions(save.squad, 25).length, 2);
  assert.equal(getUnlockedCompanions(save.squad, 35).length, 3);
  assert.equal(getUnlockedCompanions(save.squad, 50).length, 4);
  assert.equal(getUnlockedCompanions(save.squad, 69).length, 4);
  assert.equal(getUnlockedCompanions(save.squad, 70).length, 5);

  const kaelen = save.squad[0]; // Lv.10 Vanguard -> locked to melee
  const lyra = save.squad[1]; // Lv.25 Marksman -> locked to ranged
  const elara = save.squad[4]; // Lv.70 Cleric -> locked to devotion/sorcery

  assert.equal(kaelen.cls, 'vanguard');
  assert.equal(kaelen.lockedSkill, 'melee');
  assert.equal(isCompanionUnlocked(kaelen, 9), false);
  assert.equal(isCompanionUnlocked(kaelen, 10), true);
  assert.equal(getCompanionClassLock(kaelen.cls).style, 'melee');

  assert.equal(lyra.cls, 'marksman');
  assert.equal(lyra.lockedSkill, 'ranged');
  assert.equal(isCompanionUnlocked(lyra, 24), false);
  assert.equal(isCompanionUnlocked(lyra, 25), true);
  assert.equal(SQUAD_CLASSES[lyra.cls].lockedSkill, 'ranged');

  assert.equal(elara.cls, 'cleric');
  assert.equal(elara.lockedSkill, 'devotion');
  assert.equal(isCompanionUnlocked(elara, 69), false);
  assert.equal(isCompanionUnlocked(elara, 70), true);

  // Main Hero stays flexible across ALL combat styles (Melee, Ranged, Sorcery)
  const heroSkills = {
    melee: { xp: 0, lvl: 30 },
    ranged: { xp: 0, lvl: 30 },
    sorcery: { xp: 0, lvl: 30 },
    defence: { xp: 0, lvl: 30 },
    devotion: { xp: 0, lvl: 30 },
  };
  assert.equal(checkEquipRequirement(ITEMS_DEF.iron_scimitar, heroSkills).canEquip, true);
  assert.equal(checkEquipRequirement(ITEMS_DEF.yew_longbow, heroSkills).canEquip, true);
  assert.equal(checkEquipRequirement(ITEMS_DEF.fire_staff, heroSkills).canEquip, true);

  // Lv.10 Vanguard blocks off-style ranged/sorcery weapons & style offhands, allows melee + shared accessories
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.willow_shortbow, kaelen, heroSkills).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.fire_staff, kaelen, heroSkills).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.apprentice_focus, kaelen, heroSkills).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.bronze_arrows, kaelen, heroSkills).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.iron_scimitar, kaelen, heroSkills).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.bronze_ring, kaelen, heroSkills).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.bronze_amulet, kaelen, heroSkills).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.traveler_cloak, kaelen, heroSkills).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.leather_boots, kaelen, heroSkills).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.sapphire_ring, kaelen, heroSkills).canEquip, true);

  // Marksman blocks melee/sorcery weapons & tomes, enforces ranged tier, allows shared accessories
  const skillsLow = { ranged: { xp: 0, lvl: 5 }, melee: { xp: 0, lvl: 50 }, defence: { xp: 0, lvl: 50 } };
  const skillsHigh = { ranged: { xp: 0, lvl: 45 }, melee: { xp: 0, lvl: 5 }, defence: { xp: 0, lvl: 45 } };
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.iron_scimitar, lyra, skillsLow).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.abyssal_flame_tome, lyra, heroSkills).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.yew_longbow, lyra, skillsLow).canEquip, false);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.yew_longbow, lyra, skillsHigh).canEquip, true);
  assert.equal(checkCompanionEquipRequirement(ITEMS_DEF.bronze_amulet, lyra, skillsLow).canEquip, true);

  // Legacy save migration preserves companion identity by class when swapping Vanguard -> Lv.10 & Marksman -> Lv.25
  const legacySave = createDefaultSave();
  legacySave.squad = [
    { ...lyra, id: 'u1', name: 'Custom Lyra', unlockLevel: 10 },
    { ...kaelen, id: 'u2', name: 'Custom Kaelen', unlockLevel: 25 },
    legacySave.squad[2],
    legacySave.squad[3],
    { ...elara, id: 'u5', name: 'Custom Elara', unlockLevel: 80 },
  ];
  const migrated = migrateSaveData(legacySave);
  assert.equal(migrated.squad[0].cls, 'vanguard');
  assert.equal(migrated.squad[0].name, 'Custom Kaelen');
  assert.equal(migrated.squad[0].unlockLevel, 10);
  assert.equal(migrated.squad[1].cls, 'marksman');
  assert.equal(migrated.squad[1].name, 'Custom Lyra');
  assert.equal(migrated.squad[1].unlockLevel, 25);
  assert.equal(migrated.squad[4].cls, 'cleric');
  assert.equal(migrated.squad[4].name, 'Custom Elara');
  assert.equal(migrated.squad[4].unlockLevel, 70);
});

test('OSRS-style combat TTK math scales cleanly with weapon tier and keeps Boss Sanctuaries 100% free of trash mobs', () => {
  // 1. OSRS-style TTK check: early mob ~10-25s, major raid boss ~45-130s
  const starterGear = computeUnitGearBonuses({ mainhand: 'bronze_scimitar', chest: 'bronze_platebody' }, {});
  const cowTtk = estimateCombatTtkSeconds({
    monsterId: 'pasture_cow',
    playerGear: starterGear,
    isMultiZone: false,
  });
  assert.ok(cowTtk >= 8 && cowTtk <= 30, `Starter mob TTK should feel crisp (~10-25s), got ${cowTtk.toFixed(1)}s`);

  const bronzeAdventurerGear = computeUnitGearBonuses(
    { mainhand: 'bronze_scimitar', offhand: 'bronze_kiteshield', boots: 'leather_boots' },
    {},
  );
  const crabAttack = {
    enemyLevel: 7,
    enemyAcc: 20,
    enemyMaxHit: 8,
    targetArmor: 4 + bronzeAdventurerGear.arm,
    targetArmorTier: 0,
    hasProtectionWard: false,
    rng: () => 0.5,
  };
  const crabHit = computeEnemyIncomingDamage(crabAttack);
  const crabHitBefore = computeEnemyIncomingDamage({ ...crabAttack, damageScale: 2 });
  assert.equal(crabHit.hit, true);
  assert.ok(crabHit.dmg >= crabHitBefore.dmg * 1.8, `Level-7 crab threat should double again, got ${crabHit.dmg} vs ${crabHitBefore.dmg}`);

  const fullCraftedMap: Partial<Record<EquipSlot, boolean>> = {};
  for (const s of ALL_EQUIP_SLOTS) fullCraftedMap[s] = true;
  // Tier-6 Aetherite gear + 5-character Lv.55 party fighting Lv.60 Crimson Sovereign
  const tier6HeroGear = computeUnitGearBonuses(
    {
      helm: 'rune_helm',
      cloak: 'obsidian_cape',
      amulet: 'amulet_of_fury',
      mainhand: 'rune_scimitar',
      chest: 'rune_platebody',
      offhand: 'rune_kiteshield',
      legs: 'rune_platelegs',
      gloves: 'leather_vambs',
      boots: 'aetherite_boots',
      ring: 'ring_of_wealth',
    },
    fullCraftedMap,
  );
  const tier6RangeGear = computeUnitGearBonuses({ mainhand: 'yew_longbow' }, { mainhand: true });
  const tier6MageGear = computeUnitGearBonuses({ mainhand: 'infernal_staff' }, { mainhand: true });
  const bossTtk = estimateCombatTtkSeconds({
    monsterId: 'crimson_sovereign',
    playerGear: tier6HeroGear,
    companionGears: [
      { cls: 'marksman', gear: tier6RangeGear },
      { cls: 'vanguard', gear: tier6HeroGear },
      { cls: 'arcanist', gear: tier6MageGear },
      { cls: 'bulwark', gear: tier6HeroGear },
    ],
    isMultiZone: true,
  });
  assert.ok(bossTtk >= 35 && bossTtk <= 145, `Tier-matched Lv.60 raid boss TTK should feel like an epic OSRS fight (~40-130s), got ${bossTtk.toFixed(1)}s`);

  // 2. Boss Sanctuary isolation: ZERO trash mobs within 20 tiles of ANY Boss or Mini-Boss!
  const enemies = createInitialEnemies();
  assert.ok(BOSS_SANCTUARIES.length >= 6, `World must define dedicated Boss Sanctuaries, got ${BOSS_SANCTUARIES.length}`);
  const bosses = enemies.filter((e) => MONSTERS_DEF[e.typeId]?.isBoss || MONSTERS_DEF[e.typeId]?.isMiniBoss);
  const trash = enemies.filter((e) => !MONSTERS_DEF[e.typeId]?.isBoss && !MONSTERS_DEF[e.typeId]?.isMiniBoss);
  assert.ok(bosses.length >= 6, `Expected >=6 bosses/mini-bosses, got ${bosses.length}`);

  for (const b of bosses) {
    assert.ok(isInsideBossSanctuary(b.x, b.y, 0), `Boss ${b.name} must reside inside its sanctuary`);
    for (const m of trash) {
      const d = Math.hypot(b.x - m.x, b.y - m.y);
      assert.ok(
        d >= 20,
        `Trash mob ${m.name} spawned too close (${d.toFixed(1)} tiles) to Boss ${b.name}! Must stay >=20 tiles away.`,
      );
    }
  }
});

test('Skilling resource respawn timers scale strictly at 10s for Tier 0 and +5s per tier above for trees, ores, and fishing', () => {
  // Trees: Oak 10s, Silverleaf 15s, Ash 20s, Duskwood 25s, Ironwood 30s, Elder 35s, Bloodwood 40s, Obsidian 45s, Celestial 50s, Aether 55s
  assert.equal(getResourceRespawnSeconds('tree', 'oak_logs'), 10);
  assert.equal(getResourceRespawnSeconds('tree', 'willow_logs'), 15);
  assert.equal(getResourceRespawnSeconds('tree', 'ash_logs'), 20);
  assert.equal(getResourceRespawnSeconds('tree', 'yew_logs'), 25);
  assert.equal(getResourceRespawnSeconds('tree', 'ironwood_logs'), 30);
  assert.equal(getResourceRespawnSeconds('tree', 'elder_logs'), 35);
  assert.equal(getResourceRespawnSeconds('tree', 'aether_logs'), 55);

  // Ores: Bronze 10s, Iron 15s, Coal 20s, Gold 25s, Cobaltite 30s, Verdantite 35s, Aetherite 40s ... Aetherium 60s
  assert.equal(getResourceRespawnSeconds('rock', 'copper_ore'), 10);
  assert.equal(getResourceRespawnSeconds('rock', 'iron_ore'), 15);
  assert.equal(getResourceRespawnSeconds('rock', 'coal_ore'), 20);
  assert.equal(getResourceRespawnSeconds('rock', 'gold_ore'), 25);
  assert.equal(getResourceRespawnSeconds('rock', 'mithril_ore'), 30);
  assert.equal(getResourceRespawnSeconds('rock', 'adamant_ore'), 35);
  assert.equal(getResourceRespawnSeconds('rock', 'runite_ore'), 40);
  assert.equal(getResourceRespawnSeconds('rock', 'aetherium_ore'), 60);

  // Fishing: River Minnow 10s, Silverfin 15s, Reef Crab 20s, Azure Marlin 25s, Astral Koi 30s
  assert.equal(getResourceRespawnSeconds('fish', 'raw_shrimp'), 10);
  assert.equal(getResourceRespawnSeconds('fish', 'raw_trout'), 15);
  assert.equal(getResourceRespawnSeconds('fish', 'raw_lobster'), 20);
  assert.equal(getResourceRespawnSeconds('fish', 'raw_swordfish'), 25);
  assert.equal(getResourceRespawnSeconds('fish', 'raw_astral_koi'), 30);

  // Verify every live world node matches the exact tiered respawn timer
  const gatherNodes = WORLD_OBJECTS.filter((o) => o.type === 'tree' || o.type === 'rock' || o.type === 'fish');
  assert.ok(gatherNodes.length > 50, 'World must contain gathered trees, rocks, and fishing nodes');
  for (const node of gatherNodes) {
    const expected = getResourceRespawnSeconds(node.type as 'tree' | 'rock' | 'fish', node.resId, node.reqLvl);
    assert.equal(node.maxCooldown, expected, `Node ${node.id} (${node.resId}) should respawn in ${expected}s, got ${node.maxCooldown}s`);
  }
});

test('Bronze Ore consolidates Copper & Tin cleanly, and Cobaltite+ bars require escalating Coal counts (+1 per tier)', () => {
  assert.equal(ITEMS_DEF.copper_ore.name, 'Bronze Ore');
  assert.equal(MARKET_CATALOG_IDS.includes('tin_ore'), false, 'tin_ore must not appear in Marketplace catalog');

  // Zero world rocks or monster drops should emit tin_ore
  for (const o of WORLD_OBJECTS) {
    assert.notEqual(o.resId, 'tin_ore', `World object ${o.id} must not use legacy tin_ore`);
  }
  for (const m of Object.values(MONSTERS_DEF)) {
    for (const d of [...m.drops.common, ...m.drops.uncommon, ...m.drops.rare]) {
      assert.notEqual(d.id, 'tin_ore', `Monster ${m.id} must not drop legacy tin_ore`);
    }
  }

  // Legacy tin_ore in saves migrates cleanly into copper_ore (Bronze Ore)
  const base = createDefaultSave();
  base.inventory[10] = { id: 'copper_ore', qty: 3 };
  base.inventory[11] = { id: 'tin_ore', qty: 4 };
  const migrated = migrateSaveData(base);
  const bronzeSlot = migrated.inventory.find((s) => s?.id === 'copper_ore');
  const tinSlot = migrated.inventory.find((s) => s?.id === 'tin_ore');
  assert.equal(tinSlot, undefined, 'Legacy tin_ore must migrate out of inventory');
  assert.equal(bronzeSlot?.qty, 7, 'Legacy tin_ore should merge cleanly into Bronze Ore stack');

  // Furnace bar recipes: Bronze takes 1 Bronze Ore (no tin), Cobaltite+ escalates Coal 1..7
  const byOut = Object.fromEntries(RECIPES_DEF.furnace.map((r) => [r.out, r]));
  assert.deepEqual(byOut.bronze_bar.req, { copper_ore: 1 });
  assert.deepEqual(byOut.iron_bar.req, { iron_ore: 1 });
  assert.deepEqual(byOut.steel_bar.req, { iron_ore: 1, coal_ore: 1 });
  assert.deepEqual(byOut.mithril_bar.req, { mithril_ore: 1, coal_ore: 1 });
  assert.deepEqual(byOut.adamant_bar.req, { adamant_ore: 1, coal_ore: 2 });
  assert.deepEqual(byOut.rune_bar.req, { runite_ore: 1, coal_ore: 3 });
  assert.deepEqual(byOut.orichalcum_bar.req, { orichalcum_ore: 1, coal_ore: 4 });
  assert.deepEqual(byOut.dragonstone_bar.req, { dragonstone_ore: 1, coal_ore: 5 });
  assert.deepEqual(byOut.celestial_bar.req, { celestial_ore: 1, coal_ore: 6 });
  assert.deepEqual(byOut.aetherium_bar.req, { aetherium_ore: 1, coal_ore: 7 });
});

test('Ground loot classification highlights Valuable (>=250g) and Rare/Rare-Table drops with beams and notifications', () => {
  const normal = classifyGroundLootTier('bones', 1, false);
  assert.equal(normal.tier, 'normal');

  const valuableStack = classifyGroundLootTier('mithril_bar', 3, false); // 125 * 3 = 375g
  assert.equal(valuableStack.tier, 'valuable');
  assert.equal(valuableStack.totalValue, 375);
  assert.ok(valuableStack.beamColor.length > 0);

  const rareByTable = classifyGroundLootTier('granite_shield', 1, true);
  assert.equal(rareByTable.tier, 'rare');
  assert.equal(rareByTable.label, 'RARE TABLE DROP!');

  const rareByValue = classifyGroundLootTier('coins', 1500, false);
  assert.equal(rareByValue.tier, 'rare');

  const rareByCosmetic = classifyGroundLootTier('cosmetic_token_royal', 1, false);
  assert.equal(rareByCosmetic.tier, 'rare');

  // rollMonsterLoot flags rare-table rolls with fromRareTable = true
  const rareRoll = rollMonsterLoot('cave_goblin', 0, () => 0.001);
  assert.ok(
    rareRoll.items.some((i) => i.fromRareTable === true),
    'Rolling into a monster rare table must mark fromRareTable = true',
  );
});

test('Starter Guide Step 6 pointer centers dead-on Gear button and smoothly transitions to Skills after Gear is opened', () => {
  const step6 = TUTORIAL_STEPS[5];
  assert.equal(step6.id, 'gear_check');

  // Before clicking Gear: points to Gear tab
  const initialPtr = getTutorialPointerTarget(step6, {}, false);
  assert.deepEqual(initialPtr, { selector: 'button[data-tab="equipment"]', label: 'Gear' });

  // After clicking Gear: immediately moves pointer to Skills tab so Step 6 never feels stuck
  const afterGearPtr = getTutorialPointerTarget(step6, { checkedGear: true }, false);
  assert.deepEqual(afterGearPtr, { selector: 'button[data-tab="skills"]', label: 'Skills' });

  // Edge button centering: rightmost Gear tab at x=[1206..1270] on a 1280px screen (center=1238)
  const layout = computeCenteredPointerLayout({ left: 1206, top: 280, bottom: 320, width: 64, height: 40 }, 1280, 76, 8);
  assert.equal(layout.arrowX, 1238, 'Pointer arrow must sit dead-center over the Gear button');
  assert.ok(layout.arrowX + layout.labelOffsetX + 38 <= 1280 - 8, 'Label pill must stay inside right viewport padding');
  assert.equal(layout.below, false);
});

test('World tick rate defaults to 0.45s (450ms), fishing spots switch visual state when depleted, and combat XP leveling pace is balanced', () => {
  // 1. Default 0.45s tick rate & save migration
  assert.equal(DEFAULT_TICK_MS, 450);
  const fresh = createDefaultSave();
  assert.equal(fresh.settings.tickMs, 450);

  const legacyV6 = { ...fresh, version: 6, settings: { ...fresh.settings, tickMs: 300 } };
  assert.equal(migrateSaveData(legacyV6).settings.tickMs, 450, 'Legacy v6 default 300ms saves migrate to 450ms');
  const legacyCustom600 = { ...fresh, version: 6, settings: { ...fresh.settings, tickMs: 600 } };
  assert.equal(migrateSaveData(legacyCustom600).settings.tickMs, 450, 'Tick speed is locked to 450ms regardless of saved value');

  // 2. Depleted fishing spot sprite visual state
  assert.equal(getFishingSpotVisualState({ type: 'fish', depleted: false, cooldown: 0 }), 'active');
  assert.equal(getFishingSpotVisualState({ type: 'fish', depleted: true, cooldown: 10 }), 'depleted');

  const cowTotalDmg = 46;
  const cowXp = computeCombatHitXp({ dmg: cowTotalDmg, source: 'player', playerCombatLevel: 3, mobLevel: 2 });
  assert.ok(cowXp.primaryXp >= 30 && cowXp.primaryXp <= 40, `Expected ~35 primary XP per 46 HP cow, got ${cowXp.primaryXp}`);
  assert.ok(cowXp.defenceXp >= 8 && cowXp.defenceXp <= 12, `Expected ~10 defence XP per 46 HP cow, got ${cowXp.defenceXp}`);
  assert.ok(cowXp.healthXp >= 12 && cowXp.healthXp <= 16, `Expected ~14 health XP per 46 HP cow, got ${cowXp.healthXp}`);
  const earlyLevelProgress = cowXp.primaryXp / (xpForLevel(2) - xpForLevel(1));
  assert.ok(earlyLevelProgress >= 0.20 && earlyLevelProgress <= 0.28, `Expected about 1/4 progress, got ${(earlyLevelProgress * 100).toFixed(1)}%`);
  assert.ok(levelForXp(cowXp.primaryXp) <= 2, `1 cow kill should advance at most to Lv.2, got Lv.${levelForXp(cowXp.primaryXp)}`);

  // Companion assist & dummy XP stay restrained and respect diminishing returns
  const assist = computeCombatHitXp({ dmg: 20, source: 'companion', playerCombatLevel: 15, mobLevel: 14 });
  assert.ok(assist.primaryXp >= 2 && assist.primaryXp <= 5, `Companion assist XP should be modest (~4), got ${assist.primaryXp}`);
  const dummyLow = computeCombatHitXp({ dmg: 12, source: 'dummy', playerCombatLevel: 3, mobLevel: 1 });
  const dummyHigh = computeCombatHitXp({ dmg: 12, source: 'dummy', playerCombatLevel: 30, mobLevel: 1 });
  assert.ok(dummyLow.primaryXp >= 3 && dummyLow.primaryXp <= 6, `Dummy XP should be gentle (~4), got ${dummyLow.primaryXp}`);
  assert.ok(dummyHigh.primaryXp < dummyLow.primaryXp, 'Dummy XP should diminish at high combat level');
});







