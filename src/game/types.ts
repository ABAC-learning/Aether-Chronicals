import type { GambitSlot, UnitBuffState } from './gambits';
import type { InquisitionState } from './inquisition';

export type CombatStyle = 'melee' | 'ranged' | 'sorcery';
export type EquipSlot = 'helm' | 'cloak' | 'amulet' | 'mainhand' | 'chest' | 'offhand' | 'legs' | 'gloves' | 'boots' | 'ring';
export type FacialExpression = 'neutral' | 'happy' | 'fierce' | 'blink' | 'hurt';
export type RaceId = 'human' | 'elf' | 'orc' | 'vampire' | 'dwarf' | 'dragonkin';
export type EarStyle = 'human' | 'elf' | 'high_elf' | 'orc' | 'vampire' | 'fae';
export type FaceShape = 'classic' | 'round' | 'heart' | 'square';
export type NoseStyle = 'straight' | 'button' | 'aquiline' | 'broad' | 'upturned';
export type LipStyle = 'natural' | 'full' | 'thin' | 'smirk' | 'fanged';
export type OutfitStyle = 'adventurer' | 'noble' | 'ranger' | 'mystic' | 'corsair' | 'moonlit';

export interface RaceDef {
  id: RaceId;
  name: string;
  title: string;
  lore: string;
  bonusSummary: string;
  defaultSkin: string;
  defaultEar: EarStyle;
  defaultNose: NoseStyle;
  defaultLipStyle: LipStyle;
  defaultLipColor: string;
  defaultEyeColor: string;
  xpMult: number;
  meleeMult: number;
  rangedMult: number;
  sorceryMult: number;
  maxHpMult: number;
  armorBonus: number;
  accBonus: number;
  critBonus: number;
  lifestealPct: number;
  dropLuckBonus: number;
  gatherSpeedBonus: number;
  smithMineBonus: number;
  runRegenBonus: number;
}

export interface SkillDef {
  id: string;
  name: string;
  color: string;
  startLvl: number;
}

export interface ItemDef {
  name: string;
  cat: string;
  stack: boolean;
  tradable?: boolean;
  inquisitionReqLvl?: number;
  inquisitionSetPiece?: boolean;
  inquisitionBonus?: { acc?: number; pwr?: number; arm?: number };
  inquisitionRegen?: boolean;
  value: number;
  color: string;
  shape: string;
  trim?: string;
  tier?: number;
  reqLvl?: number;
  slot?: EquipSlot;
  style?: CombatStyle;
  speed?: number;
  range?: number;
  acc?: number;
  pwr?: number;
  arm?: number;
  dropLuck?: number;
  heal?: number;
  spiritRestore?: number;
  xp?: number;
  petId?: string;
  rare?: boolean;
  crafted?: boolean;
  uniqueTier?: number;
  aura?: string;
}

export interface PetDef {
  id: string;
  name: string;
  species: string;
  color: string;
  accent: string;
  perk: string;
  basePwr: number;
  specName: string;
  specDesc: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  damageBoost: number;
  legendaryEffect?: 'sovereign_wrath' | 'phoenix_renewal' | 'void_hunger';
}

export interface RecipeDef {
  out: string;
  qty: number;
  lvl: number;
  xp: number;
  skill: string;
  cost?: number;
  req: Record<string, number>;
}

export interface MonsterDropEntry {
  id: string;
  qty: [number, number];
  w: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  level: number;
  hp: number;
  style: CombatStyle;
  maxHit: number;
  acc: number;
  arm: number;
  xp: number;
  aggressive: boolean;
  respawnTicks: number;
  color: string;
  accent: string;
  size: number;
  spriteBaseId?: string;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  isMinion?: boolean;
  drops: {
    always: string[];
    common: MonsterDropEntry[];
    uncommon: MonsterDropEntry[];
    rare: MonsterDropEntry[];
    pet?: { id: string; rate: number };
  };
}

export interface CharacterAppearance {
  race: RaceId;
  bodyType: 'male' | 'female';
  skin: string;
  earStyle: EarStyle;
  faceShape: FaceShape;
  noseStyle: NoseStyle;
  lipStyle: LipStyle;
  lipColor: string;
  eyeColor: string;
  hairStyle: string;
  hairColor: string;
  facialHair: string;
  chestScale: number;
  hipScale: number;
  outfitColor: string;
  outfitStyle: OutfitStyle;
  expression?: FacialExpression;
}

export type EquipmentMap = Record<EquipSlot, string | null>;
export type EquipmentCraftedMap = Partial<Record<EquipSlot, boolean>>;
export type CompanionSkillId = 'melee' | 'ranged' | 'sorcery' | 'defence' | 'devotion';

export interface SquadMemberSave {
  id: string;
  name: string;
  cls: string;
  unlockLevel: number;
  lockedSkill: CompanionSkillId;
  appearance: CharacterAppearance;
  equipment: EquipmentMap;
  equipmentCrafted?: EquipmentCraftedMap;
  gambitsEnabled?: boolean;
  gambits?: GambitSlot[];
}

export interface InventorySlot {
  id: string;
  qty: number;
  handcrafted?: boolean;
}

export interface PetInstance {
  uid: string;
  id: string;
  level: number;
  xp: number;
  stars: number;
}

export interface BountyDef {
  id: string;
  name: string;
  target: string;
  targetName: string;
  count: number;
  gold: number;
  shards: number;
  xpSkill: string;
  xp: number;
  regionId?: string;
  reqLvl?: number;
  desc?: string;
}

export interface ActiveBounty extends BountyDef {
  progress: number;
  completed: boolean;
}

export interface BuildingDef {
  id: string;
  name: string;
  kind: 'open' | 'closed';
  x: number;
  y: number;
  w: number;
  h: number;
  doorX?: number;
  doorY?: number;
  floorTile?: number;
  roofColor: string;
  trimColor: string;
  wallColor?: string;
  regionId?: string;
}

export interface SaveData {
  version: number;
  newGamePlusCount?: number;
  playerName: string;
  playerClass: string;
  playerAppearance: CharacterAppearance;
  player: {
    x: number;
    y: number;
    hp: number;
    sp: number;
    runEnergy: number;
    runEnabled: boolean;
    spec: number;
    specArmed: boolean;
    autoRetaliate: boolean;
    stance: string;
  };
  skills: Record<string, { xp: number; lvl: number }>;
  inventory: (InventorySlot | null)[];
  equipment: EquipmentMap;
  equipmentCrafted?: EquipmentCraftedMap;
  loadouts: { name: string; gear: EquipmentMap }[];
  bank: (InventorySlot | null)[];
  squad: SquadMemberSave[];
  unlockedGambits?: string[];
  playerGambitsEnabled?: boolean;
  playerGambits?: GambitSlot[];
  gambitGuideSeen?: boolean;
  pets: PetInstance[];
  activePetUid: string | null;
  daycare: (string | null)[];
  collectionLog: Record<string, number>;
  unlockedWaypoints: string[];
  activeBounty: ActiveBounty | null;
  inquisition?: InquisitionState;
  completedQuestIds?: string[];
  exploredFog?: string;
  bankPlaceholders?: boolean;
  cosmeticUnlocks?: string[];
  houseId?: string | null;
  equippedOutfit?: string | null;
  tutorial?: TutorialState;
  marketplace?: MarketplaceState;
  settings: {
    autoSave: boolean;
    muted: boolean;
    tickMs: number;
    autoLoot: boolean;
  };
}

export interface TutorialState {
  active: boolean;
  completed: boolean;
  dismissed: boolean;
  stepIndex: number;
  subFlags: {
    moved?: boolean;
    zoomed?: boolean;
    movedOrZoomed?: boolean;
    minedOre?: boolean;
    smeltedBar?: boolean;
    forgedHatchet?: boolean;
    choppedTree?: boolean;
    caughtFish?: boolean;
    litFire?: boolean;
    cookedFish?: boolean;
    checkedGear?: boolean;
    checkedSkills?: boolean;
    checkedGearOrSkills?: boolean;
    struckDummy?: boolean;
    usedSpecial?: boolean;
    metInquisitionBroker?: boolean;
    claimedInquisitionContract?: boolean;
  };
}

export type MarketOrderSide = 'buy' | 'sell';
export type MarketOrderStatus = 'open' | 'partial' | 'filled' | 'cancelled';

export interface MarketOrder {
  id: string;
  side: MarketOrderSide;
  itemId: string;
  qty: number;
  filledQty: number;
  unitPrice: number;
  escrowGold: number;
  claimGold: number;
  claimItems: number;
  status: MarketOrderStatus;
  createdAt: number;
}

export interface MarketItemState {
  itemId: string;
  basePrice: number;
  price: number;
  prevPrice: number;
  history: number[];
  volume24h: number;
  askPrice: number;
  bidPrice: number;
}

export interface MarketTransaction {
  id: string;
  side: MarketOrderSide;
  itemId: string;
  qty: number;
  unitPrice: number;
  totalGold: number;
  timestamp: number;
  note: string;
}

export interface MarketplaceState {
  items: Record<string, MarketItemState>;
  orders: MarketOrder[];
  history: MarketTransaction[];
  lastTickAt: number;
  nextOrderSeq: number;
}

export interface WorldObject {
  id: string;
  type: 'station' | 'shrine' | 'waypoint' | 'tree' | 'rock' | 'fish' | 'trap' | 'campfire' | 'dummy' | 'landmark';
  label: string;
  x: number;
  y: number;
  color: string;
  station?: string;
  wpId?: string;
  resId?: string;
  charmId?: string;
  trapReq?: string;
  reqLvl?: number;
  xp?: number;
  cooldown: number;
  maxCooldown: number;
  depleted: boolean;
  remainingYields?: number;
  maxYields?: number;
  expiresAtSec?: number;
}

export interface EnemyEntity {
  uid: string;
  typeId: string;
  name: string;
  x: number;
  y: number;
  visX: number;
  visY: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  koTimer: number;
  respawnTimer: number;
  attackCooldown: number;
  targetUid: string | null;
  hitFlash: number;
  atkAnim?: number;
  animSeed?: number;
  bossAttacks: number;
  bossStyle: CombatStyle;
  summonedImps: boolean;
  hazardPhase66: boolean;
  hazardPhase33: boolean;
  lastCombatTick?: number;
  armorBreakTicks?: number;
  stolen?: boolean;
  thugGroup?: number;
  carried?: string[];
}

export interface CityGuardEntity {
  uid: string;
  name: string;
  regionId: string;
  level: number;
  x: number;
  y: number;
  visX: number;
  visY: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  maxHit: number;
  aggroRange: number;
  leashRange: number;
  attackCooldown: number;
  targetEnemyUid: string | null;
  atkAnim: number;
  animSeed: number;
  armorColor: string;
  plumeColor: string;
}

export type WeatherKind = 'sunny' | 'clear' | 'overcast' | 'rain' | 'storm' | 'snow' | 'mist';
export type WeatherBiome = 'temperate' | 'snow' | 'swamp' | 'volcanic' | 'rift';

export interface WeatherState {
  current: WeatherKind;
  previous: WeatherKind;
  transition: number; // 0 -> 1 blend from previous to current
  intensity: number; // 0.35 -> 1.0 visual strength
  secondsRemaining: number;
  lightningFlash: number; // 0..1 screen flash decay during storms
  windX: number; // horizontal drift velocity
}

export interface NpcStationAction {
  id: string;
  label: string;
}

export interface TownNpcEntity {
  uid: string;
  name: string;
  role: string;
  regionId: string;
  interactive: boolean;
  x: number;
  y: number;
  visX: number;
  visY: number;
  homeX: number;
  homeY: number;
  patrolRadius: number;
  moveCooldown: number;
  appearance: CharacterAppearance;
  equipment: EquipmentMap;
  dialogue: string[];
  barks: string[];
  activeBark: string | null;
  barkTimer: number;
  nextBarkIn: number;
  stationAction?: string;
  stationActions?: NpcStationAction[];
  blessingDesc?: string;
}

export interface SquadRuntimeMember {
  uid: string;
  name: string;
  cls: string;
  appearance: CharacterAppearance;
  equipment: EquipmentMap;
  x: number;
  y: number;
  visX: number;
  visY: number;
  hp: number;
  maxHp: number;
  cd: number;
  downedTimer?: number;
  atkAnim?: number;
  buffs?: UnitBuffState;
  actionCds?: Record<string, number>;
  lastGambitLabel?: string;
}

export interface AlignedUVRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export interface FaceMeshTopology {
  positions: Float32Array;
  uvs: Float32Array;
  pinWeights: Float32Array;
  indices: Uint16Array;
  vertexCount: number;
  triangleCount: number;
}

export type WildlifeSpecies =
  | 'deer'
  | 'stag'
  | 'snow_deer'
  | 'songbird_blue'
  | 'songbird_cardinal'
  | 'songbird_goldfinch'
  | 'butterfly_monarch'
  | 'butterfly_azure'
  | 'butterfly_luna'
  | 'rabbit';

export interface WildlifeEntity {
  uid: string;
  species: WildlifeSpecies;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  facing: -1 | 1;
  state: 'idle' | 'move' | 'flee' | 'flutter';
  stateTimer: number;
  speed: number;
  wanderRadius: number;
  animSeed: number;
  altitude: number;
}

export interface SkillUnlockIngredient {
  itemId: string;
  qty: number;
}

export interface SkillUnlockEntry {
  id: string;
  skillId: string;
  level: number;
  name: string;
  category: string;
  summary: string;
  itemId?: string;
  petId?: string;
  station?: string;
  stationLabel?: string;
  xp?: number;
  qty?: number;
  goldCost?: number;
  ingredients?: SkillUnlockIngredient[];
  otherReqs?: string[];
  craftHint?: {
    stationLabel: string;
    craftSkillId: string;
    craftSkillName: string;
    craftLvl: number;
    xp: number;
    goldCost?: number;
    ingredients: SkillUnlockIngredient[];
  };
  auraColor?: string;
  detailText?: string;
}

