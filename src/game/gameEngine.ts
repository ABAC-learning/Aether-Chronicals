import { drawCharacterPreview2D } from '../engine/characterSprite';
import { getEnemyArmorSkullPosition, WebGLWorldRenderer } from '../engine/webglWorldRenderer';
import { createAudioFX, type FootstepMaterial } from './audio';
import {
  APPEARANCE_PALETTES,
  BOUNTIES_DEF,
  COLLECTION_CATEGORIES,
  INQUISITION_SHOP_GEAR,
  INQUISITION_SHOP_UNIQUES,
  ITEMS_DEF,
  MAX_SKILL_LEVEL,
  MONSTERS_DEF,
  PETS_DEF,
  RACES_DEF,
  RECIPES_DEF,
  SKILLS_DEF,
  SQUAD_CLASSES,
  WAYPOINTS_DEF,
} from './data';
import {
  buildRolePresetGambits,
  createEmptyBuffs,
  evaluateUnitGambits,
  GAMBIT_ACTION_MAP,
  GAMBIT_CONDITIONS,
  GAMBIT_CONDITION_MAP,
  GAMBIT_PRESETS,
  getActionsForCondition,
  getDefaultClassGambits,
  getDefaultHeroGambits,
  makeGambitSlot,
  type GambitAllySnapshot,
  type GambitFoeSnapshot,
  type GambitPresetId,
  type GambitSlot,
  type UnitBuffState,
} from './gambits';
import {
  DEATH_TOMBSTONE_TTL_TICKS,
  isThugTypeId,
  MAX_THUG_GROUPS,
  pickThugTypeId,
  rollThugGear,
  rollThugGroupSize,
  stripAetherDeathLoot,
  THUG_GROUP_LIFETIME_SEC,
  THUG_SPAWN_INTERVAL_SEC,
} from './aether';
import { equipOutfit, getOutfitVisuals, HOUSES, HOUSE_INTERIOR, HOUSE_PRICE, isHouseInterior, OUTFITS, purchaseHouse } from './housing';
import {
  buildSparklineSvg,
  cancelMarketOrder,
  collectMarketOrder,
  createInitialMarketplace,
  ensureMarketItem,
  getMarketCategoryForItem,
  getMarketPriceChangePct,
  isMarketplaceUnlocked,
  MARKET_CATEGORIES,
  MARKET_CATALOG_IDS,
  MARKET_UNLOCK_LEVEL,
  postBuyOrder,
  postSellOrder,
  tickMarketplacePrices,
  type MarketCategory,
} from './marketplace';
import { isPlayerTradable } from './itemTrade';
import {
  acceptInquisitionContract,
  blockInquisitionTask,
  buyInquisitionGear,
  buyInquisitionUpgrade,
  canDamageInquisitionTarget,
  completeInquisitionContract,
  createInquisitionState,
  HAVEN_INQUISITION_TASKS,
  hasRoomAfterInquisitionRecipe,
  inquisitionRegenHp,
  inquisitionMarkReward,
  INQUISITION_UPGRADES,
  openInquisitionBoard,
  rebindInquisitionWeapon,
  recordInquisitionKill,
  rerollInquisitionBoard,
  skipInquisitionContract,
} from './inquisition';
import {
  ALL_EQUIP_SLOTS,
  areAllSkillsMaxed,
  checkCompanionEquipRequirement,
  checkEquipRequirement,
  clampCameraZoom,
  COMPANION_UNLOCK_LEVELS,
  computeCombatHitXp,
  computeCombatLevelFromSkills,
  computeCombatStanceModifiers,
  computeCookingActionTicks,
  computeDamageToGuard,
  computeDiminishingCombatXp,
  computeEnemyIncomingDamage,
  computeEnemyOutOfCombatRegen,
  computeGearCombatOutput,
  classifyGroundLootTier,
  computeCenteredPointerLayout,
  computeGuardStrikeDamage,
  computeNodeMaxYields,
  computeSkillActionTicks,
  computeUnitGearBonuses,
  createDefaultAppearance,
  createDefaultSave,
  createDefaultTutorialState,
  createNewGamePlusSave,
  createFogGrid,
  createInitialWeatherState,
  decodeFogGrid,
  DEFAULT_TICK_MS,
  encodeFogGrid,
  findPathAStar,
  formatStackQty,
  formatQty,
  GAMBIT_UNLOCK_LEVEL,
  generateRandomFantasyName,
  getArmorTier,
  getArmorTierPenalty,
  getArmorWarningColor,
  getBankStackLimit,
  getBankItemType,
  getBankTabSlots,
  getCompanionClassLock,
  getLevelUpMilestoneTier,
  getLevelUpUnlocksSummary,
  getMobLevelDiffStyle,
  getRaceBonuses,
  getStackQtyTier,
  getSkillXpMultiplier,
  getSkillUnlockEntries,
  getTriangleMultiplier,
  getTutorialPointerTarget,
  getUnlockedCompanions,
  getWeatherBiomeForTile,
  hitTestWorldTarget,
  isCompanionUnlocked,
  isGambitSystemUnlocked,
  levelForXp,
  addToBankSlots,
  MAX_BANK_SLOTS,
  MAX_BANK_STACK_QTY,
  MAX_BANK_COIN_STACK_QTY,
  migrateSaveData,
  recordInquisitionTutorialEvent,
  resolveSmoothStep,
  revealFogCircle,
  rollMonsterLoot,
  selectGuardTarget,
  smoothPathWaypoints,
  stackBankSlots,
  sortStationRecipes,
  stepWeatherState,
  stepWildlifeEntity,
  TOTAL_PARTY_SLOTS,
  TUTORIAL_STEPS,
  topUpAllItems,
  WEATHER_DEFS,
  type GroundLootTier,
  type LevelUpMilestoneTier,
  type WorldHitCandidate,
  xpForLevel,
} from './rules';
import { getItemSvg, getPetSvg, getSkillSvg } from './svgIcons';
import type {
  CharacterAppearance,
  CityGuardEntity,
  CombatStyle,
  EarStyle,
  EnemyEntity,
  EquipSlot,
  EquipmentCraftedMap,
  EquipmentMap,
  FacialExpression,
  InventorySlot,
  LipStyle,
  NoseStyle,
  OutfitStyle,
  PetInstance,
  RaceId,
  RecipeDef,
  SaveData,
  SkillUnlockEntry,
  SquadRuntimeMember,
  TownNpcEntity,
  WeatherKind,
  WeatherState,
  WildlifeEntity,
  WorldObject,
} from './types';
import {
  buildWorldMap,
  createAmbientWildlife,
  createCityGuards,
  createEnemyInstance,
  createInitialEnemies,
  createTownNpcs,
  DAYCARE_PEN_BOUNDS,
  getAetherThugLevel,
  getTile,
  getZoneAt,
  isInAetherZone,
  isInSafeTown,
  isInsideBossSanctuary,
  isStationOrBlockedTile,
  isWalkable,
  MAP_H,
  MAP_W,
  populateWorldObjects,
  relocateFromTrainingFence,
  T_BRIDGE,
  T_DARK_BRIDGE,
  T_FLOOR_STONE,
  T_FLOOR_WOOD,
  T_PLAZA,
  T_ROAD,
  T_RUINS,
  T_SAND,
  T_SNOW,
  T_VOLCANO,
  TILE_SIZE,
  WORLD_BUILDINGS,
  WORLD_OBJECTS,
} from './worldMap';

const SAVE_KEY = 'aetherglen_chronicles_save_v1';
const SAVE_BACKUP_KEY = `${SAVE_KEY}_backup`;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface GroundLootItem {
  uid: string;
  x: number;
  y: number;
  itemId: string;
  qty: number;
  rare: boolean;
  lootTier: GroundLootTier;
  totalValue: number;
  ttl: number;
}

interface Hitsplat {
  x: number;
  y: number;
  dmg: string;
  color: string;
  life: number;
}

interface XpDrop {
  label: string;
  color: string;
  life: number;
}

interface Projectile {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  progress: number;
  color: string;
}

interface LavaHazard {
  x: number;
  y: number;
  timer: number;
  kind?: string;
}

interface HoverTarget {
  kind: 'enemy' | 'loot' | 'object' | 'guard' | 'npc';
  target: EnemyEntity | GroundLootItem | WorldObject | CityGuardEntity | TownNpcEntity;
  label: string;
  detail?: string;
  color?: string;
}

const SHOP_STOCK: { id: string; price: number; qty?: number }[] = [
  { id: 'bronze_pick', price: 25 },
  { id: 'iron_pick', price: 110 },
  { id: 'mithril_pick', price: 450 },
  { id: 'bronze_hatchet', price: 25 },
  { id: 'iron_hatchet', price: 110 },
  { id: 'mithril_hatchet', price: 450 },
  { id: 'fishing_rod', price: 20 },
  { id: 'bird_snare', price: 18 },
  { id: 'box_trap', price: 45 },
  { id: 'chisel', price: 22 },
  { id: 'needle_thread', price: 18 },
  { id: 'carving_knife', price: 18 },
  { id: 'feather', price: 4, qty: 15 },
  { id: 'aether_shard', price: 14, qty: 1 },
  { id: 'spirit_potion', price: 42, qty: 1 },
  { id: 'shrimp', price: 15, qty: 1 },
];

const CAT_SORT_ORDER: Record<string, number> = {
  currency: 0,
  food: 1,
  potion: 2,
  teleport: 2.5,
  equip: 3,
  tool: 4,
  rawfood: 4.5,
  resource: 5,
  ore: 6,
  bar: 7,
  logs: 8,
  bones: 9,
  pouch: 10,
  charm: 11,
  cosmetic: 12,
};

function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c] || c));
}

type BankWithdrawMode = 1 | 5 | 10 | 25 | 50 | 100 | 1000 | 'all';
const BANK_WITHDRAW_MODES: BankWithdrawMode[] = [1, 5, 10, 25, 50, 100, 1000, 'all'];

export function mountGameEngine(): () => void {
  const canvas = document.getElementById('world-canvas') as HTMLCanvasElement;
  const overlayCanvas = document.getElementById('world-overlay-canvas') as HTMLCanvasElement;
  const miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  const miniCtx = miniCanvas.getContext('2d')!;
  const viewportWrap = document.getElementById('viewport-wrap') as HTMLElement;

  const renderer = new WebGLWorldRenderer(canvas, overlayCanvas);

  buildWorldMap();
  populateWorldObjects();
  let saveData: SaveData = createDefaultSave();
  let selectedHouseId: string | null = null;
  let fogGrid: Uint8Array = decodeFogGrid(saveData.exploredFog, MAP_W, MAP_H);
  if (!isHouseInterior(saveData.player.x, saveData.player.y)) {
    revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 22);
  }
  let enemies: EnemyEntity[] = createInitialEnemies();
  let thugGroups: { id: number; spawnedAtSec: number; level: number; size: number }[] = [];
  let thugGroupSeq = 1;
  let thugsSeeded = false;
  let nextThugSpawnSec = 0;
  let cityGuards: CityGuardEntity[] = createCityGuards();
  let townNpcs: TownNpcEntity[] = createTownNpcs();
  let ambientWildlife: WildlifeEntity[] = createAmbientWildlife();
  const urlSearchParams = new URLSearchParams(window.location.search);
  const urlWeatherParam = urlSearchParams.get('weather') as WeatherKind | null;
  const initialWeatherKind: WeatherKind =
    urlWeatherParam && WEATHER_DEFS[urlWeatherParam] ? urlWeatherParam : 'sunny';
  const weatherLocked = !!(urlWeatherParam && WEATHER_DEFS[urlWeatherParam]);
  let weatherState: WeatherState = createInitialWeatherState(initialWeatherKind, 55);
  if (urlSearchParams.get('spawn') === 'wilds') {
    saveData.player.x = 96;
    saveData.player.y = 430;
    revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 24);
  }

  const state = {
    mode: 'title' as 'title' | 'playing' | 'paused' | 'gameover',
    activeTab: 'combat',
    bankTab: 'all',
    chatFilter: 'all',
    dropMode: false,
    godMode: false,
    noClip: false,
    openModal: null as string | null,
    activeStation: null as string | null,
    activeNpcId: null as string | null,
    inquisitionShopOpen: false,
    npcDialogueLine: 0,
    activeSkillGuideId: 'smithing',
    activeSkillGuideCat: 'All',
    customizerTarget: 'player' as 'player' | number,
    customizerZoom: 'full' as 'full' | 'face',
    customizerPreviewHat: false,
    equipTarget: 'player' as 'player' | number,
    gambitTarget: 'player' as 'player' | number,
    gambitShopCat: 'all' as 'all' | 'ally' | 'foe' | 'self',
    gambitShopSearch: '',
    autoCraft: null as { station: string; idx: number; progress: number; ticksNeeded: number; remaining: number } | null,
    gatherTask: null as {
      obj: WorldObject;
      skill: 'mining' | 'woodcutting' | 'fishing' | 'trapping';
      label: string;
      progress: number;
      ticksNeeded: number;
      toolTier: number;
      color: string;
    } | null,
    bagSkillTask: null as {
      kind: 'bones' | 'pouch';
      itemId: string;
      label: string;
      progress: number;
      ticksNeeded: number;
      remaining: number;
      color: string;
    } | null,
    waypointUseCrystal: false,
    selectedClogCat: 'boss',
    daycareMergePick: null as string | null,
    bankWithdrawMode: 1 as BankWithdrawMode,
    resetConfirm: false,
    settings: saveData.settings,
    path: [] as { x: number; y: number }[],
    pendingAction: null as
      | { kind: 'object'; target: WorldObject }
      | { kind: 'loot'; target: GroundLootItem }
      | { kind: 'attack'; targetUid: string }
      | { kind: 'npc'; target: TownNpcEntity }
      | null,
    combatTargetUid: null as string | null,
    dummyCombatTarget: null as WorldObject | null,
    attackCooldown: 0,
    playerBuffs: createEmptyBuffs() as UnitBuffState,
    playerActionCds: {} as Record<string, number>,
    activeWards: {
      steel: false,
      arrows: false,
      wards: false,
      valor: false,
      hawkeye: false,
      arcane: false,
      bulwark: false,
    } as Record<string, boolean>,
    familiarEnergy: 100,
    familiarCooldown: 0,
    squadRuntime: [] as SquadRuntimeMember[],
    playerVis: { x: 48, y: 463 },
    playerAtkAnim: 0,
    playerExpr: 'neutral' as FacialExpression,
    playerExprTimer: 0,
    playerSpeech: null as { text: string; timeLeft: number } | null,
    petWorldPos: { x: 47, y: 463 },
    petVis: { x: 47, y: 463 },
    petFacing: 1 as -1 | 1,
    daycareRoaming: [
      { x: DAYCARE_PEN_BOUNDS.minX + 1, y: DAYCARE_PEN_BOUNDS.minY + 1 },
      { x: DAYCARE_PEN_BOUNDS.minX + 3, y: DAYCARE_PEN_BOUNDS.minY + 2 },
      { x: DAYCARE_PEN_BOUNDS.minX + 4, y: DAYCARE_PEN_BOUNDS.minY + 1 },
    ],
    groundLoot: [] as GroundLootItem[],
    hitsplats: [] as Hitsplat[],
    xpDrops: [] as XpDrop[],
    projectiles: [] as Projectile[],
    lavaHazards: [] as LavaHazard[],
    hitstop: 0,
    moveInstantUntil: 0,
    hoverEntity: null as HoverTarget | null,
    hoverTile: null as { x: number; y: number } | null,
    hoverWorldPos: null as { x: number; y: number } | null,
    squadMitigationBonus: 0,
    tickCount: 0,
    autoSaveCounter: 0,
    lastSafeZone: null as boolean | null,
    stepSoundAccum: 0,
    marketTab: 'browse' as 'browse' | 'sell' | 'orders',
    marketCat: 'all' as MarketCategory,
    marketSearch: '',
    marketSelectedId: 'oak_logs',
    marketTickAccumSec: 0,
    tutorialMoveStart: { x: 48, y: 463 },
    levelUpQueue: [] as {
      skillId: string;
      skillName: string;
      newLvl: number;
      tier: LevelUpMilestoneTier;
      unlockText: string;
    }[],
    levelUpActive: null as {
      skillId: string;
      skillName: string;
      newLvl: number;
      tier: LevelUpMilestoneTier;
      unlockText: string;
      timer: number;
    } | null,
  };
  const heldKeys = new Set<string>();

  function isPlayerBlockedTile(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
    return !state.noClip && isStationOrBlockedTile(x, y);
  }

  const AudioFX = createAudioFX(() => state.settings.muted);

  const MAX_PARTICLES = 96;
  const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    color: '#fff',
    size: 3,
  }));
  let particleCursor = 0;

  function spawnParticle(
    wx: number,
    wy: number,
    vx: number,
    vy: number,
    color: string,
    size = 3,
    life = 0.45,
  ) {
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = wx;
    p.y = wy;
    p.vx = vx;
    p.vy = vy;
    p.color = color;
    p.size = size;
    p.life = life;
    p.maxLife = life;
  }

  const cam = {
    x: 80 * TILE_SIZE,
    y: 79 * TILE_SIZE,
    w: 800,
    h: 600,
    shake: 0,
    zoom: 1.0,
  };

  function updateZoomLabel() {
    const btn = document.getElementById('btn-zoom-reset');
    if (btn) btn.textContent = `${cam.zoom.toFixed(1)}x`;
  }

  function setCameraZoom(nextZoom: number) {
    const clamped = clampCameraZoom(nextZoom);
    const changed = Math.abs(clamped - cam.zoom) > 0.001;
    cam.zoom = clamped;
    updateZoomLabel();
    if (changed && state.mode === 'playing') {
      markTutorialProgress('camera_zoom');
    }
  }

  function syncCanvasSize() {
    const r = viewportWrap.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    cam.w = w;
    cam.h = h;
    renderer.resize(w, h);
    positionTutorialPointer();
  }
  const resizeObserver = new ResizeObserver(syncCanvasSize);
  resizeObserver.observe(viewportWrap);
  syncCanvasSize();

  // === CHAT LOGGING ===
  const chatMessages: { ts: string; text: string; cls: string; category: string }[] = [];
  function logChat(text: string, cls = 'chat-normal', category = 'general') {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    chatMessages.push({ ts, text, cls, category });
    if (chatMessages.length > 120) chatMessages.shift();
    renderChat();
  }

  function renderChat() {
    const box = document.getElementById('chat-log');
    if (!box) return;
    const f = state.chatFilter;
    const filtered = chatMessages.filter((m) => f === 'all' || m.category === f);
    box.innerHTML = filtered
      .map(
        (m) =>
          `<div class="chat-line ${m.cls}"><span class="chat-time">[${m.ts}]</span>${escapeHtml(m.text)}</div>`,
      )
      .join('');
    box.scrollTop = box.scrollHeight;
  }

  // === SAVE / LOAD ===
  function parseStoredSave(raw: string): SaveData | null {
    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.player ||
        typeof parsed.player !== 'object' ||
        !parsed.skills ||
        typeof parsed.skills !== 'object' ||
        !Array.isArray(parsed.inventory)
      ) {
        return null;
      }
      const migrated = migrateSaveData(parsed);
      const safePosition = relocateFromTrainingFence(migrated.player.x, migrated.player.y);
      migrated.player.x = safePosition.x;
      migrated.player.y = safePosition.y;
      return migrated;
    } catch {
      return null;
    }
  }

  function saveToStorage(silent: boolean) {
    try {
      saveData.settings = state.settings;
      saveData.exploredFog = encodeFogGrid(fogGrid);
      const previous = localStorage.getItem(SAVE_KEY);
      if (previous && parseStoredSave(previous)) {
        try {
          localStorage.setItem(SAVE_BACKUP_KEY, previous);
        } catch {}
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
      if (!silent) logChat('Progress saved to local storage.', 'chat-save', 'general');
      AudioFX.click();
    } catch {
      logChat('Could not save to local storage.', 'chat-combat', 'general');
    }
  }

  function loadFromStorage(announce: boolean): boolean {
    try {
      const primary = localStorage.getItem(SAVE_KEY);
      let recoveredBackup = false;
      let loaded = primary ? parseStoredSave(primary) : null;
      if (!loaded) {
        const backup = localStorage.getItem(SAVE_BACKUP_KEY);
        loaded = backup ? parseStoredSave(backup) : null;
        recoveredBackup = !!loaded;
      }
      if (!loaded) return false;
      saveData = loaded;
      if (recoveredBackup) {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
        } catch {}
      }
      fogGrid = decodeFogGrid(saveData.exploredFog, MAP_W, MAP_H);
      if (!isHouseInterior(saveData.player.x, saveData.player.y)) {
        revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 22);
      }
      state.settings = saveData.settings;
      state.playerVis = { x: saveData.player.x, y: saveData.player.y };
      state.playerExpr = saveData.playerAppearance.expression || 'neutral';
      state.petWorldPos = { x: Math.max(1, saveData.player.x - 1), y: saveData.player.y };
      state.petVis = { x: state.petWorldPos.x, y: state.petWorldPos.y };
      syncPlayerDerived();
      syncSquadRuntime();
      if (announce) {
        logChat(
          recoveredBackup ? 'Recovered adventure from the backup save.' : 'Loaded saved adventure from local storage.',
          'chat-save',
          'general',
        );
      }
      return true;
    } catch {
      return false;
    }
  }

  // === INVENTORY & STATS HELPERS ===
  function getMaxHp(): number {
    const race = getRaceBonuses(saveData.playerAppearance.race);
    return Math.round(saveData.skills.health.lvl * 10 * race.maxHpMult);
  }
  function getMaxSp(): number {
    return 20 + saveData.skills.devotion.lvl * 3;
  }

  function countItem(itemId: string): number {
    let total = 0;
    for (const s of saveData.inventory) {
      if (s && s.id === itemId) total += s.qty;
    }
    return total;
  }

  function addItem(itemId: string, qty = 1, handcrafted = false): boolean {
    const def = ITEMS_DEF[itemId];
    if (!def) return false;
    const amount = qty || 1;
    if (def.stack) {
      for (let i = 0; i < 28; i++) {
        const slot = saveData.inventory[i];
        if (slot && slot.id === itemId) {
          slot.qty += amount;
          return true;
        }
      }
      for (let i = 0; i < 28; i++) {
        if (!saveData.inventory[i]) {
          saveData.inventory[i] = { id: itemId, qty: amount };
          return true;
        }
      }
      return false;
    }
    let added = 0;
    for (let i = 0; i < 28 && added < amount; i++) {
      if (!saveData.inventory[i]) {
        saveData.inventory[i] = handcrafted ? { id: itemId, qty: 1, handcrafted: true } : { id: itemId, qty: 1 };
        added++;
      }
    }
    return added === amount;
  }

  function addItemToBank(itemId: string, qty = 1): number {
    const def = ITEMS_DEF[itemId];
    if (!def) return 0;
    return addToBankSlots(saveData.bank, itemId, qty);
  }

  function grantCrystalCoins(qty: number): void {
    const inventoryCoins = saveData.inventory.find((slot) => slot && slot.id === 'coins');
    if (inventoryCoins) {
      inventoryCoins.qty += qty;
      return;
    }
    if (!addItem('coins', qty)) addItemToBank('coins', qty);
  }

  function applyStackQtyTier(element: HTMLElement, qty: number): void {
    element.classList.remove('stack-qty-yellow', 'stack-qty-green', 'stack-qty-blue', 'stack-qty-white');
    element.classList.add(`stack-qty-${getStackQtyTier(qty)}`);
  }

  function removeItem(itemId: string, qty = 1): boolean {
    let rem = qty || 1;
    for (let i = 0; i < 28 && rem > 0; i++) {
      const s = saveData.inventory[i];
      if (s && s.id === itemId) {
        if (s.qty > rem) {
          s.qty -= rem;
          rem = 0;
        } else {
          rem -= s.qty;
          saveData.inventory[i] = null;
        }
      }
    }
    return rem === 0;
  }

  function hasSpaceFor(itemId: string, qty = 1): boolean {
    const def = ITEMS_DEF[itemId];
    if (!def) return false;
    if (def.stack) {
      return saveData.inventory.some((s) => (s && s.id === itemId) || !s);
    }
    let empty = 0;
    for (const s of saveData.inventory) if (!s) empty++;
    return empty >= (qty || 1);
  }

  function hasRoomForStationRecipe(recipe: RecipeDef): boolean {
    if (hasSpaceFor(recipe.out, recipe.qty)) return true;
    if (recipe.out !== 'black_titanium' && !ITEMS_DEF[recipe.out]?.inquisitionSetPiece) return false;
    return hasRoomAfterInquisitionRecipe(saveData.inventory, recipe);
  }

  function getUnitGearStats(equipObj?: Partial<EquipmentMap>, craftedObj?: Partial<EquipmentCraftedMap>) {
    return computeUnitGearBonuses(equipObj, craftedObj);
  }

  function getActivePet(): PetInstance | null {
    if (!saveData.activePetUid) return null;
    return saveData.pets.find((p) => p.uid === saveData.activePetUid) || null;
  }

  function capPetDamageToPartyShare(rawDamage: number): number {
    const heroStats = getEquipmentStats();
    const heroHit = Math.max(3, Math.floor(4 + Math.max(0, heroStats.pwr) * 0.82));
    let partyHit = heroHit;

    for (const companion of getUnlockedCompanions(saveData.squad, getCombatLevel())) {
      const gear = getUnitGearStats(companion.equipment, companion.equipmentCrafted);
      const roleMult = companion.cls === 'bulwark' ? 0.72 : companion.cls === 'vanguard' ? 1.12 : 1.0;
      partyHit += Math.max(3, Math.floor((4 + Math.max(0, gear.pwr) * 0.68) * roleMult));
    }

    const maxPetShare = Math.max(1, Math.floor(partyHit * 0.10));
    return Math.max(1, Math.min(rawDamage, maxPetShare));
  }

  function getEquipmentStats() {
    const gear = getUnitGearStats(saveData.equipment, saveData.equipmentCrafted);
    const race = getRaceBonuses(saveData.playerAppearance.race);
    let acc = 4 + gear.acc + race.accBonus;
    let pwr = 4 + gear.pwr;
    let arm = 4 + gear.arm + race.armorBonus;
    let dropLuck = gear.dropLuck + race.dropLuckBonus;
    const style = gear.style;
    let speed = gear.speed;
    let range = gear.range;
    const pet = getActivePet();
    if (pet) {
      const pDef = PETS_DEF[pet.id];
      const starMul = 1 + (pet.stars - 1) * 0.2;
      if (pet.id === 'basalt_hound') {
        arm = Math.floor(arm * 1.15);
        pwr = Math.floor(pwr * 1.1);
      }
      if (pet.id === 'mini_sovereign') {
        pwr = Math.floor(pwr * (1 + 0.12 * starMul));
        dropLuck += 0.15;
      }
      acc += Math.floor((pet.level / 4) * starMul);
      if (pDef && pDef.id === 'ruin_stalker') acc += 4;
    }
    const stanceMod = computeCombatStanceModifiers(saveData.player.stance);
    speed = Math.max(2, speed + stanceMod.speedDelta);
    if (state.activeWards.valor && style === 'melee') {
      acc = Math.floor(acc * 1.15);
      pwr = Math.floor(pwr * 1.15);
    }
    if (state.activeWards.hawkeye && style === 'ranged') {
      acc = Math.floor(acc * 1.15);
      pwr = Math.floor(pwr * 1.15);
    }
    if (state.activeWards.arcane && style === 'sorcery') {
      acc = Math.floor(acc * 1.15);
      pwr = Math.floor(pwr * 1.15);
    }
    if (state.activeWards.bulwark) arm = Math.floor(arm * 1.2);
    return {
      acc,
      pwr,
      arm,
      armorTier: getArmorTier(saveData.equipment),
      dropLuck,
      style,
      speed,
      range,
      stanceMod,
      race,
      craftedCount: gear.craftedCount,
      isFullHandcraftedSet: gear.isFullHandcraftedSet,
      craftedDmgMult: gear.craftedDmgMult,
      craftedResistBonus: gear.craftedResistBonus,
      inquisitionSetPieces: gear.inquisitionSetPieces,
    };
  }

  function getCombatLevel(): number {
    return computeCombatLevelFromSkills(saveData.skills);
  }

  function syncPlayerDerived() {
    saveData.player.hp = Math.min(saveData.player.hp, getMaxHp());
    saveData.player.sp = Math.min(saveData.player.sp, getMaxSp());
  }

  function setTempExpression(expr: FacialExpression, durationSec: number) {
    state.playerExpr = expr;
    state.playerExprTimer = durationSec;
  }

  function enqueueLevelUpBanner(skillId: string, skillName: string, newLvl: number) {
    const tier = getLevelUpMilestoneTier(newLvl);
    const unlockText = getLevelUpUnlocksSummary(skillId, newLvl);
    state.levelUpQueue.push({ skillId, skillName, newLvl, tier, unlockText });
    if (!state.levelUpActive) {
      advanceLevelUpBanner();
    }
  }

  function advanceLevelUpBanner() {
    const banner = document.getElementById('levelup-banner');
    if (state.levelUpQueue.length === 0) {
      state.levelUpActive = null;
      if (banner) {
        banner.classList.remove('open', 'tier-standard', 'tier-milestone', 'tier-grand');
      }
      return;
    }
    const next = state.levelUpQueue.shift()!;
    state.levelUpActive = { ...next, timer: 4.4 };
    if (!banner) return;
    const iconEl = document.getElementById('levelup-icon');
    const headlineEl = document.getElementById('levelup-headline');
    const levelEl = document.getElementById('levelup-level');
    const unlockEl = document.getElementById('levelup-unlock');
    const sparkEl = document.getElementById('levelup-sparkles');
    if (iconEl) iconEl.innerHTML = getSkillSvg(next.skillId, 38);
    if (headlineEl) headlineEl.textContent = `Congratulations! You have just advanced a ${next.skillName} level.`;
    if (levelEl) levelEl.textContent = `Your ${next.skillName} level is now ${next.newLvl}.`;
    if (unlockEl) unlockEl.textContent = next.unlockText;
    if (sparkEl) {
      const count = next.tier === 'grand' ? 18 : next.tier === 'milestone' ? 14 : 10;
      const sparks: string[] = [];
      for (let i = 0; i < count; i++) {
        const left = 6 + ((i * 89) % 88);
        const top = 12 + ((i * 47) % 72);
        const delay = ((i * 0.14) % 1.4).toFixed(2);
        const size = i % 3 === 0 ? 7 : 5;
        sparks.push(
          `<span class="lu-spark" style="left:${left}%;top:${top}%;width:${size}px;height:${size}px;animation-delay:${delay}s;"></span>`,
        );
      }
      sparkEl.innerHTML = sparks.join('');
    }
    banner.classList.remove('tier-standard', 'tier-milestone', 'tier-grand');
    banner.classList.add('open', `tier-${next.tier}`);
  }

  function tickLevelUpBanner(dt: number) {
    if (!state.levelUpActive) return;
    state.levelUpActive.timer -= dt;
    if (state.levelUpActive.timer <= 0) {
      advanceLevelUpBanner();
    }
  }

  function getTutorialState() {
    if (!saveData.tutorial) {
      saveData.tutorial = createDefaultTutorialState();
    }
    return saveData.tutorial;
  }

  function positionTutorialPointer() {
    const ptr = document.getElementById('tutorial-pointer');
    const lbl = document.getElementById('tutorial-pointer-label');
    if (!ptr) return;
    const tut = getTutorialState();
    const visible =
      state.mode === 'playing' && tut.active && !tut.completed && !tut.dismissed && !state.openModal;
    if (!visible) {
      ptr.classList.remove('visible');
      return;
    }
    const step = TUTORIAL_STEPS[Math.min(tut.stepIndex, TUTORIAL_STEPS.length - 1)];
    const ptrTarget = getTutorialPointerTarget(step, tut.subFlags, Boolean(document.getElementById('btn-arm-spec')));
    if (!ptrTarget) {
      ptr.classList.remove('visible');
      return;
    }
    const targetEl = document.querySelector(ptrTarget.selector) as HTMLElement | null;
    if (!targetEl) {
      ptr.classList.remove('visible');
      return;
    }
    const rect = targetEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      ptr.classList.remove('visible');
      return;
    }
    if (lbl) lbl.textContent = ptrTarget.label;
    ptr.classList.add('visible');
    const lblWidth = lbl ? Math.max(44, Math.ceil(lbl.getBoundingClientRect().width)) : 64;
    const layout = computeCenteredPointerLayout(rect, window.innerWidth, lblWidth, 8);
    const arrowEl = ptr.querySelector('.tutorial-pointer-arrow');
    if (layout.below) {
      ptr.classList.add('below');
      if (arrowEl) arrowEl.textContent = '▲';
    } else {
      ptr.classList.remove('below');
      if (arrowEl) arrowEl.textContent = '▼';
    }
    ptr.style.top = `${layout.topY}px`;
    ptr.style.left = `${layout.arrowX}px`;
    if (lbl) {
      lbl.style.transform = layout.labelOffsetX !== 0 ? `translateX(${layout.labelOffsetX}px)` : '';
    }
  }

  function renderTutorialUI() {
    const card = document.getElementById('tutorial-card');
    if (!card) return;
    const tut = getTutorialState();
    const show = state.mode === 'playing' && tut.active && !tut.completed && !tut.dismissed;
    card.classList.toggle('visible', show);
    if (!show) {
      positionTutorialPointer();
      return;
    }
    const idx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, tut.stepIndex));
    const step = TUTORIAL_STEPS[idx];
    const progEl = document.getElementById('tutorial-progress');
    const titleEl = document.getElementById('tutorial-title');
    const instrEl = document.getElementById('tutorial-instruction');
    const hintEl = document.getElementById('tutorial-hint');
    const fillEl = document.getElementById('tutorial-bar-fill') as HTMLElement | null;
    if (progEl) progEl.textContent = `${idx + 1} / ${TUTORIAL_STEPS.length}`;
    if (titleEl) titleEl.textContent = step.title;
    if (instrEl) instrEl.textContent = step.instruction;
    let hintText = step.hint;
    if (step.id === 'movement_camera') {
      const m = tut.subFlags.moved ? '✓ Moved' : '○ Move (WASD/Click)';
      const z = tut.subFlags.zoomed ? '✓ Zoomed' : '○ Zoom (+ / − / Wheel)';
      hintText = `${m} · ${z}`;
    } else if (step.id === 'forge_hatchet') {
      const hasBronzeOre = countItem('copper_ore') > 0 || tut.subFlags.smeltedBar || tut.subFlags.forgedHatchet;
      if (tut.subFlags.smeltedBar || countItem('bronze_bar') > 0) {
        hintText = 'Bronze Ingot ready! Click the Master Anvil inside the Grand Smithy and forge a Bronze Hatchet.';
      } else if (hasBronzeOre) {
        hintText = 'Bronze Ore mined! Step inside the Grand Smithy (NW) and smelt a Bronze Ingot at the Furnace.';
      } else {
        hintText = `Mine Courtyard Bronze Ore (${hasBronzeOre ? '✓' : '0/1'}) just NW of Haven Square.`;
      }
    } else if (step.id === 'fire_and_cook' && tut.subFlags.litFire) {
      hintText = 'Campfire lit! Click the Crackling Campfire (or Cooking Hearth) to cook your Raw River Minnow.';
    } else if (step.id === 'gear_check') {
      if (state.activeTab === 'equipment' && !tut.subFlags.checkedGear) tut.subFlags.checkedGear = true;
      if (state.activeTab === 'skills' && !tut.subFlags.checkedSkills) tut.subFlags.checkedSkills = true;
      if (tut.subFlags.checkedGear && !tut.subFlags.checkedSkills) {
        hintText = '✓ Gear checked! Now click the Skills tab to finish Step 6.';
      } else if (!tut.subFlags.checkedGear && tut.subFlags.checkedSkills) {
        hintText = '✓ Skills checked! Now click the Gear tab to finish Step 6.';
      } else {
        hintText = '○ Open Gear · ○ Open Skills — Handcrafted gear grants +10% per piece (+20% full 10/10 set)!';
      }
    } else if (step.id === 'combat_basics' && tut.subFlags.struckDummy) {
      hintText = 'Target locked! Open the Combat tab (or press Spacebar) to unleash a Special Attack!';
    } else if (step.id === 'inquisition_intro') {
      const active = inquisitionState().active;
      const task = active && HAVEN_INQUISITION_TASKS.find((entry) => entry.id === active.taskId);
      if (!tut.subFlags.metInquisitionBroker) {
        hintText = 'Speak to Broker Vesper beside the board inside the Bounty Guild, northeast of Haven Square.';
      } else if (tut.subFlags.claimedInquisitionContract) {
        hintText = 'Make room for 150 Crystal Coins, then speak to Broker Vesper again to finish the guide.';
      } else if (!active || !task) {
        hintText = 'Open Inquisition Contracts and accept an offer. Infected contracts require an equipped weapon.';
      } else if (active.progress >= task.count) {
        hintText = 'Targets defeated! Return to Vesper or the board and claim your reward. Leave room for Broker Marks.';
      } else {
        hintText = `Defeat ${MONSTERS_DEF[task.targetId].name}: ${active.progress}/${task.count}. Infected require the warded weapon.`;
      }
    }
    if (hintEl) hintEl.textContent = hintText;
    if (fillEl) fillEl.style.width = `${Math.round(((idx + 0.35) / TUTORIAL_STEPS.length) * 100)}%`;
    positionTutorialPointer();
  }

  function markTutorialProgress(
    event:
      | 'player_move'
      | 'camera_zoom'
      | 'mine_ore'
      | 'smelt_ingot'
      | 'forge_hatchet'
      | 'chop_tree'
      | 'catch_fish'
      | 'light_fire'
      | 'cook_food'
      | 'open_gear'
      | 'open_skills'
      | 'hit_dummy'
      | 'use_spec'
      | 'meet_inquisition_broker'
      | 'claim_inquisition_contract',
  ) {
    const tut = getTutorialState();
    if (!tut.active || tut.completed || tut.dismissed) return;
    const step = TUTORIAL_STEPS[tut.stepIndex];
    if (!step) return;

    const inquisitionEvent = event === 'meet_inquisition_broker' || event === 'claim_inquisition_contract';
    const inquisitionReady = inquisitionEvent && recordInquisitionTutorialEvent(tut, event);
    let advance = step.id === 'inquisition_intro' && inquisitionReady;
    if (step.id === 'movement_camera') {
      if (event === 'player_move') tut.subFlags.moved = true;
      if (event === 'camera_zoom') tut.subFlags.zoomed = true;
      if (tut.subFlags.moved && tut.subFlags.zoomed) advance = true;
      else renderTutorialUI();
    } else if (step.id === 'forge_hatchet') {
      if (event === 'mine_ore') {
        tut.subFlags.minedOre = true;
        renderTutorialUI();
      }
      if (event === 'smelt_ingot') {
        tut.subFlags.smeltedBar = true;
        renderTutorialUI();
      }
      if (event === 'forge_hatchet') {
        tut.subFlags.forgedHatchet = true;
        advance = true;
      }
    } else if (step.id === 'chop_tree' && event === 'chop_tree') {
      advance = true;
    } else if (step.id === 'catch_fish' && event === 'catch_fish') {
      tut.subFlags.caughtFish = true;
      advance = true;
    } else if (step.id === 'fire_and_cook') {
      if (event === 'light_fire') {
        tut.subFlags.litFire = true;
        renderTutorialUI();
      }
      if (event === 'cook_food') {
        tut.subFlags.cookedFish = true;
        advance = true;
      }
    } else if (step.id === 'gear_check') {
      const hadGear = !!tut.subFlags.checkedGear;
      const hadSkills = !!tut.subFlags.checkedSkills;
      if (event === 'open_gear') tut.subFlags.checkedGear = true;
      if (event === 'open_skills') tut.subFlags.checkedSkills = true;
      if (tut.subFlags.checkedGear && tut.subFlags.checkedSkills) {
        advance = true;
      } else {
        if ((!hadGear && tut.subFlags.checkedGear) || (!hadSkills && tut.subFlags.checkedSkills)) {
          AudioFX.coin();
        }
        renderTutorialUI();
      }
    } else if (step.id === 'combat_basics') {
      if (event === 'hit_dummy') {
        tut.subFlags.struckDummy = true;
        renderTutorialUI();
      }
      if (event === 'use_spec') {
        tut.subFlags.usedSpecial = true;
        advance = true;
      }
    }

    if (advance) {
      tut.stepIndex += 1;
      if (
        TUTORIAL_STEPS[tut.stepIndex]?.id === 'inquisition_intro' &&
        tut.subFlags.metInquisitionBroker && tut.subFlags.claimedInquisitionContract
      ) tut.stepIndex += 1;
      if (tut.stepIndex >= TUTORIAL_STEPS.length) {
        if (!addItem('coins', 150)) {
          tut.stepIndex = TUTORIAL_STEPS.length - 1;
          logChat('Make room for the Starter Guide reward, then speak to Broker Vesper again.', 'chat-combat', 'general');
          if (state.settings.autoSave) saveToStorage(true);
          renderTutorialUI();
          return;
        }
        tut.completed = true;
        tut.active = false;
        AudioFX.levelUp(5);
        logChat(
          `Starter Guide Complete! Awarded 150 Crystal Coins. The Marketplace unlocks at Combat Lv.${MARKET_UNLOCK_LEVEL}; recruit Sir Kaelen (Vanguard) & unlock Gambits at Combat Lv.10!`,
          'chat-rare',
          'general',
        );
        renderHUD();
        if (state.activeTab === 'inventory') renderActiveTab();
      } else {
        AudioFX.coin();
        const nextStep = TUTORIAL_STEPS[tut.stepIndex];
        logChat(`Starter Guide: Next step — ${nextStep.title}.`, 'chat-spirit', 'general');
      }
      if (state.settings.autoSave) saveToStorage(true);
      renderTutorialUI();
    } else if (inquisitionEvent) {
      if (state.settings.autoSave) saveToStorage(true);
      renderTutorialUI();
    }
  }

  function getRecipeActionTicks(station: string, r: RecipeDef): number {
    if (station === 'cooking' || r.skill === 'cooking') {
      return computeCookingActionTicks(saveData.skills.cooking.lvl, r.lvl, state.settings.tickMs || DEFAULT_TICK_MS);
    }
    return computeSkillActionTicks({
      skillLevel: saveData.skills[r.skill].lvl,
      reqLevel: r.lvl,
      baseTicks: 4,
      minTicks: 2,
    });
  }

  function addSkillXp(
    skillId: string,
    rawAmount: number,
    opts?: { note?: string; color?: string; skipRaceBonus?: boolean },
  ) {
    const sk = saveData.skills[skillId];
    if (!sk) return;
    const race = getRaceBonuses(saveData.playerAppearance.race);
    const adjustedRawAmount = rawAmount * getSkillXpMultiplier(skillId);
    const amount = opts?.skipRaceBonus
      ? Math.max(0, Math.round(adjustedRawAmount))
      : adjustedRawAmount > 0
        ? Math.max(1, Math.round(adjustedRawAmount * race.xpMult))
        : 0;
    const def = SKILLS_DEF.find((s) => s.id === skillId);
    if (amount > 0) {
      const note = opts?.note ? ` ${opts.note}` : '';
      state.xpDrops.push({
        label: `+${amount} ${def ? def.name : skillId}${note}`,
        color: opts?.color || (def ? def.color : '#facc15'),
        life: 1.45,
      });
      if (state.xpDrops.length > 6) state.xpDrops.shift();
    }
    const prevLvl = sk.lvl;
    const prevCmb = getCombatLevel();
    sk.xp += amount;
    const newLvl = levelForXp(sk.xp);
    sk.lvl = newLvl;
    if (newLvl > prevLvl) {
      const skillName = def ? def.name : skillId;
      logChat(
        `Congratulations! You have just advanced a ${skillName} level. Your ${skillName} level is now ${newLvl}!`,
        'chat-rare',
        'skill',
      );
      AudioFX.levelUp(newLvl);
      enqueueLevelUpBanner(skillId, skillName, newLvl);
      setTempExpression('happy', 1.2);
      if (skillId === 'health') saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + 10);
      if (skillId === 'devotion') saveData.player.sp = Math.min(getMaxSp(), saveData.player.sp + 3);
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16;
        spawnParticle(
          saveData.player.x * TILE_SIZE + 18,
          saveData.player.y * TILE_SIZE + 18,
          Math.cos(ang) * 45,
          Math.sin(ang) * 45,
          '#facc15',
          3.5,
          0.7,
        );
      }
      const nextCmb = getCombatLevel();
      if (nextCmb > prevCmb) {
        syncSquadRuntime();
        if (!isMarketplaceUnlocked(prevCmb) && isMarketplaceUnlocked(nextCmb)) {
          logChat(`Marketplace unlocked at Combat Lv.${MARKET_UNLOCK_LEVEL}!`, 'chat-rare', 'general');
        }
        for (const u of saveData.squad) {
          if (u.unlockLevel > prevCmb && u.unlockLevel <= nextCmb) {
            logChat(
              `Party Milestone (Combat Lv.${nextCmb})! ${u.name} (${u.lockedSkill.toUpperCase()} specialist) has joined your roster!`,
              'chat-rare',
              'general',
            );
          }
        }
        if (nextCmb >= GAMBIT_UNLOCK_LEVEL && !saveData.gambitGuideSeen) {
          saveData.gambitGuideSeen = true;
          logChat(
            'Tactical Gambit System Unlocked! Read the Gambit Guide to program your companion AI.',
            'chat-rare',
            'general',
          );
          if (state.mode === 'playing') {
            openModal('gambit_guide');
          }
        }
        renderHUD();
        if (state.activeTab === 'squad' || state.activeTab === 'equipment') renderActiveTab();
      }
      if (state.settings.autoSave) saveToStorage(true);
    }
  }

  function addPetXp(pet: PetInstance | null, amount: number) {
    if (!pet) return;
    const oldLvl = pet.level;
    pet.xp += amount;
    while (pet.level < MAX_SKILL_LEVEL && pet.xp >= pet.level * 45) {
      pet.xp -= pet.level * 45;
      pet.level++;
    }
    if (pet.level > oldLvl) {
      const def = PETS_DEF[pet.id];
      logChat(`${def ? def.name : 'Familiar'} grew to Level ${pet.level}!`, 'chat-spirit', 'skill');
    }
  }

  function unlockCollectionItem(key: string) {
    const isFirst = !saveData.collectionLog[key];
    saveData.collectionLog[key] = (saveData.collectionLog[key] || 0) + 1;
    if (isFirst) {
      const label = key.startsWith('pet:')
        ? PETS_DEF[key.slice(4)]?.name || key
        : ITEMS_DEF[key]?.name || key;
      logChat(`Collection Log Unlocked: ${label}!`, 'chat-rare', 'rare');
      AudioFX.rare();
      setTempExpression('happy', 1.1);
      if (state.settings.autoSave) saveToStorage(true);
    }
  }

  function grantPet(petId: string): PetInstance | undefined {
    const def = PETS_DEF[petId];
    if (!def) return undefined;
    const uid = `pet_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const pet: PetInstance = { uid, id: petId, level: 1, xp: 0, stars: 1 };
    saveData.pets.push(pet);
    if (!saveData.activePetUid) saveData.activePetUid = uid;
    unlockCollectionItem(`pet:${petId}`);
    logChat(`You unlocked a new companion: ${def.name} (★1)!`, 'chat-rare', 'rare');
    return pet;
  }

  function syncSquadRuntime() {
    const baseMax = Math.max(45, Math.floor(getMaxHp() * 0.85));
    const offsets = [
      [-1.3, 1.0],
      [1.3, 1.0],
      [0.0, 1.9],
      [-2.1, 2.0],
      [2.1, 2.0],
    ];
    const unlockedMembers = getUnlockedCompanions(saveData.squad, getCombatLevel());
    state.squadRuntime = unlockedMembers.map((u, idx) => {
      const prev = state.squadRuntime.find((p) => p.uid === u.id);
      const gear = getUnitGearStats(u.equipment, u.equipmentCrafted);
      const uRace = getRaceBonuses(u.appearance?.race);
      const maxHp = Math.floor(
        ((u.cls === 'bulwark' ? baseMax * 1.25 : baseMax * 0.85) + (gear.arm + uRace.armorBonus) * 0.75) *
          uRace.maxHpMult,
      );
      const off = offsets[idx] || [0, 1.5];
      const sx = Math.max(1, Math.min(MAP_W - 2, saveData.player.x + off[0]));
      const sy = Math.max(1, Math.min(MAP_H - 2, saveData.player.y + off[1]));
      return {
        uid: u.id,
        name: u.name,
        cls: u.cls,
        appearance: u.appearance,
        equipment: u.equipment,
        x: sx,
        y: sy,
        visX: prev && typeof prev.visX === 'number' ? prev.visX : sx,
        visY: prev && typeof prev.visY === 'number' ? prev.visY : sy,
        hp: prev ? Math.min(maxHp, Math.max(0, prev.hp)) : maxHp,
        maxHp,
        cd: 0,
        downedTimer: prev?.downedTimer || 0,
        atkAnim: 0,
        buffs: prev?.buffs || createEmptyBuffs(),
        actionCds: prev?.actionCds || {},
        lastGambitLabel: prev?.lastGambitLabel || '',
      };
    });
  }
  syncSquadRuntime();

  function showLootDropNotification(
    itemId: string,
    qty: number,
    lootTier: 'valuable' | 'rare',
    totalValue: number,
    badgeLabel: string,
    sourceName?: string,
  ) {
    const stackEl = document.getElementById('loot-drop-toast-stack');
    const itDef = ITEMS_DEF[itemId];
    if (!stackEl || !itDef) return;

    while (stackEl.children.length >= 3) {
      stackEl.firstElementChild?.remove();
    }

    const toast = document.createElement('div');
    toast.className = `loot-drop-toast tier-${lootTier}`;
    toast.setAttribute('data-loot-tier', lootTier);
    const valStr = totalValue > 0 ? `${totalValue.toLocaleString()} CC` : 'Rare Table';
    const qtyPrefix = qty > 1 ? `${formatQty(qty)}x ` : '';
    const srcText = sourceName ? ` · ${sourceName}` : '';
    const iconMark = lootTier === 'rare' ? '★' : '✦';
    toast.innerHTML = `
      <div class="loot-drop-icon">${getItemSvg(itemId, 30)}</div>
      <div class="loot-drop-body">
        <div class="loot-drop-badge">${iconMark} ${badgeLabel}</div>
        <div class="loot-drop-title">${qtyPrefix}${itDef.name}</div>
        <div class="loot-drop-meta">
          <span class="loot-drop-gold">${valStr}</span>
          <span>${srcText}</span>
        </div>
      </div>
    `;
    stackEl.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    if (lootTier === 'rare') AudioFX.rare();
    else AudioFX.coin();

    window.setTimeout(() => {
      toast.classList.remove('show');
      window.setTimeout(() => toast.remove(), 340);
    }, 5400);
  }

  function spawnGroundLoot(
    x: number,
    y: number,
    itemId: string,
    qty = 1,
    fromRareTable = false,
    notifySource?: string,
    ttlOverride?: number,
  ) {
    const cls = classifyGroundLootTier(itemId, qty, fromRareTable);
    state.groundLoot.push({
      uid: `loot_${Date.now()}_${Math.random()}`,
      x,
      y,
      itemId,
      qty: qty || 1,
      rare: cls.tier === 'rare',
      lootTier: cls.tier,
      totalValue: cls.totalValue,
      ttl: ttlOverride ?? (cls.tier === 'normal' ? 150 : 260),
    });
    if (notifySource && cls.tier !== 'normal') {
      showLootDropNotification(itemId, qty || 1, cls.tier, cls.totalValue, cls.label, notifySource);
    }
  }

  function addHitsplat(wx: number, wy: number, dmg: number | string, color?: string) {
    const isText = typeof dmg === 'string';
    state.hitsplats.push({
      x: wx,
      y: wy,
      dmg: isText ? dmg : dmg > 0 ? String(dmg) : '0',
      color: isText ? color || '#38bdf8' : dmg > 0 ? color || '#dc2626' : '#3b82f6',
      life: 1.0,
    });
  }

  function addProjectile(sx: number, sy: number, tx: number, ty: number, color = '#fde047') {
    state.projectiles.push({ sx, sy, tx, ty, progress: 0, color });
  }

  function moveActorOneStep(actor: { x: number; y: number }, tx: number, ty: number) {
    const path = findPathAStar(
      actor.x,
      actor.y,
      tx,
      ty,
      MAP_W,
      MAP_H,
      (x, y) => !isStationOrBlockedTile(x, y),
      600,
    );
    if (path && path.length > 0) {
      actor.x = path[0].x;
      actor.y = path[0].y;
    }
  }

  function inquisitionState() {
    return saveData.inquisition ?? (saveData.inquisition = createInquisitionState());
  }

  function canHurtEnemy(enemy: EnemyEntity, source: 'party' | 'guard' = 'party'): boolean {
    return canDamageInquisitionTarget(inquisitionState(), HAVEN_INQUISITION_TASKS, enemy.typeId, saveData.equipment.mainhand, source);
  }

  function warnInquisitionBlocked() {
    logChat('A cold, violet distortion ripples across the air, halting your strike. Ordinary steel cannot pierce this corruption—speak to the Level 1 Bounty Broker at the Haven Bounty Guild about this feeling.', 'chat-spirit', 'combat');
  }

  function playerAttackEnemy(enemy: EnemyEntity, gambitMult = 1.0, forceSpec = false) {
    if (!canHurtEnemy(enemy)) {
      state.combatTargetUid = null;
      warnInquisitionBlocked();
      return;
    }
    const stats = getEquipmentStats();
    const atkStyle = stats.style;
    const skillId = atkStyle;
    const defDef = MONSTERS_DEF[enemy.typeId];
    const enemyStyle = enemy.bossStyle || defDef.style;

    state.playerAtkAnim = 0.36;
    setTempExpression('fierce', 0.55);

    const tri = getTriangleMultiplier(atkStyle, enemyStyle);
    const isSpec = (forceSpec || saveData.player.specArmed) && saveData.player.spec >= 50;
    let hitMult = gambitMult;
    let extraHits = 1;
    if (isSpec) {
      saveData.player.spec -= 50;
      saveData.player.specArmed = false;
      markTutorialProgress('use_spec');
      if (atkStyle === 'melee') {
        hitMult *= 1.75;
        logChat('Crimson Cleave unleashed!', 'chat-combat', 'combat');
      } else if (atkStyle === 'ranged') {
        extraHits = 2;
        hitMult *= 1.15;
        logChat('Double Volley unleashed!', 'chat-combat', 'combat');
      } else {
        hitMult *= 1.65;
        logChat('Blood Nova unleashed!', 'chat-combat', 'combat');
      }
    }

    const pet = getActivePet();
    const race = stats.race;
    const raceStyleMult =
      atkStyle === 'melee' ? race.meleeMult : atkStyle === 'ranged' ? race.rangedMult : race.sorceryMult;
    const critBonus = (pet && pet.id === 'ruin_stalker' ? 0.12 : 0.05) + stats.stanceMod.critBonus + race.critBonus;
    const braveryMult = state.playerBuffs.braveryTicks > 0 ? 1.25 : 1.0;
    const gearOut = computeGearCombatOutput({
      gearAcc: stats.acc,
      gearPwr: stats.pwr,
      triangleMult: tri,
      stanceAccMult: stats.stanceMod.accMult,
      stanceDmgMult: stats.stanceMod.damageMult,
      buffAccMult: isSpec ? 1.25 : 1.0,
      buffDmgMult: braveryMult * raceStyleMult * stats.craftedDmgMult,
      specMult: hitMult,
    });
    const effEnemyArm = (enemy.armorBreakTicks && enemy.armorBreakTicks > 0) ? defDef.arm * 0.7 : defDef.arm;
    let totalDmg = 0;

    for (let h = 0; h < extraHits; h++) {
      const accRoll = gearOut.accRoll * (0.65 + Math.random() * 0.7);
      const defRoll = (effEnemyArm + defDef.level * 1.15) * (0.6 + Math.random() * 0.6);
      let dmg = 0;
      if (accRoll >= defRoll * 0.76) {
        dmg = 1 + Math.floor(Math.random() * gearOut.maxHit);
        if (Math.random() < critBonus) dmg = Math.floor(dmg * 1.35);
      }
      totalDmg += dmg;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.hitFlash = 0.14;
      addHitsplat(
        enemy.x * TILE_SIZE + 18 + (h * 10 - 5),
        enemy.y * TILE_SIZE + 8,
        dmg,
        isSpec ? '#facc15' : '#dc2626',
      );
    }

    if (atkStyle === 'ranged') {
      AudioFX.bow();
      addProjectile(
        saveData.player.x * TILE_SIZE + 18,
        saveData.player.y * TILE_SIZE + 18,
        enemy.x * TILE_SIZE + 18,
        enemy.y * TILE_SIZE + 18,
        '#84cc16',
      );
    } else if (atkStyle === 'sorcery') {
      AudioFX.spell();
      addProjectile(
        saveData.player.x * TILE_SIZE + 18,
        saveData.player.y * TILE_SIZE + 18,
        enemy.x * TILE_SIZE + 18,
        enemy.y * TILE_SIZE + 18,
        '#38bdf8',
      );
      if (isSpec && totalDmg > 0) {
        const heal = Math.max(2, Math.floor(totalDmg * 0.3));
        saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + heal);
      }
    } else {
      AudioFX.hit(isSpec);
    }

    if (totalDmg > 0) {
      // Vampire racial combat lifesteal
      if (race.lifestealPct > 0 && saveData.player.hp > 0 && saveData.player.hp < getMaxHp()) {
        const drainHeal = Math.max(1, Math.round(totalDmg * race.lifestealPct));
        saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + drainHeal);
        addHitsplat(state.playerVis.x * TILE_SIZE + 18, state.playerVis.y * TILE_SIZE + 2, `+${drainHeal}`, '#fb7185');
      }
      for (let i = 0; i < (isSpec ? 12 : 5); i++) {
        spawnParticle(
          enemy.x * TILE_SIZE + 18,
          enemy.y * TILE_SIZE + 18,
          (Math.random() - 0.5) * 70,
          (Math.random() - 0.5) * 70,
          isSpec ? '#facc15' : '#ef4444',
          3,
          0.35,
        );
      }
      const combatLv = getCombatLevel();
      const hitXp = computeCombatHitXp({
        dmg: totalDmg,
        source: 'player',
        playerCombatLevel: combatLv,
        mobLevel: defDef.level,
      });
      const dimOpts = hitXp.diminished
        ? { note: `(${Math.round(hitXp.multiplier * 100)}% Low Lv)`, color: '#94a3b8' }
        : undefined;
      addSkillXp(skillId, hitXp.primaryXp, dimOpts);
      addSkillXp('defence', hitXp.defenceXp, dimOpts);
      addSkillXp('health', hitXp.healthXp, dimOpts);
      if (pet) {
        addPetXp(pet, hitXp.petXp);
      }
    }

    if (!enemy.targetUid) enemy.targetUid = 'player';
    enemy.lastCombatTick = state.tickCount;
    const hasteCut = state.playerBuffs.hasteTicks > 0 ? 1 : 0;
    state.attackCooldown = Math.max(2, stats.speed - hasteCut);
    if (enemy.hp <= 0) handleEnemyKilled(enemy);
  }

  function handleEnemyKilled(enemy: EnemyEntity) {
    const def = MONSTERS_DEF[enemy.typeId];
    enemy.alive = false;
    enemy.koTimer = 0.35;
    enemy.respawnTimer = def.respawnTicks;
    enemy.targetUid = null;
    if (state.combatTargetUid === enemy.uid) state.combatTargetUid = null;
    state.hitstop = Math.max(state.hitstop, 0.045);
    cam.shake = Math.max(cam.shake, def.isBoss ? 7 : 3.5);
    const killDim = computeDiminishingCombatXp(100, getCombatLevel(), def.level);
    if (killDim.diminished) {
      logChat(
        `Defeated Lv.${def.level} ${def.name} (Low-level mob: ${killDim.levelGap} Lv below you · ${Math.round(killDim.multiplier * 100)}% XP).`,
        'chat-combat',
        'combat',
      );
    } else {
      logChat(`Defeated Lv.${def.level} ${def.name}!`, 'chat-combat', 'combat');
    }

    if (saveData.activeBounty && !saveData.activeBounty.completed && saveData.activeBounty.target === enemy.typeId) {
      saveData.activeBounty.progress = Math.min(saveData.activeBounty.count, saveData.activeBounty.progress + 1);
      if (saveData.activeBounty.progress >= saveData.activeBounty.count) {
        saveData.activeBounty.completed = true;
        AudioFX.rare();
        setTempExpression('happy', 1.1);
        logChat(
          `Bounty Ready: ${saveData.activeBounty.name}! Visit the Bounty Board to claim your reward!`,
          'chat-rare',
          'general',
        );
      } else {
        logChat(
          `Bounty Progress: ${saveData.activeBounty.progress}/${saveData.activeBounty.count} ${def.name}.`,
          'chat-spirit',
          'combat',
        );
      }
    }

    const iq = inquisitionState();
    const activeTask = HAVEN_INQUISITION_TASKS.find((task) => task.id === iq.active?.taskId);
    if (activeTask && activeTask.targetId === enemy.typeId) {
      recordInquisitionKill(iq, HAVEN_INQUISITION_TASKS, enemy.typeId);
      logChat(`Inquisition: ${iq.active!.progress}/${activeTask.count} ${def.name}.`, 'chat-spirit', 'combat');
      if (iq.active!.progress >= activeTask.count) logChat('Contract complete. Return to the Haven broker to claim your reward.', 'chat-rare', 'general');
      renderTutorialUI();
    }
    if (enemy.typeId.startsWith('infected_')) {
      const drops = [{ id: 'coins', qty: 6 + Math.floor(Math.random() * 11) }, { id: 'black_tar', qty: 1 }];
      for (const drop of drops) {
        if (state.settings.autoLoot && hasSpaceFor(drop.id, drop.qty)) addItem(drop.id, drop.qty);
        else spawnGroundLoot(enemy.x, enemy.y, drop.id, drop.qty);
      }
      if (state.settings.autoSave) saveToStorage(true);
      if (state.activeTab === 'inventory') renderActiveTab();
      return;
    }
    if (activeTask && activeTask.targetId === enemy.typeId && state.settings.autoSave) saveToStorage(true);

    const stats = getEquipmentStats();
    if (isThugTypeId(enemy.typeId)) {
      const carried = enemy.carried ?? [];
      for (const id of carried) spawnGroundLoot(enemy.x, enemy.y, id, 1, false, def.name);
      const coins = def.level * 6 + Math.floor(Math.random() * def.level * 4);
      spawnGroundLoot(enemy.x, enemy.y, 'coins', coins);
      enemy.carried = [];
      if (carried.length) logChat(`${def.name} dropped ${carried.length} piece${carried.length > 1 ? 's' : ''} of carried gear.`, 'chat-rare', 'rare');
      if (state.activeTab === 'inventory') renderActiveTab();
      return;
    }
    const loot = rollMonsterLoot(enemy.typeId, stats.dropLuck);
    for (const drop of loot.items) {
      const itDef = ITEMS_DEF[drop.id];
      const lootClass = classifyGroundLootTier(drop.id, drop.qty, !!drop.fromRareTable);
      const isRare = lootClass.tier === 'rare';
      const isValuable = lootClass.tier === 'valuable';
      const canAuto = state.settings.autoLoot && itDef && (drop.id === 'coins' || itDef.stack || isRare);
      if (canAuto && hasSpaceFor(drop.id, drop.qty)) {
        addItem(drop.id, drop.qty);
        logChat(`[Auto-Loot] ${drop.qty}x ${itDef.name}`, isRare || isValuable ? 'chat-rare' : 'chat-normal', 'rare');
        if (lootClass.tier === 'rare' || lootClass.tier === 'valuable') {
          showLootDropNotification(drop.id, drop.qty, lootClass.tier, lootClass.totalValue, lootClass.label, def.name);
        }
      } else {
        spawnGroundLoot(enemy.x, enemy.y, drop.id, drop.qty, !!drop.fromRareTable, def.name);
      }
      if (isRare && itDef) {
        logChat(`★ ${lootClass.label} ${def.name} dropped ${drop.qty > 1 ? `${drop.qty}x ` : ''}${itDef.name} (${lootClass.totalValue.toLocaleString()} CC)!`, 'chat-rare', 'rare');
        unlockCollectionItem(drop.id);
      } else if (isValuable && itDef) {
        logChat(`✦ VALUABLE DROP! ${def.name} dropped ${drop.qty > 1 ? `${drop.qty}x ` : ''}${itDef.name} (${lootClass.totalValue.toLocaleString()} CC)!`, 'chat-rare', 'rare');
      } else if (
        [
          'reptile_hide',
          'wyrm_hide',
          'draconic_scales',
          'elder_wyrm_hide',
          'primordial_hide',
          'boss_core',
          'astral_core',
        ].includes(drop.id)
      ) {
        unlockCollectionItem(drop.id);
      }
    }
    if (loot.pet) grantPet(loot.pet);
    if (state.activeTab === 'inventory') renderActiveTab();
  }

  function dropAetherTombstone() {
    const px = saveData.player.x;
    const py = saveData.player.y;
    const lost = stripAetherDeathLoot(saveData.inventory, saveData.equipment, saveData.equipmentCrafted);
    for (const it of lost) {
      spawnGroundLoot(px, py, it.id, it.qty, false, undefined, DEATH_TOMBSTONE_TTL_TICKS);
    }
    WORLD_OBJECTS.push({
      id: `tombstone_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      x: px,
      y: py,
      type: 'landmark',
      resId: 'tombstone',
      label: `${saveData.playerName}'s Tombstone (anyone can loot)`,
      color: '#ef4444',
      depleted: false,
      cooldown: 0,
      maxCooldown: 0,
      expiresAtSec: performance.now() / 1000 + (DEATH_TOMBSTONE_TTL_TICKS * (state.settings.tickMs || DEFAULT_TICK_MS)) / 1000,
    });
    logChat(
      lost.length
        ? `You fell in the Aether Zone and lost ${lost.length} item stack${lost.length > 1 ? 's' : ''}! They lie in your tombstone where you fell.`
        : 'You fell in the Aether Zone, but you carried nothing to lose.',
      'chat-rare',
      'general',
    );
    renderActiveTab();
  }

  function removeThugGroup(groupId: number) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].thugGroup === groupId) {
        if (state.combatTargetUid === enemies[i].uid) state.combatTargetUid = null;
        enemies.splice(i, 1);
      }
    }
    thugGroups = thugGroups.filter((g) => g.id !== groupId);
  }

  function spawnThugGroup(ageSec = 0): boolean {
    for (let attempt = 0; attempt < 400; attempt++) {
      const sx = Math.floor(Math.random() * MAP_W);
      const sy = Math.floor(Math.random() * MAP_H);
      if (!isInAetherZone(sx, sy) || !isWalkable(sx, sy) || isStationOrBlockedTile(sx, sy)) continue;
      const level = getAetherThugLevel(sx, sy);
      const size = rollThugGroupSize(level);
      const groupId = thugGroupSeq++;
      let placed = 0;
      for (let m = 0; m < size; m++) {
        const tx = sx + (m % 3) - 1;
        const ty = sy + Math.floor(m / 3);
        if (!isInAetherZone(tx, ty) || !isWalkable(tx, ty) || isStationOrBlockedTile(tx, ty)) continue;
        const thug = createEnemyInstance(pickThugTypeId(level + Math.round((Math.random() - 0.5) * 4)), tx, ty);
        thug.thugGroup = groupId;
        thug.carried = rollThugGear(MONSTERS_DEF[thug.typeId].level);
        enemies.push(thug);
        placed++;
      }
      if (!placed) continue;
      thugGroups.push({ id: groupId, spawnedAtSec: performance.now() / 1000 - ageSec, level, size: placed });
      if (ageSec === 0) {
        logChat(
          `A band of ${placed} raider${placed > 1 ? 's' : ''} (around Lv.${level}) has appeared in the Aether Zone. (${thugGroups.length}/${MAX_THUG_GROUPS} groups)`,
          'chat-combat',
          'combat',
        );
      }
      return true;
    }
    return false;
  }

  function tickAetherThugs(nowSec: number) {
    for (const g of [...thugGroups]) {
      const members = enemies.filter((e) => e.thugGroup === g.id);
      if (members.length === 0 || members.every((m) => !m.alive)) {
        logChat(`The Lv.${g.level} raider group was wiped out.`, 'chat-spirit', 'combat');
        removeThugGroup(g.id);
      } else if (nowSec - g.spawnedAtSec >= THUG_GROUP_LIFETIME_SEC) {
        logChat(`The Lv.${g.level} raider group has left the area after 20 minutes.`, 'chat-normal', 'combat');
        removeThugGroup(g.id);
      }
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.thugGroup !== undefined && !e.alive && e.koTimer <= 0) enemies.splice(i, 1);
    }
    if (state.mode !== 'playing') return;
    // Start with four staggered groups so one leaves and one arrives every 5 minutes.
    if (!thugsSeeded) {
      thugsSeeded = true;
      for (let i = 1; i < MAX_THUG_GROUPS; i++) spawnThugGroup(i * THUG_SPAWN_INTERVAL_SEC);
      spawnThugGroup();
      nextThugSpawnSec = nowSec + THUG_SPAWN_INTERVAL_SEC;
      return;
    }
    if (nowSec >= nextThugSpawnSec && thugGroups.length < MAX_THUG_GROUPS && spawnThugGroup()) {
      nextThugSpawnSec = nowSec + THUG_SPAWN_INTERVAL_SEC;
    }
  }

  function damagePlayer(rawDmg: number, atkStyle: CombatStyle, sourceName?: string, alreadyMitigated = false) {
    if (state.godMode) return;
    let dmg = rawDmg;
    if (!alreadyMitigated) {
      if (atkStyle === 'melee' && state.activeWards.steel) dmg = Math.floor(dmg * 0.35);
      if (atkStyle === 'ranged' && state.activeWards.arrows) dmg = Math.floor(dmg * 0.35);
      if (atkStyle === 'sorcery' && state.activeWards.wards) dmg = Math.floor(dmg * 0.35);
      const stats = getEquipmentStats();
      const defMit = Math.min(0.55, saveData.skills.defence.lvl * 0.004 + stats.arm * 0.003 + state.squadMitigationBonus);
      dmg = Math.max(0, Math.floor(dmg * (1 - defMit)));
    }
    saveData.player.hp = Math.max(0, saveData.player.hp - dmg);
    addHitsplat(state.playerVis.x * TILE_SIZE + 18, state.playerVis.y * TILE_SIZE + 8, dmg, '#dc2626');
    if (dmg > 0) {
      AudioFX.hit(false);
      setTempExpression('hurt', 0.45);
    }

    if (saveData.player.hp <= 0) {
      state.combatTargetUid = null;
      for (const foe of enemies) {
        if (foe.targetUid) foe.targetUid = null;
      }
      state.path = [];
      state.pendingAction = null;
      state.gatherTask = null;
      state.bagSkillTask = null;
      state.autoCraft = null;
      state.mode = 'gameover';
      document.body.dataset.state = 'gameover';
      const diedInAether = isInAetherZone(saveData.player.x, saveData.player.y);
      if (diedInAether) dropAetherTombstone();
      const goStats = document.getElementById('gameover-stats');
      if (goStats) {
        goStats.textContent = `Fallen against ${sourceName || 'a fierce foe'} at Combat Lv.${getCombatLevel()}. ${
          diedInAether ? 'Your gear was left in a tombstone in the Aether Zone.' : 'Recover safely at Haven Capital.'
        }`;
      }
    }
  }

  function getBestToolTier(toolIds: string[]): number {
    let best = 0;
    for (let i = 0; i < toolIds.length; i++) {
      if (countItem(toolIds[i]) > 0) best = i + 1;
    }
    return best;
  }

  function getGatherBaseTicks(type: WorldObject['type']): number {
    if (type === 'rock') return 5;
    if (type === 'tree') return 5;
    if (type === 'fish') return 5;
    return 4;
  }

  function startGathering(obj: WorldObject) {
    if (obj.depleted) {
      const waitSec = Math.max(1, Math.ceil(obj.cooldown || 0));
      logChat(
        obj.type === 'fish'
          ? `No fish remain at this spot! Shoal returns in ${waitSec}s.`
          : `That resource node is currently depleted (${waitSec}s remaining).`,
        'chat-normal',
        'skill',
      );
      return;
    }
    state.bagSkillTask = null;
    state.autoCraft = null;

    if (obj.type === 'rock' && obj.resId && obj.reqLvl !== undefined && obj.xp !== undefined) {
      const lvl = saveData.skills.mining.lvl;
      if (lvl < obj.reqLvl) {
        logChat(`Requires Mining Lv.${obj.reqLvl}.`, 'chat-normal', 'skill');
        return;
      }
      const toolTier = getBestToolTier(['bronze_pick', 'iron_pick', 'mithril_pick', 'rune_pick']);
      if (toolTier === 0) {
        logChat('You need a Pickaxe to mine rocks (buy at Merchant or forge at Anvil).', 'chat-normal', 'skill');
        return;
      }
      if (!hasSpaceFor(obj.resId, 1)) {
        logChat('Your inventory is full!', 'chat-normal', 'skill');
        return;
      }
      if (obj.remainingYields === undefined || obj.remainingYields <= 0) {
        obj.maxYields = computeNodeMaxYields('rock', obj.reqLvl, lvl, toolTier);
        obj.remainingYields = obj.maxYields;
      }
      const raceSpeedCut = getRaceBonuses(saveData.playerAppearance.race).gatherSpeedBonus;
      const ticksNeeded = Math.max(
        2,
        computeSkillActionTicks({
          skillLevel: lvl,
          reqLevel: obj.reqLvl,
          toolTier,
          baseTicks: getGatherBaseTicks('rock'),
          minTicks: 2,
        }) - raceSpeedCut,
      );
      state.gatherTask = {
        obj,
        skill: 'mining',
        label: `Mining ${ITEMS_DEF[obj.resId].name}`,
        progress: 0,
        ticksNeeded,
        toolTier,
        color: obj.color || '#f59e0b',
      };
      state.playerAtkAnim = 0.25;
      logChat(`You swing your pickaxe at the ${obj.label}...`, 'chat-skill', 'skill');
    } else if (obj.type === 'tree' && obj.resId && obj.reqLvl !== undefined && obj.xp !== undefined) {
      const lvl = saveData.skills.woodcutting.lvl;
      if (lvl < obj.reqLvl) {
        logChat(`Requires Woodcutting Lv.${obj.reqLvl}.`, 'chat-normal', 'skill');
        return;
      }
      const toolTier = getBestToolTier(['bronze_hatchet', 'iron_hatchet', 'mithril_hatchet', 'rune_hatchet']);
      if (toolTier === 0) {
        logChat('You need a Hatchet! Mine Bronze Ore nearby, smelt a Bronze Ingot, and forge a Bronze Hatchet at the Master Anvil.', 'chat-combat', 'skill');
        return;
      }
      if (!hasSpaceFor(obj.resId, 1)) {
        logChat('Your inventory is full!', 'chat-normal', 'skill');
        return;
      }
      if (obj.remainingYields === undefined || obj.remainingYields <= 0) {
        obj.maxYields = computeNodeMaxYields('tree', obj.reqLvl, lvl, toolTier);
        obj.remainingYields = obj.maxYields;
      }
      const raceSpeedCut = getRaceBonuses(saveData.playerAppearance.race).gatherSpeedBonus;
      const ticksNeeded = Math.max(
        2,
        computeSkillActionTicks({
          skillLevel: lvl,
          reqLevel: obj.reqLvl,
          toolTier,
          baseTicks: getGatherBaseTicks('tree'),
          minTicks: 2,
        }) - raceSpeedCut,
      );
      state.gatherTask = {
        obj,
        skill: 'woodcutting',
        label: `Chopping ${obj.label.split('(')[0].trim()}`,
        progress: 0,
        ticksNeeded,
        toolTier,
        color: '#84cc16',
      };
      state.playerAtkAnim = 0.25;
      logChat(`You swing your hatchet at the ${obj.label.split('(')[0].trim()}...`, 'chat-skill', 'skill');
    } else if (obj.type === 'fish' && obj.resId && obj.reqLvl !== undefined && obj.xp !== undefined) {
      const lvl = saveData.skills.fishing.lvl;
      if (lvl < obj.reqLvl) {
        logChat(`Requires Fishing Lv.${obj.reqLvl}.`, 'chat-normal', 'skill');
        return;
      }
      if (!countItem('fishing_rod')) {
        logChat('You need a Fishing Rod.', 'chat-normal', 'skill');
        return;
      }
      if (!hasSpaceFor(obj.resId, 1)) {
        logChat('Your inventory is full!', 'chat-normal', 'skill');
        return;
      }
      if (obj.remainingYields === undefined || obj.remainingYields <= 0) {
        obj.maxYields = computeNodeMaxYields('fish', obj.reqLvl, lvl, 1);
        obj.remainingYields = obj.maxYields;
      }
      const ticksNeeded = computeSkillActionTicks({
        skillLevel: lvl,
        reqLevel: obj.reqLvl,
        toolTier: 1,
        baseTicks: getGatherBaseTicks('fish'),
        minTicks: 2,
      });
      state.gatherTask = {
        obj,
        skill: 'fishing',
        label: `Fishing ${ITEMS_DEF[obj.resId].name.replace('Raw ', '')}`,
        progress: 0,
        ticksNeeded,
        toolTier: 1,
        color: '#38bdf8',
      };
      state.playerAtkAnim = 0.25;
      logChat(`You cast your line into the ${obj.label.split('(')[0].trim()}...`, 'chat-skill', 'skill');
    } else if (obj.type === 'trap' && obj.charmId && obj.trapReq && obj.reqLvl !== undefined && obj.xp !== undefined) {
      const lvl = saveData.skills.trapping.lvl;
      if (lvl < obj.reqLvl) {
        logChat(`Requires Trapping Lv.${obj.reqLvl}.`, 'chat-normal', 'skill');
        return;
      }
      if (!countItem(obj.trapReq)) {
        logChat(`You need a ${ITEMS_DEF[obj.trapReq].name} (Merchant or Bank).`, 'chat-normal', 'skill');
        return;
      }
      if (!hasSpaceFor(obj.charmId, 1)) {
        logChat('Your inventory is full!', 'chat-normal', 'skill');
        return;
      }
      if (obj.remainingYields === undefined || obj.remainingYields <= 0) {
        obj.maxYields = computeNodeMaxYields('trap', obj.reqLvl, lvl, 1);
        obj.remainingYields = obj.maxYields;
      }
      const ticksNeeded = computeSkillActionTicks({
        skillLevel: lvl,
        reqLevel: obj.reqLvl,
        toolTier: 1,
        baseTicks: getGatherBaseTicks('trap'),
        minTicks: 2,
      });
      state.gatherTask = {
        obj,
        skill: 'trapping',
        label: `Trapping ${obj.label.split('(')[0].trim()}`,
        progress: 0,
        ticksNeeded,
        toolTier: 1,
        color: '#f59e0b',
      };
      state.playerAtkAnim = 0.25;
      logChat(`You set your ${ITEMS_DEF[obj.trapReq].name} and wait for movement...`, 'chat-skill', 'skill');
    }
  }

  function completeGatherCycle(task: NonNullable<typeof state.gatherTask>) {
    const obj = task.obj;
    if (obj.depleted) {
      state.gatherTask = null;
      return;
    }

    const resId = obj.type === 'trap' ? obj.charmId : obj.resId;
    if (!resId || obj.reqLvl === undefined || obj.xp === undefined) {
      state.gatherTask = null;
      return;
    }

    if (!hasSpaceFor(resId, 1)) {
      logChat('Your inventory is full!', 'chat-normal', 'skill');
      state.gatherTask = null;
      return;
    }

    const lvl = saveData.skills[task.skill].lvl;
    const race = getRaceBonuses(saveData.playerAppearance.race);
    if (obj.type === 'rock') {
      const bonusChance = Math.min(
        0.55,
        Math.max(0, (lvl - obj.reqLvl) * 0.008) + (task.toolTier - 1) * 0.08 + race.smithMineBonus,
      );
      let qty = 1 + (Math.random() < bonusChance ? 1 : 0);
      while (qty > 1 && !hasSpaceFor(resId, qty)) qty--;
      addItem(resId, qty);
      const xpGain = Math.floor(obj.xp * (1 + (qty - 1) * 0.5) * (1 + race.smithMineBonus));
      addSkillXp('mining', xpGain);
      AudioFX.mine();
      if (resId === 'copper_ore' || resId === 'tin_ore') markTutorialProgress('mine_ore');
      logChat(`You mined ${qty > 1 ? `${qty}x ` : ''}${ITEMS_DEF[resId].name} (+${xpGain} Mining XP).`, 'chat-skill', 'skill');
      if (Math.random() < 0.1 + task.toolTier * 0.025 && hasSpaceFor('uncut_sapphire', 1)) {
        const gems = ['uncut_sapphire', 'uncut_emerald', 'uncut_ruby', 'uncut_diamond'];
        const gId = gems[Math.min(gems.length - 1, Math.floor(Math.random() * (lvl >= 35 ? 4 : lvl >= 20 ? 3 : 2)))];
        addItem(gId, 1);
        logChat(`Lucky find! You uncovered an ${ITEMS_DEF[gId].name}!`, 'chat-rare', 'skill');
      }
      for (let i = 0; i < 6; i++) {
        spawnParticle(
          obj.x * TILE_SIZE + 18,
          obj.y * TILE_SIZE + 18,
          (Math.random() - 0.5) * 60,
          -Math.random() * 50,
          obj.color,
          3,
          0.35,
        );
      }
    } else if (obj.type === 'tree') {
      const bonusChance = Math.min(0.45, Math.max(0, (lvl - obj.reqLvl) * 0.008) + (task.toolTier - 1) * 0.08);
      let qty = 1 + (Math.random() < bonusChance ? 1 : 0);
      while (qty > 1 && !hasSpaceFor(resId, qty)) qty--;
      addItem(resId, qty);
      const xpGain = Math.floor(obj.xp * (1 + (qty - 1) * 0.5));
      addSkillXp('woodcutting', xpGain);
      AudioFX.chop();
      markTutorialProgress('chop_tree');
      logChat(
        `You chopped ${qty > 1 ? `${qty}x ` : ''}${ITEMS_DEF[resId].name} (+${xpGain} Woodcutting XP).`,
        'chat-skill',
        'skill',
      );
      for (let i = 0; i < 6; i++) {
        spawnParticle(
          obj.x * TILE_SIZE + 18,
          obj.y * TILE_SIZE + 18,
          (Math.random() - 0.5) * 55,
          (Math.random() - 0.5) * 40,
          '#84cc16',
          3,
          0.4,
        );
      }
    } else if (obj.type === 'fish') {
      const qty = Math.random() < Math.min(0.4, lvl / 180) && hasSpaceFor(resId, 2) ? 2 : 1;
      addItem(resId, qty);
      const xpGain = Math.floor(obj.xp * (1 + (qty - 1) * 0.5));
      addSkillXp('fishing', xpGain);
      AudioFX.fish();
      markTutorialProgress('catch_fish');
      logChat(
        `You caught ${qty > 1 ? `${qty}x ` : ''}${ITEMS_DEF[resId].name} (+${xpGain} Fishing XP).`,
        'chat-skill',
        'skill',
      );
      for (let i = 0; i < 6; i++) {
        spawnParticle(
          obj.x * TILE_SIZE + 18,
          obj.y * TILE_SIZE + 18,
          (Math.random() - 0.5) * 45,
          -Math.random() * 55,
          '#38bdf8',
          3,
          0.4,
        );
      }
    } else if (obj.type === 'trap') {
      addItem(resId, 1);
      if (Math.random() < 0.6 && hasSpaceFor('feather', 4)) addItem('feather', 4);
      addSkillXp('trapping', obj.xp);
      AudioFX.craft();
      logChat(
        `Trap sprung! Caught critter essence: ${ITEMS_DEF[resId].name} (+${obj.xp} Trapping XP).`,
        'chat-skill',
        'skill',
      );
    }

    obj.remainingYields = (obj.remainingYields ?? 1) - 1;
    if (obj.remainingYields <= 0) {
      obj.depleted = true;
      obj.cooldown = obj.maxCooldown;
      state.gatherTask = null;
      const secLabel = `${Math.round(obj.maxCooldown)}s`;
      const depletedMsg =
        obj.type === 'tree'
          ? `The tree falls! Regrows in ${secLabel}.`
          : obj.type === 'rock'
            ? `The ore vein is exhausted! Replenishes in ${secLabel}.`
            : obj.type === 'fish'
              ? `The fishing shoal has dispersed! Returns in ${secLabel}.`
              : `The wildlife moved on! Returns in ${secLabel}.`;
      logChat(depletedMsg, 'chat-normal', 'skill');
    } else if (!hasSpaceFor(resId, 1)) {
      logChat('Your inventory is full!', 'chat-normal', 'skill');
      state.gatherTask = null;
    } else {
      // Auto-continue gathering smoothly, recalculating speed if player leveled up!
      task.progress = 0;
      const baseNeed = computeSkillActionTicks({
        skillLevel: saveData.skills[task.skill].lvl,
        reqLevel: obj.reqLvl,
        toolTier: task.toolTier,
        baseTicks: getGatherBaseTicks(obj.type),
        minTicks: 2,
      });
      task.ticksNeeded = Math.max(2, baseNeed - race.gatherSpeedBonus);
    }

    renderActiveTab();
    renderHUD();
    if (state.settings.autoSave) saveToStorage(true);
  }

  function interactWithObject(obj: WorldObject) {
    if (obj.type === 'station' && obj.station === 'house') {
      selectedHouseId = obj.id.slice('house_'.length);
      openModal('house');
      return;
    }
    if (obj.type === 'station' && obj.station === 'house_exit') {
      const house = HOUSES.find((entry) => entry.id === saveData.houseId);
      if (!house) {
        logChat('Your house location could not be found.', 'chat-combat', 'general');
        return;
      }
      movePlayerTo(house.x, house.y - 1);
      logChat(`You leave your house in ${house.name}.`, 'chat-normal', 'general');
      return;
    }
    if (obj.type === 'shrine') {
      saveData.player.sp = getMaxSp();
      saveData.player.hp = getMaxHp();
      state.squadRuntime.forEach((sq) => {
        sq.hp = sq.maxHp;
        sq.downedTimer = 0;
      });
      AudioFX.levelUp();
      setTempExpression('happy', 1.0);
      logChat('You pray at the High Shrine. Spirit Points, Health, and Squad vitality are restored!', 'chat-spirit', 'general');
      renderHUD();
      renderActiveTab();
      return;
    }
    if (obj.type === 'waypoint' && obj.wpId) {
      if (!saveData.unlockedWaypoints.includes(obj.wpId)) {
        saveData.unlockedWaypoints.push(obj.wpId);
        AudioFX.rare();
        setTempExpression('happy', 1.1);
        logChat(
          `Attuned to ${obj.label.replace('Waypoint Obelisk: ', '')} Waypoint! Fast travel unlocked.`,
          'chat-rare',
          'general',
        );
        if (state.settings.autoSave) saveToStorage(true);
      }
      openModal('waypoint');
      return;
    }
    if (obj.type === 'station' && obj.station) {
      openModal(obj.id === 'bounty_haven' ? 'inquisition' : obj.station);
      return;
    }
    if (obj.type === 'landmark') {
      logChat(
        obj.resId === 'tombstone'
          ? 'A tombstone. Pick up the gear lying around it.'
          : `${obj.label}: a landmark of this land.`,
        'chat-normal',
        'general',
      );
      return;
    }
    if (obj.type === 'campfire') {
      openModal('cooking');
      return;
    }
    if (obj.type === 'dummy') {
      state.combatTargetUid = null;
      state.gatherTask = null;
      state.autoCraft = null;
      state.bagSkillTask = null;
      state.dummyCombatTarget = obj;
      state.attackCooldown = 0;
      AudioFX.click();
      logChat('You lock onto the Haven Combat Training Dummy! Auto-attacking...', 'chat-combat', 'combat');
      return;
    }
    startGathering(obj);
  }

  function pickupGroundLoot(loot: GroundLootItem) {
    const idx = state.groundLoot.findIndex((g) => g.uid === loot.uid);
    if (idx === -1) return;
    const itDef = ITEMS_DEF[loot.itemId];
    if (!hasSpaceFor(loot.itemId, loot.qty)) {
      logChat(`Inventory full! Cannot pick up ${itDef ? itDef.name : loot.itemId}`, 'chat-normal', 'rare');
      return;
    }
    addItem(loot.itemId, loot.qty);
    state.groundLoot.splice(idx, 1);
    AudioFX.click();
    logChat(`Picked up ${loot.qty}x ${itDef ? itDef.name : loot.itemId}.`, loot.rare ? 'chat-rare' : 'chat-normal', 'rare');
    renderHUD();
    if (state.activeTab === 'inventory') renderActiveTab();
  }

  function processTick() {
    if (state.mode !== 'playing') return;
    state.tickCount++;
    saveData.player.hp = inquisitionRegenHp(saveData.player.hp, getMaxHp(), state.tickCount, saveData.equipment.boots);

    if (state.autoCraft) {
      if (state.combatTargetUid || !state.activeStation || state.activeStation !== state.autoCraft.station) {
        state.autoCraft = null;
        if (state.activeStation) renderStationAutoCraftBar();
      } else {
        state.autoCraft.progress++;
        state.playerAtkAnim = 0.22;
        if (state.autoCraft.progress >= state.autoCraft.ticksNeeded) {
          state.autoCraft.progress = 0;
          const did = executeRecipe(state.autoCraft.idx, 1, true);
          if (!did) {
            logChat('Crafting finished (out of materials or bag full).', 'chat-skill', 'skill');
            state.autoCraft = null;
          } else {
            if (Number.isFinite(state.autoCraft.remaining)) {
              state.autoCraft.remaining -= 1;
            }
            if (state.autoCraft.remaining <= 0) {
              state.autoCraft = null;
            } else {
              const r = (RECIPES_DEF[state.autoCraft.station] || [])[state.autoCraft.idx];
              if (r) {
                state.autoCraft.ticksNeeded = getRecipeActionTicks(state.autoCraft.station, r);
              }
            }
          }
          if (state.activeStation) renderStationModal();
        } else if (state.activeStation) {
          renderStationAutoCraftBar();
        }
      }
    }

    if (state.gatherTask) {
      const gt = state.gatherTask;
      const dist = Math.hypot(state.playerVis.x - gt.obj.x, state.playerVis.y - gt.obj.y);
      if (state.combatTargetUid || gt.obj.depleted || dist > 2.35) {
        state.gatherTask = null;
      } else {
        gt.progress++;
        state.playerAtkAnim = 0.25;
        for (let i = 0; i < 2; i++) {
          spawnParticle(
            gt.obj.x * TILE_SIZE + 18,
            gt.obj.y * TILE_SIZE + 18,
            (Math.random() - 0.5) * 32,
            -Math.random() * 28,
            gt.color,
            2.4,
            0.25,
          );
        }
        if (gt.progress >= gt.ticksNeeded) {
          completeGatherCycle(gt);
        }
      }
    }

    if (state.bagSkillTask) {
      const bt = state.bagSkillTask;
      if (state.combatTargetUid || countItem(bt.itemId) <= 0) {
        state.bagSkillTask = null;
      } else {
        bt.progress++;
        state.playerAtkAnim = 0.2;
        if (bt.progress >= bt.ticksNeeded) {
          const def = ITEMS_DEF[bt.itemId];
          if (bt.kind === 'bones' && def?.xp) {
            removeItem(bt.itemId, 1);
            addSkillXp('devotion', def.xp);
            AudioFX.craft();
            logChat(`Buried ${def.name} (+${def.xp} Devotion XP).`, 'chat-spirit', 'skill');
            bt.remaining--;
            if (bt.remaining > 0 && countItem(bt.itemId) > 0) {
              bt.progress = 0;
              bt.ticksNeeded = computeSkillActionTicks({
                skillLevel: saveData.skills.devotion.lvl,
                reqLevel: 1,
                baseTicks: 3,
                minTicks: 2,
              });
            } else {
              state.bagSkillTask = null;
            }
          } else if (bt.kind === 'pouch' && def?.petId) {
            removeItem(bt.itemId, 1);
            grantPet(def.petId);
            addSkillXp('taming', 25);
            state.bagSkillTask = null;
          } else {
            state.bagSkillTask = null;
          }
          renderActiveTab();
          renderHUD();
          if (state.settings.autoSave) saveToStorage(true);
        }
      }
    }

    const activePet = getActivePet();
    if (activePet) {
      const dx = saveData.player.x - state.petWorldPos.x;
      const dy = saveData.player.y - state.petWorldPos.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        state.petWorldPos.x += Math.sign(dx);
        state.petWorldPos.y += Math.sign(dy);
      }
      if (activePet.id === 'bog_salamander' && state.tickCount % 6 === 0 && saveData.player.hp < getMaxHp()) {
        saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + 4);
      }
    }

    const zone = getZoneAt(saveData.player.x, saveData.player.y);
    if (state.tickCount % 3 === 0) {
      saveData.player.spec = Math.min(100, saveData.player.spec + (zone.safe ? 10 : 5));
      state.familiarEnergy = Math.min(100, state.familiarEnergy + 6);
    }

    let drain = 0;
    if (state.activeWards.steel) drain += 1;
    if (state.activeWards.arrows) drain += 1;
    if (state.activeWards.wards) drain += 1;
    if (state.activeWards.valor) drain += 0.6;
    if (state.activeWards.hawkeye) drain += 0.6;
    if (state.activeWards.arcane) drain += 0.6;
    if (state.activeWards.bulwark) drain += 0.6;
    if (drain > 0) {
      saveData.player.sp = Math.max(0, saveData.player.sp - drain);
      if (saveData.player.sp <= 0) {
        Object.keys(state.activeWards).forEach((k) => {
          state.activeWards[k] = false;
        });
        logChat('Your Spirit Points ran out. All Warding Auras faded.', 'chat-spirit', 'combat');
      }
    }

    if (state.tickCount % 5 === 0) {
      for (let i = 0; i < 3; i++) {
        const pUid = saveData.daycare[i];
        if (pUid) {
          const pObj = saveData.pets.find((p) => p.uid === pUid);
          if (pObj) addPetXp(pObj, 14);
        }
        const dcW = Math.max(1, DAYCARE_PEN_BOUNDS.maxX - DAYCARE_PEN_BOUNDS.minX);
        const dcH = Math.max(1, DAYCARE_PEN_BOUNDS.maxY - DAYCARE_PEN_BOUNDS.minY);
        state.daycareRoaming[i] = {
          x: DAYCARE_PEN_BOUNDS.minX + Math.floor(Math.random() * dcW),
          y: DAYCARE_PEN_BOUNDS.minY + Math.floor(Math.random() * dcH),
        };
      }
    }

    const nowSecTick = performance.now() / 1000;
    for (let i = WORLD_OBJECTS.length - 1; i >= 0; i--) {
      const o = WORLD_OBJECTS[i];
      if (o.type === 'landmark' && o.resId === 'tombstone' && o.expiresAtSec && nowSecTick >= o.expiresAtSec) {
        WORLD_OBJECTS.splice(i, 1);
        continue;
      }
      if (o.type === 'campfire' && o.expiresAtSec && nowSecTick >= o.expiresAtSec) {
        WORLD_OBJECTS.splice(i, 1);
        continue;
      }
    }
    tickAetherThugs(nowSecTick);

    // Periodic Marketplace price & limit-order matching tick (~every 12s)
    state.marketTickAccumSec += (state.settings.tickMs || DEFAULT_TICK_MS) / 1000;
    if (state.marketTickAccumSec >= 12) {
      state.marketTickAccumSec = 0;
      if (!saveData.marketplace) saveData.marketplace = createInitialMarketplace();
      const res = tickMarketplacePrices(saveData.marketplace);
      for (const filled of res.filledOrders) {
        const itName = ITEMS_DEF[filled.itemId]?.name || filled.itemId;
        AudioFX.coin();
        logChat(
          `[Marketplace] Your ${filled.side.toUpperCase()} order for ${filled.qty}x ${itName} is FILLED! Collect it at the Marketplace.`,
          'chat-rare',
          'general',
        );
      }
      if (state.openModal === 'exchange') renderMarketplaceModal();
    }

    // Combat Training Dummy auto-attack cycle (FTUE & safe combat practice)
    if (state.dummyCombatTarget) {
      const dm = state.dummyCombatTarget;
      const stats = getEquipmentStats();
      const dist = Math.hypot(state.playerVis.x - dm.x, state.playerVis.y - dm.y);
      if (state.combatTargetUid || dist > Math.max(2.3, stats.range + 1.0)) {
        state.dummyCombatTarget = null;
      } else {
        if (state.attackCooldown > 0) {
          state.attackCooldown--;
        }
        if (state.attackCooldown <= 0) {
          state.playerAtkAnim = 0.36;
          setTempExpression('fierce', 0.45);
          const atkStyle = stats.style;
          const isSpec = saveData.player.specArmed && saveData.player.spec >= 50;
          let hitMult = 1.0;
          if (isSpec) {
            saveData.player.spec -= 50;
            saveData.player.specArmed = false;
            hitMult = 1.75;
            AudioFX.spell();
            logChat('Special Attack struck the Training Dummy with thunderous force!', 'chat-combat', 'combat');
            markTutorialProgress('use_spec');
          } else {
            AudioFX.hit(true);
            saveData.player.spec = Math.min(100, saveData.player.spec + 18);
          }
          const gearOut = computeGearCombatOutput({
            gearAcc: stats.acc,
            gearPwr: stats.pwr,
            triangleMult: 1.0,
            stanceAccMult: stats.stanceMod.accMult,
            stanceDmgMult: stats.stanceMod.damageMult,
            buffAccMult: isSpec ? 1.25 : 1.0,
            buffDmgMult: stats.craftedDmgMult,
            specMult: hitMult,
          });
          const dmg = Math.max(2, Math.round(gearOut.maxHit * (0.65 + Math.random() * 0.35)));
          if (atkStyle !== 'melee') {
            addProjectile(
              state.playerVis.x * TILE_SIZE + 18,
              state.playerVis.y * TILE_SIZE + 16,
              dm.x * TILE_SIZE + 18,
              dm.y * TILE_SIZE + 16,
              atkStyle === 'sorcery' ? '#38bdf8' : '#fde047',
            );
          }
          addHitsplat(dm.x * TILE_SIZE + 18, dm.y * TILE_SIZE + 8, dmg, isSpec ? '#facc15' : '#ef4444');
          for (let i = 0; i < (isSpec ? 10 : 5); i++) {
            spawnParticle(
              dm.x * TILE_SIZE + 18,
              dm.y * TILE_SIZE + 16,
              (Math.random() - 0.5) * 65,
              -Math.random() * 48,
              isSpec ? '#facc15' : '#fbbf24',
              isSpec ? 3.5 : 2.5,
              0.35,
            );
          }
          const dummyXp = computeCombatHitXp({
            dmg,
            source: 'dummy',
            playerCombatLevel: getCombatLevel(),
            mobLevel: 1,
          });
          addSkillXp(atkStyle, dummyXp.primaryXp);
          addSkillXp('health', dummyXp.healthXp);
          markTutorialProgress('hit_dummy');
          state.attackCooldown = Math.max(2, stats.speed);
          renderHUD();
          if (state.activeTab === 'combat') renderActiveTab();
        }
      }
    }

    // Tick down buffs, regen, and action cooldowns
    const tickBuffs = (b: UnitBuffState, onRegen: () => void) => {
      if (b.protectTicks > 0) b.protectTicks--;
      if (b.hasteTicks > 0) b.hasteTicks--;
      if (b.braveryTicks > 0) b.braveryTicks--;
      if (b.regenTicks > 0) {
        if (state.tickCount % 3 === 0) onRegen();
        b.regenTicks--;
      }
    };
    const tickCds = (cds: Record<string, number>) => {
      for (const k of Object.keys(cds)) {
        if (cds[k] > 0) cds[k]--;
      }
    };
    tickCds(state.playerActionCds);
    tickBuffs(state.playerBuffs, () => {
      if (saveData.player.hp > 0 && saveData.player.hp < getMaxHp()) {
        const amt = Math.max(3, Math.round(getMaxHp() * 0.05));
        saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + amt);
        addHitsplat(state.playerVis.x * TILE_SIZE + 18, state.playerVis.y * TILE_SIZE + 2, `+${amt}`, '#4ade80');
      }
    });
    for (const e of enemies) {
      if (e.armorBreakTicks && e.armorBreakTicks > 0) e.armorBreakTicks--;
    }

    // Build shared Gambit battlefield snapshots
    const playerGearStats = getEquipmentStats();
    const buildAllySnapshots = (): GambitAllySnapshot[] => {
      const list: GambitAllySnapshot[] = [
        {
          uid: 'player',
          name: saveData.playerName,
          isLeader: true,
          hp: saveData.player.hp,
          maxHp: getMaxHp(),
          armor: playerGearStats.arm,
          alive: saveData.player.hp > 0,
          buffs: state.playerBuffs,
          inCombat: Boolean(state.combatTargetUid),
        },
      ];
      state.squadRuntime.forEach((sq, sIdx) => {
        const g = getUnitGearStats(saveData.squad[sIdx]?.equipment);
        list.push({
          uid: sq.uid,
          name: sq.name,
          isLeader: false,
          hp: sq.hp,
          maxHp: sq.maxHp,
          armor: g.arm,
          alive: sq.hp > 0,
          buffs: sq.buffs || createEmptyBuffs(),
          inCombat: Boolean(state.combatTargetUid),
        });
      });
      return list;
    };

    const nearbyFoes: GambitFoeSnapshot[] = [];
    for (const e of enemies) {
      if (!e.alive || !canHurtEnemy(e)) continue;
      const dist = Math.hypot(e.x - saveData.player.x, e.y - saveData.player.y);
      const engaged = e.uid === state.combatTargetUid || Boolean(e.targetUid);
      if (dist <= 9.5 && (engaged || (!zone.safe && dist <= 7.5 && (saveData.playerGambitsEnabled || state.combatTargetUid)))) {
        const def = MONSTERS_DEF[e.typeId];
        nearbyFoes.push({
          uid: e.uid,
          name: e.name,
          level: def.level,
          hp: e.hp,
          maxHp: e.maxHp,
          armor: def.arm,
          style: e.bossStyle || def.style,
          isBoss: Boolean(def.isBoss),
          isMiniBoss: Boolean(def.isMiniBoss),
          targetUid: e.targetUid,
          distance: dist,
          armorBreakTicks: e.armorBreakTicks || 0,
          stolen: Boolean(e.stolen),
          x: e.x,
          y: e.y,
        });
      }
    }

    const applyAllyBuffOrHeal = (
      casterX: number,
      casterY: number,
      casterPwr: number,
      casterBravery: boolean,
      actionId: string,
      targetUid: string,
      zoneScale: number,
    ) => {
      const findAlly = (uid: string) =>
        uid === 'player'
          ? { isPlayer: true as const, x: state.playerVis.x, y: state.playerVis.y, buffs: state.playerBuffs }
          : (() => {
              const s = state.squadRuntime.find((m) => m.uid === uid);
              if (!s) return null;
              if (!s.buffs) s.buffs = createEmptyBuffs();
              return { isPlayer: false as const, sq: s, x: s.visX, y: s.visY, buffs: s.buffs };
            })();

      const mult = casterBravery ? 1.25 : 1.0;
      const healAmt = Math.max(4, Math.round((6 + Math.max(0, casterPwr) * 0.42) * mult * zoneScale));

      if (actionId === 'raise') {
        const t = findAlly(targetUid);
        if (t && !t.isPlayer && t.sq.hp <= 0) {
          t.sq.hp = Math.max(12, Math.round(t.sq.maxHp * 0.55));
          t.sq.downedTimer = 0;
          addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#fde047');
          addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 2, `RAISE +${t.sq.hp}`, '#fde047');
          logChat(`Raise revived ${t.sq.name} (+${t.sq.hp} HP)!`, 'chat-spirit', 'combat');
        }
        return;
      }

      if (actionId === 'curaga') {
        const partyHeal = Math.max(4, Math.round(healAmt * 0.8));
        if (saveData.player.hp > 0) {
          saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + partyHeal);
          addHitsplat(state.playerVis.x * TILE_SIZE + 18, state.playerVis.y * TILE_SIZE + 4, `+${partyHeal}`, '#22c55e');
        }
        for (const s of state.squadRuntime) {
          if (s.hp > 0) {
            s.hp = Math.min(s.maxHp, s.hp + partyHeal);
            addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, s.visX * TILE_SIZE + 18, s.visY * TILE_SIZE + 12, '#22c55e');
            addHitsplat(s.visX * TILE_SIZE + 18, s.visY * TILE_SIZE + 4, `+${partyHeal}`, '#22c55e');
          }
        }
        return;
      }

      const t = findAlly(targetUid);
      if (!t) return;
      if (actionId === 'cure' || actionId === 'self_cure') {
        if (t.isPlayer) {
          saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + healAmt);
        } else {
          t.sq.hp = Math.min(t.sq.maxHp, t.sq.hp + healAmt);
        }
        addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#22c55e');
        addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 4, `+${healAmt}`, '#22c55e');
      } else if (actionId === 'protect' || actionId === 'self_protect') {
        t.buffs.protectTicks = 20;
        addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#38bdf8');
        addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 2, 'PROTECT', '#38bdf8');
      } else if (actionId === 'haste' || actionId === 'self_haste') {
        t.buffs.hasteTicks = 20;
        addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#facc15');
        addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 2, 'HASTE', '#facc15');
      } else if (actionId === 'bravery' || actionId === 'self_bravery') {
        t.buffs.braveryTicks = 20;
        addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#fb923c');
        addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 2, 'BRAVERY', '#fb923c');
      } else if (actionId === 'regen') {
        t.buffs.regenTicks = 21;
        addProjectile(casterX * TILE_SIZE + 18, casterY * TILE_SIZE + 12, t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 12, '#4ade80');
        addHitsplat(t.x * TILE_SIZE + 18, t.y * TILE_SIZE + 2, 'REGEN', '#4ade80');
      }
    };

    const executeSteal = (enemy: EnemyEntity, thiefName: string) => {
      if (enemy.stolen) return;
      enemy.stolen = true;
      const def = MONSTERS_DEF[enemy.typeId];
      const gold = Math.max(8, Math.round(def.level * 4.5 + Math.random() * def.level * 3));
      addItem('coins', gold);
      if (Math.random() < 0.35) addItem('aether_shard', 1);
      addHitsplat(enemy.visX * TILE_SIZE + 18, enemy.visY * TILE_SIZE + 2, `STEAL +${gold} CC`, '#67e8f9');
      logChat(`${thiefName} stole ${gold} Crystal Coins from ${enemy.name}!`, 'chat-rare', 'combat');
    };

    if (state.attackCooldown > 0) state.attackCooldown--;

    // === HERO GAMBITS (Optional FFXII Leader Automation when toggled ON) ===
    let heroActedViaGambit = false;
    if (saveData.playerGambitsEnabled && saveData.player.hp > 0 && state.attackCooldown <= 0) {
      const bestFoodIdx = saveData.inventory.findIndex((s) => s && ITEMS_DEF[s.id]?.cat === 'food' && ITEMS_DEF[s.id]?.heal);
      const spiritIdx = saveData.inventory.findIndex((s) => s && ITEMS_DEF[s.id]?.cat === 'potion' && ITEMS_DEF[s.id]?.spiritRestore);
      const heroDecision = evaluateUnitGambits({
        actorUid: 'player',
        actorIsLeader: true,
        actorHp: saveData.player.hp,
        actorMaxHp: getMaxHp(),
        actorSp: saveData.player.sp,
        actorMaxSp: getMaxSp(),
        actorSpec: saveData.player.spec,
        actorBuffs: state.playerBuffs,
        hasFood: bestFoodIdx >= 0,
        hasSpiritPotion: spiritIdx >= 0,
        leaderTargetUid: state.combatTargetUid,
        allies: buildAllySnapshots(),
        foes: nearbyFoes,
        actionCooldowns: state.playerActionCds,
        gambits: saveData.playerGambits || getDefaultHeroGambits(),
      });
      if (heroDecision) {
        const actDef = GAMBIT_ACTION_MAP[heroDecision.actionId];
        if (heroDecision.actionId === 'eat_food' && bestFoodIdx >= 0) {
          handleInventoryClick(bestFoodIdx);
          state.playerActionCds.eat_food = actDef?.cooldownTicks ?? 2;
          heroActedViaGambit = true;
        } else if (heroDecision.actionId === 'drink_spirit' && spiritIdx >= 0) {
          handleInventoryClick(spiritIdx);
          state.playerActionCds.drink_spirit = actDef?.cooldownTicks ?? 3;
          heroActedViaGambit = true;
        } else if (heroDecision.targetType === 'ally' || heroDecision.targetType === 'self') {
          applyAllyBuffOrHeal(
            state.playerVis.x,
            state.playerVis.y,
            playerGearStats.pwr,
            state.playerBuffs.braveryTicks > 0,
            heroDecision.actionId,
            heroDecision.targetUid,
            1.0,
          );
          if (actDef?.cooldownTicks) state.playerActionCds[actDef.id] = actDef.cooldownTicks;
          state.attackCooldown = Math.max(2, playerGearStats.speed - (state.playerBuffs.hasteTicks > 0 ? 1 : 0));
          heroActedViaGambit = true;
        } else if (heroDecision.targetType === 'foe') {
          const foe = enemies.find((e) => e.uid === heroDecision.targetUid && e.alive);
          if (foe) {
            state.combatTargetUid = foe.uid;
            const dist = Math.hypot(state.playerVis.x - foe.visX, state.playerVis.y - foe.visY);
            if (dist <= playerGearStats.range + 0.8) {
              if (heroDecision.actionId === 'steal') {
                executeSteal(foe, saveData.playerName);
                state.attackCooldown = 3;
              } else if (heroDecision.actionId === 'armor_break') {
                foe.armorBreakTicks = 16;
                addHitsplat(foe.visX * TILE_SIZE + 18, foe.visY * TILE_SIZE + 2, 'ARMOR BREAK', '#f97316');
                playerAttackEnemy(foe, 0.85, false);
              } else if (heroDecision.actionId === 'taunt') {
                foe.targetUid = 'player';
                addHitsplat(foe.visX * TILE_SIZE + 18, foe.visY * TILE_SIZE + 2, 'TAUNT', '#38bdf8');
                playerAttackEnemy(foe, 0.9, false);
              } else if (heroDecision.actionId === 'cleave_aoe') {
                playerAttackEnemy(foe, 0.9, false);
                for (const near of enemies) {
                  if (!near.alive || near.uid === foe.uid || !canHurtEnemy(near)) continue;
                  if (Math.hypot(near.x - foe.x, near.y - foe.y) <= 3.5) {
                    const dmg = Math.max(2, Math.round((4 + playerGearStats.pwr * 0.55) * (0.65 + Math.random() * 0.45)));
                    near.hp = Math.max(0, near.hp - dmg);
                    near.hitFlash = 0.12;
                    near.lastCombatTick = state.tickCount;
                    addHitsplat(near.visX * TILE_SIZE + 18, near.visY * TILE_SIZE + 12, dmg, '#f59e0b');
                    if (near.hp <= 0) handleEnemyKilled(near);
                  }
                }
              } else if (heroDecision.actionId === 'execute') {
                const execMult = foe.hp / Math.max(1, foe.maxHp) <= 0.35 ? 1.85 : 1.05;
                playerAttackEnemy(foe, execMult, false);
              } else if (heroDecision.actionId === 'power_strike') {
                playerAttackEnemy(foe, 1.5, false);
              } else if (heroDecision.actionId === 'hero_special') {
                playerAttackEnemy(foe, 1.0, true);
              } else {
                playerAttackEnemy(foe, 1.0, false);
              }
              if (actDef?.cooldownTicks) state.playerActionCds[actDef.id] = actDef.cooldownTicks;
              heroActedViaGambit = true;
            }
          }
        }
      }
    }

    if (!heroActedViaGambit && state.combatTargetUid) {
      const target = enemies.find((e) => e.uid === state.combatTargetUid && e.alive);
      if (!target) {
        state.combatTargetUid = null;
      } else {
        const stats = playerGearStats;
        const dist = Math.hypot(state.playerVis.x - target.visX, state.playerVis.y - target.visY);
        if (dist > stats.range + 0.6) {
          if (state.path.length === 0 && heldKeys.size === 0) {
            const chase = findPathAStar(
              saveData.player.x,
              saveData.player.y,
              target.x,
              target.y,
              MAP_W,
              MAP_H,
              (x, y) => !isStationOrBlockedTile(x, y),
              600,
            );
            if (chase && chase.length > 0) state.path = chase;
          }
        } else if (state.attackCooldown <= 0) {
          playerAttackEnemy(target);
        }
      }
    }

    // === HERO & 3-TEAMMATE FFXII GAMBIT SQUAD AI ===
    const squadTarget =
      (state.combatTargetUid ? enemies.find((e) => e.uid === state.combatTargetUid && e.alive) : null) ||
      enemies.find(
        (e) =>
          e.alive &&
          e.targetUid &&
          Math.hypot(e.x - saveData.player.x, e.y - saveData.player.y) <= 8.5,
      ) ||
      null;

    // Update mitigation aura from living Bulwark squadmates
    let mitBonus = 0;
    const formOffsets = [
      [-1.55, 0.95],
      [1.55, 0.95],
      [0.0, 2.0],
      [-2.35, 1.95],
      [2.35, 1.95],
    ];

    state.squadRuntime.forEach((sq, idx) => {
      if (!sq.buffs) sq.buffs = createEmptyBuffs();
      if (!sq.actionCds) sq.actionCds = {};
      tickCds(sq.actionCds);
      tickBuffs(sq.buffs, () => {
        if (sq.hp > 0 && sq.hp < sq.maxHp) {
          const amt = Math.max(3, Math.round(sq.maxHp * 0.05));
          sq.hp = Math.min(sq.maxHp, sq.hp + amt);
          addHitsplat(sq.visX * TILE_SIZE + 18, sq.visY * TILE_SIZE + 2, `+${amt}`, '#4ade80');
        }
      });

      if (sq.hp <= 0) {
        sq.downedTimer = (sq.downedTimer ?? 22) - 1;
        if (sq.downedTimer <= 0) {
          sq.hp = Math.max(10, Math.round(sq.maxHp * 0.4));
          sq.downedTimer = 0;
          addHitsplat(sq.visX * TILE_SIZE + 18, sq.visY * TILE_SIZE + 2, sq.hp, '#22c55e');
        }
      } else if (zone.safe && sq.hp < sq.maxHp) {
        sq.hp = Math.min(sq.maxHp, sq.hp + 6);
      }

      if (sq.hp > 0 && sq.cls === 'bulwark') {
        mitBonus = Math.max(mitBonus, 0.10);
      }

      const sqSave = saveData.squad.find((u) => u.id === sq.uid) || saveData.squad[idx];
      sq.hp = inquisitionRegenHp(sq.hp, sq.maxHp, state.tickCount, sqSave?.equipment.boots);
      const gambitsOn = sqSave?.gambitsEnabled !== false;
      const inActiveFight = Boolean(squadTarget) || nearbyFoes.some((f) => f.targetUid !== null);

      if (sq.hp > 0 && inActiveFight) {
        const isMeleeRole = sq.cls === 'vanguard' || sq.cls === 'bulwark';
        const flankSlots = [
          [-1.1, 0.4],
          [1.1, 0.4],
          [0, -1.1],
          [-1.2, -0.9],
          [1.2, -0.9],
        ];
        const standSlots = [
          [-2.0, 1.4],
          [2.0, 1.4],
          [0, 2.3],
          [-2.6, 2.2],
          [2.6, 2.2],
        ];
        const off = isMeleeRole ? flankSlots[idx] || [0, -1.1] : standSlots[idx] || [0, 2.2];
        const anchorX = isMeleeRole && squadTarget ? squadTarget.visX : saveData.player.x;
        const anchorY = isMeleeRole && squadTarget ? squadTarget.visY : saveData.player.y;
        const tx = Math.max(1, Math.min(MAP_W - 2, anchorX + off[0]));
        const ty = Math.max(1, Math.min(MAP_H - 2, anchorY + off[1]));
        if (!isStationOrBlockedTile(Math.round(tx), Math.round(ty))) {
          sq.x = tx;
          sq.y = ty;
        }

        if (sq.cd > 0) {
          sq.cd--;
          return;
        }
        if (!gambitsOn) return;

        const gear = getUnitGearStats(sqSave?.equipment, sqSave?.equipmentCrafted);
        const zoneScale = zone.multi ? 1.0 : 0.52;
        const decision = evaluateUnitGambits({
          actorUid: sq.uid,
          actorIsLeader: false,
          actorHp: sq.hp,
          actorMaxHp: sq.maxHp,
          actorBuffs: sq.buffs,
          leaderTargetUid: state.combatTargetUid || (squadTarget ? squadTarget.uid : null),
          allies: buildAllySnapshots(),
          foes: nearbyFoes,
          actionCooldowns: sq.actionCds,
          gambits: sqSave?.gambits && sqSave.gambits.length > 0 ? sqSave.gambits : getDefaultClassGambits(sq.cls),
        });

        if (!decision) return;
        const actDef = GAMBIT_ACTION_MAP[decision.actionId];
        sq.lastGambitLabel = decision.label;
        sq.atkAnim = 0.34;
        const hasteCut = sq.buffs.hasteTicks > 0 ? 1 : 0;
        sq.cd = Math.max(2, (gear.speed || 3) - hasteCut);
        if (actDef?.cooldownTicks) sq.actionCds[actDef.id] = actDef.cooldownTicks;

        if (decision.targetType === 'ally' || decision.targetType === 'self') {
          applyAllyBuffOrHeal(
            sq.visX,
            sq.visY,
            gear.pwr,
            sq.buffs.braveryTicks > 0,
            decision.actionId,
            decision.targetUid,
            zone.multi ? 1.0 : 0.72,
          );
          if (decision.actionId === 'cure' && state.tickCount % 6 === 0) {
            saveData.player.sp = Math.min(getMaxSp(), saveData.player.sp + 2);
          }
          return;
        }

        // Foe Gambit Execution (100% gear-only scaling!)
        const foe = enemies.find((e) => e.uid === decision.targetUid && e.alive);
        if (!foe || !canHurtEnemy(foe)) return;
        const defDef = MONSTERS_DEF[foe.typeId];
        const enemyStyle = foe.bossStyle || defDef.style;
        const clsStyle: CombatStyle =
          gear.style || (sq.cls === 'marksman' ? 'ranged' : sq.cls === 'arcanist' ? 'sorcery' : 'melee');
        const tri = getTriangleMultiplier(clsStyle, enemyStyle);
        const effEnemyArm = (foe.armorBreakTicks && foe.armorBreakTicks > 0) ? defDef.arm * 0.7 : defDef.arm;
        const braveryMult = sq.buffs.braveryTicks > 0 ? 1.25 : 1.0;

        const projColor =
          clsStyle === 'ranged' ? '#84cc16' : clsStyle === 'sorcery' ? '#38bdf8' : null;
        if (projColor) {
          addProjectile(sq.visX * TILE_SIZE + 18, sq.visY * TILE_SIZE + 12, foe.visX * TILE_SIZE + 18, foe.visY * TILE_SIZE + 12, projColor);
        }

        if (decision.actionId === 'steal') {
          executeSteal(foe, sq.name);
          return;
        }

        let skillMult = 1.0;
        if (decision.actionId === 'taunt') {
          foe.targetUid = sq.uid;
          skillMult = 0.72;
          addHitsplat(foe.visX * TILE_SIZE + 18, foe.visY * TILE_SIZE + 2, 'TAUNT', '#38bdf8');
        } else if (decision.actionId === 'armor_break') {
          foe.armorBreakTicks = 16;
          skillMult = 0.85;
          addHitsplat(foe.visX * TILE_SIZE + 18, foe.visY * TILE_SIZE + 2, 'EXPOSE', '#f97316');
        } else if (decision.actionId === 'power_strike') {
          skillMult = 1.55;
        } else if (decision.actionId === 'execute') {
          skillMult = foe.hp / Math.max(1, foe.maxHp) <= 0.35 ? 1.9 : 1.0;
        } else if (decision.actionId === 'cleave_aoe') {
          skillMult = 0.85;
        }

        const sqRace = getRaceBonuses(sq.appearance?.race);
        const sqStyleMult =
          clsStyle === 'melee' ? sqRace.meleeMult : clsStyle === 'ranged' ? sqRace.rangedMult : sqRace.sorceryMult;
        const hitChance = Math.min(0.95, Math.max(0.36, 0.60 + (gear.acc + sqRace.accBonus - effEnemyArm * 0.65) * 0.011));
        const landsHit = Math.random() <= hitChance;
        const maxRaw = (4.0 + Math.max(0, gear.pwr) * 0.68) * tri * braveryMult * sqStyleMult * gear.craftedDmgMult * skillMult * zoneScale;
        const dmg = landsHit ? Math.max(1, Math.round(1 + Math.random() * maxRaw)) : 0;

        if (dmg > 0) {
          foe.hp = Math.max(0, foe.hp - dmg);
          foe.hitFlash = 0.12;
          foe.lastCombatTick = state.tickCount;
          if (sqRace.lifestealPct > 0 && sq.hp > 0 && sq.hp < sq.maxHp) {
            const healAmt = Math.max(1, Math.round(dmg * sqRace.lifestealPct));
            sq.hp = Math.min(sq.maxHp, sq.hp + healAmt);
            addHitsplat(sq.visX * TILE_SIZE + 18, sq.visY * TILE_SIZE + 2, `+${healAmt}`, '#fb7185');
          }
          addHitsplat(
            foe.visX * TILE_SIZE + 18 + (idx - 1) * 8,
            foe.visY * TILE_SIZE + 14,
            dmg,
            SQUAD_CLASSES[sq.cls]?.color || '#facc15',
          );
          const assistXp = computeCombatHitXp({
            dmg,
            source: 'companion',
            playerCombatLevel: getCombatLevel(),
            mobLevel: defDef.level,
          });
          const xpSkill = clsStyle === 'ranged' ? 'ranged' : clsStyle === 'sorcery' ? 'sorcery' : sq.cls === 'bulwark' ? 'defence' : 'melee';
          addSkillXp(
            xpSkill,
            assistXp.primaryXp,
            assistXp.diminished ? { note: `(${Math.round(assistXp.multiplier * 100)}% Low Lv)`, color: '#94a3b8' } : undefined,
          );

          if (decision.actionId === 'cleave_aoe' || (sq.cls === 'arcanist' && zone.multi)) {
            const splashDmg = Math.max(1, Math.round(dmg * (decision.actionId === 'cleave_aoe' ? 0.85 : 0.35)));
            let extraHits = 0;
            for (const near of enemies) {
              if (!near.alive || near.uid === foe.uid || !canHurtEnemy(near)) continue;
              if (Math.hypot(near.x - foe.x, near.y - foe.y) <= 3.6 && extraHits < 3) {
                extraHits++;
                near.hp = Math.max(0, near.hp - splashDmg);
                near.hitFlash = 0.1;
                near.lastCombatTick = state.tickCount;
                addHitsplat(near.visX * TILE_SIZE + 18, near.visY * TILE_SIZE + 14, splashDmg, '#38bdf8');
                if (near.hp <= 0) handleEnemyKilled(near);
              }
            }
          }
          if (foe.hp <= 0) handleEnemyKilled(foe);
        }
      } else {
        // Out-of-combat maintenance gambits (healing / raising injured allies even right after combat ends!)
        if (sq.hp > 0 && gambitsOn && sq.cd <= 0) {
          const anyHurtOrKo =
            saveData.player.hp < getMaxHp() ||
            state.squadRuntime.some((m) => m.hp < m.maxHp);
          if (anyHurtOrKo) {
            const oocDecision = evaluateUnitGambits({
              actorUid: sq.uid,
              actorIsLeader: false,
              actorHp: sq.hp,
              actorMaxHp: sq.maxHp,
              actorBuffs: sq.buffs,
              leaderTargetUid: null,
              allies: buildAllySnapshots(),
              foes: [],
              actionCooldowns: sq.actionCds,
              gambits: sqSave?.gambits && sqSave.gambits.length > 0 ? sqSave.gambits : getDefaultClassGambits(sq.cls),
            });
            if (oocDecision && (oocDecision.actionId === 'raise' || oocDecision.actionId === 'cure' || oocDecision.actionId === 'curaga' || oocDecision.actionId === 'self_cure')) {
              const gear = getUnitGearStats(sqSave?.equipment, sqSave?.equipmentCrafted);
              applyAllyBuffOrHeal(sq.visX, sq.visY, gear.pwr, sq.buffs.braveryTicks > 0, oocDecision.actionId, oocDecision.targetUid, 0.85);
              sq.cd = 4;
              const actDef = GAMBIT_ACTION_MAP[oocDecision.actionId];
              if (actDef?.cooldownTicks) sq.actionCds[actDef.id] = actDef.cooldownTicks;
            }
          }
        } else if (sq.cd > 0) {
          sq.cd--;
        }

        // Stay cleanly in trailing formation around the Hero
        const fOff = formOffsets[idx] || [0, 1.5];
        const fx = Math.max(1, Math.min(MAP_W - 2, state.playerVis.x + fOff[0]));
        const fy = Math.max(1, Math.min(MAP_H - 2, state.playerVis.y + fOff[1]));
        if (!isStationOrBlockedTile(Math.round(fx), Math.round(fy))) {
          sq.x = fx;
          sq.y = fy;
        } else {
          sq.x = state.playerVis.x;
          sq.y = state.playerVis.y;
        }
      }
    });
    state.squadMitigationBonus = mitBonus;

    if (activePet && state.combatTargetUid && state.tickCount % 4 === 0) {
      const t = enemies.find((e) => e.uid === state.combatTargetUid && e.alive);
      if (t && canHurtEnemy(t)) {
        const pDef = PETS_DEF[activePet.id];
        const starMul = 1 + (activePet.stars - 1) * 0.2;
        const rarityBoost = 1 + pDef.damageBoost;
        const rawDmg = Math.floor((pDef.basePwr + activePet.level * 0.4) * starMul * rarityBoost * (0.5 + Math.random() * 0.6));
        const dmg = capPetDamageToPartyShare(rawDmg);
        t.hp = Math.max(0, t.hp - dmg);
        t.lastCombatTick = state.tickCount;
        addHitsplat(t.visX * TILE_SIZE + 22, t.visY * TILE_SIZE + 20, dmg, '#a855f7');
        addPetXp(activePet, 5);
        if (t.hp <= 0) handleEnemyKilled(t);
      }
    }

    for (let i = state.lavaHazards.length - 1; i >= 0; i--) {
      const h = state.lavaHazards[i];
      h.timer--;
      if (h.timer <= 0) {
        AudioFX.hazard();
        const isVoid = h.kind === 'void';
        for (let k = 0; k < 10; k++) {
          spawnParticle(
            h.x * TILE_SIZE + 18,
            h.y * TILE_SIZE + 18,
            (Math.random() - 0.5) * 90,
            (Math.random() - 0.5) * 90,
            isVoid ? '#a855f7' : '#f97316',
            4,
            0.45,
          );
        }
        if (Math.abs(saveData.player.x - h.x) <= 1 && Math.abs(saveData.player.y - h.y) <= 1) {
          const baseHit = isVoid ? 20 : 14;
          damagePlayer(baseHit + Math.floor(Math.random() * 10), 'sorcery', isVoid ? 'Rift Implosion' : 'Lava Eruption');
          logChat(
            isVoid
              ? 'Astral Rift Implosion struck you! Move off glowing violet tiles!'
              : 'Lava Eruption scorched you! Move off glowing orange tiles!',
            'chat-combat',
            'combat',
          );
        }
        state.lavaHazards.splice(i, 1);
      }
    }

    for (const e of enemies) {
      const def = MONSTERS_DEF[e.typeId];
      if (!e.alive) {
        if (def.isMinion || e.thugGroup !== undefined) continue;
        e.respawnTimer--;
        if (e.respawnTimer <= 0) {
          e.alive = true;
          e.hp = def.hp;
          e.x = e.homeX;
          e.y = e.homeY;
          e.bossAttacks = 0;
          e.bossStyle = def.style;
          e.summonedImps = false;
          e.hazardPhase66 = false;
          e.hazardPhase33 = false;
          e.lastCombatTick = undefined;
        }
        continue;
      }

      const distToPlayer = Math.max(Math.abs(e.x - saveData.player.x), Math.abs(e.y - saveData.player.y));
      if (!e.targetUid && def.aggressive && !zone.safe && distToPlayer <= 5) {
        const eZone = getZoneAt(e.x, e.y);
        if (eZone.multi || !state.combatTargetUid) {
          e.targetUid = 'player';
          e.lastCombatTick = state.tickCount;
          if (saveData.player.autoRetaliate && !state.combatTargetUid) state.combatTargetUid = e.uid;
        }
      }
      if (Math.abs(e.x - e.homeX) > 10 || Math.abs(e.y - e.homeY) > 10) {
        e.targetUid = null;
      }

      if (e.typeId === 'crimson_sovereign') {
        const hpPct = e.hp / e.maxHp;
        if (!zone.safe && hpPct <= 0.66 && !e.hazardPhase66) {
          e.hazardPhase66 = true;
          state.lavaHazards.push({ x: saveData.player.x, y: saveData.player.y, timer: 3, kind: 'lava' });
          logChat('Crimson Sovereign erupts the ground! Step away from the Lava Hazard!', 'chat-rare', 'combat');
        }
        if (!zone.safe && hpPct <= 0.33 && !e.hazardPhase33) {
          e.hazardPhase33 = true;
          state.lavaHazards.push({ x: saveData.player.x, y: saveData.player.y, timer: 3, kind: 'lava' });
          logChat('Crimson Sovereign calls molten fury beneath your feet!', 'chat-rare', 'combat');
        }
        if (hpPct <= 0.5 && !e.summonedImps) {
          e.summonedImps = true;
          enemies.push(createEnemyInstance('cinder_imp', Math.max(4, e.x - 2), Math.min(MAP_H - 5, e.y + 1)));
          enemies.push(createEnemyInstance('cinder_imp', Math.min(MAP_W - 5, e.x + 2), Math.min(MAP_H - 5, e.y + 1)));
          logChat('Crimson Sovereign summons Cinder Imps to heal it!', 'chat-rare', 'combat');
        }
        const liveImps = enemies.filter((m) => m.alive && m.typeId === 'cinder_imp');
        if (liveImps.length > 0 && state.tickCount % 3 === 0) {
          e.hp = Math.min(e.maxHp, e.hp + liveImps.length * 4);
        }
      } else if (e.typeId === 'astral_rift_guardian') {
        const hpPct = e.hp / e.maxHp;
        if (!zone.safe && hpPct <= 0.66 && !e.hazardPhase66) {
          e.hazardPhase66 = true;
          state.lavaHazards.push({ x: saveData.player.x, y: saveData.player.y, timer: 3, kind: 'void' });
          logChat('Astral Rift Guardian tears space! Dodge the Violet Rift Hazard!', 'chat-rare', 'combat');
        }
        if (!zone.safe && hpPct <= 0.33 && !e.hazardPhase33) {
          e.hazardPhase33 = true;
          state.lavaHazards.push({ x: saveData.player.x, y: saveData.player.y, timer: 3, kind: 'void' });
          logChat('Astral Rift Guardian unleashes a Void Singularity!', 'chat-rare', 'combat');
        }
      }

      if (e.targetUid) {
        const targetedGuard = e.targetUid.startsWith('guard_')
          ? cityGuards.find((g) => g.uid === e.targetUid) || null
          : null;
        if (targetedGuard) {
          const distToGuard = Math.max(Math.abs(e.x - targetedGuard.x), Math.abs(e.y - targetedGuard.y));
          if (distToGuard > 12) {
            e.targetUid = null;
          } else if (distToGuard > 1) {
            moveActorOneStep(e, targetedGuard.x, targetedGuard.y);
          } else if (e.attackCooldown > 0) {
            e.attackCooldown--;
          } else {
            // Mobs can never harm or slay City Guards (always 0 damage, guard stays full HP)
            e.attackCooldown = 4;
            e.atkAnim = 0.36;
            e.lastCombatTick = state.tickCount;
            const dmgToGuard = computeDamageToGuard();
            targetedGuard.hp = targetedGuard.maxHp;
            if (Math.hypot(targetedGuard.x - saveData.player.x, targetedGuard.y - saveData.player.y) <= 22) {
              addHitsplat(targetedGuard.visX * TILE_SIZE + 18, targetedGuard.visY * TILE_SIZE + 4, dmgToGuard, '#64748b');
            }
          }
          continue;
        }
        const targetedSq =
          e.targetUid !== 'player'
            ? state.squadRuntime.find((s) => s.uid === e.targetUid && s.hp > 0) || null
            : null;
        if (e.targetUid !== 'player' && !targetedSq) e.targetUid = 'player';
        const atkTargetX = targetedSq ? Math.round(targetedSq.x) : saveData.player.x;
        const atkTargetY = targetedSq ? Math.round(targetedSq.y) : saveData.player.y;
        const distToTarget = Math.max(Math.abs(e.x - atkTargetX), Math.abs(e.y - atkTargetY));
        const combatStalled = e.lastCombatTick !== undefined && state.tickCount - e.lastCombatTick >= 24;
        const blockedByBossSanctuary = !def.isBoss && !def.isMiniBoss && Boolean(isInsideBossSanctuary(atkTargetX, atkTargetY));
        if (zone.safe || distToTarget > 12 || combatStalled || blockedByBossSanctuary) {
          e.targetUid = null;
        } else {
        const atkRange = (e.bossStyle || def.style) === 'melee' ? 1 : 5;
        if (distToTarget > atkRange) {
          moveActorOneStep(e, atkTargetX, atkTargetY);
        } else if (e.attackCooldown > 0) {
          e.attackCooldown--;
        } else {
          e.attackCooldown = def.isBoss || def.isMiniBoss ? 3 : 4;
          e.atkAnim = 0.36;
          e.lastCombatTick = state.tickCount;
          e.bossAttacks = (e.bossAttacks || 0) + 1;
          const style = e.bossStyle || def.style;
          if (style !== 'melee') {
            addProjectile(
              e.visX * TILE_SIZE + 18,
              e.visY * TILE_SIZE + 18,
              atkTargetX * TILE_SIZE + 18,
              atkTargetY * TILE_SIZE + 18,
              style === 'sorcery' ? '#a855f7' : '#fb923c',
            );
          }
          const hasWard =
            (style === 'melee' && state.activeWards.steel) ||
            (style === 'ranged' && state.activeWards.arrows) ||
            (style === 'sorcery' && state.activeWards.wards);
          const playerStats = getEquipmentStats();
          if (targetedSq) {
            const sqSaveObj = saveData.squad.find((u) => u.id === targetedSq.uid);
            const gear = getUnitGearStats(sqSaveObj?.equipment, sqSaveObj?.equipmentCrafted);
            const res = computeEnemyIncomingDamage({
              enemyLevel: def.level,
              enemyAcc: def.acc,
              enemyMaxHit: def.maxHit,
              isMiniBoss: def.isMiniBoss,
              isBoss: def.isBoss,
              isMinion: def.isMinion,
              targetArmor: gear.arm,
              targetArmorTier: getArmorTier(sqSaveObj?.equipment),
              hasProtectionWard: hasWard,
              hasProtectBuff: Boolean(targetedSq.buffs && targetedSq.buffs.protectTicks > 0),
              bulwarkBonus: targetedSq.cls === 'bulwark' && gear.arm >= 15 ? 0.10 : 0,
              craftedResistBonus: gear.craftedResistBonus,
            });
            targetedSq.hp = Math.max(0, targetedSq.hp - res.dmg);
            addHitsplat(targetedSq.visX * TILE_SIZE + 18, targetedSq.visY * TILE_SIZE + 6, res.dmg, '#dc2626');
            if (targetedSq.hp <= 0) {
              targetedSq.downedTimer = 22;
              e.targetUid = 'player';
              logChat(`${targetedSq.name} collapsed from heavy blows!`, 'chat-combat', 'combat');
            }
          } else {
            const res = computeEnemyIncomingDamage({
              enemyLevel: def.level,
              enemyAcc: def.acc,
              enemyMaxHit: def.maxHit,
              isMiniBoss: def.isMiniBoss,
              isBoss: def.isBoss,
              isMinion: def.isMinion,
              targetArmor: playerStats.arm,
              targetArmorTier: playerStats.armorTier,
              hasProtectionWard: hasWard,
              hasProtectBuff: state.playerBuffs.protectTicks > 0,
              bulwarkBonus: state.squadMitigationBonus,
              craftedResistBonus: playerStats.craftedResistBonus,
            });
            damagePlayer(res.dmg, style, def.name, true);
          }

          // Mini-Boss & Boss Shockwave Cleave hits everyone nearby every 2nd attack so unarmored allies cannot hide
          if ((def.isMiniBoss || def.isBoss) && e.bossAttacks % 2 === 0 && saveData.player.hp > 0) {
            if (targetedSq) {
              const pCleave = computeEnemyIncomingDamage({
                enemyLevel: def.level,
                enemyAcc: def.acc,
                enemyMaxHit: def.maxHit,
                isMiniBoss: def.isMiniBoss,
                isBoss: def.isBoss,
                isMinion: def.isMinion,
                targetArmor: playerStats.arm,
                targetArmorTier: playerStats.armorTier,
                hasProtectionWard: hasWard,
                hasProtectBuff: state.playerBuffs.protectTicks > 0,
                bulwarkBonus: state.squadMitigationBonus,
                craftedResistBonus: playerStats.craftedResistBonus,
                damageScale: 0.58,
              });
              if (pCleave.hit) damagePlayer(pCleave.dmg, style, def.name, true);
            }
            state.squadRuntime.forEach((sq) => {
              if (sq.hp <= 0 || sq === targetedSq) return;
              const sqSaveObj = saveData.squad.find((u) => u.id === sq.uid);
              const gear = getUnitGearStats(sqSaveObj?.equipment, sqSaveObj?.equipmentCrafted);
              const sCleave = computeEnemyIncomingDamage({
                enemyLevel: def.level,
                enemyAcc: def.acc,
                enemyMaxHit: def.maxHit,
                isMiniBoss: def.isMiniBoss,
                isBoss: def.isBoss,
                isMinion: def.isMinion,
                targetArmor: gear.arm,
                targetArmorTier: getArmorTier(sqSaveObj?.equipment),
                hasProtectionWard: hasWard,
                hasProtectBuff: Boolean(sq.buffs && sq.buffs.protectTicks > 0),
                craftedResistBonus: gear.craftedResistBonus,
                damageScale: 0.58,
              });
              if (sCleave.hit) {
                sq.hp = Math.max(0, sq.hp - sCleave.dmg);
                addHitsplat(sq.visX * TILE_SIZE + 18, sq.visY * TILE_SIZE + 6, sCleave.dmg, '#f97316');
                if (sq.hp <= 0) {
                  sq.downedTimer = 22;
                  logChat(`${sq.name} fell to ${def.name}'s cleave!`, 'chat-combat', 'combat');
                }
              }
            });
          }

          if (saveData.player.autoRetaliate && !state.combatTargetUid && saveData.player.hp > 0) {
            state.combatTargetUid = e.uid;
          }
          if (def.isBoss && e.bossAttacks % 4 === 0) {
            const cycle: CombatStyle[] = ['melee', 'ranged', 'sorcery'];
            e.bossStyle = cycle[(cycle.indexOf(e.bossStyle) + 1) % 3];
            logChat(
              `${def.name} shifts stance to ${e.bossStyle.toUpperCase()}! Switch Warding Aura!`,
              'chat-rare',
              'combat',
            );
          }
        }
        }
      }
      if (!e.targetUid) {
        const ticksSinceCombat = e.lastCombatTick !== undefined ? Math.max(0, state.tickCount - e.lastCombatTick) : 999;
        if ((e.x !== e.homeX || e.y !== e.homeY) && ticksSinceCombat >= 8) {
          moveActorOneStep(e, e.homeX, e.homeY);
        } else if (Math.random() < 0.12) {
          const nx = e.homeX + Math.floor(Math.random() * 3) - 1;
          const ny = e.homeY + Math.floor(Math.random() * 3) - 1;
          const entersSanctuary = !def.isBoss && !def.isMiniBoss && Boolean(isInsideBossSanctuary(nx, ny));
          if (!isStationOrBlockedTile(nx, ny) && !entersSanctuary) {
            e.x = nx;
            e.y = ny;
          }
        }
        if (e.hp < e.maxHp) {
          const regen = computeEnemyOutOfCombatRegen({
            hp: e.hp,
            maxHp: e.maxHp,
            alive: e.alive,
            inCombat: false,
            ticksSinceCombat,
          });
          if (regen.healed > 0) {
            e.hp = regen.nextHp;
            if (Math.hypot(e.x - saveData.player.x, e.y - saveData.player.y) <= 18) {
              addHitsplat(e.visX * TILE_SIZE + 18, e.visY * TILE_SIZE + 4, regen.healed, '#22c55e');
            }
            if (regen.reachedFull) {
              e.lastCombatTick = undefined;
              e.bossAttacks = 0;
              e.bossStyle = def.style;
              e.summonedImps = false;
              e.hazardPhase66 = false;
              e.hazardPhase33 = false;
              if (e.typeId === 'crimson_sovereign') {
                for (const m of enemies) {
                  if (m.typeId === 'cinder_imp') m.alive = false;
                }
              }
            }
          }
        }
      }
    }

    // === CITY & OUTPOST AREA GUARDS (Lv.10+, Immortal, Intercept Intruding Mobs) ===
    const guardTargets = enemies.filter((enemy) => canHurtEnemy(enemy, 'guard'));
    for (const gd of cityGuards) {
      // Guards cannot be slayed by mobs — always stay at full vitality
      gd.hp = gd.maxHp;
      const target = selectGuardTarget(gd, guardTargets, isInSafeTown);
      if (target) {
        gd.targetEnemyUid = target.uid;
        const dist = Math.max(Math.abs(gd.x - target.x), Math.abs(gd.y - target.y));
        if (dist > 1) {
          moveActorOneStep(gd, target.x, target.y);
        } else if (gd.attackCooldown > 0) {
          gd.attackCooldown--;
        } else {
          const def = MONSTERS_DEF[target.typeId];
          gd.attackCooldown = 2;
          gd.atkAnim = 0.36;
          const dmg = computeGuardStrikeDamage(gd.level, gd.maxHit, def ? def.arm : 10);
          target.hp = Math.max(0, target.hp - dmg);
          target.hitFlash = 0.16;
          target.lastCombatTick = state.tickCount;
          if (!target.targetUid || target.targetUid === 'player') {
            target.targetUid = gd.uid;
          }
          const nearPlayer = Math.hypot(gd.x - saveData.player.x, gd.y - saveData.player.y) <= 24;
          if (nearPlayer) {
            addHitsplat(target.visX * TILE_SIZE + 18, target.visY * TILE_SIZE + 6, dmg, '#38bdf8');
            for (let p = 0; p < 6; p++) {
              spawnParticle(
                target.visX * TILE_SIZE + 18,
                target.visY * TILE_SIZE + 16,
                (Math.random() - 0.5) * 90,
                (Math.random() - 0.5) * 90,
                '#bae6fd',
                3.2,
                0.35,
              );
            }
          }
          if (target.hp <= 0) {
            target.alive = false;
            target.koTimer = 0.35;
            target.respawnTimer = def ? def.respawnTicks : 40;
            target.targetUid = null;
            gd.targetEnemyUid = null;
            if (state.combatTargetUid === target.uid) state.combatTargetUid = null;
            if (nearPlayer) {
              for (let p = 0; p < 12; p++) {
                spawnParticle(
                  target.visX * TILE_SIZE + 18,
                  target.visY * TILE_SIZE + 16,
                  (Math.random() - 0.5) * 120,
                  (Math.random() - 0.5) * 120,
                  '#facc15',
                  3.8,
                  0.45,
                );
              }
              logChat(`Lv.${gd.level} ${gd.name} cut down an intruding ${target.name} at the gates!`, 'chat-combat', 'combat');
            }
          }
        }
      } else {
        gd.targetEnemyUid = null;
        if (gd.attackCooldown > 0) gd.attackCooldown--;
        if (gd.x !== gd.homeX || gd.y !== gd.homeY) {
          moveActorOneStep(gd, gd.homeX, gd.homeY);
        }
      }
    }

    // === LIVING WORLD TOWNFOLK NPCs (Strolling Patrols + Ambient Speech Bubbles) ===
    for (const npc of townNpcs) {
      const talking = state.openModal === 'npc' && state.activeNpcId === npc.uid;
      if (npc.barkTimer > 0) {
        npc.barkTimer--;
        if (npc.barkTimer <= 0) npc.activeBark = null;
      } else if (npc.barks.length > 0) {
        npc.nextBarkIn--;
        if (npc.nextBarkIn <= 0) {
          const nearPlayer = Math.hypot(npc.x - saveData.player.x, npc.y - saveData.player.y) <= 26;
          if (nearPlayer && !talking) {
            const weatherBarks: Partial<Record<WeatherKind, string[]>> = {
              rain: ['Better pull up my hood in this rain!', 'The cobbles are slick with rainwater!'],
              storm: ['Listen to that thunder rolling in!', 'Wild storm brewing over Aetherglen!'],
              snow: ['Crisp snowfall drifting over the square!', 'Bundle up—the snow is coming down!'],
              mist: ['Thick mist rolling off the meadows...', 'Can barely see the gatehouse through this fog!'],
              sunny: ['What a glorious sunlit day in Aetherglen!', 'Warm breeze and clear skies today!'],
            };
            const wPool = weatherBarks[weatherState.current];
            if (wPool && Math.random() < 0.28) {
              npc.activeBark = wPool[Math.floor(Math.random() * wPool.length)];
            } else {
              npc.activeBark = npc.barks[Math.floor(Math.random() * npc.barks.length)];
            }
            npc.barkTimer = 8;
          }
          npc.nextBarkIn = 14 + Math.floor(Math.random() * 18);
        }
      }
      if (!talking && npc.patrolRadius > 0 && state.tickCount % 3 === 0) {
        if (npc.moveCooldown > 0) {
          npc.moveCooldown--;
        } else {
          npc.moveCooldown = 2 + Math.floor(Math.random() * 4);
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [0, 0],
          ];
          const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
          const nx = npc.x + dx;
          const ny = npc.y + dy;
          if (
            Math.hypot(nx - npc.homeX, ny - npc.homeY) <= npc.patrolRadius &&
            !isStationOrBlockedTile(nx, ny)
          ) {
            npc.x = nx;
            npc.y = ny;
          }
        }
      }
    }

    for (let i = state.groundLoot.length - 1; i >= 0; i--) {
      state.groundLoot[i].ttl--;
      if (state.groundLoot[i].ttl <= 0) state.groundLoot.splice(i, 1);
    }

    if (state.settings.autoSave) {
      state.autoSaveCounter++;
      if (state.autoSaveCounter >= 50) {
        state.autoSaveCounter = 0;
        saveToStorage(true);
      }
    }

    renderHUD();
  }

  // === WORLD RENDER (WEBGL2 + CRISP VECTOR OVERLAY) ===
  function renderWorld(dt: number) {
    const hitPaused = state.hitstop > 0;
    if (hitPaused) state.hitstop = Math.max(0, state.hitstop - dt);
    const simDt = hitPaused ? 0 : dt;
    const lerpT = hitPaused ? 0 : 1 - Math.exp(-14 * dt);

    // Step dynamic weather smoothly in real-time when playing
    if (state.mode === 'playing' && simDt > 0) {
      tickLevelUpBanner(dt);
      const zNow = getZoneAt(saveData.player.x, saveData.player.y);
      if (state.lastSafeZone !== zNow.safe) {
        state.lastSafeZone = zNow.safe;
        AudioFX.setHubAmbiance(zNow.safe);
      }
      const tNow = getTile(Math.round(saveData.player.x), Math.round(saveData.player.y));
      const biome = getWeatherBiomeForTile(tNow, zNow.name);
      const stepped = stepWeatherState(weatherState, biome, simDt, Math.random, weatherLocked);
      weatherState = stepped.state;
      if (stepped.changedTo) {
        const wDef = WEATHER_DEFS[stepped.changedTo];
        logChat(`${wDef.icon} ${wDef.announcement}`, 'chat-info', 'general');
        renderHUD();
      }
    }

    if (state.playerExprTimer > 0) {
      state.playerExprTimer = Math.max(0, state.playerExprTimer - dt);
      if (state.playerExprTimer <= 0) {
        state.playerExpr = saveData.playerAppearance.expression || 'neutral';
      }
    } else {
      state.playerExpr = saveData.playerAppearance.expression || 'neutral';
    }
    if (state.mode === 'playing' && simDt > 0 && state.playerSpeech) {
      state.playerSpeech.timeLeft -= simDt;
      if (state.playerSpeech.timeLeft <= 0) state.playerSpeech = null;
    }

    // === 100% SMOOTH 60FPS SUB-TILE MOVEMENT (WASD + CLICK-PATH) ===
    let playerMoving = false;
    if (state.mode === 'playing' && simDt > 0) {
      let kx = 0;
      let ky = 0;
      if (heldKeys.has('w') || heldKeys.has('arrowup')) ky -= 1;
      if (heldKeys.has('s') || heldKeys.has('arrowdown')) ky += 1;
      if (heldKeys.has('a') || heldKeys.has('arrowleft')) kx -= 1;
      if (heldKeys.has('d') || heldKeys.has('arrowright')) kx += 1;

      const isRun = saveData.player.runEnabled && saveData.player.runEnergy > 0;
      const moveSpeed = isRun ? 9.0 : 5.6; // brisk traversal across the 512x512 realm

      if (kx !== 0 || ky !== 0) {
        state.path = [];
        state.pendingAction = null;
        state.dummyCombatTarget = null;
        if (state.autoCraft) state.autoCraft = null;
        if (state.gatherTask) state.gatherTask = null;
        if (state.bagSkillTask) state.bagSkillTask = null;
        const step = resolveSmoothStep(
          state.playerVis.x,
          state.playerVis.y,
          kx,
          ky,
          simDt,
          moveSpeed,
          isPlayerBlockedTile,
          MAP_W,
          MAP_H,
        );
        state.playerVis.x = step.x;
        state.playerVis.y = step.y;
        playerMoving = step.moved;
      } else if (state.path.length > 0) {
        let budget = moveSpeed * simDt;
        while (budget > 0.0001 && state.path.length > 0) {
          const wp = state.path[0];
          const dx = wp.x - state.playerVis.x;
          const dy = wp.y - state.playerVis.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= budget) {
            state.playerVis.x = wp.x;
            state.playerVis.y = wp.y;
            state.path.shift();
            budget -= dist;
            playerMoving = true;
          } else {
            state.playerVis.x += (dx / dist) * budget;
            state.playerVis.y += (dy / dist) * budget;
            budget = 0;
            playerMoving = true;
          }
        }
        if (playerMoving) {
          if (state.autoCraft) state.autoCraft = null;
          if (state.gatherTask) state.gatherTask = null;
          if (state.bagSkillTask) state.bagSkillTask = null;
        }
      }

      const prevTileX = saveData.player.x;
      const prevTileY = saveData.player.y;
      saveData.player.x = Math.round(state.playerVis.x);
      saveData.player.y = Math.round(state.playerVis.y);

      if (playerMoving) {
        state.stepSoundAccum += simDt;
        const stepInterval = isRun ? 0.25 : 0.36;
        if (state.stepSoundAccum >= stepInterval) {
          state.stepSoundAccum = 0;
          const tileUnder = getTile(saveData.player.x, saveData.player.y);
          let mat: FootstepMaterial = 'grass';
          if (tileUnder === T_ROAD || tileUnder === T_PLAZA || tileUnder === T_FLOOR_STONE || tileUnder === T_RUINS || tileUnder === T_VOLCANO) {
            mat = 'stone';
          } else if (tileUnder === T_BRIDGE || tileUnder === T_DARK_BRIDGE || tileUnder === T_FLOOR_WOOD) {
            mat = 'wood';
          } else if (tileUnder === T_SAND) {
            mat = 'sand';
          } else if (tileUnder === T_SNOW) {
            mat = 'snow';
          }
          AudioFX.step(mat);
        }
        if (
          Math.hypot(
            state.playerVis.x - state.tutorialMoveStart.x,
            state.playerVis.y - state.tutorialMoveStart.y,
          ) >= 1.5
        ) {
          markTutorialProgress('player_move');
        }
      } else {
        state.stepSoundAccum = 0.22;
      }

      if (playerMoving && isRun) {
        saveData.player.runEnergy = Math.max(0, saveData.player.runEnergy - simDt * 3.8);
        if (saveData.player.runEnergy <= 0) saveData.player.runEnabled = false;
      } else if (!playerMoving) {
        const z = getZoneAt(saveData.player.x, saveData.player.y);
        const raceRegen = 1 + getRaceBonuses(saveData.playerAppearance.race).runRegenBonus;
        saveData.player.runEnergy = Math.min(100, saveData.player.runEnergy + simDt * (z.safe ? 12 : 6) * raceRegen);
      }
      if (saveData.player.x !== prevTileX || saveData.player.y !== prevTileY) {
        if (!isHouseInterior(saveData.player.x, saveData.player.y)) {
          revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 18);
        }
        renderHUD();
        if (state.openModal === 'worldmap') renderWorldMapModal();
      }

      // Trigger pending click interaction immediately when Hero glides into range
      if (state.pendingAction) {
        const act = state.pendingAction;
        if (act.kind === 'object') {
          const dist = Math.hypot(state.playerVis.x - act.target.x, state.playerVis.y - act.target.y);
          if (dist <= 1.75) {
            state.pendingAction = null;
            state.path = [];
            interactWithObject(act.target);
          }
        } else if (act.kind === 'npc') {
          const dist = Math.hypot(state.playerVis.x - act.target.visX, state.playerVis.y - act.target.visY);
          if (dist <= 2.35) {
            state.pendingAction = null;
            state.path = [];
            openNpcDialogue(act.target);
          }
        } else if (act.kind === 'loot') {
          const dist = Math.hypot(state.playerVis.x - act.target.x, state.playerVis.y - act.target.y);
          if (dist <= 1.5) {
            state.pendingAction = null;
            state.path = [];
            pickupGroundLoot(act.target);
          }
        } else if (act.kind === 'attack') {
          const enemy = enemies.find((e) => e.uid === act.targetUid && e.alive);
          if (!enemy) {
            state.pendingAction = null;
          } else {
            const stats = getEquipmentStats();
            const dist = Math.hypot(state.playerVis.x - enemy.visX, state.playerVis.y - enemy.visY);
            if (dist <= stats.range + 0.6) {
              state.pendingAction = null;
              state.path = [];
              state.gatherTask = null;
              state.bagSkillTask = null;
              state.combatTargetUid = enemy.uid;
            }
          }
        }
      }
    }

    if (state.playerAtkAnim > 0) state.playerAtkAnim = Math.max(0, state.playerAtkAnim - dt);
    const petDx = state.petWorldPos.x - state.petVis.x;
    if (Math.abs(petDx) > 0.04) state.petFacing = petDx < 0 ? -1 : 1;
    const petMoving = Math.hypot(petDx, state.petWorldPos.y - state.petVis.y) > 0.08;
    state.petVis.x += petDx * lerpT;
    state.petVis.y += (state.petWorldPos.y - state.petVis.y) * lerpT;

    for (const e of enemies) {
      if (!e.alive) {
        if (e.koTimer > 0) e.koTimer = Math.max(0, e.koTimer - dt);
        continue;
      }
      e.visX += (e.x - e.visX) * lerpT;
      e.visY += (e.y - e.visY) * lerpT;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.atkAnim && e.atkAnim > 0) e.atkAnim = Math.max(0, e.atkAnim - dt);
    }

    for (const gd of cityGuards) {
      gd.visX += (gd.x - gd.visX) * lerpT;
      gd.visY += (gd.y - gd.visY) * lerpT;
      if (gd.atkAnim > 0) gd.atkAnim = Math.max(0, gd.atkAnim - dt);
    }

    const npcLerp = 1 - Math.exp(-5.5 * dt);
    for (const npc of townNpcs) {
      npc.visX += (npc.x - npc.visX) * npcLerp;
      npc.visY += (npc.y - npc.visY) * npcLerp;
    }

    // Smooth non-hostile wilderness wildlife updates for creatures within ~36 tiles of the player
    if (state.mode === 'playing') {
      const pxW = state.playerVis.x;
      const pyW = state.playerVis.y;
      const canWildStand = (tx: number, ty: number) =>
        tx > 6 && ty > 6 && tx < MAP_W - 6 && ty < MAP_H - 6 && isWalkable(tx, ty) && !isStationOrBlockedTile(tx, ty);
      for (const wl of ambientWildlife) {
        if (Math.abs(wl.x - pxW) > 36 || Math.abs(wl.y - pyW) > 36) continue;
        stepWildlifeEntity(wl, dt, pxW, pyW, canWildStand);
      }
    }

    // Active tactical squadmates always move smoothly in formation
    const sqLerp = 1 - Math.exp(-8.5 * dt);
    for (const sq of state.squadRuntime) {
      sq.visX += (sq.x - sq.visX) * sqLerp;
      sq.visY += (sq.y - sq.visY) * sqLerp;
      if (sq.atkAnim && sq.atkAnim > 0) sq.atkAnim = Math.max(0, sq.atkAnim - dt);
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.progress += simDt * 4.5;
      if (pr.progress >= 1) state.projectiles.splice(i, 1);
    }

    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.life -= simDt;
      if (p.life <= 0) p.active = false;
    }

    // Real-second tiered respawn timers for trees, ore veins, fishing shoals, and traps
    if (simDt > 0) {
      for (const o of WORLD_OBJECTS) {
        if (o.depleted && o.cooldown > 0) {
          o.cooldown = Math.max(0, o.cooldown - simDt);
          if (o.cooldown <= 0) {
            o.depleted = false;
            o.remainingYields = undefined;
          }
        }
      }
    }

    for (let i = state.hitsplats.length - 1; i >= 0; i--) {
      const hs = state.hitsplats[i];
      hs.life -= dt * 1.1;
      hs.y -= dt * 16;
      if (hs.life <= 0) state.hitsplats.splice(i, 1);
    }

    for (let i = state.xpDrops.length - 1; i >= 0; i--) {
      state.xpDrops[i].life -= dt;
      if (state.xpDrops[i].life <= 0) state.xpDrops.splice(i, 1);
    }

    // Responsive, zero-jitter camera lock onto continuous playerVis
    const targetCamX = state.playerVis.x * TILE_SIZE + TILE_SIZE / 2;
    const targetCamY = state.playerVis.y * TILE_SIZE + TILE_SIZE / 2;
    const camFollow = 1 - Math.exp(-24 * dt);
    cam.x += (targetCamX - cam.x) * camFollow;
    cam.y += (targetCamY - cam.y) * camFollow;

    let shakeX = 0;
    let shakeY = 0;
    if (cam.shake > 0.1) {
      shakeX = (Math.random() - 0.5) * cam.shake * 2;
      shakeY = (Math.random() - 0.5) * cam.shake * 2;
      cam.shake = Math.max(0, cam.shake - dt * 22);
    } else {
      cam.shake = 0;
    }

    const activeWard = state.activeWards.steel
      ? { c: '#ef4444', t: 'STEEL' }
      : state.activeWards.arrows
        ? { c: '#22c55e', t: 'ARROWS' }
        : state.activeWards.wards
          ? { c: '#38bdf8', t: 'WARDS' }
          : null;

    const activePet = getActivePet();
    const daycarePets: { id: string; x: number; y: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const pUid = saveData.daycare[i];
      if (!pUid) continue;
      const pObj = saveData.pets.find((p) => p.uid === pUid);
      if (!pObj) continue;
      const pos = state.daycareRoaming[i];
      daycarePets.push(isHouseInterior(saveData.player.x, saveData.player.y)
        ? { id: pObj.id, x: 13 + (pos.x - DAYCARE_PEN_BOUNDS.minX) * 0.5, y: 11 + (pos.y - DAYCARE_PEN_BOUNDS.minY) * 0.5 }
        : { id: pObj.id, x: pos.x, y: pos.y });
    }

    const tickSecNow = (state.settings.tickMs || DEFAULT_TICK_MS) / 1000;
    let skillingRadial: { progress: number; secondsLeft: number; color: string; label: string; sub?: string } | null = null;
    if (state.gatherTask) {
      const gt = state.gatherTask;
      const rem = gt.obj.remainingYields;
      const pct = Math.min(1, gt.progress / Math.max(1, gt.ticksNeeded));
      const secLeft = Math.max(0, (gt.ticksNeeded - gt.progress) * tickSecNow);
      skillingRadial = {
        progress: pct,
        secondsLeft: secLeft,
        color: gt.color,
        label: gt.label,
        sub: rem && rem > 0 ? `${rem} left` : undefined,
      };
    } else if (state.bagSkillTask) {
      const bt = state.bagSkillTask;
      const pct = Math.min(1, bt.progress / Math.max(1, bt.ticksNeeded));
      const secLeft = Math.max(0, (bt.ticksNeeded - bt.progress) * tickSecNow);
      skillingRadial = {
        progress: pct,
        secondsLeft: secLeft,
        color: bt.color,
        label: bt.label,
        sub: bt.remaining > 1 ? `x${bt.remaining}` : undefined,
      };
    } else if (state.autoCraft) {
      const ac = state.autoCraft;
      const r = (RECIPES_DEF[ac.station] || [])[ac.idx];
      if (r) {
        const pct = Math.min(1, ac.progress / Math.max(1, ac.ticksNeeded));
        const secLeft = Math.max(0, (ac.ticksNeeded - ac.progress) * tickSecNow);
        const col = r.skill === 'cooking' ? '#fb923c' : '#facc15';
        const lbl = r.skill === 'cooking' ? `Cooking ${ITEMS_DEF[r.out]?.name || r.out}` : `Crafting ${ITEMS_DEF[r.out]?.name || r.out}`;
        skillingRadial = {
          progress: pct,
          secondsLeft: secLeft,
          color: col,
          label: lbl,
          sub: Number.isFinite(ac.remaining) ? `${ac.remaining} left` : 'All',
        };
      }
    }

    const playerVisuals = getOutfitVisuals(saveData);
    renderer.render({
      camX: cam.x,
      camY: cam.y,
      zoom: cam.zoom,
      shakeX,
      shakeY,
      viewW: cam.w,
      viewH: cam.h,
      nowSec: performance.now() / 1000,
      playerX: saveData.player.x,
      playerY: saveData.player.y,
      playerVisX: state.playerVis.x,
      playerVisY: state.playerVis.y,
      playerSpeech: state.playerSpeech?.text ?? null,
      playerMoving,
      playerAtkAnim: state.playerAtkAnim,
      playerHpPct: saveData.player.hp / Math.max(1, getMaxHp()),
      playerCombatLevel: getCombatLevel(),
      partyArmorTiers: getPartyArmorTiers().map((member) => member.tier),
      skillingRadial,
      playerAppearance: playerVisuals.appearance,
      playerEquipment: playerVisuals.equipment,
      playerExpression: state.playerExpr,
      activeWard,
      petActiveId: activePet ? activePet.id : null,
      petStars: activePet ? activePet.stars : 0,
      petVisX: state.petVis.x,
      petVisY: state.petVis.y,
      petMoving,
      petFacing: state.petFacing,
      daycarePets,
      squadActive: true,
      squadRuntime: state.squadRuntime,
      squadData: saveData.squad,
      enemies,
      guards: cityGuards,
      npcs: townNpcs,
      wildlife: ambientWildlife,
      combatTargetUid: state.combatTargetUid,
      worldObjects: WORLD_OBJECTS,
      buildings: WORLD_BUILDINGS,
      groundLoot: state.groundLoot.map((g) => ({
        uid: g.uid,
        x: g.x,
        y: g.y,
        itemId: g.itemId,
        qty: g.qty,
        rare: g.rare,
        lootTier: g.lootTier,
        totalValue: g.totalValue,
        color: ITEMS_DEF[g.itemId]?.color || '#eab308',
      })),
      lavaHazards: state.lavaHazards,
      projectiles: state.projectiles,
      particles,
      hitsplats: state.hitsplats,
      xpDrops: state.xpDrops,
      hoverTile: state.hoverTile,
      hoverWorldPos: state.hoverWorldPos,
      hoverTargetKind: state.hoverEntity?.kind || null,
      weather: weatherState,
    });
  }

  // === FAST 512x512 IMAGEDATA MINIMAP & WORLD ATLAS (WITH FOG OF WAR) ===
  const miniTerrainCanvas = document.createElement('canvas');
  miniTerrainCanvas.width = MAP_W;
  miniTerrainCanvas.height = MAP_H;
  (() => {
    const mc = miniTerrainCanvas.getContext('2d')!;
    const img = mc.createImageData(MAP_W, MAP_H);
    const data = img.data;
    const palette: Record<number, [number, number, number]> = {
      0: [65, 113, 50],    // grass
      1: [138, 124, 102],  // cobble road
      2: [34, 101, 158],   // water
      3: [152, 102, 54],   // wooden bridge
      4: [72, 74, 86],     // stone ruins
      5: [54, 48, 44],     // stone fortress wall
      6: [44, 82, 49],     // swamp
      7: [58, 38, 36],     // volcanic ash
      8: [220, 82, 12],    // lava
      9: [96, 79, 100],    // obsidian bridge
      10: [120, 75, 34],   // wooden fence
      11: [186, 198, 212], // frost / snow
      12: [128, 98, 66],   // dirt / sand
      13: [62, 42, 108],   // astral void
      14: [133, 90, 49],   // oak wood interior floor
      15: [92, 101, 117],  // slate stone interior floor
      16: [68, 76, 98],    // building cutaway wall
      17: [47, 88, 42],    // deep woodland grass
      18: [166, 154, 130], // limestone plaza
      19: [42, 23, 69],    // aether outer
      20: [27, 13, 48],    // aether mid
      21: [14, 5, 28],     // aether deep
    };
    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        const t = getTile(tx, ty);
        const [r, g, b] = palette[t] || [107, 83, 59];
        const p = (ty * MAP_W + tx) * 4;
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
      }
    }
    mc.putImageData(img, 0, 0);
    for (const b of WORLD_BUILDINGS) {
      if (b.kind === 'closed') {
        mc.fillStyle = b.roofColor || '#7f1d1d';
        mc.fillRect(b.x, b.y, b.w, b.h);
      }
    }
  })();

  const atlasFogCanvas = document.createElement('canvas');
  atlasFogCanvas.width = MAP_W;
  atlasFogCanvas.height = MAP_H;
  const atlasFogCtx = atlasFogCanvas.getContext('2d')!;
  const atlasFogImg = atlasFogCtx.createImageData(MAP_W, MAP_H);

  function renderMinimap() {
    const w = miniCanvas.width;
    const h = miniCanvas.height;
    miniCtx.fillStyle = '#0c0e1a';
    miniCtx.fillRect(0, 0, w, h);
    const scale = 3;
    const halfTiles = Math.ceil(w / (2 * scale));
    const px = saveData.player.x;
    const py = saveData.player.y;

    const sx0 = Math.max(0, px - halfTiles);
    const sy0 = Math.max(0, py - halfTiles);
    const sx1 = Math.min(MAP_W, px + halfTiles + 1);
    const sy1 = Math.min(MAP_H, py + halfTiles + 1);
    miniCtx.imageSmoothingEnabled = false;
    miniCtx.drawImage(
      miniTerrainCanvas,
      sx0,
      sy0,
      sx1 - sx0,
      sy1 - sy0,
      Math.round(w / 2 + (sx0 - px) * scale),
      Math.round(h / 2 + (sy0 - py) * scale),
      (sx1 - sx0) * scale,
      (sy1 - sy0) * scale,
    );

    for (const o of WORLD_OBJECTS) {
      const dx = o.x - px;
      const dy = o.y - py;
      if (Math.abs(dx) > halfTiles || Math.abs(dy) > halfTiles) continue;
      if (fogGrid[o.y * MAP_W + o.x] === 0 && !isHouseInterior(px, py)) continue;
      const sx = w / 2 + dx * scale;
      const sy = h / 2 + dy * scale;
      miniCtx.fillStyle =
        o.station === 'gambit_shop'
          ? '#38bdf8'
          : o.type === 'station' || o.type === 'shrine' || o.type === 'waypoint'
            ? '#facc15'
            : '#86efac';
      miniCtx.fillRect(sx, sy, 3, 3);
    }

    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - px;
      const dy = e.y - py;
      if (Math.abs(dx) > halfTiles || Math.abs(dy) > halfTiles) continue;
      if (fogGrid[e.y * MAP_W + e.x] === 0) continue;
      miniCtx.fillStyle = MONSTERS_DEF[e.typeId].isBoss ? '#f97316' : '#ef4444';
      miniCtx.fillRect(w / 2 + dx * scale, h / 2 + dy * scale, 3, 3);
    }

    for (const gd of cityGuards) {
      const dx = gd.x - px;
      const dy = gd.y - py;
      if (Math.abs(dx) > halfTiles || Math.abs(dy) > halfTiles) continue;
      if (fogGrid[gd.y * MAP_W + gd.x] === 0) continue;
      miniCtx.fillStyle = '#38bdf8';
      miniCtx.fillRect(w / 2 + dx * scale, h / 2 + dy * scale, 3, 3);
    }

    for (const npc of townNpcs) {
      const dx = npc.x - px;
      const dy = npc.y - py;
      if (Math.abs(dx) > halfTiles || Math.abs(dy) > halfTiles) continue;
      if (fogGrid[npc.y * MAP_W + npc.x] === 0) continue;
      miniCtx.fillStyle = '#fbbf24';
      miniCtx.fillRect(w / 2 + dx * scale, h / 2 + dy * scale, 3, 3);
    }

    // Fog of War shroud over untraveled tiles on minimap
    miniCtx.fillStyle = '#0b0d18';
    for (let dy = -halfTiles; dy <= halfTiles; dy++) {
      const ty = py + dy;
      for (let dx = -halfTiles; dx <= halfTiles; dx++) {
        const tx = px + dx;
        if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H || fogGrid[ty * MAP_W + tx] === 0) {
          miniCtx.fillRect(w / 2 + dx * scale, h / 2 + dy * scale, scale, scale);
        }
      }
    }

    miniCtx.fillStyle = '#ffffff';
    miniCtx.fillRect(w / 2 - 2, h / 2 - 2, 5, 5);
  }

  function renderWorldMapModal() {
    const mapCanvas = document.getElementById('worldmap-canvas') as HTMLCanvasElement | null;
    if (!mapCanvas) return;
    const mctx = mapCanvas.getContext('2d');
    if (!mctx) return;
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    const cellW = w / MAP_W;
    const cellH = h / MAP_H;

    mctx.fillStyle = '#0c0e1a';
    mctx.fillRect(0, 0, w, h);
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(miniTerrainCanvas, 0, 0, w, h);

    // Fast 512x512 ImageData Fog of War pass (<2ms)
    let explored = 0;
    const fd = atlasFogImg.data;
    const total = MAP_W * MAP_H;
    for (let i = 0; i < total; i++) {
      const p = i << 2;
      if (fogGrid[i] === 1) {
        explored++;
        fd[p + 3] = 0;
      } else {
        fd[p] = 9;
        fd[p + 1] = 12;
        fd[p + 2] = 23;
        fd[p + 3] = 248;
      }
    }
    atlasFogCtx.putImageData(atlasFogImg, 0, 0);
    mctx.drawImage(atlasFogCanvas, 0, 0, w, h);

    // Subtle cartographic grid lines across shrouded atlas
    mctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    mctx.lineWidth = 1;
    for (let g = 1; g < 8; g++) {
      const pos = Math.round((g * w) / 8) + 0.5;
      mctx.beginPath();
      mctx.moveTo(pos, 0);
      mctx.lineTo(pos, h);
      mctx.moveTo(0, pos);
      mctx.lineTo(w, pos);
      mctx.stroke();
    }

    const pctEl = document.getElementById('worldmap-explored-pct');
    if (pctEl) {
      const pct = ((explored / total) * 100).toFixed(1).replace(/\.0$/, '');
      pctEl.textContent = `${pct}% Explored (512×512)`;
    }

    // Draw unlocked Waypoints & explored landmarks
    mctx.font = 'bold 10px Trebuchet MS';
    mctx.textAlign = 'center';
    for (const wp of WAYPOINTS_DEF) {
      if (fogGrid[wp.y * MAP_W + wp.x] === 0 && !saveData.unlockedWaypoints.includes(wp.id)) continue;
      const wx = (wp.x + 0.5) * cellW;
      const wy = (wp.y + 0.5) * cellH;
      mctx.fillStyle = saveData.unlockedWaypoints.includes(wp.id) ? '#38bdf8' : '#94a3b8';
      mctx.strokeStyle = '#0c0e1a';
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      mctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();

      mctx.strokeStyle = 'rgba(10, 12, 24, 0.92)';
      mctx.lineWidth = 3;
      mctx.strokeText(wp.name.split(' (')[0], wx, wy - 7);
      mctx.fillStyle = '#ffe175';
      mctx.fillText(wp.name.split(' (')[0], wx, wy - 7);
    }

    // Hero live pin
    const hx = (saveData.player.x + 0.5) * cellW;
    const hy = (saveData.player.y + 0.5) * cellH;
    mctx.fillStyle = '#facc15';
    mctx.strokeStyle = '#141728';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    mctx.fill();
    mctx.stroke();
  }

  // === HUD & TABS ===
  const hudCache = {
    zone: '',
    mode: '',
    hp: '',
    hpPct: '',
    sp: '',
    spPct: '',
    run: '',
    runOn: null as boolean | null,
    fam: '',
    famSpec: null as boolean | null,
    autoLoot: null as boolean | null,
    weather: '' as string,
    gambitUnlocked: null as boolean | null,
  };

  function renderHUD() {
    const z = getZoneAt(saveData.player.x, saveData.player.y);
    if (hudCache.zone !== z.name) {
      hudCache.zone = z.name;
      const zn = document.getElementById('hud-zone-name');
      if (zn) zn.textContent = z.name;
      document.getElementById('aether-banner')?.classList.toggle('show', isInAetherZone(saveData.player.x, saveData.player.y));
    }
    const modeKey = z.safe ? 'safe' : z.multi ? 'multi' : 'single';
    if (hudCache.mode !== modeKey) {
      hudCache.mode = modeKey;
      const modeEl = document.getElementById('hud-combat-mode');
      if (modeEl) {
        if (z.safe) {
          modeEl.innerHTML = `<span style="color:#4ade80;">Safe Hub</span>`;
        } else if (z.multi) {
          modeEl.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#facc15" stroke-width="2.2"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"/></svg><span style="color:#facc15;">Multi-Combat (Full Party)</span>`;
        } else {
          modeEl.innerHTML = `<span style="color:#fb923c;">Single-Way (1v1)</span>`;
        }
      }
    }
    const wDef = WEATHER_DEFS[weatherState.current] || WEATHER_DEFS.sunny;
    if (hudCache.weather !== wDef.id) {
      hudCache.weather = wDef.id;
      const wEl = document.getElementById('hud-weather');
      if (wEl) {
        wEl.textContent = `${wDef.icon} ${wDef.label}`;
        wEl.style.color = wDef.hudColor;
      }
    }

    const maxHp = getMaxHp();
    const maxSp = getMaxSp();
    const hpStr = `${Math.ceil(saveData.player.hp)}`;
    const hpPct = `${Math.max(0, Math.min(100, (saveData.player.hp / maxHp) * 100)).toFixed(1)}%`;
    if (hudCache.hp !== hpStr) {
      hudCache.hp = hpStr;
      const el = document.getElementById('orb-hp-val');
      if (el) el.textContent = hpStr;
    }
    if (hudCache.hpPct !== hpPct) {
      hudCache.hpPct = hpPct;
      const el = document.getElementById('orb-hp-fill');
      if (el) el.style.height = hpPct;
    }

    const spStr = `${Math.floor(saveData.player.sp)}`;
    const spPct = `${Math.max(0, Math.min(100, (saveData.player.sp / maxSp) * 100)).toFixed(1)}%`;
    if (hudCache.sp !== spStr) {
      hudCache.sp = spStr;
      const el = document.getElementById('orb-sp-val');
      if (el) el.textContent = spStr;
    }
    if (hudCache.spPct !== spPct) {
      hudCache.spPct = spPct;
      const el = document.getElementById('orb-sp-fill');
      if (el) el.style.height = spPct;
    }

    const runVal = Math.round(saveData.player.runEnergy);
    const runStr = `${runVal}%`;
    if (hudCache.run !== runStr) {
      hudCache.run = runStr;
      const rv = document.getElementById('orb-run-val');
      const rf = document.getElementById('orb-run-fill');
      if (rv) rv.textContent = runStr;
      if (rf) rf.style.height = runStr;
    }
    const runOn = !!saveData.player.runEnabled;
    if (hudCache.runOn !== runOn) {
      hudCache.runOn = runOn;
      const rl = document.getElementById('orb-run-lbl');
      const rb = document.getElementById('orb-run-btn');
      if (rl) rl.textContent = runOn ? 'Run On' : 'Walk';
      if (rb) rb.classList.toggle('active-run', runOn);
    }

    const famStr = `${Math.round(state.familiarEnergy)}%`;
    if (hudCache.fam !== famStr) {
      hudCache.fam = famStr;
      const fv = document.getElementById('orb-fam-val');
      const ff = document.getElementById('orb-fam-fill');
      if (fv) fv.textContent = famStr;
      if (ff) ff.style.height = famStr;
    }
    const famSpec = state.familiarEnergy >= 100 && !!getActivePet();
    if (hudCache.famSpec !== famSpec) {
      hudCache.famSpec = famSpec;
      const fb = document.getElementById('orb-fam-btn');
      if (fb) fb.classList.toggle('active-spec', famSpec);
    }

    const alOn = !!state.settings.autoLoot;
    if (hudCache.autoLoot !== alOn) {
      hudCache.autoLoot = alOn;
      const alBtn = document.getElementById('btn-autoloot');
      if (alBtn) {
        alBtn.classList.toggle('on', alOn);
        alBtn.textContent = alOn ? 'Auto-Loot: ON' : 'Auto-Loot: OFF';
      }
    }
    const gambitOpen = isGambitSystemUnlocked(getCombatLevel());
    if (hudCache.gambitUnlocked !== gambitOpen) {
      hudCache.gambitUnlocked = gambitOpen;
      const gBtn = document.getElementById('btn-gambits');
      if (gBtn) {
        gBtn.classList.toggle('locked-btn', !gambitOpen);
        gBtn.title = gambitOpen
          ? 'Tactical Gambits AI (G)'
          : `Tactical Gambits (Unlocks at Combat Lv.${GAMBIT_UNLOCK_LEVEL})`;
      }
    }
  }

  function sortAndStackContainer(
    arr: (InventorySlot | null)[],
    len: number,
    getStackLimit: (itemId: string) => number = () => Number.POSITIVE_INFINITY,
  ): boolean {
    const stacks = new Map<string, number>();
    const singles: InventorySlot[] = [];
    const placeholders = new Set<string>();
    for (let i = 0; i < len; i++) {
      const s = arr[i];
      if (!s) continue;
      if (s.qty <= 0) {
        placeholders.add(s.id);
        continue;
      }
      const def = ITEMS_DEF[s.id];
      if (def && def.stack) {
        stacks.set(s.id, (stacks.get(s.id) || 0) + s.qty);
      } else {
        singles.push({ id: s.id, qty: s.qty, handcrafted: s.handcrafted });
      }
    }
    const merged: InventorySlot[] = [];
    for (const [id, qty] of stacks.entries()) {
      placeholders.delete(id);
      merged.push({ id, qty });
    }
    for (const sg of singles) {
      placeholders.delete(sg.id);
      merged.push(sg);
    }
    const sortByCat = (a: InventorySlot, b: InventorySlot) => {
      const da = ITEMS_DEF[a.id];
      const db = ITEMS_DEF[b.id];
      const ca = CAT_SORT_ORDER[da?.cat] ?? 99;
      const cb = CAT_SORT_ORDER[db?.cat] ?? 99;
      if (ca !== cb) return ca - cb;
      return (da?.name || a.id).localeCompare(db?.name || b.id);
    };
    const stackSlots = merged.flatMap((slot) => {
      const stackLimit = getStackLimit(slot.id);
      if (!ITEMS_DEF[slot.id]?.stack || slot.qty <= stackLimit) return [slot];
      const slots: InventorySlot[] = [];
      let remaining = slot.qty;
      while (remaining > 0) {
        const qty = Math.min(remaining, stackLimit);
        slots.push({ id: slot.id, qty });
        remaining -= qty;
      }
      return slots;
    });
    stackSlots.sort(sortByCat);
    const phList: InventorySlot[] = Array.from(placeholders)
      .map((id) => ({ id, qty: 0 }))
      .sort(sortByCat);
    const combined = stackSlots.concat(phList);
    if (combined.length > len) return false;
    for (let i = 0; i < len; i++) {
      arr[i] = combined[i] || null;
    }
    return true;
  }

  function sortBankSlots(): boolean {
    const stacked = stackBankSlots(saveData.bank);
    if (!stacked) return false;
    const occupied = stacked.filter((slot): slot is InventorySlot => slot !== null);
    occupied.sort((a, b) => {
      const placeholders = Number(a.qty <= 0) - Number(b.qty <= 0);
      if (placeholders) return placeholders;
      const aDef = ITEMS_DEF[a.id];
      const bDef = ITEMS_DEF[b.id];
      return (CAT_SORT_ORDER[aDef?.cat] ?? 99) - (CAT_SORT_ORDER[bDef?.cat] ?? 99) ||
        (aDef?.name || a.id).localeCompare(bDef?.name || b.id);
    });
    for (let i = 0; i < MAX_BANK_SLOTS; i++) saveData.bank[i] = occupied[i] || null;
    return true;
  }

  function equipGearLoadout(idx: number) {
    const ld = saveData.loadouts && saveData.loadouts[idx];
    if (!ld) return;
    const targetEq = saveData.equipment;
    if (!saveData.equipmentCrafted) saveData.equipmentCrafted = {};
    const targetCrafted = saveData.equipmentCrafted;
    const missing: string[] = [];
    for (const slotKey of Object.keys(targetEq) as EquipSlot[]) {
      const cur = targetEq[slotKey] || null;
      const curCrafted = Boolean(targetCrafted[slotKey]);
      const want = (ld.gear && ld.gear[slotKey]) || null;
      if (cur === want) continue;
      if (!want) {
        if (cur && hasSpaceFor(cur, 1)) {
          addItem(cur, 1, curCrafted);
          targetEq[slotKey] = null;
          targetCrafted[slotKey] = false;
        } else if (cur) {
          if (addToBankSlots(saveData.bank, cur, 1, curCrafted) === 1) {
            targetEq[slotKey] = null;
            targetCrafted[slotKey] = false;
          }
        }
        continue;
      }
      const wantDef = ITEMS_DEF[want];
      const reqCheck = checkEquipRequirement(wantDef, saveData.skills);
      if (!reqCheck.canEquip) {
        missing.push(`${wantDef?.name || want} (${reqCheck.reason || `${reqCheck.skillName} ${reqCheck.requiredLevel}`})`);
        continue;
      }
      const invIdx = saveData.inventory.findIndex((s) => s && s.id === want);
      if (invIdx >= 0) {
        const wantCrafted = Boolean(saveData.inventory[invIdx]?.handcrafted);
        targetEq[slotKey] = want;
        targetCrafted[slotKey] = wantCrafted;
        saveData.inventory[invIdx] = cur ? { id: cur, qty: 1, handcrafted: curCrafted || undefined } : null;
        continue;
      }
      const bankIdx = saveData.bank.findIndex((b) => b && b.id === want && b.qty > 0);
      if (bankIdx >= 0) {
        if (cur) {
          const prospectiveBank = saveData.bank.map((slot) => slot ? { ...slot } : null);
          const prospectiveSlot = prospectiveBank[bankIdx]!;
          if (prospectiveSlot.qty > 1) prospectiveSlot.qty--;
          else prospectiveBank[bankIdx] = null;
          if (addToBankSlots(prospectiveBank, cur, 1, curCrafted) === 0 && !hasSpaceFor(cur, 1)) {
            missing.push(`${wantDef?.name || want} (no space for current gear)`);
            continue;
          }
        }
        const bSlot = saveData.bank[bankIdx]!;
        const wantCrafted = Boolean(bSlot.handcrafted);
        if (bSlot.qty > 1) bSlot.qty--;
        else saveData.bank[bankIdx] = null;
        targetEq[slotKey] = want;
        targetCrafted[slotKey] = wantCrafted;
        if (cur) {
          if (addToBankSlots(saveData.bank, cur, 1, curCrafted) === 0) addItem(cur, 1, curCrafted);
        }
        continue;
      }
      missing.push(ITEMS_DEF[want]?.name || want);
    }
    syncSquadRuntime();
    AudioFX.click();
    if (missing.length > 0) logChat(`${ld.name} loadout equipped (skipped: ${missing.join(', ')}).`, 'chat-normal', 'general');
    else logChat(`Swapped to ${ld.name} loadout!`, 'chat-save', 'general');
    if (state.settings.autoSave) saveToStorage(true);
    renderActiveTab();
    renderHUD();
    if (state.openModal === 'bank') renderBankModal();
  }

  function renderActiveTab() {
    const container = document.getElementById('tab-content');
    if (!container) return;
    const tab = state.activeTab;

    if (tab === 'combat') {
      const stats = getEquipmentStats();
      const mhName = saveData.equipment.mainhand ? ITEMS_DEF[saveData.equipment.mainhand].name : 'Unarmed';
      const specLabel = stats.style === 'melee' ? 'Crimson Cleave' : stats.style === 'ranged' ? 'Double Volley' : 'Blood Nova';
      const activeStanceId = stats.stanceMod.id;
      const stances = (['balanced', 'heavy', 'rapid', 'precise'] as const).map((id) =>
        computeCombatStanceModifiers(id),
      );
      const pRace = getRaceBonuses(saveData.playerAppearance.race);
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Combat Style</span><span class="tabular">Combat Lv.${getCombatLevel()}</span></h3>
        <div class="stone-card" style="font-size:12px;">
          <div><strong>Weapon:</strong> ${escapeHtml(mhName)}</div>
          <div style="color:var(--text-muted);margin-top:2px;">Style: <strong style="color:#fff;">${stats.style.toUpperCase()}</strong> · Speed ${stats.speed}t · Range ${stats.range}</div>
          <div style="margin-top:4px;font-size:11px;color:#fde68a;"><strong>${escapeHtml(pRace.name)}:</strong> <span style="color:#cbd5e1;">${escapeHtml(pRace.bonusSummary)}</span></div>
          <div style="font-size:10px;color:#93c5fd;margin-top:3px;">Combat skill levels unlock gear tiers. Mobs 10+ levels below you grant reduced XP.</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:8px;">
          ${stances
            .map(
              (st) => `
            <button class="stone-btn ${activeStanceId === st.id ? 'active' : ''}" data-stance="${st.id}" type="button" style="text-align:left;padding:6px 8px;">
              <div>${st.name}</div>
              <div style="font-size:10px;color:var(--text-muted);font-weight:normal;">${st.desc}</div>
            </button>`,
            )
            .join('')}
        </div>
        <div class="stone-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span>Special Attack: <strong>${specLabel}</strong></span>
            <span class="tabular" style="color:var(--brass-bright);font-weight:700;">${saveData.player.spec}%</span>
          </div>
          <div class="xp-track" style="height:8px;margin-bottom:6px;">
            <div class="xp-fill" style="width:${saveData.player.spec}%;background:linear-gradient(90deg,#b91c1c,#facc15);"></div>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <button id="btn-arm-spec" class="stone-btn ${saveData.player.specArmed ? 'active' : ''}" type="button" ${saveData.player.spec < 50 ? 'disabled' : ''} style="flex:1;">
              ${saveData.player.specArmed ? 'Special Armed (50%)' : 'Use Special (50%)'}
            </button>
            <button id="btn-auto-ret" class="stone-btn ${saveData.player.autoRetaliate ? 'primary' : ''}" type="button">
              Auto-Retaliate: ${saveData.player.autoRetaliate ? 'ON' : 'OFF'}
            </button>
          </div>
          <div style="display:flex;gap:6px;">
            <button id="btn-open-gambits-tab" class="stone-btn ${isGambitSystemUnlocked(getCombatLevel()) ? 'primary' : ''}" type="button" style="flex:1;">
              ${isGambitSystemUnlocked(getCombatLevel()) ? 'Tactical Gambits (G)' : `🔒 Gambits (Lv.${GAMBIT_UNLOCK_LEVEL})`}
            </button>
            <button id="btn-open-gambit-shop-tab" class="stone-btn" type="button" style="flex:1;">
              ${isGambitSystemUnlocked(getCombatLevel()) ? 'Gambit Shop' : `🔒 Shop (Lv.${GAMBIT_UNLOCK_LEVEL})`}
            </button>
          </div>
        </div>`;
    } else if (tab === 'skills') {
      const totalLvl = SKILLS_DEF.reduce((s, d) => s + saveData.skills[d.id].lvl, 0);
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Skills (14)</span><span class="tabular">Total Lv.${totalLvl}</span></h3>
        <div style="font-size:10px;color:var(--text-muted);margin-bottom:6px;">Click any skill to inspect level unlocks, requirements, and crafting recipes.</div>
        <div class="skills-grid">
          ${SKILLS_DEF.map((d) => {
            const sk = saveData.skills[d.id];
            const curFloor = xpForLevel(sk.lvl);
            const nextFloor = sk.lvl >= MAX_SKILL_LEVEL ? curFloor + 1 : xpForLevel(sk.lvl + 1);
            const pct =
              sk.lvl >= MAX_SKILL_LEVEL
                ? 100
                : Math.max(0, Math.min(100, ((sk.xp - curFloor) / Math.max(1, nextFloor - curFloor)) * 100));
            const tip = `${d.name} Lv.${sk.lvl} — Click to view level unlocks (${Math.max(0, nextFloor - sk.xp)} XP to next)`;
            return `
              <button class="skill-box" type="button" data-skill-info="${d.id}" title="${tip}" aria-label="${d.name} Level ${sk.lvl} Unlock Guide">
                <div class="skill-top">
                  <span class="skill-name"><span class="skill-ico">${getSkillSvg(d.id, 18)}</span><span>${d.name}</span></span>
                  <span class="skill-lvl tabular">${sk.lvl}</span>
                </div>
                <div class="xp-track"><div class="xp-fill" style="width:${pct}%;background:${d.color};"></div></div>
              </button>`;
          }).join('')}
        </div>`;
    } else if (tab === 'squad') {
      const cmbLvl = getCombatLevel();
      const gambitsOpen = isGambitSystemUnlocked(cmbLvl);
      const unlockedCount = getUnlockedCompanions(saveData.squad, cmbLvl).length;
      const pCls = SQUAD_CLASSES[saveData.playerClass] || SQUAD_CLASSES.vanguard;
      const pRace = getRaceBonuses(saveData.playerAppearance.race);
      const pEqCnt = Object.values(saveData.equipment).filter(Boolean).length;
      container.innerHTML = `
        <h3 class="panel-section-title">
          <span>Hero &amp; Party (${1 + unlockedCount}/${TOTAL_PARTY_SLOTS} Unlocked)</span>
          <button id="btn-open-gambits-tab" class="stone-btn ${gambitsOpen ? 'primary' : ''}" type="button" style="padding:2px 7px;font-size:10px;">
            ${gambitsOpen ? 'Edit Gambits (G)' : `🔒 Gambits (Lv.${GAMBIT_UNLOCK_LEVEL})`}
          </button>
        </h3>
        <div class="squad-card lead-1" style="border-color:#60a5fa;background:#262d38;">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;">
            <span class="squad-class-dot" style="background:${pCls.color};"></span>
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(saveData.playerName)} <span style="color:#93c5fd;font-size:10px;">(HERO · ${escapeHtml(pRace.name)})</span></div>
              <div style="font-size:10px;color:var(--text-muted);">Versatile Hero (All Styles) · Gear ${pEqCnt}/10 · ${gambitsOpen ? `Gambits ${saveData.playerGambitsEnabled ? 'ON' : 'OFF'}` : `Gambits unlock Lv.${GAMBIT_UNLOCK_LEVEL}`}</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            ${gambitsOpen ? `<button class="stone-btn" type="button" data-gambits-unit="player" style="padding:3px 6px;font-size:10px;">Gambits</button>` : ''}
            <button class="stone-btn primary" type="button" data-customize-unit="player" style="padding:3px 6px;font-size:10px;">Style</button>
          </div>
        </div>
        ${saveData.squad
          .map((u, idx) => {
            const c = SQUAD_CLASSES[u.cls] || SQUAD_CLASSES.vanguard;
            const uRace = getRaceBonuses(u.appearance?.race);
            const unlocked = isCompanionUnlocked(u, cmbLvl);
            const reqLvl = u.unlockLevel || COMPANION_UNLOCK_LEVELS[idx] || 10;
            const lockSkill = (u.lockedSkill || c.lockedSkill || 'melee').toUpperCase();
            const eqCnt = Object.values(u.equipment || {}).filter(Boolean).length;
            const gOn = u.gambitsEnabled !== false;
            if (!unlocked) {
              return `
              <div class="squad-card locked" data-squad-locked="${idx}">
                <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                  <span class="squad-class-dot" style="background:${c.color};opacity:0.45;"></span>
                  <div style="min-width:0;">
                    <div style="font-weight:700;font-size:12px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      🔒 ${escapeHtml(u.name)} <span class="skill-lock-badge">${lockSkill}</span>
                    </div>
                    <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(uRace.name)} · ${c.label} · Locked to ${lockSkill}</div>
                  </div>
                </div>
                <span class="unlock-req-badge">Lv.${reqLvl}${reqLvl === GAMBIT_UNLOCK_LEVEL ? ' + Gambits' : ''}</span>
              </div>`;
            }
            return `
            <div class="squad-card ${idx === 0 ? 'lead-1' : 'trio-active'}" draggable="true" data-squad-idx="${idx}">
              <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                <span class="squad-class-dot" style="background:${c.color};"></span>
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml(u.name)} <span class="skill-lock-badge">${lockSkill}</span>
                  </div>
                  <div style="font-size:10px;color:var(--text-muted);"><span style="color:#fde68a;">${escapeHtml(uRace.name)}</span> · ${c.label} · Gear ${eqCnt}/10 · ${gOn ? 'AI ON' : 'AI OFF'}</div>
                </div>
              </div>
              <div style="display:flex;gap:3px;flex-shrink:0;align-items:center;">
                <button class="stone-btn" type="button" data-gambits-unit="${idx}" style="padding:2px 5px;font-size:10px;" title="Configure Tactical Gambits">Gambits</button>
                <button class="stone-btn" type="button" data-customize-unit="${idx}" style="padding:2px 5px;font-size:10px;" title="Customize Appearance & Name">Style</button>
                <button class="stone-btn" type="button" data-sq-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move ${escapeHtml(u.name)} Up" style="padding:3px 5px;">▲</button>
                <button class="stone-btn" type="button" data-sq-dn="${idx}" ${idx === saveData.squad.length - 1 ? 'disabled' : ''} aria-label="Move ${escapeHtml(u.name)} Down" style="padding:3px 5px;">▼</button>
              </div>
            </div>`;
          })
          .join('')}`;
    } else if (tab === 'inventory') {
      const coins = getTotalCoinsAvailable();
      const eqUnitName =
        state.equipTarget === 'player'
          ? saveData.playerName
          : saveData.squad[state.equipTarget]?.name || 'Companion';
      const modeLabel =
        state.openModal === 'shop'
          ? 'Click item to SELL (80% crafted / 60% loot)'
          : state.openModal === 'bank'
            ? 'Click item to DEPOSIT'
            : state.dropMode
              ? 'DROP MODE ACTIVE'
              : `Click to Use · Equip -> ${escapeHtml(eqUnitName)}`;
      container.innerHTML = `
        <div class="inv-header">
          <span class="gold-readout tabular stack-qty-${getStackQtyTier(coins)}">${formatStackQty(coins)} Crystal Coins</span>
          <div style="display:flex;gap:4px;">
            <button id="btn-bag-sort" class="stone-btn" type="button" style="padding:3px 7px;font-size:11px;" title="Sort & Stack Inventory">Sort</button>
            <button id="btn-toggle-drop" class="stone-btn ${state.dropMode ? 'danger' : ''}" type="button" style="padding:3px 7px;font-size:11px;">
              ${state.dropMode ? 'Drop: ON' : 'Drop: OFF'}
            </button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-muted);margin-bottom:5px;gap:4px;">
          <span>${modeLabel}</span>
          ${state.equipTarget !== 'player' ? `<button class="stone-btn" type="button" data-equip-target="player" style="padding:2px 5px;font-size:10px;">Reset to You</button>` : ''}
        </div>
        <div class="inv-grid">
          ${saveData.inventory
            .map((slot, idx) => {
              if (!slot) {
                return `<div class="inv-slot empty" data-inv-slot="${idx}" aria-label="Empty slot ${idx + 1}"></div>`;
              }
              const def = ITEMS_DEF[slot.id];
              const targetComp =
                state.equipTarget !== 'player' && state.openModal !== 'shop' && state.openModal !== 'bank'
                  ? saveData.squad[state.equipTarget] || null
                  : null;
              const compReq =
                targetComp && def?.cat === 'equip'
                  ? checkCompanionEquipRequirement(def, targetComp, saveData.skills)
                  : null;
              const isStyleLocked = Boolean(compReq && !compReq.canEquip && compReq.reason?.includes('locked to'));
              const tag = def?.heal
                ? `+${def.heal}`
                : def?.cat === 'logs'
                  ? 'FIRE'
                  : def?.cat === 'cosmetic'
                    ? 'CREST'
                    : def?.slot
                      ? def.reqLvl
                        ? `L${def.reqLvl}`
                        : 'EQ'
                      : '';
              return `
              <button class="inv-slot ${isStyleLocked ? 'inv-slot-locked' : ''}" type="button" draggable="true" data-inv-idx="${idx}" data-inv-slot="${idx}" data-item-tip="${slot.id}" data-crafted="${slot.handcrafted ? '1' : '0'}" ${isStyleLocked && compReq?.reason ? `title="${escapeHtml(compReq.reason)}"` : ''}>
                ${def?.stack || slot.qty > 1 ? `<span class="inv-qty tabular stack-qty-${getStackQtyTier(slot.qty)}">${formatStackQty(slot.qty)}</span>` : ''}
                ${isStyleLocked ? `<span class="inv-lock-tag" aria-label="Style Locked">LOCK</span>` : ''}
                ${slot.handcrafted ? `<span class="crafted-badge" title="Handcrafted (+10% Stats & Resist · +20% Full 10/10 Set)">✦</span>` : ''}
                ${getItemSvg(slot.id, 30)}
                ${tag ? `<span class="inv-tag">${tag}</span>` : ''}
              </button>`;
            })
            .join('')}
        </div>`;
    } else if (tab === 'equipment') {
      const cmbLvl = getCombatLevel();
      if (state.equipTarget !== 'player') {
        const candidate = saveData.squad[state.equipTarget];
        if (!candidate || !isCompanionUnlocked(candidate, cmbLvl)) {
          state.equipTarget = 'player';
        }
      }
      const isPlayer = state.equipTarget === 'player';
      const unitObj = state.equipTarget === 'player' ? null : saveData.squad[state.equipTarget];
      const targetEq = isPlayer ? saveData.equipment : unitObj ? unitObj.equipment : saveData.equipment;
      const targetCrafted = isPlayer
        ? saveData.equipmentCrafted || {}
        : unitObj?.equipmentCrafted || {};
      const stats = isPlayer ? getEquipmentStats() : getUnitGearStats(targetEq, targetCrafted);
      const targetTitle = isPlayer ? saveData.playerName : unitObj ? unitObj.name : 'Companion';
      const compLockSkill = unitObj
        ? (unitObj.lockedSkill || SQUAD_CLASSES[unitObj.cls]?.lockedSkill || 'melee').toUpperCase()
        : null;
      const slots: ({ k: EquipSlot; l: string } | null)[] = [
        null,
        { k: 'helm', l: 'Helm' },
        null,
        { k: 'cloak', l: 'Cloak' },
        { k: 'amulet', l: 'Amulet' },
        null,
        { k: 'mainhand', l: 'Main-Hand' },
        { k: 'chest', l: 'Chest' },
        { k: 'offhand', l: 'Off-Hand' },
        null,
        { k: 'legs', l: 'Legs' },
        null,
        { k: 'gloves', l: 'Gloves' },
        { k: 'boots', l: 'Boots' },
        { k: 'ring', l: 'Ring' },
      ];
      const hcPct = Math.round((stats.craftedCount / ALL_EQUIP_SLOTS.length) * 100);
      const hcBonusTxt = stats.isFullHandcraftedSet
        ? '+20% Full Set Damage, Stats & Resist!'
        : stats.craftedCount > 0
          ? `+10% Crafted Piece Bonus (${stats.craftedCount}/10)`
          : 'Craft gear at Anvil/Workbench/Furnace for +10% (+20% at 10/10)';
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Gear: ${escapeHtml(targetTitle)}${compLockSkill ? ` (${compLockSkill})` : ''}</span><span style="font-size:11px;color:var(--text-muted);">Click to Unequip</span></h3>
        <div class="equip-target-strip">
          <button class="stone-btn ${isPlayer ? 'active' : ''}" type="button" data-equip-target="player" style="padding:2px 6px;font-size:10px;">You</button>
          ${saveData.squad
            .map((u, idx) => {
              const unlocked = isCompanionUnlocked(u, cmbLvl);
              const reqLvl = u.unlockLevel || COMPANION_UNLOCK_LEVELS[idx] || 10;
              return `
              <button class="stone-btn ${state.equipTarget === idx ? 'active' : ''}" type="button" data-equip-target="${idx}" ${unlocked ? '' : 'disabled'} style="padding:2px 5px;font-size:10px;" title="${escapeHtml(u.name)}${unlocked ? '' : ` (Unlocks Combat Lv.${reqLvl})`}">
                ${unlocked ? `#${idx + 2}` : `🔒L${reqLvl}`}
              </button>`;
            })
            .join('')}
        </div>
        ${
          isPlayer
            ? `
          <div class="loadout-row">
            ${(saveData.loadouts || [])
              .map(
                (ld, idx) => `
              <div class="loadout-card">
                <div style="font-size:10px;font-weight:700;color:var(--brass-bright);">${escapeHtml(ld.name)}</div>
                <div style="display:flex;gap:3px;">
                  <button class="stone-btn primary" type="button" data-loadout-equip="${idx}" style="flex:1;padding:2px 4px;font-size:10px;">Equip</button>
                  <button class="stone-btn" type="button" data-loadout-save="${idx}" style="padding:2px 5px;font-size:10px;" title="Save current Hero gear into ${escapeHtml(ld.name)} preset">Save</button>
                </div>
              </div>`,
              )
              .join('')}
          </div>`
            : unitObj
              ? (() => {
                  const lock = getCompanionClassLock(unitObj.cls, unitObj.lockedSkill);
                  const curSkillLvl = saveData.skills[lock.lockedSkill]?.lvl || 1;
                  return `<div class="comp-lock-strip">🔒 <strong>${escapeHtml(lock.label)}</strong> · ${lock.style.toUpperCase()} weapons only · Shared accessories allowed · Tier scales with <strong>${lock.lockedSkill.toUpperCase()} Lv.${curSkillLvl}</strong></div>`;
                })()
              : ''
        }
        <div class="handcrafted-card ${stats.isFullHandcraftedSet ? 'full-set' : ''}">
          <div class="hc-top">
            <span>✦ Handcrafted Mastery</span>
            <span class="tabular">${stats.craftedCount} / ${ALL_EQUIP_SLOTS.length}</span>
          </div>
          <div class="hc-bar"><div class="hc-fill" style="width:${hcPct}%;"></div></div>
          <div style="font-size:10px;color:${stats.isFullHandcraftedSet ? '#86efac' : '#cbd5e1'};margin-top:3px;">${hcBonusTxt}</div>
        </div>
        ${stats.inquisitionSetPieces > 0 ? `<div class="stone-card" style="font-size:11px;color:#c4b5fd;">
          Black Titanium Set: ${stats.inquisitionSetPieces}/4 · +${stats.inquisitionSetPieces === 4 ? 10 : stats.inquisitionSetPieces * 2}% equipment accuracy, power and armor
        </div>` : ''}
        <div class="equip-doll">
          ${slots
            .map((s) => {
              if (!s) return `<div class="equip-spacer"></div>`;
              const id = targetEq[s.k];
              const def = id ? ITEMS_DEF[id] : null;
              const isCrafted = Boolean(id && targetCrafted[s.k]);
              return `
              <button class="equip-slot ${def ? 'filled' : ''}" type="button" data-unequip="${s.k}" ${id ? `data-item-tip="${id}"` : ''} data-crafted="${isCrafted ? '1' : '0'}">
                ${isCrafted ? `<span class="crafted-badge" title="Handcrafted Gear">✦</span>` : ''}
                ${def && id ? getItemSvg(id, 26) : `<span>${s.l}</span>`}
              </button>`;
            })
            .join('')}
        </div>
        <div class="stone-card" style="display:grid;grid-template-columns:1fr 1fr 1fr;text-align:center;gap:6px;">
          <div><div style="font-size:10px;color:var(--text-muted);">Accuracy</div><div class="tabular" style="font-weight:700;color:#60a5fa;">${Number(stats.acc.toFixed(2))}</div></div>
          <div><div style="font-size:10px;color:var(--text-muted);">Power</div><div class="tabular" style="font-weight:700;color:#f87171;">${Number(stats.pwr.toFixed(2))}</div></div>
          <div><div style="font-size:10px;color:var(--text-muted);">Armor</div><div class="tabular" style="font-weight:700;color:#cbd5e1;">${Number(stats.arm.toFixed(2))}</div></div>
        </div>`;
    } else if (tab === 'devotion') {
      const auras = [
        { k: 'steel', name: 'Ward of Steel', req: 1, desc: 'Blocks 70% Melee damage', c: '#ef4444' },
        { k: 'arrows', name: 'Ward of Arrows', req: 5, desc: 'Blocks 70% Ranged damage', c: '#22c55e' },
        { k: 'wards', name: 'Ward of Wards', req: 10, desc: 'Blocks 70% Sorcery damage', c: '#38bdf8' },
        { k: 'valor', name: "Valor's Edge", req: 1, desc: '+15% Melee Acc & Power', c: '#f97316' },
        { k: 'hawkeye', name: 'Hawkeye Focus', req: 4, desc: '+15% Ranged Acc & Power', c: '#84cc16' },
        { k: 'arcane', name: 'Arcane Surge', req: 8, desc: '+15% Sorcery Acc & Power', c: '#a855f7' },
        { k: 'bulwark', name: 'Iron Bulwark', req: 12, desc: '+20% Armor rating', c: '#94a3b8' },
      ];
      const devLvl = saveData.skills.devotion.lvl;
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Devotion Auras</span><span class="tabular">Spirit: ${Math.floor(saveData.player.sp)}/${getMaxSp()}</span></h3>
        ${auras
          .map((a) => {
            const on = state.activeWards[a.k];
            const locked = devLvl < a.req;
            return `
            <button class="stone-btn ${on ? 'active' : ''}" type="button" data-aura="${a.k}" ${locked ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;text-align:left;">
              <span><strong style="color:${a.c};">${a.name}</strong><div style="font-size:10px;color:var(--text-muted);font-weight:normal;">${a.desc}</div></span>
              <span style="font-size:11px;">${locked ? `Lv.${a.req}` : on ? 'ACTIVE' : 'OFF'}</span>
            </button>`;
          })
          .join('')}`;
    } else if (tab === 'pets') {
      const active = getActivePet();
      const activeDef = active ? PETS_DEF[active.id] : null;
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Familiars &amp; Pets</span><span>${saveData.pets.length} Owned</span></h3>
        ${
          active && activeDef
            ? `
          <div class="stone-card" style="border-color:var(--brass);">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              ${getPetSvg(active.id, 38)}
              <div>
                <div style="font-weight:700;color:var(--brass-bright);">${activeDef.name} (${'★'.repeat(active.stars)})</div>
                <div style="font-size:11px;" class="tabular">Lv.${active.level} · XP ${active.xp}/${active.level * 45}</div>
                <div style="font-size:10px;text-transform:capitalize;color:#c4b5fd;">${activeDef.rarity} · +${Math.round(activeDef.damageBoost * 100)}% power</div>
                <div style="font-size:10px;color:#a7f3d0;">${activeDef.perk}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button id="btn-pet-spec" class="stone-btn primary" type="button" ${state.familiarEnergy < 100 ? 'disabled' : ''} style="flex:1;">
                ${activeDef.specName} (${Math.round(state.familiarEnergy)}%)
              </button>
              <button id="btn-pet-dismiss" class="stone-btn" type="button">Dismiss</button>
            </div>
          </div>`
            : `<div class="stone-card" style="color:var(--text-muted);">No active familiar summoned.</div>`
        }
        <div style="font-size:11px;color:var(--text-muted);margin:6px 0 4px;">Pet Roster:</div>
        ${saveData.pets
          .map((p) => {
            const d = PETS_DEF[p.id];
            const isAct = p.uid === saveData.activePetUid;
            const inDaycare = saveData.daycare.includes(p.uid);
            return `
            <div class="stone-card" style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;">
              <div style="display:flex;align-items:center;gap:6px;">
                ${getPetSvg(p.id, 24)}
                <div>
                  <div style="font-size:12px;font-weight:600;">${d.name} ${'★'.repeat(p.stars)}</div>
                  <div style="font-size:10px;color:var(--text-muted);">Lv.${p.level} · <span style="text-transform:capitalize;">${d.rarity}</span> ${inDaycare ? '· In Daycare' : ''}</div>
                </div>
              </div>
              <button class="stone-btn ${isAct ? 'active' : ''}" type="button" data-summon-pet="${p.uid}" ${inDaycare || isAct ? 'disabled' : ''} style="padding:3px 8px;font-size:11px;">
                ${isAct ? 'Active' : inDaycare ? 'Daycare' : 'Summon'}
              </button>
            </div>`;
          })
          .join('')}`;
    } else if (tab === 'log') {
      const allUniques = new Set<string>();
      COLLECTION_CATEGORIES.forEach((c) => c.items.forEach((i) => allUniques.add(i)));
      const obtainedTotal = Array.from(allUniques).filter((k) => (saveData.collectionLog[k] || 0) > 0).length;
      const cat = COLLECTION_CATEGORIES.find((c) => c.id === state.selectedClogCat) || COLLECTION_CATEGORIES[0];
      const catObtained = cat.items.filter((k) => (saveData.collectionLog[k] || 0) > 0).length;
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Collection Log</span><span class="tabular">${obtainedTotal} / ${allUniques.size}</span></h3>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;">
          ${COLLECTION_CATEGORIES.map(
            (c) => `
            <button class="stone-btn ${c.id === cat.id ? 'active' : ''}" type="button" data-clog-cat="${c.id}" style="padding:3px 7px;font-size:11px;">${c.name}</button>`,
          ).join('')}
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">${cat.name}: <strong class="tabular" style="color:var(--brass-bright);">${catObtained} / ${cat.items.length}</strong></div>
        <div class="clog-grid">
          ${cat.items
            .map((k) => {
              const count = saveData.collectionLog[k] || 0;
              return `
              <div class="clog-slot ${count > 0 ? 'unlocked' : 'locked'}" data-item-tip="${k}">
                ${getItemSvg(k, 30)}
                ${count > 0 ? `<span class="inv-qty tabular">x${formatQty(count)}</span>` : ''}
              </div>`;
            })
            .join('')}
        </div>`;
    } else if (tab === 'settings') {
      const skillsMastered = areAllSkillsMaxed(saveData.skills);
      container.innerHTML = `
        <h3 class="panel-section-title"><span>Save &amp; Settings</span></h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <button id="btn-save-now" class="stone-btn primary" type="button">Save Now</button>
          <button id="btn-load-now" class="stone-btn" type="button">Load Save</button>
          <button id="btn-toggle-autosave" class="stone-btn ${state.settings.autoSave ? 'active' : ''}" type="button">Auto-Save: ${state.settings.autoSave ? 'ON' : 'OFF'}</button>
          <button id="btn-toggle-sfx" class="stone-btn ${!state.settings.muted ? 'active' : ''}" type="button">Sound FX: ${state.settings.muted ? 'MUTED' : 'ON'}</button>
        </div>
        <div class="stone-card">
          <div style="font-size:11px;font-weight:600;margin-bottom:5px;">New Game+ · Cycle ${saveData.newGamePlusCount || 0}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;color:var(--text-muted);">${skillsMastered ? 'Mastery complete. Start a fresh adventure while keeping your skills.' : `Requires the original 14 skills at Lv.${MAX_SKILL_LEVEL}; Inquisition is still in development.`}</span>
            <button id="btn-new-game-plus" class="stone-btn danger" type="button" ${skillsMastered ? '' : 'disabled'}>Begin NG+</button>
          </div>
        </div>
        <div class="stone-card" style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11px;">Starter Zone Tutorial</span>
          <button id="btn-replay-tutorial" class="stone-btn" type="button" style="font-size:10px;padding:4px 8px;">Replay Guide</button>
        </div>
        <div class="stone-card">
          <div style="font-size:11px;margin-bottom:5px;font-weight:600;">Backup Your Save</div>
          <div style="font-size:10px;color:#fcd34d;margin-bottom:6px;line-height:1.4;">⚠ Your progress is stored only in this browser. Clearing browser data, using private mode, or switching browsers/devices will erase it. Download a backup file regularly.</div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <button id="btn-download-save" class="stone-btn primary" type="button" style="flex:1;">Download Backup</button>
            <button id="btn-import-file" class="stone-btn" type="button" style="flex:1;">Restore from File</button>
          </div>
          <input id="import-file-input" type="file" accept=".json,application/json" style="display:none;" />
          <div style="font-size:11px;margin-bottom:5px;font-weight:600;">Export / Import Save JSON</div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <button id="btn-export-save" class="stone-btn" type="button" style="flex:1;">Export Save (Copy)</button>
            <button id="btn-import-save" class="stone-btn" type="button" style="flex:1;">Import JSON</button>
          </div>
          <textarea id="import-json-box" rows="3" placeholder="Paste save JSON here to import..." style="width:100%;background:#121629;color:#eef2ff;border:1px solid #4a568a;border-radius:4px;padding:5px;font-family:var(--font-mono);font-size:10px;resize:none;"></textarea>
        </div>
        <div class="stone-card">
          ${
            !state.resetConfirm
              ? `<button id="btn-reset-ask" class="stone-btn danger" type="button" style="width:100%;">Reset Save Data</button>`
              : `<div style="font-size:11px;color:#fca5a5;margin-bottom:6px;">Erase all saved progress and restart at Lv.1?</div>
               <div style="display:flex;gap:6px;">
                 <button id="btn-reset-confirm" class="stone-btn danger" type="button" style="flex:1;">Confirm Reset</button>
                 <button id="btn-reset-cancel" class="stone-btn" type="button" style="flex:1;">Cancel</button>
               </div>`
          }
        </div>`;
    }
  }

  // === MODALS ===
  function closeAllModals() {
    state.openModal = null;
    state.activeStation = null;
    state.activeNpcId = null;
    state.autoCraft = null;
    state.waypointUseCrystal = false;
    const tip = document.getElementById('item-tooltip');
    if (tip) tip.style.display = 'none';
    document.querySelectorAll('.world-modal').forEach((m) => m.classList.remove('open'));
    if (state.activeTab === 'inventory') renderActiveTab();
    positionTutorialPointer();
  }

  function movePlayerTo(x: number, y: number) {
    saveData.player.x = x;
    saveData.player.y = y;
    state.playerVis = { x, y };
    cam.x = x * TILE_SIZE + TILE_SIZE / 2;
    cam.y = y * TILE_SIZE + TILE_SIZE / 2;
    state.petWorldPos = { x: x - 1, y };
    state.petVis = { x: x - 1, y };
    state.squadRuntime.forEach((member) => {
      member.x = x;
      member.y = y;
      member.visX = x;
      member.visY = y;
    });
    state.path = [];
    state.combatTargetUid = null;
    state.dummyCombatTarget = null;
    state.pendingAction = null;
    state.gatherTask = null;
    state.bagSkillTask = null;
    state.lavaHazards = [];
    closeAllModals();
    if (!isHouseInterior(x, y)) revealFogCircle(fogGrid, MAP_W, MAP_H, x, y, 20);
    renderHUD();
    renderMinimap();
    if (state.settings.autoSave) saveToStorage(true);
  }

  function renderHouseModal() {
    const body = document.getElementById('modal-house-body');
    const house = HOUSES.find((entry) => entry.id === selectedHouseId);
    if (!body || !house) return;
    const owned = saveData.houseId === house.id;
    const current = HOUSES.find((entry) => entry.id === saveData.houseId);
    body.innerHTML = `
      <div class="stone-card" style="padding:18px;text-align:center;border-color:#c99d3b;">
        <div style="font-size:22px;color:#ffe175;font-weight:800;">${escapeHtml(house.name)} House</div>
        <p style="color:#cbd5e1;line-height:1.6;">A private home with a wardrobe, bank, waypoint, Gambit Shop, salon, cooking hearth, shrine and pet daycare.</p>
        ${owned
          ? '<p style="color:#86efac;">This is your home.</p><button class="stone-btn primary" type="button" data-house-enter>Enter House</button>'
          : `<p style="color:#fde68a;">Price: ${HOUSE_PRICE.toLocaleString()} Crystal Coins (bag and bank)</p>
             ${current ? `<p style="color:#fca5a5;">Buying this house replaces your home in ${escapeHtml(current.name)}. No refund is given.</p>` : ''}
             <button class="stone-btn primary" type="button" data-house-buy>Buy House</button>`}
      </div>`;
  }

  function renderWardrobeModal() {
    const body = document.getElementById('modal-wardrobe-body');
    if (!body) return;
    body.innerHTML = `
      <div style="padding:12px;">
        <p style="color:#cbd5e1;">Redeem cosmetic tokens to unlock outfits. Outfits change your appearance only; your equipment and stats stay the same.</p>
        <button class="stone-btn" type="button" data-outfit="none" ${!saveData.equippedOutfit ? 'disabled' : ''}>Show Equipped Gear</button>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px;">
          ${OUTFITS.map((outfit) => {
            const unlocked = saveData.cosmeticUnlocks?.includes(outfit.id);
            const equipped = saveData.equippedOutfit === outfit.id;
            return `<div class="stone-card" style="text-align:center;border-color:${outfit.color};padding:10px;">
              <canvas data-outfit-preview="${outfit.id}" width="130" height="130" style="width:100px;height:100px;"></canvas>
              <div style="font-weight:800;color:#ffe175;">${escapeHtml(outfit.name)}</div>
              <div style="font-size:11px;color:#cbd5e1;">${unlocked ? (equipped ? 'Equipped' : 'Unlocked') : `Locked · monster Lv.${outfit.minLevel}+`}</div>
              <button class="stone-btn ${unlocked && !equipped ? 'primary' : ''}" type="button" data-outfit="${outfit.id}" ${!unlocked || equipped ? 'disabled' : ''}>${equipped ? 'Equipped' : unlocked ? 'Wear Outfit' : 'Locked'}</button>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    for (const outfit of OUTFITS) {
      const canvas = body.querySelector<HTMLCanvasElement>(`[data-outfit-preview="${outfit.id}"]`);
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) continue;
      const visuals = getOutfitVisuals({ ...saveData, equippedOutfit: outfit.id, cosmeticUnlocks: [outfit.id] });
      drawCharacterPreview2D(ctx, canvas.width / 2, 70, 1.7, { ...visuals, skipGroundAura: true });
    }
  }

  function openNpcDialogue(npc: TownNpcEntity) {
    state.activeNpcId = npc.uid;
    state.npcDialogueLine = 0;
    npc.activeBark = npc.dialogue[0] || npc.barks[0] || null;
    npc.barkTimer = 6;
    AudioFX.click();
    openModal('npc');
    if (npc.name === 'Broker Vesper' && npc.regionId === 'haven') markTutorialProgress('meet_inquisition_broker');
  }

  function renderNpcDialogueModal() {
    const npc = townNpcs.find((n) => n.uid === state.activeNpcId);
    const titleEl = document.getElementById('modal-npc-title');
    const bodyEl = document.getElementById('modal-npc-body');
    if (!npc || !bodyEl) return;
    const race = getRaceBonuses(npc.appearance.race);
    const regionLabel = npc.regionId.charAt(0).toUpperCase() + npc.regionId.slice(1);
    if (titleEl) titleEl.textContent = `${npc.name} — ${npc.role}`;
    const lineIdx = state.npcDialogueLine % Math.max(1, npc.dialogue.length);
    const quote = npc.dialogue[lineIdx] || npc.barks[0] || 'Safe travels, adventurer.';
    const stationLabelMap: Record<string, string> = {
      shop: 'Open Supply Shop',
      bank: 'Open Royal Bank Vault',
      furnace: 'Smelt at Furnace',
      anvil: 'Smith at Anvil',
      workbench: 'Use Crafting Workbench',
      tanning: 'Use Tanning Rack',
      cooking: 'Use Cooking Range',
      gambit_shop: 'Browse Gambit Shop',
      gambits: 'Edit Tactical Gambits',
      customizer: 'Use Makeover Mirror',
      bounty: 'Check Bounty Board',
      daycare: 'Open Pet Daycare Pen',
      waypoint: 'Astral Waypoint Network',
      exchange: 'Open Marketplace',
    };
    const resolvedActions =
      npc.stationActions && npc.stationActions.length > 0
        ? npc.stationActions
        : npc.stationAction
          ? [{ id: npc.stationAction, label: stationLabelMap[npc.stationAction] || `Open ${npc.stationAction}` }]
          : [];

    bodyEl.innerHTML = `
      <div style="display:flex;gap:14px;align-items:flex-start;">
        <div style="flex-shrink:0;text-align:center;">
          <div style="width:116px;height:126px;border-radius:8px;overflow:hidden;border:1px solid #4a568a;background:#15192c;display:flex;align-items:center;justify-content:center;">
            <canvas id="npc-portrait-canvas" width="116" height="126"></canvas>
          </div>
          <div style="font-size:10px;color:#fde68a;font-weight:700;margin-top:5px;">${escapeHtml(race.name)}</div>
          <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(regionLabel)}</div>
        </div>
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:13px;line-height:1.5;color:#eef2ff;background:#161b30;border:1px solid #39446e;border-radius:7px;padding:10px 12px;">
            “${escapeHtml(quote)}”
          </div>
          <div style="font-size:10px;color:var(--text-muted);">
            Topic ${lineIdx + 1} of ${Math.max(1, npc.dialogue.length)} · ${escapeHtml(npc.role)}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
            ${
              npc.dialogue.length > 1
                ? `<button id="btn-npc-next" class="stone-btn" type="button" style="font-size:11px;padding:5px 10px;">Next Story</button>`
                : ''
            }
            ${resolvedActions
              .map(
                (act, idx) =>
                  `<button id="btn-npc-station-${idx}" class="stone-btn primary" type="button" data-npc-station="${escapeHtml(act.id)}" style="font-size:11px;padding:5px 10px;">${escapeHtml(act.label || stationLabelMap[act.id] || `Open ${act.id}`)}</button>`,
              )
              .join('')}
            ${
              npc.blessingDesc
                ? `<button id="btn-npc-bless" class="stone-btn primary" type="button" style="font-size:11px;padding:5px 10px;">Receive Blessing</button>`
                : ''
            }
          </div>
          ${
            npc.blessingDesc
              ? `<div style="font-size:10px;color:#86efac;">${escapeHtml(npc.blessingDesc)}</div>`
              : ''
          }
        </div>
      </div>
    `;

    const pCanvas = document.getElementById('npc-portrait-canvas') as HTMLCanvasElement | null;
    if (pCanvas) {
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        pCtx.fillStyle = '#15192c';
        pCtx.fillRect(0, 0, pCanvas.width, pCanvas.height);
        const grad = pCtx.createRadialGradient(58, 56, 8, 58, 56, 62);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
        grad.addColorStop(1, 'rgba(21, 25, 44, 0)');
        pCtx.fillStyle = grad;
        pCtx.fillRect(0, 0, pCanvas.width, pCanvas.height);
        drawCharacterPreview2D(pCtx, pCanvas.width / 2, pCanvas.height / 2 + 22, 3.85, {
          appearance: npc.appearance,
          equipment: npc.equipment,
          timeSec: performance.now() / 1000,
          walkPhase: 0,
          skipGroundAura: true,
          portraitZoom: true,
        });
      }
    }
  }

  function requireMarketplaceAccess(): boolean {
    const level = getCombatLevel();
    if (isMarketplaceUnlocked(level)) return true;
    logChat(`Marketplace unlocks at Combat Lv.${MARKET_UNLOCK_LEVEL}. Your Combat Lv. is ${level}.`, 'chat-spirit', 'general');
    return false;
  }

  function openModal(kind: string, opts?: { useCrystal?: boolean }) {
    if (kind === 'exchange' && !requireMarketplaceAccess()) return;
    if ((kind === 'gambits' || kind === 'gambit_shop') && !isGambitSystemUnlocked(getCombatLevel())) {
      AudioFX.click();
      logChat(
        `Tactical Gambits and your first companion (Sir Kaelen — Vanguard) unlock at Combat Lv.${GAMBIT_UNLOCK_LEVEL}! Current Combat Lv.${getCombatLevel()}.`,
        'chat-spirit',
        'general',
      );
      return;
    }
    const keepNpcId = kind === 'npc' ? state.activeNpcId : null;
    closeAllModals();
    state.activeNpcId = keepNpcId;
    state.gatherTask = null;
    state.bagSkillTask = null;
    state.waypointUseCrystal = Boolean(opts?.useCrystal);
    const curTip = document.getElementById('cursor-tooltip');
    if (curTip) curTip.style.display = 'none';
    state.openModal = kind;
    if (kind === 'house') {
      document.getElementById('modal-house')?.classList.add('open');
      renderHouseModal();
    } else if (kind === 'wardrobe') {
      document.getElementById('modal-wardrobe')?.classList.add('open');
      renderWardrobeModal();
    } else if (kind === 'shop') {
      document.getElementById('modal-shop')?.classList.add('open');
      renderShopModal();
      setActiveTab('inventory');
    } else if (kind === 'bank') {
      document.getElementById('modal-bank')?.classList.add('open');
      renderBankModal();
      setActiveTab('inventory');
    } else if (kind === 'daycare') {
      document.getElementById('modal-daycare')?.classList.add('open');
      renderDaycareModal();
    } else if (kind === 'customizer') {
      document.getElementById('modal-customizer')?.classList.add('open');
      renderCustomizerModal({ resetScroll: true });
    } else if (kind === 'npc') {
      document.getElementById('modal-npc-dialogue')?.classList.add('open');
      renderNpcDialogueModal();
    } else if (kind === 'bounty') {
      document.getElementById('modal-bounty')?.classList.add('open');
      renderBountyModal();
    } else if (kind === 'inquisition') {
      state.inquisitionShopOpen = false;
      const iq = inquisitionState();
      if (!iq.active) {
        const result = openInquisitionBoard(iq, HAVEN_INQUISITION_TASKS, 1, saveData.skills.inquisition.lvl);
        if (!result.ok) logChat(result.error, 'chat-combat', 'general');
        else if (state.settings.autoSave) saveToStorage(true);
      }
      document.getElementById('modal-inquisition')?.classList.add('open');
      renderInquisitionModal();
    } else if (kind === 'waypoint') {
      document.getElementById('modal-waypoint')?.classList.add('open');
      renderWaypointModal();
    } else if (kind === 'worldmap') {
      document.getElementById('modal-worldmap')?.classList.add('open');
      renderWorldMapModal();
    } else if (kind === 'gambits') {
      document.getElementById('modal-gambits')?.classList.add('open');
      renderGambitsModal();
    } else if (kind === 'gambit_shop') {
      document.getElementById('modal-gambit-shop')?.classList.add('open');
      renderGambitShopModal();
    } else if (kind === 'gambit_guide') {
      document.getElementById('modal-gambit-guide')?.classList.add('open');
    } else if (kind === 'skill_guide') {
      document.getElementById('modal-skill-guide')?.classList.add('open');
      renderSkillGuideModal();
    } else if (kind === 'exchange') {
      document.getElementById('modal-marketplace')?.classList.add('open');
      renderMarketplaceModal();
    } else {
      state.activeStation = kind;
      document.getElementById('modal-station')?.classList.add('open');
      renderStationAutoCraftBar();
      renderStationModal();
    }
    positionTutorialPointer();
  }

  function deliverMarketGoods(goldAmt: number, itemId: string | null, itemQty: number) {
    if (goldAmt > 0) {
      if (hasSpaceFor('coins', goldAmt)) {
        addItem('coins', goldAmt);
      } else {
        const banked = addItemToBank('coins', goldAmt);
        if (banked < goldAmt) {
          const dropped = goldAmt - banked;
          spawnGroundLoot(saveData.player.x, saveData.player.y, 'coins', dropped);
          logChat(`Royal Bank full — ${dropped.toLocaleString()} Crystal Coins dropped nearby.`, 'chat-combat', 'general');
        }
      }
    }
    if (itemId && itemQty > 0) {
      if (hasSpaceFor(itemId, itemQty)) {
        addItem(itemId, itemQty);
      } else {
        const banked = addItemToBank(itemId, itemQty);
        if (banked > 0) {
          logChat(`Bag full — delivered ${banked}x ${ITEMS_DEF[itemId]?.name || itemId} to your Royal Bank.`, 'chat-save', 'general');
        }
        if (banked < itemQty) {
          spawnGroundLoot(saveData.player.x, saveData.player.y, itemId, itemQty - banked);
          logChat(`Royal Bank full — remaining ${itemQty - banked}x ${ITEMS_DEF[itemId]?.name || itemId} dropped nearby.`, 'chat-combat', 'general');
        }
      }
    }
  }

  function renderMarketplaceModal() {
    if (!saveData.marketplace) saveData.marketplace = createInitialMarketplace();
    const mkt = saveData.marketplace;
    const goldReadout = document.getElementById('market-gold-readout');
    if (goldReadout) {
      const coins = getTotalCoinsAvailable();
      goldReadout.textContent = `${formatStackQty(coins)} Crystal Coins`;
      applyStackQtyTier(goldReadout, coins);
    }

    const tabBar = document.getElementById('market-tab-bar');
    if (tabBar) {
      const openCnt = mkt.orders.length;
      tabBar.querySelectorAll<HTMLButtonElement>('[data-mkt-tab]').forEach((btn) => {
        const t = btn.dataset.mktTab;
        btn.classList.toggle('primary', t === state.marketTab);
        if (t === 'orders') {
          btn.textContent = openCnt > 0 ? `My Orders & History (${openCnt})` : 'My Orders & History';
        }
      });
    }

    const body = document.getElementById('modal-marketplace-body');
    if (!body) return;

    if (state.marketTab === 'browse') {
      const q = state.marketSearch.trim().toLowerCase();
      const rows = MARKET_CATALOG_IDS.filter((id) => {
        const def = ITEMS_DEF[id];
        if (!def || !mkt.items[id] || !isPlayerTradable(id)) return false;
        if (state.marketCat !== 'all' && getMarketCategoryForItem(id) !== state.marketCat) return false;
        if (q && !def.name.toLowerCase().includes(q) && !id.toLowerCase().includes(q)) return false;
        return true;
      });
      if (rows.length > 0 && !rows.includes(state.marketSelectedId)) {
        state.marketSelectedId = rows[0];
      }
      const selId = state.marketSelectedId;
      const selDef = ITEMS_DEF[selId];
      const selState = ensureMarketItem(mkt, selId);
      const selPct = selState ? getMarketPriceChangePct(selState) : 0;

      body.innerHTML = `
        <div class="market-toolbar">
          <input id="market-search-input" class="market-search" type="text" placeholder="Search ores, food, gear, cosmetics..." value="${escapeHtml(state.marketSearch)}" />
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${MARKET_CATEGORIES.map(
              (c) => `<button class="stone-btn ${state.marketCat === c.id ? 'active' : ''}" type="button" data-mkt-cat="${c.id}" style="padding:3px 7px;font-size:10px;">${c.label}</button>`,
            ).join('')}
          </div>
        </div>
        <div class="market-split">
          <div class="market-list">
            ${
              rows.length === 0
                ? `<div class="stone-card" style="color:var(--text-muted);text-align:center;padding:16px;">No items match your filter.</div>`
                : rows
                    .map((id) => {
                      const def = ITEMS_DEF[id];
                      const st = mkt.items[id];
                      const pct = getMarketPriceChangePct(st);
                      const trendCls = pct >= 0 ? 'up' : 'down';
                      const activeCls = id === selId ? 'selected' : '';
                      return `
                        <button type="button" class="market-row ${activeCls}" data-mkt-select="${id}" data-item-tip="${id}">
                          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                            ${getItemSvg(id, 26)}
                            <div style="min-width:0;text-align:left;">
                              <div class="market-row-name">${escapeHtml(def.name)}</div>
                              <div class="market-row-sub">Bid ${st.bidPrice} CC · Ask ${st.askPrice} CC · Vol ${formatQty(st.volume24h)}</div>
                            </div>
                          </div>
                          <div class="market-row-right">
                            ${buildSparklineSvg(st.history, 66, 20)}
                            <div style="text-align:right;min-width:58px;">
                              <div class="tabular" style="font-weight:700;color:#67e8f9;font-size:12px;">${formatQty(st.price)} CC</div>
                              <div class="market-trend ${trendCls} tabular">${pct >= 0 ? '+' : ''}${pct}%</div>
                            </div>
                          </div>
                        </button>`;
                    })
                    .join('')
            }
          </div>
          ${
            selDef && selState
              ? `
            <div class="market-ticket">
              <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px;">
                <div style="width:42px;height:42px;border-radius:8px;background:#101526;border:1px solid #4a568a;display:flex;align-items:center;justify-content:center;">
                  ${getItemSvg(selId, 32)}
                </div>
                <div style="min-width:0;">
                  <div style="font-weight:700;color:#fef3c7;font-size:13px;">${escapeHtml(selDef.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">Owned: <strong class="tabular" style="color:#fff;">${formatQty(countItem(selId))}</strong> · 24h: <span class="market-trend ${selPct >= 0 ? 'up' : 'down'}">${selPct >= 0 ? '+' : ''}${selPct}%</span></div>
                </div>
              </div>
              <div style="background:#0f1424;border:1px solid #2e385c;border-radius:6px;padding:8px;margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-muted);margin-bottom:4px;">
                  <span>Price Trend</span>
                  <span>Guide: <strong style="color:#67e8f9;">${selState.price} CC</strong></span>
                </div>
                <div style="display:flex;justify-content:center;">${buildSparklineSvg(selState.history, 210, 46)}</div>
                <div style="display:flex;justify-content:space-between;font-size:10px;margin-top:5px;color:#94a3b8;">
                  <span>Instant Sell Bid: <strong style="color:#34d399;">${selState.bidPrice} CC</strong></span>
                  <span>Instant Buy Ask: <strong style="color:#fbbf24;">${selState.askPrice} CC</strong></span>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
                <label style="font-size:10px;color:var(--text-muted);display:flex;flex-direction:column;gap:3px;">
                  Quantity
                  <input id="mkt-buy-qty" class="market-num-input" type="number" min="1" max="999" value="1" />
                </label>
                <label style="font-size:10px;color:var(--text-muted);display:flex;flex-direction:column;gap:3px;">
                  Limit Price (g/ea)
                  <input id="mkt-buy-price" class="market-num-input" type="number" min="1" max="999999" value="${selState.price}" />
                </label>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;">
                <button id="btn-mkt-instant-buy" class="stone-btn primary" type="button" data-item-id="${selId}">
                  Instant Buy @ ${selState.askPrice} CC/ea
                </button>
                <button id="btn-mkt-limit-buy" class="stone-btn" type="button" data-item-id="${selId}">
                  Post Limit Buy Order (Escrow)
                </button>
              </div>
              <div style="font-size:10px;color:var(--text-muted);margin-top:8px;line-height:1.4;">
                Crystal Coins are held in escrow until your order fills or is cancelled. Collect filled items in <strong>My Orders</strong>.
              </div>
            </div>`
              : ''
          }
        </div>`;
    } else if (state.marketTab === 'sell') {
      const invTotals = new Map<string, number>();
      for (const s of saveData.inventory) {
        if (!s || s.id === 'coins' || !isPlayerTradable(s.id)) continue;
        invTotals.set(s.id, (invTotals.get(s.id) || 0) + s.qty);
      }
      const entries = Array.from(invTotals.entries());
      body.innerHTML =
        entries.length === 0
          ? `<div class="stone-card" style="color:var(--text-muted);text-align:center;padding:24px;">No tradeable items in your Inventory right now. Gather resources or defeat monsters to list loot!</div>`
          : `
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">
              Sell items immediately at the current Bid price, or list a Limit Sell order above market for higher profit.
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${entries
                .map(([id, owned]) => {
                  const def = ITEMS_DEF[id];
                  const st = ensureMarketItem(mkt, id);
                  if (!def || !st) return '';
                  return `
                    <div class="market-sell-row" data-item-tip="${id}">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                        ${getItemSvg(id, 28)}
                        <div style="min-width:0;">
                          <div style="font-weight:700;font-size:12px;color:#f8fafc;">${escapeHtml(def.name)} <span class="tabular" style="color:#93c5fd;">(x${formatQty(owned)})</span></div>
                          <div style="font-size:10px;color:var(--text-muted);">Guide ${st.price} CC · Instant Bid <strong style="color:#34d399;">${st.bidPrice} CC</strong></div>
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                        <input class="market-num-input" style="width:52px;" type="number" min="1" max="${owned}" value="${Math.min(owned, 1)}" data-sell-qty="${id}" aria-label="Quantity to sell" />
                        <input class="market-num-input" style="width:68px;" type="number" min="1" max="999999" value="${Math.max(st.price, Math.round(st.price * 1.06))}" data-sell-price="${id}" aria-label="Limit sell price" />
                        <button class="stone-btn primary" type="button" data-mkt-instant-sell="${id}" style="padding:4px 8px;font-size:11px;">Sell Now (${st.bidPrice} CC)</button>
                        <button class="stone-btn" type="button" data-mkt-limit-sell="${id}" style="padding:4px 8px;font-size:11px;">List Order</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`;
    } else {
      body.innerHTML = `
        <div style="font-size:11px;font-weight:700;color:#fde68a;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">
          Active &amp; Unclaimed Orders (${mkt.orders.length}/8)
        </div>
        ${
          mkt.orders.length === 0
            ? `<div class="stone-card" style="color:var(--text-muted);margin-bottom:12px;">No active orders. Place a Buy or Sell order to trade across Aetherglen.</div>`
            : `
              <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;">
                ${mkt.orders
                  .map((ord) => {
                    const def = ITEMS_DEF[ord.itemId];
                    const pct = Math.min(100, Math.round((ord.filledQty / Math.max(1, ord.qty)) * 100));
                    const canCollect = ord.claimGold > 0 || ord.claimItems > 0;
                    const badgeCol = ord.side === 'buy' ? '#38bdf8' : '#fbbf24';
                    return `
                      <div class="market-order-card">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                          <div style="display:flex;align-items:center;gap:8px;">
                            ${getItemSvg(ord.itemId, 26)}
                            <div>
                              <div style="font-size:12px;font-weight:700;">
                                <span style="color:${badgeCol};text-transform:uppercase;">${ord.side}</span>
                                ${escapeHtml(def?.name || ord.itemId)}
                                <span class="tabular" style="color:var(--text-muted);font-weight:500;">(${ord.filledQty}/${ord.qty} @ ${ord.unitPrice} CC)</span>
                              </div>
                              <div style="font-size:10px;color:var(--text-muted);">
                                Status: <strong style="color:${ord.status === 'filled' ? '#4ade80' : '#fde047'};">${ord.status.toUpperCase()}</strong>
                                ${ord.claimItems > 0 ? ` · Ready: <strong style="color:#86efac;">${ord.claimItems}x</strong>` : ''}
                                ${ord.claimGold > 0 ? ` · Ready: <strong style="color:#67e8f9;">${formatQty(ord.claimGold)} CC</strong>` : ''}
                              </div>
                            </div>
                          </div>
                          <div style="display:flex;gap:5px;">
                            ${canCollect ? `<button class="stone-btn primary" type="button" data-mkt-collect="${ord.id}" style="padding:4px 9px;font-size:11px;">Collect</button>` : ''}
                            ${ord.status !== 'filled' ? `<button class="stone-btn danger" type="button" data-mkt-cancel="${ord.id}" style="padding:4px 8px;font-size:11px;">Cancel</button>` : ''}
                          </div>
                        </div>
                        <div class="xp-track" style="height:5px;margin-top:6px;"><div class="xp-fill" style="width:${pct}%;background:${ord.status === 'filled' ? '#22c55e' : badgeCol};"></div></div>
                      </div>`;
                  })
                  .join('')}
              </div>`
        }
        <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">
          Recent Exchange Ledger (${mkt.history.length})
        </div>
        ${
          mkt.history.length === 0
            ? `<div class="stone-card" style="color:var(--text-muted);font-size:11px;">Completed trades will appear here.</div>`
            : `
              <div style="display:flex;flex-direction:column;gap:4px;">
                ${mkt.history
                  .slice(0, 14)
                  .map((tx) => {
                    const def = ITEMS_DEF[tx.itemId];
                    return `
                      <div class="market-tx-row">
                        <span><strong style="color:${tx.side === 'buy' ? '#38bdf8' : '#34d399'};">${tx.side.toUpperCase()}</strong> ${tx.qty}x ${escapeHtml(def?.name || tx.itemId)} <span style="color:var(--text-muted);">(${escapeHtml(tx.note)})</span></span>
                        <span class="tabular" style="color:#67e8f9;font-weight:600;">${formatQty(tx.totalGold)} CC @ ${tx.unitPrice} CC</span>
                      </div>`;
                  })
                  .join('')}
              </div>`
        }`;
    }
  }

  function countItemIncludingBank(id: string): number {
    let total = countItem(id);
    for (const b of saveData.bank) {
      if (b && b.id === id) total += b.qty;
    }
    return total;
  }

  function openSkillGuide(skillId: string) {
    state.activeSkillGuideId = skillId;
    state.activeSkillGuideCat = 'All';
    openModal('skill_guide');
  }

  function renderSkillGuideModal() {
    const skillId = state.activeSkillGuideId || 'smithing';
    const def = SKILLS_DEF.find((s) => s.id === skillId) || SKILLS_DEF[0];
    const sk = saveData.skills[def.id] || { lvl: 1, xp: 0 };
    const titleEl = document.getElementById('modal-skill-guide-title');
    const switchEl = document.getElementById('skill-guide-switcher');
    const bodyEl = document.getElementById('modal-skill-guide-body');
    if (!bodyEl) return;

    if (titleEl) {
      titleEl.innerHTML = `${getSkillSvg(def.id, 22)}<span>${escapeHtml(def.name)} Unlock Guide</span>`;
    }

    if (switchEl) {
      switchEl.innerHTML = SKILLS_DEF.map(
        (s) => `
          <button
            type="button"
            role="tab"
            aria-selected="${s.id === def.id ? 'true' : 'false'}"
            aria-label="${escapeHtml(s.name)} Guide"
            title="${escapeHtml(s.name)} (Lv.${saveData.skills[s.id]?.lvl || 1})"
            class="sg-switch-btn ${s.id === def.id ? 'active' : ''}"
            data-sg-skill="${s.id}"
          >${getSkillSvg(s.id, 20)}</button>
        `,
      ).join('');
    }

    const entries = getSkillUnlockEntries(def.id);
    const categories = ['All', ...Array.from(new Set(entries.map((e) => e.category)))];
    if (!categories.includes(state.activeSkillGuideCat)) {
      state.activeSkillGuideCat = 'All';
    }
    const filtered =
      state.activeSkillGuideCat === 'All'
        ? entries
        : entries.filter((e) => e.category === state.activeSkillGuideCat);

    const curFloor = xpForLevel(sk.lvl);
    const nextFloor = sk.lvl >= MAX_SKILL_LEVEL ? curFloor : xpForLevel(sk.lvl + 1);
    const xpLeft = sk.lvl >= MAX_SKILL_LEVEL ? 0 : Math.max(0, nextFloor - sk.xp);
    const pct =
      sk.lvl >= MAX_SKILL_LEVEL
        ? 100
        : Math.max(0, Math.min(100, ((sk.xp - curFloor) / Math.max(1, nextFloor - curFloor)) * 100));
    const unlockedCount = entries.filter((e) => sk.lvl >= e.level).length;

    const renderEntryIcon = (entry: SkillUnlockEntry): string => {
      if (entry.itemId && ITEMS_DEF[entry.itemId]) return getItemSvg(entry.itemId, 28);
      if (entry.petId && PETS_DEF[entry.petId]) return getPetSvg(entry.petId, 28);
      if (entry.auraColor) {
        return `<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="${entry.auraColor}" opacity="0.22"/><polygon points="16,4 19.5,12.5 28,16 19.5,19.5 16,28 12.5,19.5 4,16 12.5,12.5" fill="${entry.auraColor}" stroke="#140f1f" stroke-width="1.4"/></svg>`;
      }
      return getSkillSvg(def.id, 24);
    };

    const renderInlineIngredients = (entry: SkillUnlockEntry): string => {
      const ings = entry.ingredients || entry.craftHint?.ingredients;
      if (!ings || ings.length === 0) return escapeHtml(entry.summary);
      const matsStr = ings
        .map((ing) => `${ITEMS_DEF[ing.itemId]?.name || ing.itemId} ×${ing.qty}`)
        .join(' · ');
      return `${escapeHtml(entry.summary)} — ${escapeHtml(matsStr)}`;
    };

    bodyEl.innerHTML = `
      <div class="sg-summary-bar">
        <div class="sg-summary-left">
          <div class="sg-ico-box" style="width:42px;height:42px;">${getSkillSvg(def.id, 30)}</div>
          <div style="min-width:0;">
            <div class="sg-summary-title">${escapeHtml(def.name)} · Lv.${sk.lvl} / ${MAX_SKILL_LEVEL}</div>
            <div class="sg-summary-meta">
              ${unlockedCount}/${entries.length} Unlocks Reached · ${sk.lvl >= MAX_SKILL_LEVEL ? 'Mastered' : `${formatQty(xpLeft)} XP to Lv.${sk.lvl + 1}`} · Hover any row for full recipe &amp; requirements
            </div>
            <div class="xp-track" style="margin-top:5px;width:240px;max-width:100%;">
              <div class="xp-fill" style="width:${pct}%;background:${def.color};"></div>
            </div>
          </div>
        </div>
      </div>
      ${
        categories.length > 2
          ? `<div class="sg-filter-bar">
              ${categories
                .map(
                  (cat) => `
                <button
                  type="button"
                  class="sg-filter-btn ${state.activeSkillGuideCat === cat ? 'active' : ''}"
                  data-sg-cat="${escapeHtml(cat)}"
                >${escapeHtml(cat)}</button>`,
                )
                .join('')}
            </div>`
          : ''
      }
      <div class="sg-list">
        ${filtered
          .map((entry) => {
            const isUnlocked = sk.lvl >= entry.level;
            return `
              <div
                class="sg-row ${isUnlocked ? 'unlocked' : 'locked'}"
                data-sg-tip="${escapeHtml(entry.id)}"
                data-sg-skill-id="${escapeHtml(def.id)}"
                tabindex="0"
              >
                <div class="sg-lvl-col">
                  <span class="sg-lvl-num">Lv.${entry.level}</span>
                  <span class="sg-lvl-state ${isUnlocked ? 'open' : 'lock'}">${isUnlocked ? 'Unlocked' : 'Locked'}</span>
                </div>
                <div class="sg-ico-box">${renderEntryIcon(entry)}</div>
                <div class="sg-info-col">
                  <div class="sg-item-name">${escapeHtml(entry.name)}</div>
                  <div class="sg-item-sub">${renderInlineIngredients(entry)}</div>
                </div>
                <div class="sg-cat-label">${escapeHtml(entry.category)}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function getTotalCoinsAvailable(): number {
    let total = countItem('coins');
    for (const b of saveData.bank) {
      if (b && b.id === 'coins') total += b.qty;
    }
    return total;
  }

  function spendCoinsAnywhere(amount: number): boolean {
    if (getTotalCoinsAvailable() < amount) return false;
    let remaining = amount;
    const invCoins = countItem('coins');
    if (invCoins > 0) {
      const take = Math.min(invCoins, remaining);
      removeItem('coins', take);
      remaining -= take;
    }
    if (remaining > 0) {
      for (let i = 0; i < saveData.bank.length && remaining > 0; i++) {
        const b = saveData.bank[i];
        if (b && b.id === 'coins') {
          const take = Math.min(b.qty, remaining);
          b.qty -= take;
          remaining -= take;
          if (b.qty <= 0) saveData.bank[i] = null;
        }
      }
    }
    return true;
  }

  function getActiveGambitUnit(): { isPlayer: boolean; name: string; cls: string; enabled: boolean; gambits: GambitSlot[] } {
    if (state.gambitTarget === 'player') {
      if (!saveData.playerGambits) saveData.playerGambits = getDefaultHeroGambits();
      return {
        isPlayer: true,
        name: saveData.playerName,
        cls: saveData.playerClass,
        enabled: Boolean(saveData.playerGambitsEnabled),
        gambits: saveData.playerGambits,
      };
    }
    const idx = Math.max(0, Math.min(saveData.squad.length - 1, state.gambitTarget as number));
    const u = saveData.squad[idx];
    if (!u.gambits) u.gambits = getDefaultClassGambits(u.cls);
    return {
      isPlayer: false,
      name: u.name,
      cls: u.cls,
      enabled: u.gambitsEnabled !== false,
      gambits: u.gambits,
    };
  }

  function renderGambitsModal() {
    const body = document.getElementById('modal-gambits-body');
    if (!body) return;
    const cmbLvl = getCombatLevel();
    if (state.gambitTarget !== 'player') {
      const cand = saveData.squad[state.gambitTarget];
      if (!cand || !isCompanionUnlocked(cand, cmbLvl)) {
        state.gambitTarget = 'player';
      }
    }
    const unlocked = saveData.unlockedGambits || [];
    const cntEl = document.getElementById('gambit-unlocked-count');
    if (cntEl) cntEl.textContent = `${unlocked.length} / ${GAMBIT_CONDITIONS.length} Unlocked`;

    const unit = getActiveGambitUnit();
    const unlockedConds = GAMBIT_CONDITIONS.filter((c) => unlocked.includes(c.id));
    const allyConds = unlockedConds.filter((c) => c.category === 'ally');
    const foeConds = unlockedConds.filter((c) => c.category === 'foe');
    const selfConds = unlockedConds.filter((c) => c.category === 'self');

    const renderCondOptions = (selectedId: string) => {
      const mkGroup = (label: string, list: typeof unlockedConds) =>
        list.length === 0
          ? ''
          : `<optgroup label="${label}">${list
              .map((c) => `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.label)}</option>`)
              .join('')}</optgroup>`;
      return mkGroup('Ally Targets', allyConds) + mkGroup('Foe Targets', foeConds) + mkGroup('Self Conditions', selfConds);
    };

    const unitButtons = [
      `<button class="gambit-unit-btn ${state.gambitTarget === 'player' ? 'active' : ''}" type="button" data-gambit-select-unit="player">
        <span>${escapeHtml(saveData.playerName)} (Hero)</span>
        <span class="gambit-status-tag ${saveData.playerGambitsEnabled ? '' : 'off'}">${saveData.playerGambitsEnabled ? 'ON' : 'OFF'}</span>
      </button>`,
      ...saveData.squad.map((u, idx) => {
        const isUnlocked = isCompanionUnlocked(u, cmbLvl);
        const reqLvl = u.unlockLevel || COMPANION_UNLOCK_LEVELS[idx] || 10;
        if (!isUnlocked) {
          return `<button class="gambit-unit-btn" type="button" disabled style="opacity:0.45;" title="Unlocks at Combat Lv.${reqLvl}">
            <span>🔒 ${escapeHtml(u.name)}</span>
            <span class="gambit-status-tag off">Lv.${reqLvl}</span>
          </button>`;
        }
        const on = u.gambitsEnabled !== false;
        return `<button class="gambit-unit-btn ${state.gambitTarget === idx ? 'active' : ''}" type="button" data-gambit-select-unit="${idx}">
          <span>#${idx + 2} ${escapeHtml(u.name)}</span>
          <span class="gambit-status-tag ${on ? '' : 'off'}">${on ? 'ON' : 'OFF'}</span>
        </button>`;
      }),
    ].join('');

    body.innerHTML = `
      <div class="gambit-unit-bar">${unitButtons}</div>
      <div class="gambit-controls-strip">
        <div>
          <strong style="color:var(--brass-bright);font-size:13px;">${escapeHtml(unit.name)}</strong>
          <span style="font-size:11px;color:var(--text-muted);margin-left:8px;">Rules execute top-to-bottom every combat tick (FFXII Zodiac priority).</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="btn-gambit-master-toggle" class="stone-btn ${unit.enabled ? 'primary' : 'danger'}" type="button" style="padding:4px 10px;font-size:11px;">
            Gambits: ${unit.enabled ? 'ON' : 'OFF'}
          </button>
          <button id="btn-gambit-add-row" class="stone-btn" type="button" ${unit.gambits.length >= 12 ? 'disabled' : ''} style="padding:4px 10px;font-size:11px;">
            + Add Slot (${unit.gambits.length}/12)
          </button>
        </div>
      </div>
      <div class="gambit-preset-bar">
        <span style="font-size:11px;color:var(--text-muted);font-weight:700;margin-right:4px;">Quick Presets:</span>
        ${GAMBIT_PRESETS.map(
          (p) => `<button class="stone-btn" type="button" data-gambit-preset="${p.id}" title="${escapeHtml(p.desc)}" style="padding:3px 8px;font-size:11px;">${escapeHtml(p.name)}</button>`,
        ).join('')}
      </div>
      <div class="gambit-list">
        ${unit.gambits
          .map((slot, idx) => {
            const validActions = getActionsForCondition(slot.conditionId, unit.isPlayer);
            const condDef = GAMBIT_CONDITION_MAP[slot.conditionId];
            const actDef = GAMBIT_ACTION_MAP[slot.actionId];
            return `
              <div class="gambit-row ${slot.enabled ? '' : 'disabled'}" data-gambit-row="${idx}">
                <div class="gambit-priority">#${idx + 1}</div>
                <button class="stone-btn ${slot.enabled ? 'primary' : ''}" type="button" data-gambit-toggle="${idx}" style="padding:3px 5px;font-size:10px;">
                  ${slot.enabled ? 'ON' : 'OFF'}
                </button>
                <select class="gambit-select" data-gambit-cond="${idx}" title="${escapeHtml(condDef?.desc || '')}">
                  ${renderCondOptions(slot.conditionId)}
                </select>
                <div class="gambit-arrow">→</div>
                <select class="gambit-select" data-gambit-act="${idx}" title="${escapeHtml(actDef?.desc || '')}">
                  ${validActions
                    .map((a) => `<option value="${a.id}" ${a.id === slot.actionId ? 'selected' : ''}>${escapeHtml(a.label)}</option>`)
                    .join('')}
                </select>
                <div class="gambit-row-actions">
                  <button class="gambit-mini-btn" type="button" data-gambit-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Higher Priority">▲</button>
                  <button class="gambit-mini-btn" type="button" data-gambit-dn="${idx}" ${idx === unit.gambits.length - 1 ? 'disabled' : ''} title="Lower Priority">▼</button>
                  <button class="gambit-mini-btn del" type="button" data-gambit-del="${idx}" title="Remove Slot">×</button>
                </div>
              </div>`;
          })
          .join('')}
        ${
          unit.gambits.length === 0
            ? `<div class="stone-card" style="text-align:center;color:var(--text-muted);font-size:12px;">No gambit rows set. Click <strong>+ Add Slot</strong> or choose a <strong>Quick Preset</strong> above.</div>`
            : ''
        }
      </div>`;
  }

  function renderGambitShopModal() {
    const body = document.getElementById('modal-gambit-shop-body');
    if (!body) return;
    const unlocked = new Set(saveData.unlockedGambits || []);
    const totalGold = getTotalCoinsAvailable();
    const goldEl = document.getElementById('gambit-shop-gold');
    if (goldEl) {
      goldEl.textContent = `${formatStackQty(totalGold)} Crystal Coins`;
      applyStackQtyTier(goldEl, totalGold);
    }

    const query = state.gambitShopSearch.trim().toLowerCase();
    const list = GAMBIT_CONDITIONS.filter((c) => {
      if (state.gambitShopCat !== 'all' && c.category !== state.gambitShopCat) return false;
      if (query && !c.label.toLowerCase().includes(query) && !c.desc.toLowerCase().includes(query) && !c.tier.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const aOwned = unlocked.has(a.id) ? 1 : 0;
      const bOwned = unlocked.has(b.id) ? 1 : 0;
      if (aOwned !== bOwned) return aOwned - bOwned;
      return a.price - b.price || a.label.localeCompare(b.label);
    });

    body.innerHTML = `
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">
        Purchase authentic tactical Gambit conditions to unlock them permanently for your Hero and all 5 Companions. Pays seamlessly from your bag or bank balance.
      </div>
      <div class="gambit-shop-toolbar">
        <div class="gambit-cat-tabs">
          ${(['all', 'ally', 'foe', 'self'] as const)
            .map(
              (cat) => `<button class="stone-btn ${state.gambitShopCat === cat ? 'active' : ''}" type="button" data-gshop-cat="${cat}" style="padding:4px 9px;font-size:11px;">${cat.toUpperCase()}</button>`,
            )
            .join('')}
        </div>
        <input id="gambit-shop-search" class="gambit-search-input" type="text" placeholder="Search gambits (e.g. Boss, KO)..." value="${escapeHtml(state.gambitShopSearch)}" />
      </div>
      <div class="gambit-shop-grid">
        ${list
          .map((c) => {
            const isOwned = unlocked.has(c.id);
            const canAfford = totalGold >= c.price;
            return `
              <div class="gambit-shop-row ${isOwned ? 'owned' : ''}">
                <div class="gambit-cat-badge ${c.category}">${c.category}</div>
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:12px;color:#fff;">
                    ${escapeHtml(c.label)}
                    <span class="gambit-tier-label ${c.tier}">[${c.tier}]</span>
                  </div>
                  <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${escapeHtml(c.desc)}</div>
                </div>
                <div>
                  ${
                    isOwned
                      ? `<span class="gambit-status-tag" style="padding:4px 8px;font-size:11px;">OWNED</span>`
                      : `<button class="stone-btn tabular ${canAfford ? 'primary' : ''}" type="button" data-gshop-buy="${c.id}" ${canAfford ? '' : 'disabled'} style="min-width:104px;font-size:11px;">${c.price.toLocaleString()} CC · Buy</button>`
                  }
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function openCustomizer(target?: 'player' | number) {
    state.customizerTarget = target === undefined || target === null ? 'player' : target;
    openModal('customizer');
  }

  function renderShopModal() {
    const body = document.getElementById('modal-shop-body');
    if (!body) return;
    body.innerHTML = `
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
        Buy tools &amp; supplies below, or click any item in your <strong style="color:var(--brass-bright);">Bag</strong> to sell it (80% value on crafted gear)!
      </div>
      <div class="shop-grid">
        ${SHOP_STOCK.map((s, idx) => {
          const def = ITEMS_DEF[s.id];
          const q = s.qty || 1;
          return `
            <div class="recipe-row" style="margin:0;" data-item-tip="${s.id}">
              <div style="display:flex;align-items:center;gap:7px;">
                ${getItemSvg(s.id, 26)}
                <div>
                  <div style="font-weight:700;font-size:12px;">${def.name}${q > 1 ? ` x${q}` : ''}</div>
                  <div style="font-size:11px;color:#67e8f9;" class="tabular">${s.price * q} CC</div>
                </div>
              </div>
              <button class="stone-btn primary" type="button" data-buy-idx="${idx}" style="padding:4px 8px;">Buy</button>
            </div>`;
        }).join('')}
      </div>`;
  }

  function renderBankModal() {
    const title = document.getElementById('bank-modal-title');
    if (title) title.textContent = `Bank Chest (${MAX_BANK_SLOTS} Slots)`;
    const modeBtn = document.getElementById('btn-bank-withdraw-mode');
    if (modeBtn) {
      const isAll = state.bankWithdrawMode === 'all';
      modeBtn.textContent = `Withdraw: ${isAll ? 'All' : state.bankWithdrawMode}`;
      modeBtn.classList.toggle('active', state.bankWithdrawMode !== 1);
    }
    const phBtn = document.getElementById('btn-bank-placeholders');
    if (phBtn) {
      const on = saveData.bankPlaceholders !== false;
      phBtn.textContent = on ? 'Placeholders: ON' : 'Placeholders: OFF';
      phBtn.classList.toggle('active', on);
    }
    const tabs = document.getElementById('bank-tabs');
    if (tabs) {
      if (!tabs.hasChildNodes()) {
        tabs.innerHTML = `
          <div class="bank-tab-row" role="group" aria-label="Bank class filters">
            <span class="bank-tab-label">Gear</span>
            <button type="button" class="stone-btn" data-bank-tab="all">All</button>
            ${Object.entries(SQUAD_CLASSES).map(([id, cls]) => `<button type="button" class="stone-btn" data-bank-tab="class:${id}">${cls.label}</button>`).join('')}
          </div>
          <div class="bank-tab-row" role="group" aria-label="Bank skill filters">
            <span class="bank-tab-label">Skills</span>
            ${SKILLS_DEF.map((skill) => `<button type="button" class="stone-btn" data-bank-tab="skill:${skill.id}">${skill.name}</button>`).join('')}
          </div>`;
      }
      tabs.querySelectorAll<HTMLButtonElement>('[data-bank-tab]').forEach((button) => {
        const active = button.dataset.bankTab === state.bankTab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }
    const body = document.getElementById('modal-bank-body');
    if (!body) return;
    const visibleSlots = getBankTabSlots(saveData.bank, state.bankTab);
    let previousType = '';
    body.innerHTML = `
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
        Slots used: <strong style="color:var(--brass-bright);">${saveData.bank.filter(Boolean).length}/${MAX_BANK_SLOTS}</strong> · Stack limits: ${MAX_BANK_STACK_QTY.toLocaleString()} per slot; Crystal Coins ${MAX_BANK_COIN_STACK_QTY.toLocaleString()} · Mode: <strong style="color:var(--brass-bright);">${state.bankWithdrawMode === 'all' ? 'Withdraw All' : `Withdraw ${state.bankWithdrawMode}`}</strong> · ${state.bankTab === 'all' ? 'Drag to reorganize; ' : 'Items may appear in multiple views; '}click items to withdraw.
      </div>
      <div class="bank-grid">
        ${visibleSlots
          .map(({ slot, index: idx }) => {
            if (!slot) {
              return `<div class="inv-slot empty" style="min-height:42px;" data-bank-slot="${idx}"></div>`;
            }
            const isPh = slot.qty <= 0;
            const type = state.bankTab === 'all' ? '' : getBankItemType(slot.id);
            const heading = type && type !== previousType
              ? `<div class="bank-group-title">${escapeHtml(type)}</div>`
              : '';
            previousType = type;
            return `
            ${heading}
            <button class="inv-slot ${isPh ? 'bank-placeholder' : ''}" style="min-height:42px;" type="button" draggable="${state.bankTab === 'all'}" data-bank-withdraw="${idx}" data-bank-slot="${idx}" data-item-tip="${slot.id}" data-crafted="${slot.handcrafted ? '1' : '0'}">
              <span class="inv-qty tabular stack-qty-${getStackQtyTier(slot.qty)}">${isPh ? '0' : formatStackQty(slot.qty)}</span>
              ${slot.handcrafted && !isPh ? `<span class="crafted-badge" title="Handcrafted Gear">✦</span>` : ''}
              ${getItemSvg(slot.id, 24)}
            </button>`;
          })
          .join('')}
      </div>`;
    if (visibleSlots.length === 0) body.insertAdjacentHTML('beforeend', '<div class="bank-empty">No items in this view.</div>');
  }

  function renderStationAutoCraftBar() {
    const wrap = document.getElementById('station-autocraft-wrap');
    if (!wrap) return;
    if (!state.autoCraft || state.autoCraft.station !== state.activeStation) {
      wrap.innerHTML = '';
      return;
    }
    const recipes = RECIPES_DEF[state.activeStation || ''] || [];
    const r = recipes[state.autoCraft.idx];
    if (!r) {
      wrap.innerHTML = '';
      return;
    }
    const pct = Math.min(100, Math.round((state.autoCraft.progress / Math.max(1, state.autoCraft.ticksNeeded)) * 100));
    const secPerItem = ((state.autoCraft.ticksNeeded * (state.settings.tickMs || DEFAULT_TICK_MS)) / 1000).toFixed(1);
    const queueLabel = Number.isFinite(state.autoCraft.remaining)
      ? `${state.autoCraft.remaining} left · ${secPerItem}s/ea`
      : `Make All · ${secPerItem}s/ea`;
    wrap.innerHTML = `
      <div class="autocraft-bar">
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
            <span style="color:#fde047;font-weight:700;">${r.skill === 'cooking' ? 'Cooking' : 'Crafting'}: ${ITEMS_DEF[r.out].name}</span>
            <span class="tabular" style="color:var(--text-muted);font-size:11px;">${queueLabel}</span>
          </div>
          <div class="xp-track" style="height:5px;"><div class="xp-fill" style="width:${pct}%;background:var(--brass-bright);"></div></div>
        </div>
        <button id="btn-stop-autocraft" class="stone-btn danger" type="button" style="padding:3px 8px;flex-shrink:0;">Stop</button>
      </div>`;
  }

  function renderStationModal() {
    const kind = state.activeStation || 'furnace';
    const titles: Record<string, string> = {
      furnace: 'Smelting Furnace & Jewelry',
      anvil: 'Smithing Anvil',
      workbench: 'Crafting, Woodcraft & Taming Workbench',
      tanning: 'Tanning Vat & Tanner',
      cooking: 'Cooking Range & Campfire',
    };
    const titleEl = document.getElementById('modal-station-title');
    if (titleEl) titleEl.textContent = titles[kind] || 'Crafting Station';
    renderStationAutoCraftBar();
    const recipes = RECIPES_DEF[kind] || [];
    const body = document.getElementById('modal-station-body');
    if (!body) return;

    const sorted = sortStationRecipes(recipes, saveData.skills, (r) => {
      return Object.entries(r.req).every(([k, q]) => countItem(k) >= q) && (!r.cost || countItem('coins') >= r.cost);
    });
    const readyList = sorted.filter((s) => s.ready);
    const lockedList = sorted.filter((s) => !s.ready);

    const renderRow = (entry: (typeof sorted)[number]) => {
      const { recipe: r, origIdx, unlocked, ready } = entry;
      const outDef = ITEMS_DEF[r.out];
      const matParts = Object.entries(r.req).map(([k, q]) => {
        const owned = countItem(k);
        const ok = owned >= q;
        return `<span style="color:${ok ? '#86efac' : '#f87171'};">${ITEMS_DEF[k].name} (${formatQty(owned)}/${q})</span>`;
      });
      if (r.cost) {
        const gOwned = countItem('coins');
        matParts.push(`<span style="color:${gOwned >= r.cost ? '#67e8f9' : '#f87171'};">${formatQty(gOwned)}/${r.cost} CC</span>`);
      }
      const ticksNeeded = getRecipeActionTicks(kind, r);
      const secStr = ((ticksNeeded * (state.settings.tickMs || DEFAULT_TICK_MS)) / 1000).toFixed(1);
      const isQueued = state.autoCraft && state.autoCraft.station === kind && state.autoCraft.idx === origIdx;
      return `
        <div class="recipe-row ${ready ? 'craftable' : ''}" data-item-tip="${r.out}" data-recipe-ready="${ready ? '1' : '0'}" data-recipe-lvl="${r.lvl}">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            ${getItemSvg(r.out, 28)}
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:12px;">${outDef.name}${r.qty > 1 ? ` x${r.qty}` : ''} <span style="color:${unlocked ? '#86efac' : '#f87171'};font-size:11px;">(${r.skill} Lv.${r.lvl})</span> <span style="color:#94a3b8;font-size:10px;">· ${secStr}s</span></div>
              <div style="font-size:11px;color:var(--text-muted);">${matParts.join(' · ')} · +${r.xp} XP</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button class="stone-btn primary ${isQueued && state.autoCraft?.remaining === 1 ? 'active' : ''}" type="button" data-craft="${origIdx}:1" ${!ready ? 'disabled' : ''}>Make 1</button>
            <button class="stone-btn ${isQueued && state.autoCraft?.remaining === 5 ? 'active' : ''}" type="button" data-craft="${origIdx}:5" ${!ready ? 'disabled' : ''}>Make 5</button>
            <button class="stone-btn ${isQueued && state.autoCraft && !Number.isFinite(state.autoCraft.remaining) ? 'active' : ''}" type="button" data-autocraft="${origIdx}" ${!ready ? 'disabled' : ''} title="Craft continuously until out of materials">Make All</button>
          </div>
        </div>`;
    };

    const parts: string[] = [];
    if (readyList.length > 0) {
      parts.push(
        `<div style="font-size:11px;font-weight:700;color:#86efac;text-transform:uppercase;letter-spacing:0.06em;margin:2px 0 6px;">Available to Craft (${readyList.length}) — Sorted by Level</div>`,
      );
      parts.push(readyList.map(renderRow).join(''));
    }
    if (lockedList.length > 0) {
      parts.push(
        `<div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin:${readyList.length > 0 ? '12px' : '2px'} 0 6px;">All Other Recipes (${lockedList.length}) — Sorted by Level</div>`,
      );
      parts.push(lockedList.map(renderRow).join(''));
    }
    body.innerHTML = parts.join('');
  }

  function renderInquisitionModal() {
    const body = document.getElementById('modal-inquisition-body');
    if (!body) return;
    const iq = inquisitionState();
    const active = iq.active;
    const task = active && HAVEN_INQUISITION_TASKS.find((entry) => entry.id === active.taskId);
    const marks = [...saveData.inventory, ...saveData.bank].reduce((sum, slot) => sum + (slot?.id === 'broker_marks' ? slot.qty : 0), 0);
    const header = `<div class="stone-card" style="margin-bottom:10px;font-size:11px;">
      <strong>Inquisition Lv.${saveData.skills.inquisition.lvl} · ${formatQty(marks)} Broker Marks</strong>
      <p>Felt the Aether push back, did you? Raw metal slides right off the tainted ones. Take a contract from me, and I'll bind a ward to your weapon—just enough to let you cut down what you're paid to kill.</p>
      <p>Infected creatures are found east of Haven, around (90, 435). Keep your blessed weapon equipped. Starter contracts award 60 base Marks and 120 base Inquisition XP.</p>
      <button class="stone-btn" type="button" id="btn-inquisition-bounties">Open original Bounty Board</button>
      <button class="stone-btn" type="button" id="btn-inquisition-shop">${state.inquisitionShopOpen ? 'View contracts' : 'Open Broker Shop'}</button>
    </div>`;
    if (state.inquisitionShopOpen) {
      const skillLevel = saveData.skills.inquisition.lvl;
      body.innerHTML = `${header}
        <div class="stone-card" style="margin-bottom:10px;">
          <strong>Permanent upgrades</strong>
          ${INQUISITION_UPGRADES.map((upgrade) => {
            const owned = iq.upgrades?.[upgrade.id];
            const unlocked = skillLevel >= upgrade.level;
            return `<div class="recipe-row">
              <div><strong>${escapeHtml(upgrade.name)}</strong><br/><span style="font-size:11px;color:var(--text-muted);">${escapeHtml(upgrade.description)} · Lv.${upgrade.level} · ${formatQty(upgrade.price)} Marks</span></div>
              <button class="stone-btn" type="button" data-inquisition-upgrade="${upgrade.id}" ${owned || !unlocked ? 'disabled' : ''}>${owned ? 'Owned' : unlocked ? 'Buy' : 'Locked'}</button>
            </div>`;
          }).join('')}
        </div>
        <div class="stone-card" style="margin-bottom:10px;">
          <strong>Broker Shop · Base Gear and Milestone Uniques</strong>
          <p>Smelt Black Tar into Black Titanium at a furnace, then trim this gear at an anvil using 3 Black Titanium per piece.
          Trimmed helm, body, legs and weapon each grant +2% equipment accuracy, power and armor; all four grant +10% instead.</p>
        </div>
        ${[...INQUISITION_SHOP_UNIQUES, ...INQUISITION_SHOP_GEAR].map((entry) => {
          const item = ITEMS_DEF[entry.id];
          const unlocked = skillLevel >= entry.level;
          const unique = INQUISITION_SHOP_UNIQUES.find((candidate) => candidate.id === entry.id);
          return `<div class="recipe-row" data-item-tip="${entry.id}">
            <div style="display:flex;align-items:center;gap:8px;">${getItemSvg(entry.id, 28)}
              <div><strong>${escapeHtml(item.name)}</strong><br/>
                <span style="font-size:11px;color:var(--text-muted);">Inquisition Lv.${entry.level} · ${formatQty(entry.price)} Broker Marks${unique ? `<br/>Passive: ${escapeHtml(unique.passive)}` : ''}</span></div></div>
            <button class="stone-btn ${unlocked && marks >= entry.price ? 'primary' : ''}" type="button" data-inquisition-buy="${entry.id}" ${unlocked ? '' : 'disabled'}>${unlocked ? 'Buy' : 'Locked'}</button>
          </div>`;
        }).join('')}`;
      return;
    }
    if (active && !task) {
      body.innerHTML = `${header}<div class="stone-card">This contract is unavailable. Skip it to recover the broker board.</div><button class="stone-btn danger" type="button" id="btn-inquisition-skip">Skip (50 Marks)</button>`;
      return;
    }
    if (active && task) {
      const target = MONSTERS_DEF[task.targetId];
      const done = active.progress >= task.count;
      const weapon = active.blessedWeaponId ? ITEMS_DEF[active.blessedWeaponId]?.name || active.blessedWeaponId : null;
      body.innerHTML = `${header}<div class="stone-card" style="margin-bottom:10px;">
        <strong>Active: ${escapeHtml(target.name)}</strong> · ${active.progress}/${task.count}
        ${weapon ? `<p>Bound weapon: ${escapeHtml(weapon)}${saveData.equipment.mainhand !== active.blessedWeaponId ? ' (not equipped)' : ''}</p>` : ''}
        <p>Reward: ${inquisitionMarkReward(iq, 60)} Broker Marks · 120 base Inquisition XP</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="stone-btn primary" type="button" id="btn-inquisition-claim" ${done ? '' : 'disabled'}>Claim reward</button>
          ${task.category === 'infected' ? '<button class="stone-btn" type="button" id="btn-inquisition-rebind">Rebind equipped weapon</button>' : ''}
          <button class="stone-btn" type="button" id="btn-inquisition-skip">Skip (50 Marks)</button>
          <button class="stone-btn danger" type="button" data-inquisition-block="${task.id}">Block (200 Marks)</button>
        </div></div>`;
      return;
    }
    const offers = (iq.boards[1] || []).map((id) => HAVEN_INQUISITION_TASKS.find((task) => task.id === id)).filter((entry) => entry !== undefined);
    body.innerHTML = `${header}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong>Six contract offers</strong><button class="stone-btn" type="button" id="btn-inquisition-reroll" ${iq.rerollUsedAt !== null ? 'disabled' : ''}>Reroll</button>
      </div>
      ${iq.rerollUsedAt !== null ? '<p>Complete a contract to unlock another reroll.</p>' : ''}
      ${offers.map((offer) => `<div class="recipe-row">
        <div><strong>${escapeHtml(MONSTERS_DEF[offer.targetId].name)}</strong> · Defeat ${offer.count}<br/>
        <span style="font-size:11px;color:var(--text-muted);">${offer.category === 'infected' ? 'Infected · matching weapon ward required' : 'Standard contract'} · ${inquisitionMarkReward(iq, 60)} Marks · 120 base XP</span></div>
        <div style="display:flex;gap:5px;"><button class="stone-btn primary" type="button" data-inquisition-accept="${offer.id}">Accept</button>
        <button class="stone-btn danger" type="button" data-inquisition-block="${offer.id}">Block</button></div>
      </div>`).join('')}`;
  }

  function renderBountyModal() {
    const body = document.getElementById('modal-bounty-body');
    if (!body) return;
    const cur = saveData.activeBounty;
    const curZone = getZoneAt(saveData.player.x, saveData.player.y);
    const activeCard = cur
      ? `
      <div class="stone-card" style="border-color:${cur.completed ? '#4ade80' : 'var(--brass)'};margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong style="color:var(--brass-bright);font-size:13px;">Active Contract: ${escapeHtml(cur.name)}</strong>
          <span class="tabular" style="font-size:11px;color:${cur.completed ? '#86efac' : '#fde047'};">${cur.progress}/${cur.count} ${escapeHtml(cur.targetName)}</span>
        </div>
        <div class="xp-track" style="height:7px;margin-bottom:6px;">
          <div class="xp-fill" style="width:${Math.min(100, Math.round((cur.progress / cur.count) * 100))}%;background:${cur.completed ? '#22c55e' : 'var(--brass-bright)'};"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11px;color:var(--text-muted);">Reward: ${cur.gold} CC · ${cur.shards} Aether Shards · +${cur.xp} ${cur.xpSkill} XP</span>
          <div style="display:flex;gap:5px;">
            <button id="btn-bounty-claim" class="stone-btn primary" type="button" ${!cur.completed ? 'disabled' : ''}>Claim Reward</button>
            <button id="btn-bounty-abandon" class="stone-btn danger" type="button">Abandon</button>
          </div>
        </div>
      </div>`
      : `<div class="stone-card" style="color:var(--text-muted);margin-bottom:10px;">Viewing contracts from <strong style="color:var(--brass-bright);">${escapeHtml(curZone.name)}</strong>. Local Outpost &amp; Frontier quests are highlighted first!</div>`;

    const ordered = [...BOUNTIES_DEF].sort((a, b) => {
      const aMatch = a.regionId && curZone.id === a.regionId ? -1 : 0;
      const bMatch = b.regionId && curZone.id === b.regionId ? -1 : 0;
      return aMatch - bMatch;
    });

    body.innerHTML =
      activeCard +
      ordered
        .map((b) => {
          const isCur = cur && cur.id === b.id;
          const isLocal = !!(b.regionId && curZone.id === b.regionId);
          const isDone = (saveData.completedQuestIds ?? []).includes(b.id);
          const lvlTag = b.reqLvl ? `<span style="color:#38bdf8;font-size:10px;margin-left:5px;">Lv.${b.reqLvl}+</span>` : '';
          const localTag = isLocal ? `<span style="color:#4ade80;font-size:10px;margin-left:5px;">[LOCAL]</span>` : '';
          const doneTag = isDone ? `<span style="color:#fde047;font-size:10px;margin-left:5px;">✓ Completed</span>` : '';
          return `
        <div class="recipe-row ${isCur || isLocal ? 'craftable' : ''}">
          <div>
            <div style="font-weight:700;font-size:12px;">${escapeHtml(b.name)} — Defeat ${b.count}x ${escapeHtml(b.targetName)}${lvlTag}${localTag}${doneTag}</div>
            ${b.desc ? `<div style="font-size:10.5px;color:#cbd5e1;margin:2px 0;">${escapeHtml(b.desc)}</div>` : ''}
            <div style="font-size:11px;color:var(--text-muted);">Reward: <span style="color:#67e8f9;">${b.gold} CC</span> · ${b.shards} Aether Shards · +${b.xp} ${b.xpSkill} XP</div>
          </div>
          <button class="stone-btn primary" type="button" data-bounty-accept="${b.id}" ${cur ? 'disabled' : ''}>${isCur ? 'Active' : 'Accept'}</button>
        </div>`;
        })
        .join('');
  }

  function renderWaypointModal() {
    const body = document.getElementById('modal-waypoint-body');
    if (!body) return;
    const useCrystal = state.waypointUseCrystal;
    const crystalCount = countItem('teleport_crystal');
    const banner = useCrystal
      ? `<div class="stone-card" style="border-color:#38bdf8;margin-bottom:8px;font-size:12px;">
          <strong style="color:#7dd3fc;">Teleport Crystal Active (${crystalCount} in Bag)</strong> — Select any attuned destination below. Consumes 1 Teleport Crystal upon arrival.
        </div>`
      : `<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
          Fast-travel between any Astral Waypoint Obelisks you have discovered and attuned to across Aetherglen.
        </div>`;
    body.innerHTML = `
      ${banner}
      ${saveData.houseId ? `<div class="recipe-row craftable">
        <div><strong>Your House</strong><div style="font-size:10px;color:var(--text-muted);">${escapeHtml(HOUSES.find((house) => house.id === saveData.houseId)?.name || 'Player House')}</div></div>
        <button class="stone-btn primary" type="button" data-wp-home ${useCrystal && crystalCount <= 0 ? 'disabled' : ''}>${useCrystal ? 'Use Crystal' : 'Teleport'}</button>
      </div>` : ''}
      ${WAYPOINTS_DEF.map((wp) => {
        const unlocked = saveData.unlockedWaypoints.includes(wp.id);
        return `
          <div class="recipe-row ${unlocked ? 'craftable' : ''}">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="width:12px;height:12px;background:${unlocked ? wp.color : '#475569'};border:1px solid #18121e;display:inline-block;"></span>
              <div>
                <div style="font-weight:700;font-size:12px;color:${unlocked ? '#fff' : 'var(--text-muted)'};">${escapeHtml(wp.name)}</div>
                <div style="font-size:10px;color:var(--text-muted);">${unlocked ? `Attuned · Coords (${wp.x}, ${wp.y + 1})` : `Locked — Discover obelisk in ${escapeHtml(wp.name)}`}</div>
              </div>
            </div>
            <button class="stone-btn ${unlocked ? 'primary' : ''}" type="button" data-wp-travel="${wp.id}" ${!unlocked || (useCrystal && crystalCount <= 0) ? 'disabled' : ''}>${unlocked ? (useCrystal ? 'Use Crystal' : 'Teleport') : 'Locked'}</button>
          </div>`;
      }).join('')}`;
  }

  function renderDaycareModal() {
    const body = document.getElementById('modal-daycare-body');
    if (!body) return;
    const slotsHtml = saveData.daycare
      .map((uid, i) => {
        const pet = uid ? saveData.pets.find((p) => p.uid === uid) : null;
        if (!pet) {
          return `
          <div class="stone-card" style="text-align:center;">
            <div style="color:var(--text-muted);font-size:11px;">Daycare Pen Slot ${i + 1} (Empty)</div>
          </div>`;
        }
        const def = PETS_DEF[pet.id];
        return `
        <div class="stone-card" style="display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:7px;">
            ${getPetSvg(pet.id, 28)}
            <div>
              <div style="font-weight:700;">${def.name} ${'★'.repeat(pet.stars)}</div>
              <div style="font-size:11px;color:#86efac;">Lv.${pet.level} · Gaining passive XP inside pen</div>
            </div>
          </div>
          <button class="stone-btn" type="button" data-dc-withdraw="${i}">Withdraw</button>
        </div>`;
      })
      .join('');

    const sparePets = saveData.pets.filter((p) => !saveData.daycare.includes(p.uid));
    const petsHtml = sparePets
      .map((p) => {
        const def = PETS_DEF[p.id];
        const isPicked = state.daycareMergePick === p.uid;
        return `
        <div class="recipe-row">
          <div style="display:flex;align-items:center;gap:7px;">
            ${getPetSvg(p.id, 26)}
            <div>
              <div style="font-weight:700;font-size:12px;">${def.name} ${'★'.repeat(p.stars)} (Lv.${p.level})</div>
              <div style="font-size:10px;color:var(--text-muted);">${p.uid === saveData.activePetUid ? 'Currently Active' : 'In Roster'}</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="stone-btn" type="button" data-dc-deposit="${p.uid}">Deposit</button>
            <button class="stone-btn ${isPicked ? 'active' : ''}" type="button" data-dc-merge="${p.uid}" ${p.stars >= 5 ? 'disabled' : ''}>${isPicked ? 'Selected' : 'Merge'}</button>
            <button class="stone-btn danger" type="button" data-dc-sell="${p.uid}" ${saveData.pets.length <= 1 ? 'disabled' : ''}>Sell</button>
          </div>
        </div>`;
      })
      .join('');

    body.innerHTML = `
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
        Deposit up to 3 pets for passive XP inside the pen, merge two identical species to upgrade ★1 → ★5 (+20% stats/star), or sell spare pets for Crystal Coins &amp; Aether Shards.
      </div>
      ${slotsHtml}
      <h4 style="margin:10px 0 6px;color:var(--brass-bright);font-family:var(--font-display);">Your Pets</h4>
      ${petsHtml}`;
  }

  // === CHARACTER & SQUAD CUSTOMIZER ===
  function getCustomizerUnit() {
    if (state.customizerTarget === 'player') {
      return {
        isPlayer: true as const,
        name: saveData.playerName,
        cls: saveData.playerClass,
        appearance: saveData.playerAppearance,
        equipment: saveData.equipment,
      };
    }
    const idx = Number(state.customizerTarget);
    const sq = saveData.squad[idx] || saveData.squad[0];
    return {
      isPlayer: false as const,
      idx,
      unit: sq,
      name: sq.name,
      cls: sq.cls,
      appearance: sq.appearance,
      equipment: sq.equipment,
    };
  }

  function renderCustomizerPreview() {
    const pvCanvas = document.getElementById('customizer-preview-canvas') as HTMLCanvasElement | null;
    if (!pvCanvas) return;
    const pCtx = pvCanvas.getContext('2d');
    if (!pCtx) return;
    const info = getCustomizerUnit();
    const isFaceZoom = state.customizerZoom === 'face';
    const previewEq: Partial<EquipmentMap> = state.customizerPreviewHat
      ? { ...info.equipment, helm: info.equipment.helm || 'battlemage_hat' }
      : info.equipment;

    pCtx.clearRect(0, 0, pvCanvas.width, pvCanvas.height);
    pCtx.fillStyle = '#15192c';
    pCtx.fillRect(0, 0, pvCanvas.width, pvCanvas.height);

    const grad = pCtx.createRadialGradient(
      pvCanvas.width / 2,
      pvCanvas.height * 0.5,
      8,
      pvCanvas.width / 2,
      pvCanvas.height * 0.5,
      92,
    );
    grad.addColorStop(0, 'rgba(99, 179, 237, 0.24)');
    grad.addColorStop(0.55, 'rgba(212, 164, 56, 0.14)');
    grad.addColorStop(1, 'rgba(21, 25, 44, 0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, pvCanvas.width, pvCanvas.height);

    if (!isFaceZoom) {
      pCtx.fillStyle = '#282f52';
      pCtx.beginPath();
      pCtx.ellipse(pvCanvas.width / 2, 164, 52, 13, 0, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.strokeStyle = '#c99d3b';
      pCtx.lineWidth = 1.5;
      pCtx.stroke();
    }

    drawCharacterPreview2D(
      pCtx,
      pvCanvas.width / 2,
      isFaceZoom ? pvCanvas.height / 2 + 28 : 104,
      isFaceZoom ? 4.65 : 2.55,
      {
        appearance: info.appearance,
        equipment: previewEq,
        timeSec: performance.now() / 1000,
        walkPhase: 0,
        skipGroundAura: true,
        portraitZoom: isFaceZoom,
      },
    );
  }

  function syncCustomizerControlsInPlace(): boolean {
    const body = document.getElementById('modal-customizer-body');
    const rightPane = body?.querySelector('.customizer-right') as HTMLElement | null;
    if (!body || !rightPane) return false;
    const info = getCustomizerUnit();
    const app = info.appearance;
    const isFemale = app.bodyType === 'female';
    const race = getRaceBonuses(app.race);

    const toggleGroup = (attr: string, expected: string) => {
      body.querySelectorAll(`[data-cust-${attr}]`).forEach((node) => {
        const el = node as HTMLElement;
        const val = el.getAttribute(`data-cust-${attr}`);
        el.classList.toggle('active', val === expected);
      });
    };

    toggleGroup('race', app.race || 'human');
    toggleGroup('bodytype', app.bodyType || 'male');
    toggleGroup('expr', app.expression || 'neutral');
    toggleGroup('ear', app.earStyle || 'human');
    toggleGroup('faceshape', app.faceShape || 'classic');
    toggleGroup('nose', app.noseStyle || 'straight');
    toggleGroup('lipstyle', app.lipStyle || 'natural');
    toggleGroup('lipcolor', app.lipColor);
    toggleGroup('eyecolor', app.eyeColor);
    toggleGroup('skin', app.skin);
    toggleGroup('hairstyle', app.hairStyle);
    toggleGroup('haircolor', app.hairColor);
    toggleGroup('facial', app.facialHair);
    toggleGroup('outfitstyle', app.outfitStyle || 'adventurer');
    toggleGroup('outfit', app.outfitColor);

    const raceNameEl = document.getElementById('cust-race-name');
    if (raceNameEl) raceNameEl.textContent = race.name;
    const raceSummaryEl = document.getElementById('cust-race-summary');
    if (raceSummaryEl) raceSummaryEl.textContent = race.bonusSummary;
    const raceLoreEl = document.getElementById('cust-race-lore');
    if (raceLoreEl) raceLoreEl.textContent = race.lore;

    const zoomBtn = document.getElementById('btn-cust-zoom');
    if (zoomBtn) {
      zoomBtn.classList.toggle('active', state.customizerZoom === 'face');
      zoomBtn.textContent = state.customizerZoom === 'face' ? 'Full Body' : 'Face 5x Zoom';
    }
    const hatBtn = document.getElementById('btn-cust-hat');
    if (hatBtn) {
      hatBtn.classList.toggle('active', state.customizerPreviewHat);
      hatBtn.textContent = state.customizerPreviewHat ? 'Hat: ON' : 'Try Hat';
    }

    const chestLbl = document.getElementById('cust-chest-label');
    if (chestLbl) chestLbl.textContent = isFemale ? 'Bust Size' : 'Chest / Shoulders';
    const chestSlider = document.getElementById('cust-chest-slider') as HTMLInputElement | null;
    if (chestSlider) chestSlider.value = String(app.chestScale);
    const chestVal = document.getElementById('cust-chest-val');
    if (chestVal) chestVal.textContent = `${Number(app.chestScale).toFixed(2)}x`;

    const hipLbl = document.getElementById('cust-hip-label');
    if (hipLbl) hipLbl.textContent = isFemale ? 'Hip Curve' : 'Waist / Stance';
    const hipSlider = document.getElementById('cust-hip-slider') as HTMLInputElement | null;
    if (hipSlider) hipSlider.value = String(app.hipScale);
    const hipVal = document.getElementById('cust-hip-val');
    if (hipVal) hipVal.textContent = `${Number(app.hipScale).toFixed(2)}x`;

    const nameInput = document.getElementById('cust-name-input') as HTMLInputElement | null;
    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = info.name;
    }
    const shortTabName = (full: string) => {
      const parts = full.trim().split(/\s+/);
      if (parts.length > 1 && /^(sir|sister|lady|lord)$/i.test(parts[0])) return parts[1];
      return parts[0] || full;
    };
    const playerTab = body.querySelector('[data-cust-switch="player"]') as HTMLElement | null;
    if (playerTab) playerTab.textContent = `You (${saveData.playerName})`;
    saveData.squad.forEach((u, idx) => {
      const compTab = body.querySelector(`[data-cust-switch="${idx}"]`) as HTMLElement | null;
      if (compTab) compTab.textContent = `#${idx + 1} ${shortTabName(u.name)}`;
    });

    renderCustomizerPreview();
    return true;
  }

  function renderCustomizerModal(opts?: { resetScroll?: boolean }) {
    const info = getCustomizerUnit();
    const app = info.appearance;
    const isFemale = app.bodyType === 'female';
    const race = getRaceBonuses(app.race);
    const body = document.getElementById('modal-customizer-body');
    if (!body) return;
    const prevBodyScroll = opts?.resetScroll ? 0 : body.scrollTop;
    const prevRightScroll = opts?.resetScroll
      ? 0
      : (body.querySelector('.customizer-right') as HTMLElement | null)?.scrollTop || 0;
    const prevLeftScroll = opts?.resetScroll
      ? 0
      : (body.querySelector('.customizer-left') as HTMLElement | null)?.scrollTop || 0;
    const classBlockHtml = info.isPlayer
      ? `<div style="width:100%;background:#161b30;border:1px solid #3a4572;border-radius:6px;padding:6px 8px;" data-testid="customizer-class-display">
           <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Combat Style</div>
           <div style="font-size:11.5px;font-weight:700;color:#7dd3fc;margin-top:2px;">Versatile Hero</div>
           <div style="font-size:10px;color:#cbd5e1;margin-top:2px;line-height:1.3;">Flexible · All Styles (Melee, Ranged &amp; Sorcery)</div>
         </div>`
      : (() => {
          const lock = getCompanionClassLock(info.unit.cls, info.unit.lockedSkill);
          return `<div style="width:100%;background:#161b30;border:1px solid #594b2d;border-radius:6px;padding:6px 8px;" data-testid="customizer-class-display">
            <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Combat Class (Locked)</div>
            <div style="font-size:11.5px;font-weight:700;color:#fde68a;margin-top:2px;">🔒 ${escapeHtml(lock.label)} · ${escapeHtml(lock.role)}</div>
            <div style="font-size:10px;color:#cbd5e1;margin-top:2px;line-height:1.3;">Style: <strong>${lock.style.toUpperCase()}</strong> weapons · Skill: <strong>${lock.lockedSkill.toUpperCase()}</strong></div>
          </div>`;
        })();
    const exprList: { id: FacialExpression; name: string }[] = [
      { id: 'neutral', name: 'Neutral' },
      { id: 'happy', name: 'Happy' },
      { id: 'fierce', name: 'Fierce' },
      { id: 'blink', name: 'Blink' },
      { id: 'hurt', name: 'Hurt' },
    ];
    body.innerHTML = `
      <div class="cust-pill-row" style="margin:0 0 8px 0;flex-shrink:0;">
        <button class="stone-btn ${state.customizerTarget === 'player' ? 'active' : ''}" type="button" data-cust-switch="player" style="padding:3px 8px;font-size:11px;">You (${escapeHtml(saveData.playerName)})</button>
        ${saveData.squad
          .map((u, idx) => {
            const parts = u.name.trim().split(/\s+/);
            const shortName = parts.length > 1 && /^(sir|sister|lady|lord)$/i.test(parts[0]) ? parts[1] : parts[0];
            return `
          <button class="stone-btn ${state.customizerTarget === idx ? 'active' : ''}" type="button" data-cust-switch="${idx}" style="padding:3px 7px;font-size:11px;">#${idx + 1} ${escapeHtml(shortName)}</button>`;
          })
          .join('')}
      </div>
      <div class="customizer-layout">
        <div class="customizer-left" style="width:194px;">
          <div class="customizer-preview-box" style="width:176px;height:186px;">
            <canvas id="customizer-preview-canvas" width="176" height="186"></canvas>
          </div>
          <div style="display:flex;gap:4px;width:100%;">
            <button id="btn-cust-zoom" class="stone-btn ${state.customizerZoom === 'face' ? 'active' : ''}" type="button" style="flex:1;padding:3px 6px;font-size:10px;">
              ${state.customizerZoom === 'face' ? 'Full Body' : 'Face 5x Zoom'}
            </button>
            <button id="btn-cust-hat" class="stone-btn ${state.customizerPreviewHat ? 'active' : ''}" type="button" style="flex:1;padding:3px 6px;font-size:10px;" title="Preview how hair flows under hats">
              ${state.customizerPreviewHat ? 'Hat: ON' : 'Try Hat'}
            </button>
          </div>
          <div style="width:100%;background:#161b30;border:1px solid #3a4572;border-radius:6px;padding:6px 8px;">
            <div id="cust-race-name" style="font-size:11px;font-weight:700;color:#fde68a;">${escapeHtml(race.name)}</div>
            <div id="cust-race-summary" style="font-size:10px;color:#93c5fd;margin-top:2px;line-height:1.35;">${escapeHtml(race.bonusSummary)}</div>
          </div>
          <div style="width:100%;">
            <label for="cust-name-input" style="font-size:10px;color:var(--text-muted);display:block;margin-bottom:2px;">Custom Name</label>
            <div style="display:flex;gap:4px;">
              <input id="cust-name-input" type="text" maxlength="20" value="${escapeHtml(info.name)}" style="flex:1;min-width:0;background:#121629;color:#eef2ff;border:1px solid #4a568a;border-radius:4px;padding:4px 6px;font-size:12px;" />
              <button id="btn-cust-rand-name" class="stone-btn" type="button" title="Random Fantasy Name" style="padding:3px 6px;font-size:11px;">Rand</button>
            </div>
          </div>
          ${classBlockHtml}
          <button id="btn-cust-reset" class="stone-btn" type="button" style="width:100%;margin-top:auto;font-size:11px;">Reset Appearance</button>
        </div>
        <div class="customizer-right">
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Heritage &amp; Race Bonuses</div>
            <div class="cust-pill-row" style="margin-top:4px;">
              ${APPEARANCE_PALETTES.races
                .map((r) => {
                  const rd = RACES_DEF[r.id];
                  return `
                <button class="stone-btn ${(app.race || 'human') === r.id ? 'active' : ''}" type="button" data-cust-race="${r.id}" title="${escapeHtml(rd.bonusSummary)}" style="padding:4px 8px;font-size:11px;">${escapeHtml(r.name)}</button>`;
                })
                .join('')}
            </div>
            <div id="cust-race-lore" style="font-size:10px;color:var(--text-muted);margin-top:5px;">${escapeHtml(race.lore)}</div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Body Type &amp; Expression</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.bodyTypes
                .map(
                  (b) => `
                <button class="stone-btn ${(app.bodyType || 'male') === b.id ? 'active' : ''}" type="button" data-cust-bodytype="${b.id}" style="flex:1;padding:4px 10px;font-size:11px;">${b.name}</button>`,
                )
                .join('')}
            </div>
            <div class="cust-pill-row" style="margin-top:5px;">
              ${exprList
                .map(
                  (ex) => `
                <button class="stone-btn ${(app.expression || 'neutral') === ex.id ? 'active' : ''}" type="button" data-cust-expr="${ex.id}" style="padding:3px 7px;font-size:11px;">${ex.name}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Face, Ears &amp; Nose</div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:3px;">Face Shape</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.faceShapes
                .map(
                  (shape) => `
                <button class="stone-btn ${(app.faceShape || 'classic') === shape.id ? 'active' : ''}" type="button" data-cust-faceshape="${shape.id}" style="padding:3px 7px;font-size:11px;">${shape.name}</button>`,
                )
                .join('')}
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:3px;">Ear Style (Normal, Elf, Vampire, Orcish, Fae)</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.earStyles
                .map(
                  (e) => `
                <button class="stone-btn ${(app.earStyle || 'human') === e.id ? 'active' : ''}" type="button" data-cust-ear="${e.id}" style="padding:3px 7px;font-size:11px;">${e.name}</button>`,
                )
                .join('')}
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:6px;">Nose Style</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.noseStyles
                .map(
                  (n) => `
                <button class="stone-btn ${(app.noseStyle || 'straight') === n.id ? 'active' : ''}" type="button" data-cust-nose="${n.id}" style="padding:3px 7px;font-size:11px;">${n.name}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Lips &amp; Eyes</div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:3px;">Lip Style</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.lipStyles
                .map(
                  (l) => `
                <button class="stone-btn ${(app.lipStyle || 'natural') === l.id ? 'active' : ''}" type="button" data-cust-lipstyle="${l.id}" style="padding:3px 7px;font-size:11px;">${l.name}</button>`,
                )
                .join('')}
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:6px;">Lip Color</div>
            <div class="swatch-row">
              ${APPEARANCE_PALETTES.lipColors
                .map(
                  (c) => `
                <button class="swatch-btn ${app.lipColor === c.hex ? 'active' : ''}" type="button" data-cust-lipcolor="${c.hex}" title="${c.name}" style="background:${c.hex};"></button>`,
                )
                .join('')}
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:6px;">Eye Color</div>
            <div class="swatch-row">
              ${APPEARANCE_PALETTES.eyeColors
                .map(
                  (c) => `
                <button class="swatch-btn ${app.eyeColor === c.hex ? 'active' : ''}" type="button" data-cust-eyecolor="${c.hex}" title="${c.name}" style="background:${c.hex};"></button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Skin Tone</div>
            <div class="swatch-row">
              ${APPEARANCE_PALETTES.skins
                .map(
                  (s) => `
                <button class="swatch-btn ${app.skin === s.hex ? 'active' : ''}" type="button" data-cust-skin="${s.hex}" title="${s.name}" style="background:${s.hex};"></button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Hair Style (Visible Under Hats!)</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.hairStyles
                .map(
                  (h) => `
                <button class="stone-btn ${app.hairStyle === h.id ? 'active' : ''}" type="button" data-cust-hairstyle="${h.id}" style="padding:3px 7px;font-size:11px;">${h.name}</button>`,
                )
                .join('')}
            </div>
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);margin-top:7px;">Hair &amp; Beard Color</div>
            <div class="swatch-row">
              ${APPEARANCE_PALETTES.hairColors
                .map(
                  (hex) => `
                <button class="swatch-btn ${app.hairColor === hex ? 'active' : ''}" type="button" data-cust-haircolor="${hex}" style="background:${hex};"></button>`,
                )
                .join('')}
            </div>
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);margin-top:7px;">Facial Hair</div>
            <div class="cust-pill-row">
              ${APPEARANCE_PALETTES.facialHairs
                .map(
                  (f) => `
                <button class="stone-btn ${app.facialHair === f.id ? 'active' : ''}" type="button" data-cust-facial="${f.id}" style="padding:3px 7px;font-size:11px;">${f.name}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="stone-card">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);margin-bottom:4px;">Body Proportions</div>
            <div style="display:flex;justify-content:space-between;font-size:11px;">
              <label id="cust-chest-label" for="cust-chest-slider">${isFemale ? 'Bust Size' : 'Chest / Shoulders'}</label>
              <span id="cust-chest-val" class="tabular" style="color:var(--brass-bright);">${Number(app.chestScale).toFixed(2)}x</span>
            </div>
            <input id="cust-chest-slider" class="cust-slider" type="range" min="0.7" max="1.8" step="0.05" value="${app.chestScale}" />
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-top:6px;">
              <label id="cust-hip-label" for="cust-hip-slider">${isFemale ? 'Hip Curve' : 'Waist / Stance'}</label>
              <span id="cust-hip-val" class="tabular" style="color:var(--brass-bright);">${Number(app.hipScale).toFixed(2)}x</span>
            </div>
            <input id="cust-hip-slider" class="cust-slider" type="range" min="0.75" max="1.65" step="0.05" value="${app.hipScale}" />
          </div>
          <div class="stone-card" style="margin-bottom:0;">
            <div style="font-size:11px;font-weight:700;color:var(--brass-bright);">Tailored Clothing Style &amp; Fabric Color</div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:3px;">Corsair and Moonlit styles show when female characters have no chest armor; leg armor covers the lower style.</div>
            <div class="cust-pill-row" style="margin-top:4px;">
              ${APPEARANCE_PALETTES.outfitStyles
                .map(
                  (os) => `
                <button class="stone-btn ${(app.outfitStyle || 'adventurer') === os.id ? 'active' : ''}" type="button" data-cust-outfitstyle="${os.id}" style="padding:3px 7px;font-size:11px;">${os.name}</button>`,
                )
                .join('')}
            </div>
            <div class="swatch-row" style="margin-top:6px;">
              ${APPEARANCE_PALETTES.outfits
                .map(
                  (hex) => `
                <button class="swatch-btn ${app.outfitColor === hex ? 'active' : ''}" type="button" data-cust-outfit="${hex}" style="background:${hex};"></button>`,
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>`;
    if (!opts?.resetScroll) {
      body.scrollTop = prevBodyScroll;
      const nextRight = body.querySelector('.customizer-right') as HTMLElement | null;
      const nextLeft = body.querySelector('.customizer-left') as HTMLElement | null;
      if (nextRight) nextRight.scrollTop = prevRightScroll;
      if (nextLeft) nextLeft.scrollTop = prevLeftScroll;
    } else {
      body.scrollTop = 0;
    }
    renderCustomizerPreview();
  }

  function executeRecipe(idx: number, count: number, isAuto: boolean): number {
    const recipes = RECIPES_DEF[state.activeStation || ''] || [];
    const r = recipes[idx];
    if (!r) return 0;
    let crafted = 0;
    for (let i = 0; i < count; i++) {
      if (saveData.skills[r.skill].lvl < r.lvl) break;
      const hasMats =
        Object.entries(r.req).every(([k, q]) => countItem(k) >= q) && (!r.cost || countItem('coins') >= r.cost);
      if (!hasMats) break;
      if (!hasRoomForStationRecipe(r)) {
        logChat('Inventory full!', 'chat-normal', 'skill');
        break;
      }
      Object.entries(r.req).forEach(([k, q]) => removeItem(k, q));
      if (r.cost) removeItem('coins', r.cost);

      if (r.skill === 'cooking') {
        const diff = saveData.skills.cooking.lvl - r.lvl;
        const burnChance = Math.max(0, 0.25 - diff * 0.03);
        if (Math.random() < burnChance) {
          addItem('burnt_food', 1);
          logChat(`Oops! You accidentally burnt the ${ITEMS_DEF[r.out].name}.`, 'chat-normal', 'skill');
          crafted++;
          continue;
        }
      }
      const smithRace = getRaceBonuses(saveData.playerAppearance.race);
      const isSmith = r.skill === 'smithing';
      const isHandcraftedEquip = r.skill !== 'cooking' && Boolean(ITEMS_DEF[r.out]?.slot);
      addItem(r.out, r.qty, isHandcraftedEquip);
      addSkillXp(r.skill, isSmith ? Math.round(r.xp * (1 + smithRace.smithMineBonus)) : r.xp);
      crafted++;
    }
    if (crafted > 0) {
      if (r.skill === 'cooking') {
        AudioFX.cook();
        markTutorialProgress('cook_food');
      } else {
        AudioFX.craft();
        if (r.out === 'bronze_bar') markTutorialProgress('smelt_ingot');
        if (r.out === 'bronze_hatchet') markTutorialProgress('forge_hatchet');
      }
      setTempExpression('happy', 0.8);
      const isHandcraftedEquip = r.skill !== 'cooking' && Boolean(ITEMS_DEF[r.out]?.slot);
      logChat(
        `${r.skill === 'cooking' ? 'Cooked' : isHandcraftedEquip ? '✦ Handcrafted' : 'Crafted'} ${crafted * r.qty}x ${ITEMS_DEF[r.out].name}${isHandcraftedEquip ? ' (+10% Crafted Bonus)' : ''}.`,
        'chat-skill',
        'skill',
      );
      if (!isAuto) renderStationModal();
      else renderStationAutoCraftBar();
      renderActiveTab();
      renderHUD();
      if (state.settings.autoSave) saveToStorage(true);
    }
    return crafted;
  }

  function lightCampfireFromSlot(idx: number) {
    const slot = saveData.inventory[idx];
    if (!slot) return;
    const def = ITEMS_DEF[slot.id];
    if (!def || def.cat !== 'logs') return;
    const offsets = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
    ];
    let fx = saveData.player.x;
    let fy = saveData.player.y;
    for (const [ox, oy] of offsets) {
      const tx = saveData.player.x + ox;
      const ty = saveData.player.y + oy;
      if (isWalkable(tx, ty) && !isStationOrBlockedTile(tx, ty)) {
        fx = tx;
        fy = ty;
        break;
      }
    }
    if (slot.qty > 1) slot.qty--;
    else saveData.inventory[idx] = null;
    WORLD_OBJECTS.push({
      id: `campfire_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      x: fx,
      y: fy,
      type: 'campfire',
      label: 'Crackling Campfire (Cook)',
      color: '#fb923c',
      depleted: false,
      cooldown: 0,
      maxCooldown: 0,
      expiresAtSec: performance.now() / 1000 + 120,
    });
    AudioFX.fire();
    addSkillXp('crafting', 20);
    for (let i = 0; i < 10; i++) {
      spawnParticle(
        fx * TILE_SIZE + 18,
        fy * TILE_SIZE + 18,
        (Math.random() - 0.5) * 34,
        -25 - Math.random() * 35,
        i % 2 === 0 ? '#fb923c' : '#fde047',
        3,
        0.55,
      );
    }
    logChat(`You strike flint to ${def.name} and kindle a Crackling Campfire! Click it to cook food.`, 'chat-skill', 'skill');
    markTutorialProgress('light_fire');
    renderHUD();
    renderActiveTab();
    if (state.settings.autoSave) saveToStorage(true);
  }

  function handleInventoryClick(idx: number) {
    const slot = saveData.inventory[idx];
    if (!slot) return;
    const def = ITEMS_DEF[slot.id];

    if (state.openModal === 'shop') {
      if (!isPlayerTradable(slot.id)) {
        logChat(`${def.name} cannot be sold.`, 'chat-normal', 'general');
        return;
      }
      const sellVal = Math.max(1, Math.floor(def.value * (def.crafted ? 0.8 : 0.6)));
      if (slot.id === 'coins') return;
      if (slot.qty > 1) slot.qty--;
      else saveData.inventory[idx] = null;
      addItem('coins', sellVal);
      AudioFX.coin();
      logChat(`Sold ${def.name} for ${sellVal} Crystal Coins.`, 'chat-normal', 'general');
      renderActiveTab();
      return;
    }

    if (state.openModal === 'bank') {
      const qtyToMove = slot.qty;
      const deposited = addToBankSlots(saveData.bank, slot.id, qtyToMove, Boolean(slot.handcrafted));
      if (!deposited) {
        logChat(`Bank is full (${MAX_BANK_SLOTS} slots).`, 'chat-normal', 'general');
        return;
      }
      if (deposited >= qtyToMove) saveData.inventory[idx] = null;
      else slot.qty -= deposited;
      if (deposited < qtyToMove) {
        logChat(`Deposited ${deposited.toLocaleString()}; bank capacity reached.`, 'chat-normal', 'general');
      }
      AudioFX.click();
      renderBankModal();
      renderActiveTab();
      return;
    }

    if (state.dropMode) {
      spawnGroundLoot(saveData.player.x, saveData.player.y, slot.id, slot.qty, !!def.rare);
      saveData.inventory[idx] = null;
      AudioFX.click();
      renderActiveTab();
      return;
    }

    if (def.cat === 'food' && def.heal) {
      saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + def.heal);
      const sqHeal = Math.max(2, Math.ceil(def.heal * 0.4));
      state.squadRuntime.forEach((sq) => {
        sq.hp = Math.min(sq.maxHp, sq.hp + sqHeal);
        sq.downedTimer = 0;
      });
      if (slot.qty > 1) slot.qty--;
      else saveData.inventory[idx] = null;
      AudioFX.eat();
      logChat(`Ate ${def.name} (+${def.heal} HP, +${sqHeal} Squad HP).`, 'chat-skill', 'combat');
      renderHUD();
      renderActiveTab();
    } else if (def.cat === 'potion' && def.spiritRestore) {
      saveData.player.sp = Math.min(getMaxSp(), saveData.player.sp + def.spiritRestore);
      if (slot.qty > 1) slot.qty--;
      else saveData.inventory[idx] = null;
      AudioFX.eat();
      logChat(`Drank ${def.name} (+${def.spiritRestore} Spirit Points).`, 'chat-spirit', 'combat');
      renderHUD();
      renderActiveTab();
    } else if (def.cat === 'logs') {
      lightCampfireFromSlot(idx);
    } else if (def.cat === 'cosmetic') {
      if (!saveData.cosmeticUnlocks) saveData.cosmeticUnlocks = [];
      if (saveData.cosmeticUnlocks.includes(slot.id)) {
        logChat(`${def.name} is already unlocked! You can sell spare tokens on the Marketplace.`, 'chat-rare', 'rare');
        return;
      }
      saveData.cosmeticUnlocks.push(slot.id);
      if (slot.qty > 1) slot.qty--;
      else saveData.inventory[idx] = null;
      AudioFX.rare();
      setTempExpression('happy', 1.2);
      logChat(`Redeemed ${def.name}! Cosmetic crest unlocked for your wardrobe.`, 'chat-rare', 'rare');
      renderActiveTab();
      if (state.settings.autoSave) saveToStorage(true);
    } else if (def.cat === 'teleport') {
      if (state.combatTargetUid) {
        logChat('You channel your Teleport Crystal to escape combat!', 'chat-spirit', 'general');
      }
      openModal('waypoint', { useCrystal: true });
    } else if (def.cat === 'bones' && def.xp) {
      state.gatherTask = null;
      state.autoCraft = null;
      state.path = [];
      state.pendingAction = null;
      const ticksNeeded = computeSkillActionTicks({
        skillLevel: saveData.skills.devotion.lvl,
        reqLevel: 1,
        baseTicks: 3,
        minTicks: 2,
      });
      state.bagSkillTask = {
        kind: 'bones',
        itemId: slot.id,
        label: `Burying ${def.name}`,
        progress: 0,
        ticksNeeded,
        remaining: slot.qty,
        color: '#c084fc',
      };
      AudioFX.click();
      logChat(`You begin burying ${def.name}...`, 'chat-spirit', 'skill');
    } else if (def.cat === 'pouch' && def.petId) {
      state.gatherTask = null;
      state.autoCraft = null;
      state.path = [];
      state.pendingAction = null;
      const ticksNeeded = computeSkillActionTicks({
        skillLevel: saveData.skills.taming.lvl,
        reqLevel: 1,
        baseTicks: 4,
        minTicks: 2,
      });
      state.bagSkillTask = {
        kind: 'pouch',
        itemId: slot.id,
        label: `Binding ${def.name}`,
        progress: 0,
        ticksNeeded,
        remaining: 1,
        color: '#2dd4bf',
      };
      AudioFX.click();
      logChat(`Channeling spirit energy into ${def.name}...`, 'chat-spirit', 'skill');
    } else if (def.cat === 'equip' && def.slot) {
      const isPlayer = state.equipTarget === 'player';
      const unit = isPlayer ? null : saveData.squad[state.equipTarget as number];
      if (!isPlayer && (!unit || !isCompanionUnlocked(unit, getCombatLevel()))) {
        AudioFX.click();
        logChat('That companion is not unlocked yet!', 'chat-combat', 'general');
        return;
      }
      const reqCheck = isPlayer
        ? checkEquipRequirement(def, saveData.skills)
        : checkCompanionEquipRequirement(def, unit!, saveData.skills);
      if (!reqCheck.canEquip) {
        AudioFX.click();
        logChat(`Cannot equip ${def.name}: ${reqCheck.reason}.`, 'chat-combat', 'general');
        return;
      }
      const targetEq = isPlayer ? saveData.equipment : unit!.equipment;
      if (isPlayer && !saveData.equipmentCrafted) saveData.equipmentCrafted = {};
      if (!isPlayer && !unit!.equipmentCrafted) unit!.equipmentCrafted = {};
      const targetCrafted = isPlayer ? saveData.equipmentCrafted! : unit!.equipmentCrafted!;
      const targetName = isPlayer ? saveData.playerName : unit!.name;
      const prev = targetEq[def.slot];
      const prevCrafted = Boolean(targetCrafted[def.slot]);
      const nextCrafted = Boolean(slot.handcrafted);
      targetEq[def.slot] = slot.id;
      targetCrafted[def.slot] = nextCrafted;
      saveData.inventory[idx] = prev ? { id: prev, qty: 1, handcrafted: prevCrafted || undefined } : null;
      syncSquadRuntime();
      AudioFX.click();
      logChat(
        `${targetName} equipped ${nextCrafted ? '✦ Handcrafted ' : ''}${def.name}.`,
        'chat-normal',
        'general',
      );
      if (state.settings.autoSave) saveToStorage(true);
      renderActiveTab();
    }
  }

  function setActiveTab(tabId: string) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const btn = b as HTMLElement;
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    renderActiveTab();
    if (tabId === 'equipment') {
      markTutorialProgress('open_gear');
    } else if (tabId === 'skills') {
      markTutorialProgress('open_skills');
    }
    positionTutorialPointer();
  }

  // === INPUT HANDLERS ===
  function screenToWorldTile(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = cam.x + (sx - cam.w / 2) / cam.zoom;
    const wy = cam.y + (sy - cam.h / 2) / cam.zoom;
    return {
      tx: Math.max(0, Math.min(MAP_W - 1, Math.floor(wx / TILE_SIZE))),
      ty: Math.max(0, Math.min(MAP_H - 1, Math.floor(wy / TILE_SIZE))),
      wx,
      wy,
    };
  }

  function getPartyArmorTiers(): { name: string; tier: number }[] {
    return [
      { name: 'You', tier: getArmorTier(saveData.equipment) },
      ...state.squadRuntime.map((member) => ({
        name: member.name,
        tier: getArmorTier(saveData.squad.find((unit) => unit.id === member.uid)?.equipment),
      })),
    ];
  }

  function getArmorSkullAtWorld(wx: number, wy: number): EnemyEntity | null {
    const minTier = Math.min(...getPartyArmorTiers().map((member) => member.tier));
    let nearest: EnemyEntity | null = null;
    let nearestDistance = 11;
    for (const enemy of enemies) {
      if (!enemy.alive || !getArmorWarningColor(getArmorTierPenalty(MONSTERS_DEF[enemy.typeId].level, minTier).tiersBelow)) continue;
      const skull = getEnemyArmorSkullPosition(enemy);
      const distance = Math.hypot(wx - skull.x, wy - skull.y);
      if (distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  function describeEnemyArmor(enemy: EnemyEntity): string | undefined {
    const def = MONSTERS_DEF[enemy.typeId];
    const members = getPartyArmorTiers().map((member) => ({
      ...member,
      ...getArmorTierPenalty(def.level, member.tier),
    }));
    if (!members.some((member) => member.tiersBelow > 0)) return undefined;
    const monsterTier = getArmorTierPenalty(def.level, 0).tiersBelow;
    return `Armor penalty against tier ${monsterTier}:\n${members.map((member) =>
      `${member.name}: +${member.extraDamagePercent}% damage taken (armor tier ${member.tier})`
    ).join('\n')}`;
  }

  function getEnemyHoverTarget(enemy: EnemyEntity): HoverTarget {
    const def = MONSTERS_DEF[enemy.typeId];
    const lvlStyle = getMobLevelDiffStyle(def.level, getCombatLevel(), !!def.isBoss);
    const bossMark = def.isBoss ? '★ ' : '';
    return {
      kind: 'enemy',
      target: enemy,
      label: `Attack Lv.${def.level} ${bossMark}${enemy.name} [${lvlStyle.threatLabel}]`,
      detail: describeEnemyArmor(enemy),
      color: lvlStyle.color,
    };
  }

  function getHoverTargetAtWorld(wx: number, wy: number): HoverTarget | null {
    const skullEnemy = getArmorSkullAtWorld(wx, wy);
    if (skullEnemy) return getEnemyHoverTarget(skullEnemy);
    const candidates: WorldHitCandidate[] = [];
    const lookup = new Map<string, HoverTarget>();

    for (const e of enemies) {
      if (!e.alive) continue;
      const def = MONSTERS_DEF[e.typeId];
      const rx = def.isBoss ? 88 : def.isMiniBoss ? 68 : Math.max(30, def.size * 2.1);
      const ry = def.isBoss ? 92 : def.isMiniBoss ? 70 : Math.max(32, def.size * 2.2);
      const cid = `e:${e.uid}`;
      candidates.push({
        kind: 'enemy',
        id: cid,
        cx: e.visX * TILE_SIZE + 18,
        cy: e.visY * TILE_SIZE + (def.isBoss ? -18 : def.isMiniBoss ? -8 : 12),
        rx,
        ry,
      });
      const lvlStyle = getMobLevelDiffStyle(def.level, getCombatLevel(), !!def.isBoss);
      const bossMark = def.isBoss ? '★ ' : '';
      lookup.set(cid, {
        kind: 'enemy',
        target: e,
        label: `Attack Lv.${def.level} ${bossMark}${e.name} [${lvlStyle.threatLabel}]`,
        color: lvlStyle.color,
      });
    }
    for (const g of state.groundLoot) {
      const cid = `l:${g.uid}`;
      candidates.push({
        kind: 'loot',
        id: cid,
        cx: g.x * TILE_SIZE + 18,
        cy: g.y * TILE_SIZE + 18,
        rx: 22,
        ry: 22,
      });
      const lootTag =
        g.lootTier === 'rare' ? ' ★ RARE' : g.lootTier === 'valuable' ? ` ✦ ${g.totalValue.toLocaleString()} CC` : '';
      lookup.set(cid, {
        kind: 'loot',
        target: g,
        label: `Pick up ${g.qty > 1 ? `${g.qty}x ` : ''}${ITEMS_DEF[g.itemId].name}${lootTag}`,
        color: g.lootTier === 'rare' ? '#f0abfc' : g.lootTier === 'valuable' ? '#fde047' : undefined,
      });
    }
    for (const o of WORLD_OBJECTS) {
      const isLarge = o.type === 'station' || o.type === 'shrine' || o.type === 'waypoint' || o.type === 'landmark';
      const cid = `o:${o.id}`;
      candidates.push({
        kind: 'object',
        id: cid,
        cx: o.x * TILE_SIZE + 18,
        cy: o.y * TILE_SIZE + 12,
        rx: isLarge ? 35 : 28,
        ry: isLarge ? 35 : 28,
      });
      if (o.type === 'tree' && !o.depleted) {
        candidates.push({
          kind: 'object',
          id: cid,
          cx: o.x * TILE_SIZE + 18,
          cy: o.y * TILE_SIZE - 31,
          rx: 22,
          ry: 23,
        });
      }
      const depletedTag = o.depleted && o.cooldown > 0 ? ` (Respawns in ${Math.ceil(o.cooldown)}s)` : '';
      const trapDetail =
        o.type === 'trap' && o.trapReq && o.reqLvl !== undefined
          ? `Needs: ${ITEMS_DEF[o.trapReq]?.name ?? o.trapReq} • Trapping Lv.${o.reqLvl}${o.charmId ? ` • Drops ${ITEMS_DEF[o.charmId]?.name ?? o.charmId}` : ''}`
          : undefined;
      lookup.set(cid, { kind: 'object', target: o, label: `${o.label}${depletedTag}`, ...(trapDetail ? { detail: trapDetail } : {}) });
    }
    for (const gd of cityGuards) {
      const cid = `g:${gd.uid}`;
      candidates.push({
        kind: 'object',
        id: cid,
        cx: gd.visX * TILE_SIZE + 18,
        cy: gd.visY * TILE_SIZE + 12,
        rx: 28,
        ry: 32,
      });
      lookup.set(cid, {
        kind: 'guard',
        target: gd,
        label: `🛡 Lv.${gd.level} ${gd.name} (City Protector · Immortal)`,
        color: '#38bdf8',
      });
    }
    for (const npc of townNpcs) {
      if (!npc.interactive) continue;
      const cid = `n:${npc.uid}`;
      candidates.push({
        kind: 'object',
        id: cid,
        cx: npc.visX * TILE_SIZE + 18,
        cy: npc.visY * TILE_SIZE + 12,
        rx: 28,
        ry: 34,
      });
      lookup.set(cid, {
        kind: 'npc',
        target: npc,
        label: `Talk to ${npc.name} (${npc.role})`,
        color: '#fde68a',
      });
    }

    const best = hitTestWorldTarget(wx, wy, candidates);
    const found = best ? lookup.get(best.id) || null : null;
    if (found?.kind === 'enemy') found.detail = describeEnemyArmor(found.target as EnemyEntity);
    return found;
  }

  const ctxMenuEl = document.getElementById('world-ctx-menu') as HTMLElement;
  let ctxMenuData: { tx: number; ty: number; found: HoverTarget | null } | null = null;

  function closeWorldCtxMenu() {
    ctxMenuEl.classList.remove('open');
    ctxMenuData = null;
  }

  function executeCanvasAction(tx: number, ty: number, found: HoverTarget | null, overrideKind: string | null) {
    closeAllModals();
    closeWorldCtxMenu();
    state.dummyCombatTarget = null;

    if (overrideKind !== 'walk' && found && found.kind === 'enemy') {
      const targetEnemy = found.target as EnemyEntity;
      state.combatTargetUid = null;
      if (!canHurtEnemy(targetEnemy)) {
        state.pendingAction = null;
        state.path = [];
        warnInquisitionBlocked();
        return;
      }
      const stats = getEquipmentStats();
      const dist = Math.hypot(state.playerVis.x - targetEnemy.visX, state.playerVis.y - targetEnemy.visY);
      if (dist <= stats.range + 0.6) {
        state.pendingAction = null;
        state.path = [];
        state.gatherTask = null;
        state.bagSkillTask = null;
        state.combatTargetUid = targetEnemy.uid;
        return;
      }
      state.pendingAction = { kind: 'attack', targetUid: targetEnemy.uid };
      const path = findPathAStar(
        saveData.player.x,
        saveData.player.y,
        targetEnemy.x,
        targetEnemy.y,
        MAP_W,
        MAP_H,
        (x, y) => !isPlayerBlockedTile(x, y),
        4500,
      );
      if (path && path.length > 0) {
        state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
      }
      return;
    }

    if (overrideKind !== 'walk' && found && found.kind === 'npc') {
      const targetNpc = found.target as TownNpcEntity;
      state.combatTargetUid = null;
      const dist = Math.hypot(state.playerVis.x - targetNpc.visX, state.playerVis.y - targetNpc.visY);
      if (dist <= 2.5) {
        openNpcDialogue(targetNpc);
      } else {
        state.pendingAction = { kind: 'npc', target: targetNpc };
        const path = findPathAStar(
          saveData.player.x,
          saveData.player.y,
          Math.round(targetNpc.x),
          Math.round(targetNpc.y),
          MAP_W,
          MAP_H,
          (x, y) => !isPlayerBlockedTile(x, y),
          4500,
        );
        if (path && path.length > 0) {
          state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
        }
      }
      return;
    }

    if (overrideKind !== 'walk' && found && found.kind === 'object') {
      const targetObj = found.target as WorldObject;
      state.combatTargetUid = null;
      const dist = Math.hypot(state.playerVis.x - targetObj.x, state.playerVis.y - targetObj.y);
      if (dist <= 1.75) {
        interactWithObject(targetObj);
      } else {
        state.pendingAction = { kind: 'object', target: targetObj };
        const path = findPathAStar(
          saveData.player.x,
          saveData.player.y,
          targetObj.x,
          targetObj.y,
          MAP_W,
          MAP_H,
          (x, y) => !isPlayerBlockedTile(x, y),
          4500,
        );
        if (path) {
          if (path.length && isPlayerBlockedTile(targetObj.x, targetObj.y)) path.pop();
          state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
        }
      }
      return;
    }

    if (overrideKind !== 'walk' && found && found.kind === 'loot') {
      const targetLoot = found.target as GroundLootItem;
      state.combatTargetUid = null;
      const dist = Math.hypot(state.playerVis.x - targetLoot.x, state.playerVis.y - targetLoot.y);
      if (dist <= 1.5) {
        pickupGroundLoot(targetLoot);
      } else {
        state.pendingAction = { kind: 'loot', target: targetLoot };
        const path = findPathAStar(
          saveData.player.x,
          saveData.player.y,
          targetLoot.x,
          targetLoot.y,
          MAP_W,
          MAP_H,
          (x, y) => !isPlayerBlockedTile(x, y),
          4500,
        );
        if (path && path.length > 0) {
          state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
        }
      }
      return;
    }

    state.combatTargetUid = null;
    state.pendingAction = null;
    if (!isPlayerBlockedTile(tx, ty)) {
      const path = findPathAStar(
        saveData.player.x,
        saveData.player.y,
        tx,
        ty,
        MAP_W,
        MAP_H,
        (x, y) => !isPlayerBlockedTile(x, y),
        4500,
      );
      if (path && path.length > 0) {
        state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
      }
    }
  }

  // Track listeners cleanly for unmount
  const cleanups: (() => void)[] = [];
  function listen<K extends keyof HTMLElementEventMap>(
    el: EventTarget | null,
    type: K | string,
    handler: (ev: Event) => void,
    options?: AddEventListenerOptions | boolean,
  ) {
    if (!el) return;
    el.addEventListener(type, handler as EventListener, options);
    cleanups.push(() => el.removeEventListener(type, handler as EventListener, options));
  }

  function showCursorTooltip(found: HoverTarget, clientX: number, clientY: number) {
    const tip = document.getElementById('cursor-tooltip');
    if (!tip) return;
    tip.textContent = found.detail ? `${found.label}\n${found.detail}` : found.label;
    tip.style.color = found.color || '';
    tip.style.display = 'block';
    tip.style.left = `${Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, clientX + 14))}px`;
    tip.style.top = `${Math.max(8, Math.min(window.innerHeight - tip.offsetHeight - 8, clientY + 14))}px`;
  }

  listen(canvas, 'mousemove', (ev) => {
    const mev = ev as MouseEvent;
    if (state.mode !== 'playing') return;
    const { tx, ty, wx, wy } = screenToWorldTile(mev.clientX, mev.clientY);
    state.hoverTile = { x: tx, y: ty };
    state.hoverWorldPos = { x: wx, y: wy };
    const found = getHoverTargetAtWorld(wx, wy);
    state.hoverEntity = found;
    const bar = document.getElementById('hud-hover-bar');
    const tip = document.getElementById('cursor-tooltip');
    if (found) {
      if (bar) {
        bar.textContent = found.label;
        bar.style.color = found.color || '';
      }
      showCursorTooltip(found, mev.clientX, mev.clientY);
    } else {
      const z = getZoneAt(tx, ty);
      if (bar) {
        bar.textContent = `Walk to ${z.name}`;
        bar.style.color = '';
      }
      if (tip) tip.style.display = 'none';
    }
  });

  listen(canvas, 'mouseleave', () => {
    state.hoverTile = null;
    state.hoverWorldPos = null;
    const tip = document.getElementById('cursor-tooltip');
    if (tip) tip.style.display = 'none';
  });

  listen(
    canvas,
    'wheel',
    (ev) => {
      const wev = ev as WheelEvent;
      if (state.mode !== 'playing') return;
      wev.preventDefault();
      const factor = wev.deltaY < 0 ? 1.12 : 0.89;
      setCameraZoom(cam.zoom * factor);
    },
    { passive: false },
  );

  listen(canvas, 'click', (ev) => {
    const mev = ev as MouseEvent;
    if (state.mode !== 'playing') return;
    const { tx, ty, wx, wy } = screenToWorldTile(mev.clientX, mev.clientY);
    if (state.openModal === 'bank') {
      closeAllModals();
      return;
    }
    const skullEnemy = getArmorSkullAtWorld(wx, wy);
    if (skullEnemy) {
      closeWorldCtxMenu();
      showCursorTooltip(getEnemyHoverTarget(skullEnemy), mev.clientX, mev.clientY);
      return;
    }
    const tip = document.getElementById('cursor-tooltip');
    if (tip) tip.style.display = 'none';
    const found = getHoverTargetAtWorld(wx, wy);
    executeCanvasAction(tx, ty, found, null);
  });

  listen(canvas, 'contextmenu', (ev) => {
    const mev = ev as MouseEvent;
    mev.preventDefault();
    if (state.mode !== 'playing') return;
    const { tx, ty, wx, wy } = screenToWorldTile(mev.clientX, mev.clientY);
    const found = getHoverTargetAtWorld(wx, wy);
    ctxMenuData = { tx, ty, found };
    const items: { act: string; label: string; color?: string }[] = [];
    if (found) {
      if (found.kind === 'enemy') {
        const en = found.target as EnemyEntity;
        const mDef = MONSTERS_DEF[en.typeId];
        const lStyle = getMobLevelDiffStyle(mDef.level, getCombatLevel(), !!mDef.isBoss);
        items.push({
          act: 'primary',
          label: `Attack Lv.${mDef.level} ${mDef.isBoss ? '★ ' : ''}${en.name} [${lStyle.threatLabel}]`,
          color: lStyle.color,
        });
      } else if (found.kind === 'loot') {
        const lt = found.target as GroundLootItem;
        items.push({ act: 'primary', label: `Pick up ${ITEMS_DEF[lt.itemId]?.name || lt.itemId}` });
      } else if (found.kind === 'object') {
        const ob = found.target as WorldObject;
        items.push({ act: 'primary', label: ob.label });
      } else if (found.kind === 'npc') {
        const np = found.target as TownNpcEntity;
        items.push({ act: 'primary', label: `Talk to ${np.name} (${np.role})`, color: '#fde68a' });
      }
    }
    if (!isPlayerBlockedTile(tx, ty)) items.push({ act: 'walk', label: `Walk Here (${tx}, ${ty})` });
    items.push({ act: 'examine', label: 'Examine' });
    const hdr = found ? found.label : `${getZoneAt(tx, ty).name} (${tx}, ${ty})`;
    const hdrColorStyle = found?.color ? ` style="color:${found.color};"` : '';
    ctxMenuEl.innerHTML =
      `<div class="ctx-hdr"${hdrColorStyle}>${escapeHtml(hdr)}</div>` +
      items
        .map(
          (it) =>
            `<button class="ctx-item" type="button" data-ctx-act="${it.act}"${it.color ? ` style="color:${it.color};"` : ''}>${escapeHtml(it.label)}</button>`,
        )
        .join('');
    ctxMenuEl.style.left = `${Math.min(window.innerWidth - 185, mev.clientX + 4)}px`;
    ctxMenuEl.style.top = `${Math.min(window.innerHeight - 140, mev.clientY + 4)}px`;
    ctxMenuEl.classList.add('open');
  });

  listen(ctxMenuEl, 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-ctx-act]') as HTMLElement | null;
    if (!btn || !ctxMenuData) return;
    const act = btn.dataset.ctxAct;
    const { tx, ty, found } = ctxMenuData;
    if (act === 'primary') {
      executeCanvasAction(tx, ty, found, null);
    } else if (act === 'walk') {
      executeCanvasAction(tx, ty, null, 'walk');
    } else if (act === 'examine') {
      closeWorldCtxMenu();
      if (found && found.kind === 'enemy') {
        const en = found.target as EnemyEntity;
        const d = MONSTERS_DEF[en.typeId];
        logChat(`Examine: Lv.${d.level} ${d.name} (${d.style.toUpperCase()}) — HP ${en.hp}/${d.hp}, Armor ${d.arm}.`, 'chat-normal', 'combat');
      } else if (found && found.kind === 'loot') {
        const lt = found.target as GroundLootItem;
        const d = ITEMS_DEF[lt.itemId];
        logChat(`Examine: ${lt.qty}x ${d ? d.name : lt.itemId} on the ground.`, 'chat-normal', 'rare');
      } else if (found && found.kind === 'object') {
        const ob = found.target as WorldObject;
        logChat(`Examine: ${ob.label}${ob.reqLvl ? ` (Requires Lv.${ob.reqLvl})` : ''}.`, 'chat-normal', 'general');
      } else if (found && found.kind === 'guard') {
        const gd = found.target as CityGuardEntity;
        logChat(`Examine: Lv.${gd.level} ${gd.name} — Immortal city protector who intercepts any hostile mob near the gates.`, 'chat-normal', 'general');
      } else if (found && found.kind === 'npc') {
        const np = found.target as TownNpcEntity;
        const rc = getRaceBonuses(np.appearance.race);
        logChat(`Examine: ${np.name} (${rc.name} · ${np.role}).`, 'chat-normal', 'general');
      } else {
        logChat(`Examine: ${getZoneAt(tx, ty).name} terrain at (${tx}, ${ty}).`, 'chat-normal', 'general');
      }
    }
  });

  listen(document, 'click', (ev) => {
    const target = ev.target as HTMLElement;
    if (!target.closest('#world-ctx-menu') && target !== canvas) closeWorldCtxMenu();
  });

  listen(miniCanvas, 'click', (ev) => {
    const mev = ev as MouseEvent;
    if (state.mode !== 'playing') return;
    const r = miniCanvas.getBoundingClientRect();
    const dx = Math.round((mev.clientX - r.left - r.width / 2) / 4);
    const dy = Math.round((mev.clientY - r.top - r.height / 2) / 4);
    const tx = Math.max(1, Math.min(MAP_W - 2, saveData.player.x + dx));
    const ty = Math.max(1, Math.min(MAP_H - 2, saveData.player.y + dy));
    if (!isPlayerBlockedTile(tx, ty)) {
      state.combatTargetUid = null;
      state.pendingAction = null;
      const path = findPathAStar(saveData.player.x, saveData.player.y, tx, ty, MAP_W, MAP_H, (x, y) => !isPlayerBlockedTile(x, y), 4500);
      if (path) state.path = path;
    }
  });

  // Zoom HUD buttons
  listen(document.getElementById('btn-zoom-out'), 'click', (ev) => {
    (ev.currentTarget as HTMLButtonElement).blur();
    setCameraZoom(cam.zoom - 0.25);
    AudioFX.click();
  });
  listen(document.getElementById('btn-zoom-reset'), 'click', (ev) => {
    (ev.currentTarget as HTMLButtonElement).blur();
    setCameraZoom(1.0);
    AudioFX.click();
  });
  listen(document.getElementById('btn-zoom-in'), 'click', (ev) => {
    (ev.currentTarget as HTMLButtonElement).blur();
    setCameraZoom(cam.zoom + 0.25);
    AudioFX.click();
  });

  // Delegated UI events
  listen(document.getElementById('tab-bar'), 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('.tab-btn') as HTMLElement | null;
    if (!btn || !btn.dataset.tab) return;
    AudioFX.click();
    setActiveTab(btn.dataset.tab);
  });

  let tickAccum = 0;

  function triggerFamiliarSpecial() {
    const pet = getActivePet();
    if (!pet) {
      logChat('Summon a Familiar first in the Pets tab.', 'chat-normal', 'combat');
      return;
    }
    if (state.familiarEnergy < 100) {
      logChat('Familiar Special energy is still recharging.', 'chat-normal', 'combat');
      return;
    }
    state.familiarEnergy = 0;
    const pDef = PETS_DEF[pet.id];
    AudioFX.spell();
    logChat(`${pDef.name} uses ${pDef.specName}!`, 'chat-spirit', 'combat');
    if (pet.id === 'scarlet_swift') {
      saveData.player.runEnergy = Math.min(100, saveData.player.runEnergy + 20);
    } else if (pet.id === 'bog_salamander') {
      saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + 14);
    } else if (pet.id === 'mini_sovereign') {
      saveData.player.sp = Math.min(getMaxSp(), saveData.player.sp + 12);
    }
    if (state.combatTargetUid) {
      const target = enemies.find((e) => e.uid === state.combatTargetUid && e.alive);
      if (target && canHurtEnemy(target)) {
        const rarityBoost = 1 + pDef.damageBoost;
        let specMult = 1.8;
        if (pDef.legendaryEffect === 'phoenix_renewal') {
          saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp + Math.max(1, Math.floor((getMaxHp() - saveData.player.hp) * 0.10)));
          specMult = 1.7;
        } else if (pDef.legendaryEffect === 'void_hunger') {
          specMult = 2.1;
        }
        const rawDmg = Math.floor((pDef.basePwr * specMult + pet.level * 0.6) * (1 + (pet.stars - 1) * 0.2) * rarityBoost);
        const dmg = capPetDamageToPartyShare(rawDmg);
        target.hp = Math.max(0, target.hp - dmg);
        addHitsplat(target.x * TILE_SIZE + 18, target.y * TILE_SIZE + 12, dmg, '#a855f7');
        if (target.hp <= 0) handleEnemyKilled(target);
      }
    }
    renderHUD();
    if (state.activeTab === 'pets') renderActiveTab();
  }

  function toggleMute() {
    state.settings.muted = !state.settings.muted;
    document.getElementById('btn-mute')?.classList.toggle('muted', state.settings.muted);
  }

  const tabContentEl = document.getElementById('tab-content');
  listen(tabContentEl, 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const stanceBtn = target.closest('[data-stance]') as HTMLElement | null;
    if (stanceBtn && stanceBtn.dataset.stance) {
      saveData.player.stance = stanceBtn.dataset.stance;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-arm-spec') {
      if (saveData.player.spec >= 50) {
        saveData.player.specArmed = !saveData.player.specArmed;
        AudioFX.click();
        renderActiveTab();
      }
      return;
    }
    if (target.id === 'btn-auto-ret') {
      saveData.player.autoRetaliate = !saveData.player.autoRetaliate;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    const skBtn = target.closest('[data-skill-info]') as HTMLElement | null;
    if (skBtn && skBtn.dataset.skillInfo) {
      const skId = skBtn.dataset.skillInfo;
      AudioFX.click();
      openSkillGuide(skId);
      return;
    }
    if (target.id === 'btn-open-gambits-tab') {
      AudioFX.click();
      openModal('gambits');
      return;
    }
    if (target.id === 'btn-open-gambit-shop-tab') {
      AudioFX.click();
      openModal('gambit_shop');
      return;
    }
    const gambitUnitBtn = target.closest('[data-gambits-unit]') as HTMLElement | null;
    if (gambitUnitBtn && gambitUnitBtn.dataset.gambitsUnit !== undefined) {
      const t = gambitUnitBtn.dataset.gambitsUnit;
      state.gambitTarget = t === 'player' ? 'player' : Number(t);
      AudioFX.click();
      openModal('gambits');
      return;
    }
    const custBtn = target.closest('[data-customize-unit]') as HTMLElement | null;
    if (custBtn && custBtn.dataset.customizeUnit !== undefined) {
      const t = custBtn.dataset.customizeUnit;
      AudioFX.click();
      openCustomizer(t === 'player' ? 'player' : Number(t));
      return;
    }
    const eqTgtBtn = target.closest('[data-equip-target]') as HTMLElement | null;
    if (eqTgtBtn && eqTgtBtn.dataset.equipTarget !== undefined) {
      const val = eqTgtBtn.dataset.equipTarget;
      if (val !== 'player') {
        const comp = saveData.squad[Number(val)];
        if (!comp || !isCompanionUnlocked(comp, getCombatLevel())) return;
      }
      state.equipTarget = val === 'player' ? 'player' : Number(val);
      AudioFX.click();
      renderActiveTab();
      return;
    }
    const sqUp = target.closest('[data-sq-up]') as HTMLElement | null;
    if (sqUp) {
      const i = Number(sqUp.dataset.sqUp);
      if (i > 0) {
        const tmp = saveData.squad[i - 1];
        saveData.squad[i - 1] = saveData.squad[i];
        saveData.squad[i] = tmp;
        syncSquadRuntime();
        AudioFX.click();
        renderActiveTab();
      }
      return;
    }
    const sqDn = target.closest('[data-sq-dn]') as HTMLElement | null;
    if (sqDn) {
      const i = Number(sqDn.dataset.sqDn);
      if (i < saveData.squad.length - 1) {
        const tmp = saveData.squad[i + 1];
        saveData.squad[i + 1] = saveData.squad[i];
        saveData.squad[i] = tmp;
        syncSquadRuntime();
        AudioFX.click();
        renderActiveTab();
      }
      return;
    }
    if (target.id === 'btn-bag-sort') {
      sortAndStackContainer(saveData.inventory, 28);
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderActiveTab();
      return;
    }
    const ldEquip = target.closest('[data-loadout-equip]') as HTMLElement | null;
    if (ldEquip) {
      equipGearLoadout(Number(ldEquip.dataset.loadoutEquip));
      return;
    }
    const ldSave = target.closest('[data-loadout-save]') as HTMLElement | null;
    if (ldSave) {
      const idx = Number(ldSave.dataset.loadoutSave);
      if (saveData.loadouts && saveData.loadouts[idx]) {
        saveData.loadouts[idx].gear = Object.assign({}, saveData.equipment);
        AudioFX.click();
        logChat(`Saved current Hero gear to ${saveData.loadouts[idx].name} loadout.`, 'chat-save', 'general');
        if (state.settings.autoSave) saveToStorage(true);
        renderActiveTab();
      }
      return;
    }
    if (target.id === 'btn-toggle-drop') {
      state.dropMode = !state.dropMode;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    const invBtn = target.closest('[data-inv-idx]') as HTMLElement | null;
    if (invBtn) {
      handleInventoryClick(Number(invBtn.dataset.invIdx));
      return;
    }
    const uneq = target.closest('[data-unequip]') as HTMLElement | null;
    if (uneq && uneq.dataset.unequip) {
      const slot = uneq.dataset.unequip as EquipSlot;
      const isPlayer = state.equipTarget === 'player';
      const unitObj = isPlayer ? null : saveData.squad[state.equipTarget as number];
      const targetEq = isPlayer ? saveData.equipment : unitObj?.equipment || saveData.equipment;
      const targetCrafted = isPlayer ? saveData.equipmentCrafted || {} : unitObj?.equipmentCrafted || {};
      const itemId = targetEq[slot];
      const wasCrafted = Boolean(targetCrafted[slot]);
      if (itemId && hasSpaceFor(itemId, 1)) {
        targetEq[slot] = null;
        if (isPlayer) {
          if (!saveData.equipmentCrafted) saveData.equipmentCrafted = {};
          saveData.equipmentCrafted[slot] = false;
        } else if (unitObj) {
          if (!unitObj.equipmentCrafted) unitObj.equipmentCrafted = {};
          unitObj.equipmentCrafted[slot] = false;
        }
        addItem(itemId, 1, wasCrafted);
        syncSquadRuntime();
        AudioFX.click();
        if (state.settings.autoSave) saveToStorage(true);
        renderActiveTab();
      }
      return;
    }
    const aura = target.closest('[data-aura]') as HTMLElement | null;
    if (aura && aura.dataset.aura) {
      const k = aura.dataset.aura;
      if (saveData.player.sp <= 0) {
        logChat('Not enough Spirit Points!', 'chat-spirit', 'combat');
        return;
      }
      const wasOn = state.activeWards[k];
      if (['steel', 'arrows', 'wards'].includes(k)) {
        state.activeWards.steel = false;
        state.activeWards.arrows = false;
        state.activeWards.wards = false;
      }
      state.activeWards[k] = !wasOn;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-pet-spec') {
      triggerFamiliarSpecial();
      return;
    }
    if (target.id === 'btn-pet-dismiss') {
      saveData.activePetUid = null;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    const sumPet = target.closest('[data-summon-pet]') as HTMLElement | null;
    if (sumPet && sumPet.dataset.summonPet) {
      saveData.activePetUid = sumPet.dataset.summonPet;
      state.petWorldPos = { x: saveData.player.x, y: saveData.player.y };
      AudioFX.click();
      renderActiveTab();
      return;
    }
    const clogCat = target.closest('[data-clog-cat]') as HTMLElement | null;
    if (clogCat && clogCat.dataset.clogCat) {
      state.selectedClogCat = clogCat.dataset.clogCat;
      AudioFX.click();
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-save-now') {
      saveToStorage(false);
      return;
    }
    if (target.id === 'btn-load-now') {
      if (loadFromStorage(true)) {
        renderHUD();
        renderActiveTab();
      } else {
        logChat('No valid save or backup was found.', 'chat-combat', 'general');
      }
      return;
    }
    if (target.id === 'btn-toggle-autosave') {
      state.settings.autoSave = !state.settings.autoSave;
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-toggle-sfx') {
      toggleMute();
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-replay-tutorial') {
      saveData.tutorial = createDefaultTutorialState();
      state.tutorialMoveStart = { x: state.playerVis.x, y: state.playerVis.y };
      AudioFX.click();
      logChat('Starter Zone Guide restarted!', 'chat-spirit', 'general');
      renderTutorialUI();
      if (state.settings.autoSave) saveToStorage(true);
      return;
    }
    if (target.id === 'btn-download-save') {
      saveData.settings = state.settings;
      saveData.exploredFog = encodeFogGrid(fogGrid);
      const blob = new Blob([JSON.stringify(saveData)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      link.href = url;
      link.download = `aetherglen-backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      logChat('Backup file downloaded. Keep it somewhere safe!', 'chat-save', 'general');
      return;
    }
    if (target.id === 'btn-import-file') {
      (document.getElementById('import-file-input') as HTMLInputElement | null)?.click();
      return;
    }
    if (target.id === 'btn-export-save') {
      saveData.settings = state.settings;
      saveData.exploredFog = encodeFogGrid(fogGrid);
      const json = JSON.stringify(saveData);
      const box = document.getElementById('import-json-box') as HTMLTextAreaElement | null;
      if (box) box.value = json;
      if (navigator.clipboard) navigator.clipboard.writeText(json).catch(() => {});
      logChat('Save JSON exported to box and clipboard.', 'chat-save', 'general');
      return;
    }
    if (target.id === 'btn-import-save') {
      try {
        const box = document.getElementById('import-json-box') as HTMLTextAreaElement | null;
        const txt = box ? box.value.trim() : '';
        if (!txt) return;
        const imported = parseStoredSave(txt);
        if (!imported) throw new Error('Invalid save payload');
        saveData = imported;
        state.settings = saveData.settings;
        syncPlayerDerived();
        syncSquadRuntime();
        saveToStorage(true);
        logChat('Save JSON imported successfully!', 'chat-save', 'general');
        renderHUD();
        renderActiveTab();
      } catch {
        logChat('Invalid Save JSON!', 'chat-combat', 'general');
      }
      return;
    }
    if (target.id === 'btn-new-game-plus') {
      if (!areAllSkillsMaxed(saveData.skills)) return;
      if (!window.confirm('Start New Game+? Your skills, identity, house, cosmetics, and settings will remain. Adventure progress, inventory, and bank contents will reset.')) return;
      saveData = createNewGamePlusSave(saveData);
      fogGrid = createFogGrid(MAP_W, MAP_H);
      revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 22);
      state.settings = saveData.settings;
      state.playerVis = { x: saveData.player.x, y: saveData.player.y };
      state.playerExpr = saveData.playerAppearance.expression || 'neutral';
      state.petWorldPos = { x: saveData.player.x - 1, y: saveData.player.y };
      state.petVis = { x: state.petWorldPos.x, y: state.petWorldPos.y };
      state.path = [];
      state.combatTargetUid = null;
      syncPlayerDerived();
      syncSquadRuntime();
      populateWorldObjects();
      enemies = createInitialEnemies();
      thugGroups = [];
      thugsSeeded = false;
      cityGuards = createCityGuards();
      townNpcs = createTownNpcs();
      ambientWildlife = createAmbientWildlife();
      saveToStorage(true);
      logChat(`New Game+ cycle ${saveData.newGamePlusCount} has begun. Your mastered skills remain.`, 'chat-save', 'general');
      renderHUD();
      renderMinimap();
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-reset-ask') {
      state.resetConfirm = true;
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-reset-cancel') {
      state.resetConfirm = false;
      renderActiveTab();
      return;
    }
    if (target.id === 'btn-reset-confirm') {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BACKUP_KEY);
      saveData = createDefaultSave();
      fogGrid = createFogGrid(MAP_W, MAP_H);
      revealFogCircle(fogGrid, MAP_W, MAP_H, saveData.player.x, saveData.player.y, 22);
      state.settings = saveData.settings;
      state.resetConfirm = false;
      state.playerVis = { x: saveData.player.x, y: saveData.player.y };
      state.playerExpr = saveData.playerAppearance.expression || 'neutral';
      state.petWorldPos = { x: saveData.player.x - 1, y: saveData.player.y };
      state.petVis = { x: state.petWorldPos.x, y: state.petWorldPos.y };
      syncPlayerDerived();
      syncSquadRuntime();
      populateWorldObjects();
      enemies = createInitialEnemies();
      thugGroups = [];
      thugsSeeded = false;
      cityGuards = createCityGuards();
      townNpcs = createTownNpcs();
      ambientWildlife = createAmbientWildlife();
      logChat('Save data reset to fresh adventure.', 'chat-save', 'general');
      renderHUD();
      renderMinimap();
      renderActiveTab();
    }
  });

  // Companions are locked to their signature combat skill (no class switching)

  listen(tabContentEl, 'change', (ev) => {
    const input = ev.target as HTMLInputElement;
    if (input.id !== 'import-file-input' || !input.files?.[0]) return;
    input.files[0]
      .text()
      .then((text) => {
        const box = document.getElementById('import-json-box') as HTMLTextAreaElement | null;
        if (!box) return;
        box.value = text;
        document.getElementById('btn-import-save')?.click();
      })
      .catch(() => logChat('Could not read that file.', 'chat-combat', 'general'));
  });

  let dragSquadIdx: number | null = null;
  let dragInvIdx: number | null = null;
  listen(tabContentEl, 'dragstart', (ev) => {
    const t = ev.target as HTMLElement;
    const card = t.closest('[data-squad-idx]') as HTMLElement | null;
    if (card) {
      dragSquadIdx = Number(card.dataset.squadIdx);
      dragInvIdx = null;
      card.classList.add('dragging');
      return;
    }
    const invSlot = t.closest('[data-inv-slot]') as HTMLElement | null;
    if (invSlot && invSlot.dataset.invSlot !== undefined) {
      const idx = Number(invSlot.dataset.invSlot);
      if (saveData.inventory[idx]) {
        dragInvIdx = idx;
        dragSquadIdx = null;
        invSlot.classList.add('dragging');
      }
    }
  });
  listen(tabContentEl, 'dragend', () => {
    dragSquadIdx = null;
    dragInvIdx = null;
    tabContentEl?.querySelectorAll('.dragging,.drag-over').forEach((el) => el.classList.remove('dragging', 'drag-over'));
  });
  listen(tabContentEl, 'dragover', (ev) => {
    const t = ev.target as HTMLElement;
    if (dragSquadIdx !== null && t.closest('[data-squad-idx]')) {
      ev.preventDefault();
      return;
    }
    const invSlot = t.closest('[data-inv-slot]') as HTMLElement | null;
    if (dragInvIdx !== null && invSlot) {
      ev.preventDefault();
      invSlot.classList.add('drag-over');
    }
  });
  listen(tabContentEl, 'dragleave', (ev) => {
    const invSlot = (ev.target as HTMLElement).closest('[data-inv-slot]') as HTMLElement | null;
    if (invSlot) invSlot.classList.remove('drag-over');
  });
  listen(tabContentEl, 'drop', (ev) => {
    const t = ev.target as HTMLElement;
    const card = t.closest('[data-squad-idx]') as HTMLElement | null;
    if (card && dragSquadIdx !== null) {
      ev.preventDefault();
      const toIdx = Number(card.dataset.squadIdx);
      if (toIdx !== dragSquadIdx) {
        const item = saveData.squad.splice(dragSquadIdx, 1)[0];
        saveData.squad.splice(toIdx, 0, item);
        syncSquadRuntime();
        renderActiveTab();
      }
      dragSquadIdx = null;
      return;
    }
    const invSlot = t.closest('[data-inv-slot]') as HTMLElement | null;
    if (invSlot && dragInvIdx !== null && invSlot.dataset.invSlot !== undefined) {
      ev.preventDefault();
      const toIdx = Number(invSlot.dataset.invSlot);
      if (toIdx !== dragInvIdx && toIdx >= 0 && toIdx < saveData.inventory.length) {
        const fromItem = saveData.inventory[dragInvIdx];
        const toItem = saveData.inventory[toIdx];
        if (fromItem && toItem && fromItem.id === toItem.id && ITEMS_DEF[fromItem.id]?.stack) {
          toItem.qty += fromItem.qty;
          saveData.inventory[dragInvIdx] = null;
        } else {
          saveData.inventory[toIdx] = fromItem;
          saveData.inventory[dragInvIdx] = toItem;
        }
        AudioFX.click();
        if (state.settings.autoSave) saveToStorage(true);
        renderActiveTab();
      }
      dragInvIdx = null;
    }
  });

  listen(document.getElementById('btn-close-station'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-shop'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-bank'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-daycare'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-customizer'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-npc'), 'click', closeAllModals);
  listen(document.getElementById('modal-npc-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const npc = townNpcs.find((n) => n.uid === state.activeNpcId);
    if (!npc) return;
    if (target.id === 'btn-npc-next') {
      state.npcDialogueLine = (state.npcDialogueLine + 1) % Math.max(1, npc.dialogue.length);
      AudioFX.click();
      renderNpcDialogueModal();
      return;
    }
    const stBtn = target.closest('[data-npc-station]') as HTMLElement | null;
    if (stBtn && stBtn.dataset.npcStation) {
      AudioFX.click();
      openModal(stBtn.dataset.npcStation);
      return;
    }
    if (target.id === 'btn-npc-bless') {
      saveData.player.hp = getMaxHp();
      saveData.player.sp = getMaxSp();
      saveData.player.runEnergy = 100;
      state.squadRuntime.forEach((sq) => {
        sq.hp = sq.maxHp;
        sq.downedTimer = 0;
      });
      AudioFX.levelUp();
      setTempExpression('happy', 1.1);
      logChat(`${npc.name} blessed you! Health, Spirit, Run Energy & Squad fully restored.`, 'chat-spirit', 'general');
      renderHUD();
      renderActiveTab();
      closeAllModals();
    }
  });
  listen(document.getElementById('btn-close-bounty'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-inquisition'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-house'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-wardrobe'), 'click', closeAllModals);
  listen(document.getElementById('modal-house-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const house = HOUSES.find((entry) => entry.id === selectedHouseId);
    if (!house) return;
    if (target.closest('[data-house-enter]') && saveData.houseId === house.id) {
      movePlayerTo(HOUSE_INTERIOR.spawnX, HOUSE_INTERIOR.spawnY);
      AudioFX.spell();
      logChat(`Welcome home to ${house.name}!`, 'chat-spirit', 'general');
    } else if (target.closest('[data-house-buy]')) {
      if (saveData.houseId && saveData.houseId !== house.id &&
          !window.confirm(`Replace your current home with the ${house.name} house for ${HOUSE_PRICE.toLocaleString()} Crystal Coins? Your old house will not be refunded.`)) return;
      const result = purchaseHouse(saveData, house.id, spendCoinsAnywhere);
      if (result === 'insufficient') {
        logChat(`You need ${HOUSE_PRICE.toLocaleString()} Crystal Coins to buy this house.`, 'chat-combat', 'general');
      } else if (result === 'purchased') {
        AudioFX.rare();
        logChat(`Purchased your house in ${house.name}!`, 'chat-rare', 'general');
        if (state.settings.autoSave) saveToStorage(true);
        renderHUD();
        renderHouseModal();
      }
    }
  });
  listen(document.getElementById('modal-wardrobe-body'), 'click', (ev) => {
    const button = (ev.target as HTMLElement).closest<HTMLElement>('[data-outfit]');
    if (!button?.dataset.outfit) return;
    if (!equipOutfit(saveData, button.dataset.outfit === 'none' ? null : button.dataset.outfit)) {
      logChat('That outfit has not been unlocked.', 'chat-combat', 'general');
      return;
    }
    AudioFX.click();
    if (state.settings.autoSave) saveToStorage(true);
    renderWardrobeModal();
  });
  listen(document.getElementById('btn-close-waypoint'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-worldmap'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-gambits'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-gambit-shop'), 'click', closeAllModals);
  listen(document.getElementById('btn-close-gambit-guide'), 'click', closeAllModals);
  listen(document.getElementById('btn-open-gambit-guide'), 'click', () => {
    AudioFX.click();
    openModal('gambit_guide');
  });
  listen(document.getElementById('btn-gambit-guide-open'), 'click', () => {
    AudioFX.click();
    openModal('gambits');
  });
  listen(document.getElementById('btn-close-skill-guide'), 'click', closeAllModals);
  listen(document.getElementById('skill-guide-switcher'), 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-sg-skill]') as HTMLElement | null;
    if (!btn || !btn.dataset.sgSkill) return;
    state.activeSkillGuideId = btn.dataset.sgSkill;
    state.activeSkillGuideCat = 'All';
    AudioFX.click();
    renderSkillGuideModal();
  });
  listen(document.getElementById('modal-skill-guide-body'), 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-sg-cat]') as HTMLElement | null;
    if (!btn || !btn.dataset.sgCat) return;
    state.activeSkillGuideCat = btn.dataset.sgCat;
    AudioFX.click();
    renderSkillGuideModal();
  });
  listen(document.getElementById('btn-back-to-gambits'), 'click', () => {
    AudioFX.click();
    openModal('gambits');
  });
  listen(document.getElementById('btn-gambits'), 'click', (e) => {
    (e.currentTarget as HTMLElement).blur();
    if (state.mode !== 'playing') return;
    if (state.openModal === 'gambits') closeAllModals();
    else openModal('gambits');
    AudioFX.click();
  });
  listen(document.getElementById('btn-world-map'), 'click', (e) => {
    (e.currentTarget as HTMLElement).blur();
    if (state.mode !== 'playing') return;
    if (state.openModal === 'worldmap') closeAllModals();
    else openModal('worldmap');
    AudioFX.click();
  });

  // Aetherglen Marketplace & Tutorial Controls
  listen(document.getElementById('btn-marketplace'), 'click', (e) => {
    (e.currentTarget as HTMLElement).blur();
    if (state.mode !== 'playing') return;
    if (state.openModal === 'exchange') closeAllModals();
    else openModal('exchange');
    AudioFX.click();
  });
  listen(document.getElementById('btn-close-marketplace'), 'click', closeAllModals);
  listen(document.getElementById('btn-market-tick'), 'click', () => {
    if (!requireMarketplaceAccess()) return;
    if (!saveData.marketplace) saveData.marketplace = createInitialMarketplace();
    const res = tickMarketplacePrices(saveData.marketplace);
    AudioFX.click();
    if (res.filledOrders.length > 0) {
      AudioFX.coin();
      logChat(`[Marketplace] ${res.filledOrders.length} order(s) filled on market refresh!`, 'chat-rare', 'general');
    }
    renderMarketplaceModal();
  });
  listen(document.getElementById('market-tab-bar'), 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-mkt-tab]') as HTMLElement | null;
    if (!btn || !btn.dataset.mktTab) return;
    state.marketTab = btn.dataset.mktTab as 'browse' | 'sell' | 'orders';
    AudioFX.click();
    renderMarketplaceModal();
  });
  const mktBody = document.getElementById('modal-marketplace-body');
  listen(mktBody, 'input', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === 'market-search-input') {
      const cursor = t.selectionStart || t.value.length;
      state.marketSearch = t.value;
      renderMarketplaceModal();
      const nextInput = document.getElementById('market-search-input') as HTMLInputElement | null;
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(cursor, cursor);
      }
    }
  });
  listen(mktBody, 'click', (ev) => {
    if (!requireMarketplaceAccess()) return;
    if (!saveData.marketplace) saveData.marketplace = createInitialMarketplace();
    const mkt = saveData.marketplace;
    const t = ev.target as HTMLElement;

    const catBtn = t.closest('[data-mkt-cat]') as HTMLElement | null;
    if (catBtn && catBtn.dataset.mktCat) {
      state.marketCat = catBtn.dataset.mktCat as MarketCategory;
      AudioFX.click();
      renderMarketplaceModal();
      return;
    }

    const selRow = t.closest('[data-mkt-select]') as HTMLElement | null;
    if (selRow && selRow.dataset.mktSelect) {
      state.marketSelectedId = selRow.dataset.mktSelect;
      AudioFX.click();
      renderMarketplaceModal();
      return;
    }

    if (t.id === 'btn-mkt-instant-buy' || t.id === 'btn-mkt-limit-buy') {
      const itemId = t.dataset.itemId || state.marketSelectedId;
      const st = ensureMarketItem(mkt, itemId);
      if (!st) return;
      const qtyInput = document.getElementById('mkt-buy-qty') as HTMLInputElement | null;
      const priceInput = document.getElementById('mkt-buy-price') as HTMLInputElement | null;
      const qty = Math.max(1, Math.floor(Number(qtyInput?.value) || 1));
      const unitPrice =
        t.id === 'btn-mkt-instant-buy' ? st.askPrice : Math.max(1, Math.floor(Number(priceInput?.value) || st.price));
      const res = postBuyOrder(mkt, itemId, qty, unitPrice, countItem('coins'));
      if (!res.ok) {
        AudioFX.click();
        logChat(`[Marketplace] ${res.error}`, 'chat-combat', 'general');
        return;
      }
      if (res.goldSpent && res.goldSpent > 0) removeItem('coins', res.goldSpent);
      if (res.immediateFilled > 0 && res.order) {
        const col = collectMarketOrder(mkt, res.order.id);
        deliverMarketGoods(col.goldCollected, col.itemId, col.itemsCollected);
        AudioFX.coin();
        logChat(
          `[Marketplace] Bought ${res.immediateFilled}x ${ITEMS_DEF[itemId]?.name || itemId} instantly!`,
          'chat-rare',
          'general',
        );
      } else {
        AudioFX.coin();
        logChat(
          `[Marketplace] Posted Buy Order: ${qty}x ${ITEMS_DEF[itemId]?.name || itemId} @ ${unitPrice} CC/ea (${formatQty(res.goldSpent || 0)} CC escrowed).`,
          'chat-save',
          'general',
        );
      }
      if (state.settings.autoSave) saveToStorage(true);
      renderHUD();
      renderActiveTab();
      renderMarketplaceModal();
      return;
    }

    const instSellBtn = t.closest('[data-mkt-instant-sell]') as HTMLElement | null;
    const limSellBtn = t.closest('[data-mkt-limit-sell]') as HTMLElement | null;
    if (instSellBtn || limSellBtn) {
      const itemId = (instSellBtn?.dataset.mktInstantSell || limSellBtn?.dataset.mktLimitSell) as string;
      const st = ensureMarketItem(mkt, itemId);
      if (!st) return;
      const rowEl = (instSellBtn || limSellBtn)!.closest('.market-sell-row');
      const qtyEl = rowEl?.querySelector(`[data-sell-qty="${itemId}"]`) as HTMLInputElement | null;
      const priceEl = rowEl?.querySelector(`[data-sell-price="${itemId}"]`) as HTMLInputElement | null;
      const owned = countItem(itemId);
      const qty = Math.max(1, Math.min(owned, Math.floor(Number(qtyEl?.value) || 1)));
      const unitPrice = instSellBtn ? st.bidPrice : Math.max(1, Math.floor(Number(priceEl?.value) || st.price));
      const res = postSellOrder(mkt, itemId, qty, unitPrice, owned);
      if (!res.ok) {
        AudioFX.click();
        logChat(`[Marketplace] ${res.error}`, 'chat-combat', 'general');
        return;
      }
      if (res.itemsEscrowed && res.itemsEscrowed > 0) removeItem(itemId, res.itemsEscrowed);
      if (res.immediateFilled > 0 && res.order) {
        const col = collectMarketOrder(mkt, res.order.id);
        deliverMarketGoods(col.goldCollected, col.itemId, col.itemsCollected);
        AudioFX.coin();
        logChat(
          `[Marketplace] Sold ${res.immediateFilled}x ${ITEMS_DEF[itemId]?.name || itemId} for ${formatQty(col.goldCollected)} CC!`,
          'chat-rare',
          'general',
        );
      } else {
        AudioFX.coin();
        logChat(
          `[Marketplace] Listed Sell Order: ${qty}x ${ITEMS_DEF[itemId]?.name || itemId} @ ${unitPrice} CC/ea.`,
          'chat-save',
          'general',
        );
      }
      if (state.settings.autoSave) saveToStorage(true);
      renderHUD();
      renderActiveTab();
      renderMarketplaceModal();
      return;
    }

    const collectBtn = t.closest('[data-mkt-collect]') as HTMLElement | null;
    if (collectBtn && collectBtn.dataset.mktCollect) {
      const col = collectMarketOrder(mkt, collectBtn.dataset.mktCollect);
      deliverMarketGoods(col.goldCollected, col.itemId, col.itemsCollected);
      AudioFX.coin();
      logChat(
        `[Marketplace] Collected ${col.itemsCollected > 0 ? `${col.itemsCollected}x ${ITEMS_DEF[col.itemId || '']?.name || col.itemId}` : ''}${col.itemsCollected > 0 && col.goldCollected > 0 ? ' & ' : ''}${col.goldCollected > 0 ? `${formatQty(col.goldCollected)} CC` : ''}.`,
        'chat-rare',
        'general',
      );
      if (state.settings.autoSave) saveToStorage(true);
      renderHUD();
      renderActiveTab();
      renderMarketplaceModal();
      return;
    }

    const cancelBtn = t.closest('[data-mkt-cancel]') as HTMLElement | null;
    if (cancelBtn && cancelBtn.dataset.mktCancel) {
      const ref = cancelMarketOrder(mkt, cancelBtn.dataset.mktCancel);
      deliverMarketGoods(ref.refundGold, ref.itemId, ref.refundItems);
      AudioFX.click();
      logChat('[Marketplace] Order cancelled and escrowed assets refunded.', 'chat-normal', 'general');
      if (state.settings.autoSave) saveToStorage(true);
      renderHUD();
      renderActiveTab();
      renderMarketplaceModal();
    }
  });

  listen(document.getElementById('btn-tutorial-skip'), 'click', () => {
    const tut = getTutorialState();
    tut.dismissed = true;
    tut.active = false;
    AudioFX.click();
    renderTutorialUI();
    if (state.settings.autoSave) saveToStorage(true);
  });

  // Gambit Editor Modal Events
  const gambitsBody = document.getElementById('modal-gambits-body');
  listen(gambitsBody, 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const selUnit = target.closest('[data-gambit-select-unit]') as HTMLElement | null;
    if (selUnit && selUnit.dataset.gambitSelectUnit !== undefined) {
      const v = selUnit.dataset.gambitSelectUnit;
      state.gambitTarget = v === 'player' ? 'player' : Number(v);
      AudioFX.click();
      renderGambitsModal();
      return;
    }
    if (target.id === 'btn-gambit-master-toggle') {
      if (state.gambitTarget === 'player') {
        saveData.playerGambitsEnabled = !saveData.playerGambitsEnabled;
      } else {
        const u = saveData.squad[state.gambitTarget as number];
        if (u) u.gambitsEnabled = u.gambitsEnabled === false ? true : false;
      }
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
      if (state.activeTab === 'squad') renderActiveTab();
      return;
    }
    if (target.id === 'btn-gambit-add-row') {
      const unit = getActiveGambitUnit();
      if (unit.gambits.length >= 12) return;
      unit.gambits.push(makeGambitSlot('foe_leader_target', 'attack', true));
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
      return;
    }
    const presetBtn = target.closest('[data-gambit-preset]') as HTMLElement | null;
    if (presetBtn && presetBtn.dataset.gambitPreset) {
      const role = presetBtn.dataset.gambitPreset as GambitPresetId;
      const isPlayer = state.gambitTarget === 'player';
      const nextSlots = buildRolePresetGambits(role, saveData.unlockedGambits || [], isPlayer);
      if (isPlayer) {
        saveData.playerGambits = nextSlots;
        saveData.playerGambitsEnabled = true;
      } else {
        const u = saveData.squad[state.gambitTarget as number];
        if (u) {
          u.gambits = nextSlots;
          u.gambitsEnabled = true;
        }
      }
      AudioFX.click();
      logChat(`Applied ${presetBtn.textContent} Gambit preset.`, 'chat-spirit', 'general');
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
      if (state.activeTab === 'squad') renderActiveTab();
      return;
    }
    const tog = target.closest('[data-gambit-toggle]') as HTMLElement | null;
    if (tog) {
      const idx = Number(tog.dataset.gambitToggle);
      const unit = getActiveGambitUnit();
      if (unit.gambits[idx]) {
        unit.gambits[idx].enabled = !unit.gambits[idx].enabled;
        AudioFX.click();
        if (state.settings.autoSave) saveToStorage(true);
        renderGambitsModal();
      }
      return;
    }
    const up = target.closest('[data-gambit-up]') as HTMLElement | null;
    if (up) {
      const idx = Number(up.dataset.gambitUp);
      const unit = getActiveGambitUnit();
      if (idx > 0 && unit.gambits[idx]) {
        const tmp = unit.gambits[idx - 1];
        unit.gambits[idx - 1] = unit.gambits[idx];
        unit.gambits[idx] = tmp;
        AudioFX.click();
        if (state.settings.autoSave) saveToStorage(true);
        renderGambitsModal();
      }
      return;
    }
    const dn = target.closest('[data-gambit-dn]') as HTMLElement | null;
    if (dn) {
      const idx = Number(dn.dataset.gambitDn);
      const unit = getActiveGambitUnit();
      if (idx < unit.gambits.length - 1 && unit.gambits[idx]) {
        const tmp = unit.gambits[idx + 1];
        unit.gambits[idx + 1] = unit.gambits[idx];
        unit.gambits[idx] = tmp;
        AudioFX.click();
        if (state.settings.autoSave) saveToStorage(true);
        renderGambitsModal();
      }
      return;
    }
    const del = target.closest('[data-gambit-del]') as HTMLElement | null;
    if (del) {
      const idx = Number(del.dataset.gambitDel);
      const unit = getActiveGambitUnit();
      unit.gambits.splice(idx, 1);
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
    }
  });

  listen(gambitsBody, 'change', (ev) => {
    const sel = ev.target as HTMLSelectElement;
    const unit = getActiveGambitUnit();
    if (sel.dataset.gambitCond !== undefined) {
      const idx = Number(sel.dataset.gambitCond);
      const slot = unit.gambits[idx];
      if (!slot) return;
      slot.conditionId = sel.value;
      const validActions = getActionsForCondition(slot.conditionId, unit.isPlayer);
      if (!validActions.some((a) => a.id === slot.actionId) && validActions.length > 0) {
        slot.actionId = validActions[0].id;
      }
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
      return;
    }
    if (sel.dataset.gambitAct !== undefined) {
      const idx = Number(sel.dataset.gambitAct);
      const slot = unit.gambits[idx];
      if (!slot) return;
      slot.actionId = sel.value;
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitsModal();
    }
  });

  // Gambit Guildhall Shop Modal Events
  const gambitShopBody = document.getElementById('modal-gambit-shop-body');
  listen(gambitShopBody, 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const catBtn = target.closest('[data-gshop-cat]') as HTMLElement | null;
    if (catBtn && catBtn.dataset.gshopCat) {
      state.gambitShopCat = catBtn.dataset.gshopCat as 'all' | 'ally' | 'foe' | 'self';
      AudioFX.click();
      renderGambitShopModal();
      return;
    }
    const buyBtn = target.closest('[data-gshop-buy]') as HTMLElement | null;
    if (buyBtn && buyBtn.dataset.gshopBuy) {
      const condId = buyBtn.dataset.gshopBuy;
      const def = GAMBIT_CONDITION_MAP[condId];
      if (!def) return;
      if (!saveData.unlockedGambits) saveData.unlockedGambits = [];
      if (saveData.unlockedGambits.includes(condId)) return;
      if (!spendCoinsAnywhere(def.price)) {
        logChat(`Need ${def.price.toLocaleString()} Crystal Coins to unlock "${def.label}"!`, 'chat-combat', 'general');
        return;
      }
      saveData.unlockedGambits.push(condId);
      AudioFX.levelUp();
      logChat(`Unlocked Gambit: "${def.label}" for ${def.price.toLocaleString()} CC!`, 'chat-rare', 'general');
      if (state.settings.autoSave) saveToStorage(true);
      renderGambitShopModal();
      if (state.activeTab === 'inventory') renderActiveTab();
    }
  });

  listen(gambitShopBody, 'input', (ev) => {
    const inp = ev.target as HTMLInputElement;
    if (inp.id === 'gambit-shop-search') {
      state.gambitShopSearch = inp.value;
      const pos = inp.selectionStart ?? inp.value.length;
      renderGambitShopModal();
      const nextInp = document.getElementById('gambit-shop-search') as HTMLInputElement | null;
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(pos, pos);
      }
    }
  });

  const worldMapCanvas = document.getElementById('worldmap-canvas') as HTMLCanvasElement | null;
  listen(worldMapCanvas, 'mousemove', (ev) => {
    if (!worldMapCanvas) return;
    const mev = ev as MouseEvent;
    const r = worldMapCanvas.getBoundingClientRect();
    const tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(((mev.clientX - r.left) / r.width) * MAP_W)));
    const ty = Math.max(0, Math.min(MAP_H - 1, Math.floor(((mev.clientY - r.top) / r.height) * MAP_H)));
    const infoEl = document.getElementById('worldmap-hover-info');
    if (!infoEl) return;
    if (fogGrid[ty * MAP_W + tx] === 0) {
      infoEl.textContent = `Uncharted Territory (${tx}, ${ty}) — Travel outward to lift Fog of War`;
    } else {
      const z = getZoneAt(tx, ty);
      infoEl.textContent = `${z.name} (${tx}, ${ty}) · ${z.safe ? 'Safe Town' : z.multi ? 'Multi-Combat' : 'Wilds'}`;
    }
  });
  listen(worldMapCanvas, 'click', (ev) => {
    if (!worldMapCanvas || state.mode !== 'playing') return;
    const mev = ev as MouseEvent;
    const r = worldMapCanvas.getBoundingClientRect();
    const tx = Math.max(1, Math.min(MAP_W - 2, Math.floor(((mev.clientX - r.left) / r.width) * MAP_W)));
    const ty = Math.max(1, Math.min(MAP_H - 2, Math.floor(((mev.clientY - r.top) / r.height) * MAP_H)));
    if (fogGrid[ty * MAP_W + tx] === 0) return;
    const nearWp = WAYPOINTS_DEF.find(
      (wp) => saveData.unlockedWaypoints.includes(wp.id) && Math.hypot(wp.x - tx, wp.y - ty) <= 4.5,
    );
    if (nearWp) {
      saveData.player.x = nearWp.x;
      saveData.player.y = nearWp.y + 1;
      state.playerVis = { x: nearWp.x, y: nearWp.y + 1 };
      state.petWorldPos = { x: nearWp.x - 1, y: nearWp.y + 1 };
      state.petVis = { x: nearWp.x - 1, y: nearWp.y + 1 };
      revealFogCircle(fogGrid, MAP_W, MAP_H, nearWp.x, nearWp.y + 1, 20);
      state.path = [];
      state.combatTargetUid = null;
      state.pendingAction = null;
      closeAllModals();
      AudioFX.spell();
      logChat(`Teleported via World Atlas to ${nearWp.name}!`, 'chat-spirit', 'general');
      renderHUD();
      renderMinimap();
      return;
    }
    if (!isPlayerBlockedTile(tx, ty)) {
      const path = findPathAStar(saveData.player.x, saveData.player.y, tx, ty, MAP_W, MAP_H, (x, y) => !isPlayerBlockedTile(x, y), 4500);
      if (path && path.length > 0) {
        state.combatTargetUid = null;
        state.pendingAction = null;
        state.path = smoothPathWaypoints(state.playerVis.x, state.playerVis.y, path, isPlayerBlockedTile);
        closeAllModals();
      }
    }
  });

  listen(document.getElementById('btn-autoloot'), 'click', () => {
    state.settings.autoLoot = !state.settings.autoLoot;
    AudioFX.click();
    renderHUD();
    if (state.settings.autoSave) saveToStorage(true);
    logChat(
      `Auto-Loot ${state.settings.autoLoot ? 'ENABLED (Crystal Coins, Stackables & Rare Gear)' : 'DISABLED'}.`,
      'chat-save',
      'rare',
    );
  });

  listen(document.getElementById('station-autocraft-wrap'), 'click', (ev) => {
    if ((ev.target as HTMLElement).id === 'btn-stop-autocraft') {
      state.autoCraft = null;
      AudioFX.click();
      renderStationModal();
    }
  });

  listen(document.getElementById('modal-station-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const startStationCraft = (idx: number, remaining: number) => {
      if (!state.activeStation) return;
      const r = (RECIPES_DEF[state.activeStation] || [])[idx];
      if (!r) return;
      if (saveData.skills[r.skill].lvl < r.lvl) {
        logChat(`Requires ${r.skill} Lv.${r.lvl}.`, 'chat-normal', 'skill');
        return;
      }
      const hasMats =
        Object.entries(r.req).every(([k, q]) => countItem(k) >= q) && (!r.cost || countItem('coins') >= r.cost);
      if (!hasMats) {
        logChat('You do not have the required materials.', 'chat-normal', 'skill');
        return;
      }
      if (!hasRoomForStationRecipe(r)) {
        logChat('Inventory full!', 'chat-normal', 'skill');
        return;
      }
      const ticksNeeded = getRecipeActionTicks(state.activeStation, r);
      state.autoCraft = {
        station: state.activeStation,
        idx,
        progress: 0,
        ticksNeeded,
        remaining,
      };
      AudioFX.click();
      renderStationModal();
    };

    const autoBtn = target.closest('[data-autocraft]') as HTMLElement | null;
    if (autoBtn) {
      const idx = Number(autoBtn.dataset.autocraft);
      if (
        state.autoCraft &&
        state.autoCraft.station === state.activeStation &&
        state.autoCraft.idx === idx &&
        !Number.isFinite(state.autoCraft.remaining)
      ) {
        state.autoCraft = null;
        renderStationModal();
      } else {
        startStationCraft(idx, Infinity);
      }
      return;
    }
    const btn = target.closest('[data-craft]') as HTMLElement | null;
    if (!btn || !btn.dataset.craft) return;
    const [idx, cnt] = btn.dataset.craft.split(':').map(Number);
    startStationCraft(idx, Math.max(1, cnt || 1));
  });

  function commitCustomizerUpdate(rerenderModal: boolean) {
    syncPlayerDerived();
    syncSquadRuntime();
    if (rerenderModal) {
      if (!syncCustomizerControlsInPlace()) {
        renderCustomizerModal();
      }
    } else {
      renderCustomizerPreview();
    }
    renderHUD();
    if (
      state.activeTab === 'squad' ||
      state.activeTab === 'equipment' ||
      state.activeTab === 'inventory' ||
      state.activeTab === 'combat'
    ) {
      renderActiveTab();
    }
    if (state.settings.autoSave) saveToStorage(true);
  }

  const customizerBody = document.getElementById('modal-customizer-body');
  listen(customizerBody, 'click', (ev) => {
    const target = ev.target as HTMLElement;
    if (target.id === 'btn-cust-zoom') {
      state.customizerZoom = state.customizerZoom === 'face' ? 'full' : 'face';
      AudioFX.click();
      if (!syncCustomizerControlsInPlace()) renderCustomizerModal();
      return;
    }
    if (target.id === 'btn-cust-hat') {
      state.customizerPreviewHat = !state.customizerPreviewHat;
      AudioFX.click();
      if (!syncCustomizerControlsInPlace()) renderCustomizerModal();
      return;
    }
    const sw = target.closest('[data-cust-switch]') as HTMLElement | null;
    if (sw && sw.dataset.custSwitch !== undefined) {
      const val = sw.dataset.custSwitch;
      state.customizerTarget = val === 'player' ? 'player' : Number(val);
      AudioFX.click();
      renderCustomizerModal({ resetScroll: true });
      return;
    }
    const info = getCustomizerUnit();
    const rc = target.closest('[data-cust-race]') as HTMLElement | null;
    if (rc && rc.dataset.custRace) {
      const raceId = rc.dataset.custRace as RaceId;
      const rDef = RACES_DEF[raceId];
      if (rDef) {
        info.appearance.race = raceId;
        info.appearance.skin = rDef.defaultSkin;
        info.appearance.earStyle = rDef.defaultEar;
        info.appearance.noseStyle = rDef.defaultNose;
        info.appearance.lipStyle = rDef.defaultLipStyle;
        info.appearance.lipColor = rDef.defaultLipColor;
        info.appearance.eyeColor = rDef.defaultEyeColor;
        if (info.isPlayer) {
          saveData.player.hp = Math.min(getMaxHp(), saveData.player.hp);
        }
        AudioFX.click();
        commitCustomizerUpdate(true);
      }
      return;
    }
    const ear = target.closest('[data-cust-ear]') as HTMLElement | null;
    if (ear && ear.dataset.custEar) {
      info.appearance.earStyle = ear.dataset.custEar as EarStyle;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const faceShape = target.closest('[data-cust-faceshape]') as HTMLElement | null;
    if (faceShape) {
      const shape = APPEARANCE_PALETTES.faceShapes.find((option) => option.id === faceShape.dataset.custFaceshape);
      if (shape) {
        info.appearance.faceShape = shape.id;
        AudioFX.click();
        commitCustomizerUpdate(true);
      }
      return;
    }
    const nose = target.closest('[data-cust-nose]') as HTMLElement | null;
    if (nose && nose.dataset.custNose) {
      info.appearance.noseStyle = nose.dataset.custNose as NoseStyle;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const lipS = target.closest('[data-cust-lipstyle]') as HTMLElement | null;
    if (lipS && lipS.dataset.custLipstyle) {
      info.appearance.lipStyle = lipS.dataset.custLipstyle as LipStyle;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const lipC = target.closest('[data-cust-lipcolor]') as HTMLElement | null;
    if (lipC && lipC.dataset.custLipcolor) {
      info.appearance.lipColor = lipC.dataset.custLipcolor;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const eyeC = target.closest('[data-cust-eyecolor]') as HTMLElement | null;
    if (eyeC && eyeC.dataset.custEyecolor) {
      info.appearance.eyeColor = eyeC.dataset.custEyecolor;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const outS = target.closest('[data-cust-outfitstyle]') as HTMLElement | null;
    if (outS && outS.dataset.custOutfitstyle) {
      info.appearance.outfitStyle = outS.dataset.custOutfitstyle as OutfitStyle;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const bt = target.closest('[data-cust-bodytype]') as HTMLElement | null;
    if (bt && bt.dataset.custBodytype) {
      info.appearance.bodyType = bt.dataset.custBodytype as CharacterAppearance['bodyType'];
      if (info.appearance.bodyType === 'female' && info.appearance.facialHair !== 'none') {
        info.appearance.facialHair = 'none';
      }
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const exprBtn = target.closest('[data-cust-expr]') as HTMLElement | null;
    if (exprBtn && exprBtn.dataset.custExpr) {
      const ex = exprBtn.dataset.custExpr as FacialExpression;
      info.appearance.expression = ex;
      if (info.isPlayer) {
        state.playerExpr = ex;
        state.playerExprTimer = 0;
      }
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const skin = target.closest('[data-cust-skin]') as HTMLElement | null;
    if (skin && skin.dataset.custSkin) {
      info.appearance.skin = skin.dataset.custSkin;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const hs = target.closest('[data-cust-hairstyle]') as HTMLElement | null;
    if (hs && hs.dataset.custHairstyle) {
      info.appearance.hairStyle = hs.dataset.custHairstyle;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const hc = target.closest('[data-cust-haircolor]') as HTMLElement | null;
    if (hc && hc.dataset.custHaircolor) {
      info.appearance.hairColor = hc.dataset.custHaircolor;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const fh = target.closest('[data-cust-facial]') as HTMLElement | null;
    if (fh && fh.dataset.custFacial) {
      info.appearance.facialHair = fh.dataset.custFacial;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    const oc = target.closest('[data-cust-outfit]') as HTMLElement | null;
    if (oc && oc.dataset.custOutfit) {
      info.appearance.outfitColor = oc.dataset.custOutfit;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    if (target.id === 'btn-cust-rand-name') {
      const randName = generateRandomFantasyName();
      if (info.isPlayer) saveData.playerName = randName;
      else info.unit.name = randName;
      AudioFX.click();
      commitCustomizerUpdate(true);
      return;
    }
    if (target.id === 'btn-cust-reset') {
      const fresh = createDefaultAppearance({
        bodyType: info.appearance.bodyType || 'male',
        race: info.appearance.race || 'human',
      });
      Object.assign(info.appearance, fresh);
      if (info.isPlayer) state.playerExpr = 'neutral';
      AudioFX.click();
      commitCustomizerUpdate(true);
    }
  });

  listen(customizerBody, 'input', (ev) => {
    const target = ev.target as HTMLInputElement;
    const info = getCustomizerUnit();
    if (target.id === 'cust-name-input') {
      const val = target.value.trim() || (info.isPlayer ? 'Alden' : 'Adventurer');
      if (info.isPlayer) saveData.playerName = val;
      else info.unit.name = val;
      const tabSelector = info.isPlayer ? '[data-cust-switch="player"]' : `[data-cust-switch="${state.customizerTarget}"]`;
      const tabEl = customizerBody?.querySelector(tabSelector) as HTMLElement | null;
      if (tabEl) {
        const parts = val.trim().split(/\s+/);
        const shortName = parts.length > 1 && /^(sir|sister|lady|lord)$/i.test(parts[0]) ? parts[1] : parts[0];
        tabEl.textContent = info.isPlayer ? `You (${val})` : `#${Number(state.customizerTarget) + 1} ${shortName}`;
      }
      commitCustomizerUpdate(false);
      return;
    }
    if (target.id === 'cust-chest-slider') {
      const v = Number(target.value);
      info.appearance.chestScale = v;
      const lbl = document.getElementById('cust-chest-val');
      if (lbl) lbl.textContent = `${v.toFixed(2)}x`;
      commitCustomizerUpdate(false);
      return;
    }
    if (target.id === 'cust-hip-slider') {
      const v = Number(target.value);
      info.appearance.hipScale = v;
      const lbl = document.getElementById('cust-hip-val');
      if (lbl) lbl.textContent = `${v.toFixed(2)}x`;
      commitCustomizerUpdate(false);
    }
  });

  listen(document.getElementById('modal-shop-body'), 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-buy-idx]') as HTMLElement | null;
    if (!btn) return;
    const entry = SHOP_STOCK[Number(btn.dataset.buyIdx)];
    const qty = entry.qty || 1;
    const cost = entry.price * qty;
    if (countItem('coins') < cost) {
      logChat(`Need ${cost} Crystal Coins!`, 'chat-normal', 'general');
      return;
    }
    if (!hasSpaceFor(entry.id, qty)) {
      logChat('Inventory full!', 'chat-normal', 'general');
      return;
    }
    removeItem('coins', cost);
    addItem(entry.id, qty);
    AudioFX.click();
    logChat(`Purchased ${qty}x ${ITEMS_DEF[entry.id].name} for ${cost} CC.`, 'chat-normal', 'general');
    renderActiveTab();
  });

  listen(document.getElementById('btn-bank-placeholders'), 'click', () => {
    saveData.bankPlaceholders = !(saveData.bankPlaceholders !== false);
    AudioFX.click();
    if (state.settings.autoSave) saveToStorage(true);
    renderBankModal();
  });

  listen(document.getElementById('btn-bank-clear-ph'), 'click', () => {
    let cleared = 0;
    for (let i = 0; i < saveData.bank.length; i++) {
      if (saveData.bank[i] && saveData.bank[i]!.qty <= 0) {
        saveData.bank[i] = null;
        cleared++;
      }
    }
    AudioFX.click();
    if (cleared > 0) logChat(`Cleared ${cleared} empty bank placeholder slot(s).`, 'chat-normal', 'general');
    if (state.settings.autoSave) saveToStorage(true);
    renderBankModal();
  });

  listen(document.getElementById('btn-bank-withdraw-mode'), 'click', () => {
    const i = BANK_WITHDRAW_MODES.indexOf(state.bankWithdrawMode);
    state.bankWithdrawMode = BANK_WITHDRAW_MODES[(i + 1) % BANK_WITHDRAW_MODES.length];
    AudioFX.click();
    renderBankModal();
  });

  listen(document.getElementById('bank-tabs'), 'click', (ev) => {
    const button = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-bank-tab]');
    if (!button?.dataset.bankTab) return;
    state.bankTab = button.dataset.bankTab;
    AudioFX.click();
    renderBankModal();
  });

  listen(document.getElementById('btn-bank-sort'), 'click', () => {
    if (!sortBankSlots()) {
      logChat(`Cannot sort: the bank has more than ${MAX_BANK_SLOTS} stacks after enforcing stack limits.`, 'chat-normal', 'general');
      return;
    }
    AudioFX.click();
    if (state.settings.autoSave) saveToStorage(true);
    renderBankModal();
  });

  listen(document.getElementById('btn-bank-deposit-all'), 'click', () => {
    let remainingItems = false;
    for (let i = 0; i < 28; i++) {
      const s = saveData.inventory[i];
      if (!s) continue;
      const deposited = addToBankSlots(saveData.bank, s.id, s.qty, Boolean(s.handcrafted));
      if (deposited >= s.qty) saveData.inventory[i] = null;
      else {
        if (deposited > 0) s.qty -= deposited;
        remainingItems = true;
      }
    }
    AudioFX.click();
    if (remainingItems) logChat(`Bank capacity reached (${MAX_BANK_SLOTS} slots). Some items remain in your bag.`, 'chat-normal', 'general');
    renderBankModal();
    renderActiveTab();
  });

  const bankBodyEl = document.getElementById('modal-bank-body');
  let dragBankIdx: number | null = null;
  listen(bankBodyEl, 'dragstart', (ev) => {
    const slotEl = (ev.target as HTMLElement).closest('[data-bank-slot]') as HTMLElement | null;
    if (slotEl && slotEl.dataset.bankSlot !== undefined) {
      const idx = Number(slotEl.dataset.bankSlot);
      if (saveData.bank[idx]) {
        dragBankIdx = idx;
        slotEl.classList.add('dragging');
      }
    }
  });
  listen(bankBodyEl, 'dragend', () => {
    dragBankIdx = null;
    bankBodyEl?.querySelectorAll('.dragging,.drag-over').forEach((el) => el.classList.remove('dragging', 'drag-over'));
  });
  listen(bankBodyEl, 'dragover', (ev) => {
    const slotEl = (ev.target as HTMLElement).closest('[data-bank-slot]') as HTMLElement | null;
    if (dragBankIdx !== null && slotEl) {
      ev.preventDefault();
      slotEl.classList.add('drag-over');
    }
  });
  listen(bankBodyEl, 'dragleave', (ev) => {
    const slotEl = (ev.target as HTMLElement).closest('[data-bank-slot]') as HTMLElement | null;
    if (slotEl) slotEl.classList.remove('drag-over');
  });
  listen(bankBodyEl, 'drop', (ev) => {
    const slotEl = (ev.target as HTMLElement).closest('[data-bank-slot]') as HTMLElement | null;
    if (!slotEl || dragBankIdx === null || slotEl.dataset.bankSlot === undefined) return;
    ev.preventDefault();
    const toIdx = Number(slotEl.dataset.bankSlot);
    if (toIdx !== dragBankIdx && toIdx >= 0 && toIdx < saveData.bank.length) {
      const fromItem = saveData.bank[dragBankIdx];
      const toItem = saveData.bank[toIdx];
      if (
        fromItem &&
        toItem &&
        fromItem.id === toItem.id &&
        Boolean(fromItem.handcrafted) === Boolean(toItem.handcrafted) &&
        fromItem.qty + toItem.qty <= getBankStackLimit(fromItem.id)
      ) {
        toItem.qty += fromItem.qty;
        saveData.bank[dragBankIdx] = null;
      } else {
        saveData.bank[toIdx] = fromItem;
        saveData.bank[dragBankIdx] = toItem;
      }
      AudioFX.click();
      if (state.settings.autoSave) saveToStorage(true);
      renderBankModal();
    }
    dragBankIdx = null;
  });

  listen(bankBodyEl, 'click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('[data-bank-withdraw]') as HTMLElement | null;
    if (!btn) return;
    const idx = Number(btn.dataset.bankWithdraw);
    const slot = saveData.bank[idx];
    if (!slot) return;
    if (slot.qty <= 0) {
      saveData.bank[idx] = null;
      AudioFX.click();
      renderBankModal();
      return;
    }
    const def = ITEMS_DEF[slot.id];
    let qty = state.bankWithdrawMode === 'all' ? slot.qty : Math.min(slot.qty, state.bankWithdrawMode);
    if (!def.stack) qty = Math.min(qty, saveData.inventory.filter((s) => !s).length);
    if (qty <= 0 || !hasSpaceFor(slot.id, qty)) {
      logChat('Inventory full!', 'chat-normal', 'general');
      return;
    }
    addItem(slot.id, qty, Boolean(slot.handcrafted));
    if (slot.qty > qty) {
      slot.qty -= qty;
    } else if (saveData.bankPlaceholders !== false) {
      slot.qty = 0;
    } else {
      saveData.bank[idx] = null;
    }
    AudioFX.click();
    if (state.settings.autoSave) saveToStorage(true);
    renderBankModal();
    renderActiveTab();
  });

  listen(document.getElementById('modal-inquisition-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    if (target.closest('#btn-inquisition-bounties')) {
      openModal('bounty');
      return;
    }
    if (target.closest('#btn-inquisition-shop')) {
      state.inquisitionShopOpen = !state.inquisitionShopOpen;
      renderInquisitionModal();
      return;
    }
    const upgrade = target.closest('[data-inquisition-upgrade]') as HTMLElement | null;
    if (upgrade?.dataset.inquisitionUpgrade) {
      const result = buyInquisitionUpgrade(inquisitionState(), saveData, upgrade.dataset.inquisitionUpgrade, saveData.skills.inquisition.lvl);
      if (!result.ok) {
        logChat(result.error, 'chat-combat', 'general');
        return;
      }
      logChat(`Upgrade purchased for ${result.cost} Broker Marks.`, 'chat-spirit', 'general');
      if (state.settings.autoSave) saveToStorage(true);
      renderInquisitionModal();
      renderHUD();
      if (state.activeTab === 'inventory') renderActiveTab();
      return;
    }
    const buy = target.closest('[data-inquisition-buy]') as HTMLElement | null;
    if (buy?.dataset.inquisitionBuy) {
      const itemId = buy.dataset.inquisitionBuy;
      const result = buyInquisitionGear(saveData, itemId, saveData.skills.inquisition.lvl);
      if (!result.ok) {
        logChat(result.error, 'chat-combat', 'general');
        return;
      }
      logChat(`Purchased ${ITEMS_DEF[itemId].name} for ${result.cost} Broker Marks.`, 'chat-spirit', 'general');
      if (state.settings.autoSave) saveToStorage(true);
      renderInquisitionModal();
      renderHUD();
      if (state.activeTab === 'inventory') renderActiveTab();
      return;
    }
    const iq = inquisitionState();
    const skillLevel = saveData.skills.inquisition.lvl;
    let result: ReturnType<typeof openInquisitionBoard> | null = null;
    let message = '';
    const accept = target.closest('[data-inquisition-accept]') as HTMLElement | null;
    const block = target.closest('[data-inquisition-block]') as HTMLElement | null;
    if (accept?.dataset.inquisitionAccept) {
      const task = HAVEN_INQUISITION_TASKS.find((entry) => entry.id === accept.dataset.inquisitionAccept);
      if (!task) return;
      result = acceptInquisitionContract(iq, HAVEN_INQUISITION_TASKS, 1, task.id, skillLevel, saveData.equipment.mainhand);
      if (result.ok) {
        const name = MONSTERS_DEF[task.targetId].name;
        message = task.category === 'infected'
          ? `Contract sealed. Hold still. (A faint, dark-purple sheen washes over your weapon.) Your steel is bound to ${name}. Don't waste the blessing.`
          : `Contract accepted: defeat ${task.count} ${name}.`;
      }
    } else if (block?.dataset.inquisitionBlock) {
      result = blockInquisitionTask(iq, HAVEN_INQUISITION_TASKS, 1, block.dataset.inquisitionBlock, skillLevel, saveData);
      message = 'Task blocked for 200 Broker Marks.';
    } else if (target.closest('#btn-inquisition-reroll')) {
      result = rerollInquisitionBoard(iq, HAVEN_INQUISITION_TASKS, 1, skillLevel);
      message = 'Offers rerolled. Complete a contract before rerolling again.';
    } else if (target.closest('#btn-inquisition-skip')) {
      result = skipInquisitionContract(iq, saveData);
      message = 'Contract skipped for 50 Broker Marks.';
    } else if (target.closest('#btn-inquisition-rebind')) {
      result = rebindInquisitionWeapon(iq, HAVEN_INQUISITION_TASKS, saveData.equipment.mainhand);
      message = 'The broker binds your equipped weapon to the active contract.';
    } else if (target.closest('#btn-inquisition-claim')) {
      const reward = inquisitionMarkReward(iq, 60);
      if (!hasSpaceFor('broker_marks', reward)) {
        logChat('Make room in your inventory for Broker Marks before claiming.', 'chat-combat', 'general');
        return;
      }
      result = completeInquisitionContract(iq, HAVEN_INQUISITION_TASKS);
      if (result.ok) {
        addItem('broker_marks', reward);
        addSkillXp('inquisition', 120);
        message = `Contract completed! Awarded ${reward} Broker Marks and 120 base Inquisition XP.`;
        markTutorialProgress('claim_inquisition_contract');
      }
    }
    if (!result) return;
    if (!result.ok) {
      logChat(result.error, 'chat-combat', 'general');
      return;
    }
    logChat(message, 'chat-spirit', 'general');
    if (!iq.active && !iq.boards[1]) {
      const boardResult = openInquisitionBoard(iq, HAVEN_INQUISITION_TASKS, 1, skillLevel);
      if (!boardResult.ok) logChat(boardResult.error, 'chat-combat', 'general');
    }
    if (state.settings.autoSave) saveToStorage(true);
    renderInquisitionModal();
    renderTutorialUI();
    renderHUD();
    if (state.activeTab === 'inventory' || state.activeTab === 'skills') renderActiveTab();
  });

  listen(document.getElementById('modal-bounty-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    if (target.id === 'btn-bounty-claim') {
      const cur = saveData.activeBounty;
      if (!cur || !cur.completed) return;
      addItem('coins', cur.gold);
      addItem('aether_shard', cur.shards);
      addSkillXp(cur.xpSkill, cur.xp);
      if (!saveData.completedQuestIds) saveData.completedQuestIds = [];
      if (!saveData.completedQuestIds.includes(cur.id)) saveData.completedQuestIds.push(cur.id);
      AudioFX.levelUp();
      setTempExpression('happy', 1.2);
      logChat(
        `Bounty Completed: ${cur.name}! Earned ${cur.gold} CC, ${cur.shards} Aether Shards & +${cur.xp} ${cur.xpSkill} XP.`,
        'chat-rare',
        'general',
      );
      saveData.activeBounty = null;
      if (state.settings.autoSave) saveToStorage(true);
      renderBountyModal();
      renderHUD();
      if (state.activeTab === 'inventory' || state.activeTab === 'skills') renderActiveTab();
      return;
    }
    if (target.id === 'btn-bounty-abandon') {
      saveData.activeBounty = null;
      AudioFX.click();
      logChat('Bounty contract abandoned.', 'chat-normal', 'general');
      renderBountyModal();
      return;
    }
    const acc = target.closest('[data-bounty-accept]') as HTMLElement | null;
    if (acc && !saveData.activeBounty) {
      const def = BOUNTIES_DEF.find((b) => b.id === acc.dataset.bountyAccept);
      if (!def) return;
      saveData.activeBounty = { ...def, progress: 0, completed: false };
      AudioFX.click();
      logChat(`Bounty Accepted: ${def.name} (${def.count}x ${def.targetName}).`, 'chat-spirit', 'combat');
      if (state.settings.autoSave) saveToStorage(true);
      renderBountyModal();
    }
  });

  listen(document.getElementById('modal-waypoint-body'), 'click', (ev) => {
    if ((ev.target as HTMLElement).closest('[data-wp-home]')) {
      if (!saveData.houseId) return;
      if (state.waypointUseCrystal) {
        if (countItem('teleport_crystal') <= 0) {
          logChat('You have no Teleport Crystals left!', 'chat-normal', 'general');
          return;
        }
        removeItem('teleport_crystal', 1);
      }
      movePlayerTo(HOUSE_INTERIOR.spawnX, HOUSE_INTERIOR.spawnY);
      AudioFX.spell();
      logChat('Teleported to your house!', 'chat-spirit', 'general');
      return;
    }
    const tr = (ev.target as HTMLElement).closest('[data-wp-travel]') as HTMLElement | null;
    if (!tr || !tr.dataset.wpTravel) return;
    const wpId = tr.dataset.wpTravel;
    if (!saveData.unlockedWaypoints.includes(wpId)) return;
    const wp = WAYPOINTS_DEF.find((w) => w.id === wpId);
    if (!wp) return;
    const usedCrystal = state.waypointUseCrystal;
    if (usedCrystal) {
      if (countItem('teleport_crystal') <= 0) {
        logChat('You have no Teleport Crystals left!', 'chat-normal', 'general');
        return;
      }
      removeItem('teleport_crystal', 1);
    }
    movePlayerTo(wp.x, wp.y + 1);
    AudioFX.spell();
    logChat(
      usedCrystal
        ? `Teleport Crystal shattered! Warped to ${wp.name}!`
        : `Teleported via Astral Waypoint to ${wp.name}!`,
      'chat-spirit',
      'general',
    );
    if (state.activeTab === 'inventory') renderActiveTab();
  });

  // Global Stat-Comparison & Skill Guide Crafting Requirement Tooltip
  const itemTooltipEl = document.getElementById('item-tooltip') as HTMLElement;
  function positionItemTooltip(clientX: number, clientY: number) {
    itemTooltipEl.style.display = 'block';
    const rect = itemTooltipEl.getBoundingClientRect();
    const w = rect.width || 270;
    const h = rect.height || 170;
    const left = Math.max(8, Math.min(window.innerWidth - w - 10, clientX + 14));
    const top = Math.max(8, Math.min(window.innerHeight - h - 10, clientY + 14));
    itemTooltipEl.style.left = `${left}px`;
    itemTooltipEl.style.top = `${top}px`;
  }

  function buildSkillUnlockTooltipHtml(skillId: string, entryId: string): string {
    const entry = getSkillUnlockEntries(skillId).find((e) => e.id === entryId);
    if (!entry) return '';
    const skillDef = SKILLS_DEF.find((s) => s.id === skillId);
    const curSkillLvl = saveData.skills[skillId]?.lvl || 1;
    const lvlMet = curSkillLvl >= entry.level;

    let html = `<div class="tt-title">${escapeHtml(entry.name)}</div>
      <div class="tt-sub">${escapeHtml(entry.category)} · <span class="${lvlMet ? 'tt-up' : 'tt-dn'}">Requires ${escapeHtml(skillDef?.name || skillId)} Lv.${entry.level}</span> (You: Lv.${curSkillLvl})</div>`;

    // 1. Direct crafting/trapping ingredients & station
    if (entry.ingredients && entry.ingredients.length > 0) {
      const hdr = entry.stationLabel
        ? `Make at ${entry.stationLabel}${entry.xp ? ` (+${entry.xp} XP)` : ''}`
        : 'Required Items / Tools';
      html += `<div class="tt-sec"><div class="tt-sec-hdr">${escapeHtml(hdr)}</div>`;
      for (const ing of entry.ingredients) {
        const iDef = ITEMS_DEF[ing.itemId];
        const owned = countItemIncludingBank(ing.itemId);
        const ok = owned >= ing.qty;
        html += `<div class="tt-row"><span>${escapeHtml(iDef?.name || ing.itemId)} ×${ing.qty}</span><span class="${ok ? 'tt-up' : 'tt-dn'}">Have ${formatQty(owned)}</span></div>`;
      }
      if (entry.goldCost) {
        const totalGold = getTotalCoinsAvailable();
        const ok = totalGold >= entry.goldCost;
        html += `<div class="tt-row"><span>Crystal Coin Fee: ${entry.goldCost} CC</span><span class="${ok ? 'tt-up' : 'tt-dn'}">Have ${formatQty(totalGold)} CC</span></div>`;
      }
      html += `</div>`;
    }

    // 2. Cross-referenced crafting recipe for combat gear unlocks (Melee / Ranged / Sorcery / Defence)
    if (entry.craftHint) {
      const ch = entry.craftHint;
      const curCraftLvl = saveData.skills[ch.craftSkillId]?.lvl || 1;
      const craftMet = curCraftLvl >= ch.craftLvl;
      html += `<div class="tt-sec">
        <div class="tt-sec-hdr">How to Craft (${escapeHtml(ch.stationLabel)})</div>
        <div class="tt-row"><span>${escapeHtml(ch.craftSkillName)} Req: Lv.${ch.craftLvl}</span><span class="${craftMet ? 'tt-up' : 'tt-dn'}">${craftMet ? 'Met' : `Need Lv.${ch.craftLvl}`}</span></div>`;
      for (const ing of ch.ingredients) {
        const iDef = ITEMS_DEF[ing.itemId];
        const owned = countItemIncludingBank(ing.itemId);
        const ok = owned >= ing.qty;
        html += `<div class="tt-row"><span>${escapeHtml(iDef?.name || ing.itemId)} ×${ing.qty}</span><span class="${ok ? 'tt-up' : 'tt-dn'}">Have ${formatQty(owned)}</span></div>`;
      }
      if (ch.goldCost) {
        const totalGold = getTotalCoinsAvailable();
        const ok = totalGold >= ch.goldCost;
        html += `<div class="tt-row"><span>Crystal Coin Fee: ${ch.goldCost} CC</span><span class="${ok ? 'tt-up' : 'tt-dn'}">Have ${formatQty(totalGold)} CC</span></div>`;
      }
      html += `<div class="tt-note">Awards +${ch.xp} ${escapeHtml(ch.craftSkillName)} XP</div></div>`;
    }

    // 3. Item Stats / Healing / Familiar Details
    if (entry.itemId && ITEMS_DEF[entry.itemId]) {
      const def = ITEMS_DEF[entry.itemId];
      if (def.slot) {
        html += `<div class="tt-sec"><div class="tt-sec-hdr">Equipment Stats (${def.slot.toUpperCase()}${def.style ? ` · ${def.style}` : ''})</div>`;
        if (def.acc) html += `<div class="tt-row"><span>Accuracy</span><span class="tt-up">+${def.acc}</span></div>`;
        if (def.pwr) html += `<div class="tt-row"><span>Power</span><span class="tt-up">+${def.pwr}</span></div>`;
        if (def.arm) html += `<div class="tt-row"><span>Armor</span><span class="tt-up">+${def.arm}</span></div>`;
        if (def.dropLuck) html += `<div class="tt-row"><span>Drop Luck</span><span class="tt-up">+${Math.round(def.dropLuck * 100)}%</span></div>`;
        html += `</div>`;
      } else if (def.heal || def.spiritRestore || def.cat === 'teleport') {
        html += `<div class="tt-sec">`;
        if (def.heal) html += `<div class="tt-row"><span>Restores HP</span><span class="tt-up">+${def.heal}</span></div>`;
        if (def.spiritRestore) html += `<div class="tt-row"><span>Restores Spirit</span><span class="tt-up">+${def.spiritRestore}</span></div>`;
        if (def.cat === 'teleport') html += `<div class="tt-row"><span>Effect</span><span class="tt-up">Teleport to Attuned Waypoints</span></div>`;
        html += `</div>`;
      }
    }

    // 4. Other requirements & helpful notes
    if (entry.otherReqs && entry.otherReqs.length > 0) {
      html += `<div class="tt-sec"><div class="tt-sec-hdr">Requirements &amp; Details</div>`;
      for (const reqLine of entry.otherReqs) {
        html += `<div class="tt-note">• ${escapeHtml(reqLine)}</div>`;
      }
      if (entry.detailText) {
        html += `<div class="tt-note" style="margin-top:3px;color:#dbe4ff;">${escapeHtml(entry.detailText)}</div>`;
      }
      html += `</div>`;
    } else if (entry.detailText) {
      html += `<div class="tt-sec"><div class="tt-note">${escapeHtml(entry.detailText)}</div></div>`;
    }

    return html;
  }

  function updateItemTooltip(ev: MouseEvent) {
    const target = ev.target as HTMLElement | null;
    const sgEl = target?.closest('[data-sg-tip]') as HTMLElement | null;
    if (sgEl && sgEl.dataset.sgTip && sgEl.dataset.sgSkillId) {
      const html = buildSkillUnlockTooltipHtml(sgEl.dataset.sgSkillId, sgEl.dataset.sgTip);
      if (!html) {
        itemTooltipEl.style.display = 'none';
        return;
      }
      itemTooltipEl.innerHTML = html;
      positionItemTooltip(ev.clientX, ev.clientY);
      return;
    }

    const el = target?.closest('[data-item-tip]') as HTMLElement | null;
    if (!el) {
      itemTooltipEl.style.display = 'none';
      return;
    }
    const tipId = el.dataset.itemTip;
    if (!tipId) {
      itemTooltipEl.style.display = 'none';
      return;
    }
    let html = '';
    if (tipId.startsWith('pet:')) {
      const pDef = PETS_DEF[tipId.slice(4)];
      if (!pDef) return;
      const cnt = saveData.collectionLog[tipId] || 0;
      html = `<div class="tt-title">${escapeHtml(pDef.name)}</div>
        <div class="tt-sub">Familiar Companion · ${cnt > 0 ? 'Owned' : 'Undiscovered'}</div>
        <div class="tt-row"><span>Special:</span><span>${escapeHtml(pDef.specName)}</span></div>
        <div class="tt-row"><span>Perk:</span><span>${escapeHtml(pDef.perk)}</span></div>`;
    } else {
      const def = ITEMS_DEF[tipId];
      if (!def) return;
      const tierTxt = def.uniqueTier ? `Unique Milestone (Tier ${def.tier})` : def.tier ? `Tier ${def.tier}` : def.cat.toUpperCase();
      const reqCheck = checkEquipRequirement({ ...def, inquisitionReqLvl: undefined }, saveData.skills);
      const reqTxt = def.reqLvl && def.reqLvl > 1 && reqCheck.skillName
        ? ` · <span style="color:${reqCheck.canEquip ? '#4ade80' : '#f87171'};">Req ${reqCheck.skillName} Lv.${def.reqLvl}</span>`
        : '';
      const iqReqTxt = def.inquisitionReqLvl
        ? ` · <span style="color:${(saveData.skills.inquisition?.lvl || 1) >= def.inquisitionReqLvl ? '#4ade80' : '#f87171'};">Req Inquisition Lv.${def.inquisitionReqLvl}</span>`
        : '';
      const isCraftedEl = el.dataset.crafted === '1';
      html = `<div class="tt-title">${isCraftedEl ? '✦ ' : ''}${escapeHtml(def.name)}</div>
        <div class="tt-sub">${tierTxt}${reqTxt}${iqReqTxt} · ${def.value} CC</div>`;
      if (isCraftedEl && def.slot) {
        html += `<div style="font-size:10px;color:#fde047;background:rgba(250,204,21,0.12);border:1px solid rgba(250,204,21,0.35);border-radius:4px;padding:3px 6px;margin:4px 0;">✦ Handcrafted: +10% Stats, Damage &amp; Resist (+20% at 10/10 Full Set)</div>`;
      }
      if (def.slot) {
        const isPlayer = state.equipTarget === 'player';
        const targetEq = isPlayer ? saveData.equipment : saveData.squad[state.equipTarget as number]?.equipment || saveData.equipment;
        const curId = targetEq[def.slot];
        const curDef = curId ? ITEMS_DEF[curId] : null;
        const deltaRow = (label: string, v?: number, cv?: number) => {
          const d = (v || 0) - (cv || 0);
          const dHtml = d > 0 ? `<span class="tt-up">▲ +${d}</span>` : d < 0 ? `<span class="tt-dn">▼ ${d}</span>` : `<span class="tt-eq">=</span>`;
          return `<div class="tt-row"><span>${label}: ${v || 0}</span>${dHtml}</div>`;
        };
        html += `<div class="tt-row"><span>Slot:</span><span>${def.slot.toUpperCase()}${def.style ? ` (${def.style})` : ''}</span></div>`;
        html += deltaRow('Accuracy', def.acc, curDef?.acc);
        html += deltaRow('Power', def.pwr, curDef?.pwr);
        html += deltaRow('Armor', def.arm, curDef?.arm);
        const inquisitionUnique = INQUISITION_SHOP_UNIQUES.find((entry) => entry.id === tipId);
        if (inquisitionUnique) html += `<div class="tt-note">Passive: ${escapeHtml(inquisitionUnique.passive)}</div>`;
        if (def.inquisitionSetPiece) html += `<div class="tt-note">Counts toward the Black Titanium set.</div>`;
        if (curDef) html += `<div style="font-size:10px;color:var(--text-muted);margin-top:3px;">vs ${escapeHtml(curDef.name)}</div>`;
      } else {
        if (def.heal) html += `<div class="tt-row"><span>Restores HP:</span><span class="tt-up">+${def.heal}</span></div>`;
        if (def.spiritRestore) html += `<div class="tt-row"><span>Restores Spirit:</span><span class="tt-up">+${def.spiritRestore}</span></div>`;
        if (def.xp) html += `<div class="tt-row"><span>Devotion XP:</span><span class="tt-up">+${def.xp}</span></div>`;
        if (def.cat === 'teleport') {
          html += `<div class="tt-row"><span>Use:</span><span class="tt-up">Teleport to any Attuned Waypoint</span></div>`;
        }
      }
    }
    itemTooltipEl.innerHTML = html;
    positionItemTooltip(ev.clientX, ev.clientY);
  }

  listen(document, 'mouseover', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (t?.closest('[data-sg-tip]') || t?.closest('[data-item-tip]')) updateItemTooltip(ev as MouseEvent);
  });
  listen(document, 'mousemove', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (itemTooltipEl.style.display === 'block' || t?.closest('[data-sg-tip]') || t?.closest('[data-item-tip]')) {
      updateItemTooltip(ev as MouseEvent);
    }
  });
  listen(document, 'mouseout', (ev) => {
    const mev = ev as MouseEvent;
    const from = (mev.target as HTMLElement | null)?.closest('[data-sg-tip], [data-item-tip]');
    const rel = mev.relatedTarget as HTMLElement | null;
    const to = rel && rel.closest ? rel.closest('[data-sg-tip], [data-item-tip]') : null;
    if (from && !to) itemTooltipEl.style.display = 'none';
  });

  listen(document.getElementById('modal-daycare-body'), 'click', (ev) => {
    const target = ev.target as HTMLElement;
    const dep = target.closest('[data-dc-deposit]') as HTMLElement | null;
    if (dep && dep.dataset.dcDeposit) {
      const uid = dep.dataset.dcDeposit;
      const freeSlot = saveData.daycare.findIndex((s) => !s);
      if (freeSlot === -1) {
        logChat('All 3 Daycare pen slots are occupied.', 'chat-normal', 'skill');
        return;
      }
      saveData.daycare[freeSlot] = uid;
      if (saveData.activePetUid === uid) saveData.activePetUid = null;
      AudioFX.click();
      renderDaycareModal();
      if (state.activeTab === 'pets') renderActiveTab();
      return;
    }
    const wd = target.closest('[data-dc-withdraw]') as HTMLElement | null;
    if (wd) {
      saveData.daycare[Number(wd.dataset.dcWithdraw)] = null;
      AudioFX.click();
      renderDaycareModal();
      if (state.activeTab === 'pets') renderActiveTab();
      return;
    }
    const mrg = target.closest('[data-dc-merge]') as HTMLElement | null;
    if (mrg && mrg.dataset.dcMerge) {
      const uid = mrg.dataset.dcMerge;
      if (!state.daycareMergePick) {
        state.daycareMergePick = uid;
        renderDaycareModal();
        return;
      }
      if (state.daycareMergePick === uid) {
        state.daycareMergePick = null;
        renderDaycareModal();
        return;
      }
      const p1 = saveData.pets.find((p) => p.uid === state.daycareMergePick);
      const p2 = saveData.pets.find((p) => p.uid === uid);
      state.daycareMergePick = null;
      if (!p1 || !p2 || p1.id !== p2.id) {
        logChat('Select two pets of the SAME species to merge Star Tier!', 'chat-normal', 'skill');
        renderDaycareModal();
        return;
      }
      p1.stars = Math.min(5, p1.stars + 1);
      p1.level = Math.max(p1.level, p2.level);
      saveData.pets = saveData.pets.filter((p) => p.uid !== p2.uid);
      if (saveData.activePetUid === p2.uid) saveData.activePetUid = p1.uid;
      AudioFX.levelUp();
      logChat(`Merged ${PETS_DEF[p1.id].name} to ★${p1.stars}! (+20% stats)`, 'chat-rare', 'rare');
      if (state.settings.autoSave) saveToStorage(true);
      renderDaycareModal();
      if (state.activeTab === 'pets') renderActiveTab();
      return;
    }
    const sell = target.closest('[data-dc-sell]') as HTMLElement | null;
    if (sell && sell.dataset.dcSell) {
      if (saveData.pets.length <= 1) return;
      const uid = sell.dataset.dcSell;
      const pet = saveData.pets.find((p) => p.uid === uid);
      if (!pet) return;
      saveData.pets = saveData.pets.filter((p) => p.uid !== uid);
      if (saveData.activePetUid === uid) saveData.activePetUid = saveData.pets[0].uid;
      const goldGain = 45 * pet.stars + pet.level * 5;
      addItem('coins', goldGain);
      addItem('aether_shard', 2 * pet.stars);
      AudioFX.click();
      logChat(`Sold ${PETS_DEF[pet.id].name} for ${goldGain} CC and ${2 * pet.stars} Aether Shards.`, 'chat-normal', 'general');
      renderDaycareModal();
    }
  });

  listen(document.getElementById('orb-run-btn'), 'click', () => {
    saveData.player.runEnabled = !saveData.player.runEnabled;
    AudioFX.click();
    renderHUD();
  });
  listen(document.getElementById('orb-fam-btn'), 'click', triggerFamiliarSpecial);
  listen(document.getElementById('mobile-controls-toggle'), 'click', (event) => {
    const root = document.getElementById('game-root');
    const button = event.currentTarget as HTMLButtonElement;
    if (!root) return;
    const isOpen = root.classList.toggle('mobile-panel-open');
    button.setAttribute('aria-expanded', String(isOpen));
    button.setAttribute('aria-label', isOpen ? 'Close game controls' : 'Open game controls');
    button.title = isOpen ? 'Close game controls' : 'Open game controls';
    AudioFX.click();
  });

  document.querySelectorAll('.chat-filter-btn[data-filter]').forEach((btn) => {
    listen(btn, 'click', () => {
      state.chatFilter = (btn as HTMLElement).dataset.filter || 'all';
      document.querySelectorAll('.chat-filter-btn[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderChat();
    });
  });
  listen(document.getElementById('btn-clear-chat'), 'click', () => {
    chatMessages.length = 0;
    renderChat();
  });
  function executeChatCommand(text: string): boolean {
    if (!text.startsWith('~')) return false;
    const command = text.slice(1).trim().toLowerCase().split(/\s+/)[0] || '';
    let response: string;
    let shouldSave = false;

    switch (command) {
      case 'items': {
        const { updated, incomplete } = topUpAllItems(saveData.inventory, saveData.bank, 10_000);
        response = incomplete
          ? `Topped up ${updated} item types; ${incomplete} could not reach 10,000 because storage is full.`
          : updated
            ? `Topped up ${updated} item types to at least 10,000 in your bag and bank.`
            : 'Your bag and bank already have at least 10,000 of every current item type.';
        shouldSave = true;
        break;
      }
      case 'gold':
        grantCrystalCoins(1_000_000_000);
        response = 'Added 1,000,000,000 Crystal Coins.';
        shouldSave = true;
        break;
      case 'max':
        for (const skill of SKILLS_DEF) {
          saveData.skills[skill.id] = { xp: xpForLevel(MAX_SKILL_LEVEL), lvl: MAX_SKILL_LEVEL };
        }
        syncPlayerDerived();
        saveData.player.hp = getMaxHp();
        saveData.player.sp = getMaxSp();
        saveData.player.runEnergy = 100;
        saveData.player.spec = 100;
        syncSquadRuntime();
        response = `All skills are now level ${MAX_SKILL_LEVEL}; your stats are fully restored.`;
        shouldSave = true;
        break;
      case 'tgm':
        state.godMode = !state.godMode;
        response = `God mode ${state.godMode ? 'enabled' : 'disabled'}.`;
        break;
      case 'tcl':
        state.noClip = !state.noClip;
        if (!state.noClip) {
          state.path = [];
          state.pendingAction = null;
        }
        response = `Collision ${state.noClip ? 'disabled (noclip on)' : 'enabled'}.`;
        break;
      case 'help':
        response = 'Cheat commands: ~items, ~gold, ~max, ~tgm, ~tcl.';
        break;
      default:
        response = 'Unknown cheat command. Try ~help.';
        break;
    }

    logChat(response, 'chat-info', 'general');
    if (shouldSave) {
      renderHUD();
      renderActiveTab();
      renderBankModal();
      saveToStorage(true);
    }
    if (state.mode === 'paused') renderWorld(0);
    return true;
  }

  listen(document.getElementById('chat-compose'), 'submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('chat-input') as HTMLInputElement;
    const text = input.value.trim();
    if (!text) return;
    if (state.mode === 'title' || state.mode === 'gameover') {
      logChat('Enter Aetherglen before sending a message.', 'chat-normal', 'general');
      return;
    }
    if (executeChatCommand(text)) {
      input.value = '';
      input.blur();
      AudioFX.click();
      return;
    }
    state.playerSpeech = { text, timeLeft: 5 };
    logChat(`You: ${text}`, 'chat-normal', 'general');
    input.value = '';
    input.blur();
    if (state.mode === 'paused') renderWorld(0);
    AudioFX.click();
  });

  listen(document.getElementById('btn-mute'), 'click', (e) => {
    (e.currentTarget as HTMLElement).blur();
    toggleMute();
  });

  listen(window, 'pointerdown', () => AudioFX.unlockFromGesture(), { passive: true });
  listen(window, 'keydown', () => AudioFX.unlockFromGesture(), { passive: true });
  listen(window, 'resize', () => positionTutorialPointer());

  function setGameState(next: 'title' | 'playing' | 'paused' | 'gameover') {
    state.mode = next;
    heldKeys.clear();
    document.body.dataset.state = next;
    if (document.activeElement && (document.activeElement as HTMLElement).blur) {
      (document.activeElement as HTMLElement).blur();
    }
    if (next === 'playing') {
      const zNow = getZoneAt(saveData.player.x, saveData.player.y);
      state.lastSafeZone = zNow.safe;
      AudioFX.setHubAmbiance(zNow.safe);
    } else {
      state.lastSafeZone = null;
      AudioFX.setHubAmbiance(false);
    }
    renderTutorialUI();
  }

  function startGame(silent: boolean) {
    state.tutorialMoveStart = { x: state.playerVis.x, y: state.playerVis.y };
    setGameState('playing');
    if (!silent) {
      AudioFX.unlockFromGesture();
      AudioFX.click();
    }
    renderHUD();
    renderActiveTab();
    renderTutorialUI();
  }

  listen(document.getElementById('btn-start-game'), 'click', () => startGame(false));
  listen(document.getElementById('btn-pause'), 'click', (e) => {
    (e.currentTarget as HTMLElement).blur();
    if (state.mode === 'playing') setGameState('paused');
    else if (state.mode === 'paused') setGameState('playing');
  });
  listen(document.getElementById('btn-resume-game'), 'click', () => setGameState('playing'));
  listen(document.getElementById('btn-pause-save'), 'click', () => saveToStorage(false));
  listen(document.getElementById('btn-pause-title'), 'click', () => setGameState('title'));
  listen(document.getElementById('btn-respawn'), 'click', () => {
    saveData.player.x = 48;
    saveData.player.y = 463;
    state.playerVis = { x: 48, y: 463 };
    state.petWorldPos = { x: 47, y: 463 };
    state.petVis = { x: 47, y: 463 };
    saveData.player.hp = getMaxHp();
    saveData.player.sp = getMaxSp();
    state.playerBuffs = createEmptyBuffs();
    state.squadRuntime.forEach((sq) => {
      sq.hp = sq.maxHp;
      sq.downedTimer = 0;
      sq.buffs = createEmptyBuffs();
    });
    state.path = [];
    state.combatTargetUid = null;
    state.lavaHazards = [];
    setGameState('playing');
    logChat('You recovered safely at Haven Capital Sanctuary.', 'chat-spirit', 'general');
    renderHUD();
  });

  const HOTKEY_TABS = ['combat', 'skills', 'squad', 'inventory', 'equipment'];
  listen(window, 'keydown', (ev) => {
    const kev = ev as KeyboardEvent;
    const tgt = kev.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'TEXTAREA' || tgt.tagName === 'INPUT' || tgt.tagName === 'SELECT')) return;
    const k = kev.key.toLowerCase();
    if (state.mode === 'title' && (kev.key === 'Enter' || kev.key === ' ')) {
      kev.preventDefault();
      startGame(false);
      return;
    }
    if (k === 'u') {
      toggleMute();
      return;
    }
    if (k === 'g' && state.mode === 'playing') {
      kev.preventDefault();
      if (state.openModal === 'gambits') closeAllModals();
      else openModal('gambits');
      AudioFX.click();
      return;
    }
    if (k === 'm' && state.mode === 'playing') {
      kev.preventDefault();
      if (state.openModal === 'worldmap') closeAllModals();
      else openModal('worldmap');
      AudioFX.click();
      return;
    }
    if (kev.key === 'Escape') {
      if (ctxMenuEl.classList.contains('open')) {
        closeWorldCtxMenu();
        return;
      }
      if (state.openModal) {
        closeAllModals();
        return;
      }
      if (state.mode === 'playing') setGameState('paused');
      else if (state.mode === 'paused') setGameState('playing');
      return;
    }
    if (k === 'p') {
      if (state.mode === 'playing') setGameState('paused');
      else if (state.mode === 'paused') setGameState('playing');
      return;
    }
    if (state.mode === 'playing') {
      if (kev.key === '+' || kev.key === '=') {
        kev.preventDefault();
        setCameraZoom(cam.zoom + 0.25);
        return;
      }
      if (kev.key === '-' || kev.key === '_') {
        kev.preventDefault();
        setCameraZoom(cam.zoom - 0.25);
        return;
      }
      if (kev.key >= '1' && kev.key <= '5') {
        kev.preventDefault();
        AudioFX.click();
        setActiveTab(HOTKEY_TABS[Number(kev.key) - 1]);
        return;
      }
      if (kev.key === ' ') {
        kev.preventDefault();
        if (saveData.player.spec >= 50) {
          saveData.player.specArmed = !saveData.player.specArmed;
          AudioFX.click();
          if (state.activeTab === 'combat') renderActiveTab();
        }
        return;
      }
      if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k.startsWith('arrow')) {
        kev.preventDefault();
        closeWorldCtxMenu();
        heldKeys.add(k);
      }
    }
  });

  listen(window, 'keyup', (ev) => {
    const k = (ev as KeyboardEvent).key.toLowerCase();
    heldKeys.delete(k);
  });
  listen(window, 'blur', () => heldKeys.clear());
  listen(document, 'visibilitychange', () => {
    if (document.hidden) heldKeys.clear();
  });

  // === MAIN LOOP ===
  let rafId = 0;
  let disposed = false;
  let lastFrame = performance.now();
  let lastMiniAt = 0;
  let lastMiniPx = -1;
  let lastMiniPy = -1;
  let lastSwRenderAt = 0;
  let swDtAccum = 0;
  let renderedOverlayMode: string | null = null;

  function mainLoop() {
    if (disposed) return;
    const now = performance.now();
    const rawDt = (now - lastFrame) / 1000;
    lastFrame = now;
    const dt = Math.min(rawDt, 0.08);

    if (state.mode === 'playing') {
      renderedOverlayMode = null;
      const tickSec = (state.settings.tickMs || DEFAULT_TICK_MS) / 1000;
      tickAccum += dt;
      while (tickAccum >= tickSec) {
        tickAccum -= tickSec;
        processTick();
      }
      if (!renderer.isSoftwareGl) {
        renderWorld(dt);
      } else {
        swDtAccum += dt;
        if (now - lastSwRenderAt >= 32) {
          const stepDt = Math.min(swDtAccum, 0.08);
          swDtAccum = 0;
          lastSwRenderAt = now;
          renderWorld(stepDt);
        }
      }
    } else if (!renderer.isSoftwareGl || renderedOverlayMode !== state.mode) {
      renderedOverlayMode = state.mode;
      renderWorld(dt);
    }

    if (now - lastMiniAt >= 160 || saveData.player.x !== lastMiniPx || saveData.player.y !== lastMiniPy) {
      lastMiniAt = now;
      lastMiniPx = saveData.player.x;
      lastMiniPy = saveData.player.y;
      renderMinimap();
    }
    if (state.openModal === 'customizer') renderCustomizerPreview();
    rafId = requestAnimationFrame(mainLoop);
  }

  // Startup
  const hadSave = loadFromStorage(false);
  if (urlSearchParams.get('spawn') === 'aether') {
    saveData.player.x = 518;
    saveData.player.y = 52;
    state.playerVis.x = 518;
    state.playerVis.y = 52;
    state.petWorldPos.x = 517;
    state.petWorldPos.y = 52;
    state.petVis.x = 517;
    state.petVis.y = 52;
    revealFogCircle(fogGrid, MAP_W, MAP_H, 518, 52, 24);
  }
  if (urlSearchParams.get('spawn') === 'wilds') {
    saveData.player.x = 96;
    saveData.player.y = 430;
    state.playerVis.x = 96;
    state.playerVis.y = 430;
    state.petWorldPos.x = 95;
    state.petWorldPos.y = 430;
    state.petVis.x = 95;
    state.petVis.y = 430;
    revealFogCircle(fogGrid, MAP_W, MAP_H, 96, 430, 24);
    syncSquadRuntime();
  }
  document.getElementById('btn-mute')?.classList.toggle('muted', state.settings.muted);
  updateZoomLabel();
  logChat('Welcome to Masters of Kolgarth! Explore Haven Capital, venture to the 4 Corner Outposts, and press M for the World Atlas.', 'chat-normal', 'general');
  if (hadSave) logChat('Saved progress loaded from local storage.', 'chat-save', 'general');
  renderHUD();
  renderActiveTab();

  if (new URLSearchParams(window.location.search).get('autostart') === '1') {
    startGame(true);
  }
  rafId = requestAnimationFrame(mainLoop);

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    cleanups.forEach((fn) => fn());
    AudioFX.dispose();
    renderer.dispose();
  };
}
