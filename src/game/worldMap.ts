import type { BuildingDef, CharacterAppearance, CityGuardEntity, EnemyEntity, EquipmentMap, TownNpcEntity, WildlifeEntity, WildlifeSpecies, WorldObject } from './types';
import { MONSTERS_DEF, WAYPOINTS_DEF } from './data';
import { createDefaultAppearance, createEmptyEquipment, getResourceRespawnSeconds } from './rules';
import { HOUSES, HOUSE_INTERIOR, isHouseInterior } from './housing';
import { MARKET_UNLOCK_LEVEL } from './marketplace';
import { FRONTIER_CENTERS, HAVEN_X, HAVEN_Y, TOWN_CENTERS, levelAt, progressAt, townDelta, type TownId } from './worldLayout';

export const MAINLAND_SIZE = 512;
export const MAP_W = 1536;
export const MAP_H = 1536;
export const TILE_SIZE = 42;
/** Haven is the mainland's start point (bottom-left); name kept for existing callers. */
export const WORLD_CENTER_X = HAVEN_X;
export const WORLD_CENTER_Y = HAVEN_Y;

const HAVEN_SHIFT = townDelta('haven');

export const DAYCARE_PEN_BOUNDS = {
  minX: 272 + HAVEN_SHIFT.dx,
  maxX: 277 + HAVEN_SHIFT.dx,
  minY: 264 + HAVEN_SHIFT.dy,
  maxY: 268 + HAVEN_SHIFT.dy,
};

export const TRAINING_COURTYARD_BOUNDS = {
  minX: 246 + HAVEN_SHIFT.dx,
  maxX: 252 + HAVEN_SHIFT.dx,
  minY: 262 + HAVEN_SHIFT.dy,
  maxY: 270 + HAVEN_SHIFT.dy,
};

export const T_GRASS = 0;
export const T_ROAD = 1;
export const T_WATER = 2;
export const T_BRIDGE = 3;
export const T_RUINS = 4;
export const T_WALL = 5;
export const T_SWAMP = 6;
export const T_VOLCANO = 7;
export const T_LAVA = 8;
export const T_DARK_BRIDGE = 9;
export const T_FENCE = 10;
export const T_SNOW = 11;
export const T_SAND = 12;
export const T_ASTRAL = 13;
export const T_FLOOR_WOOD = 14;
export const T_FLOOR_STONE = 15;
export const T_BUILDING_ROOF = 16;
export const T_FOREST = 17;
export const T_PLAZA = 18;
export const T_AETHER_OUTER = 19;
export const T_AETHER_MID = 20;
export const T_AETHER_DEEP = 21;

export const WORLD_MAP = new Uint8Array(MAP_W * MAP_H);
export const WORLD_BUILDINGS: BuildingDef[] = [];
export const WORLD_OBJECTS: WorldObject[] = [];
export const WORLD_ENEMIES: EnemyEntity[] = [];

export interface BossSanctuary {
  id: string;
  name: string;
  bossTypeId: string;
  x: number;
  y: number;
  radius: number;
  isMajorBoss: boolean;
}

export const BOSS_SANCTUARIES: BossSanctuary[] = [];

export function isInsideBossSanctuary(x: number, y: number, pad = 0): BossSanctuary | null {
  for (const s of BOSS_SANCTUARIES) {
    if (Math.hypot(x - s.x, y - s.y) < s.radius + pad) return s;
  }
  return null;
}

/** O(1) lookup set for tiles blocked by solid stations/trees/rocks/waypoints */
const blockedObjectTileSet = new Set<number>();

export interface RegionInfo {
  id: string;
  name: string;
  levelRange: string;
  x: number;
  y: number;
  color: string;
  tier: 'capital' | 'hamlet' | 'outpost' | 'frontier';
}

const lvRange = (x: number, y: number, lo = 4, hi = 5) => {
  const l = levelAt(x, y);
  return `Lv.${Math.max(1, l - lo)}-${Math.min(95, l + hi)}`;
};
const townRegion = (id: keyof typeof TOWN_CENTERS, name: string, color: string, tier: RegionInfo['tier']): RegionInfo => ({
  id, name, levelRange: id === 'haven' ? 'Safe Zone' : lvRange(TOWN_CENTERS[id].x, TOWN_CENTERS[id].y), ...TOWN_CENTERS[id], color, tier,
});
const frontierRegion = (id: keyof typeof FRONTIER_CENTERS, name: string, color: string): RegionInfo => ({
  id, name, levelRange: lvRange(FRONTIER_CENTERS[id].x, FRONTIER_CENTERS[id].y, 6, 12), ...FRONTIER_CENTERS[id], color, tier: 'frontier',
});

export const WORLD_REGIONS: RegionInfo[] = [
  townRegion('haven', 'Haven Capital', '#4ade80', 'capital'),
  townRegion('westwood', 'Westwood Hamlet', '#84cc16', 'hamlet'),
  townRegion('eastbridge', 'Eastbridge Market', '#facc15', 'hamlet'),
  townRegion('northwatch', 'Northwatch Crossing', '#93c5fd', 'hamlet'),
  townRegion('southwatch', 'Southwatch Causeway', '#a3e635', 'hamlet'),
  townRegion('duskwatch', 'Duskwatch Outpost', '#94a3b8', 'outpost'),
  townRegion('frostveil', 'Frostveil Hold', '#38bdf8', 'outpost'),
  townRegion('reedhaven', 'Reedhaven Camp', '#22c55e', 'outpost'),
  townRegion('emberforge', 'Emberforge Bastion', '#f97316', 'outpost'),
  frontierRegion('abyssal_fen', 'Abyssal Fen', '#14b8a6'),
  frontierRegion('celestial_peaks', 'Celestial Peaks', '#60a5fa'),
  frontierRegion('obsidian_caldera', 'Obsidian Caldera', '#ef4444'),
  frontierRegion('astral_rift', 'Astral Rift', '#c084fc'),
];

export const tileIdx = (x: number, y: number) => y * MAP_W + x;

/** While non-zero, authored town geometry is stamped at an offset (used to relocate Haven). */
let shiftX = 0;
let shiftY = 0;

function setTile(x: number, y: number, t: number) {
  const px = x + shiftX;
  const py = y + shiftY;
  if (px >= 0 && py >= 0 && px < MAP_W && py < MAP_H) WORLD_MAP[tileIdx(px, py)] = t;
}

export function getTile(x: number, y: number): number {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return T_WALL;
  return WORLD_MAP[tileIdx(x, y)];
}

export function isWalkable(x: number, y: number): boolean {
  const t = getTile(x, y);
  return t !== T_WATER && t !== T_WALL && t !== T_LAVA && t !== T_FENCE && t !== T_BUILDING_ROOF;
}

export function isStationOrBlockedTile(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
  if (!isWalkable(x, y)) return true;
  return blockedObjectTileSet.has(tileIdx(x, y));
}

export function relocateFromTrainingFence(x: number, y: number): { x: number; y: number } {
  const bounds = TRAINING_COURTYARD_BOUNDS;
  if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY || getTile(x, y) !== T_FENCE) {
    return { x, y };
  }
  for (let radius = 1; radius <= 4; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        if (!isStationOrBlockedTile(x + dx, y + dy)) return { x: x + dx, y: y + dy };
      }
    }
  }
  throw new Error('No safe tile found near the training courtyard fence');
}

function hash2D(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, scale: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(x0, y0);
  const b = hash2D(x0 + 1, y0);
  const c = hash2D(x0, y0 + 1);
  const d = hash2D(x0 + 1, y0 + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, tile: number) {
  const minX = Math.max(2, Math.floor(x0));
  const minY = Math.max(2, Math.floor(y0));
  const maxX = Math.min(MAINLAND_SIZE - 3, Math.floor(x1));
  const maxY = Math.min(MAINLAND_SIZE - 3, Math.floor(y1));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      setTile(x, y, tile);
    }
  }
}

function carveRoadSegment(x0: number, y0: number, x1: number, y1: number, halfWidth = 1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -halfWidth; dy <= halfWidth; dy++) {
      for (let dx = -halfWidth; dx <= halfWidth; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx <= 2 || ty <= 2 || tx >= MAINLAND_SIZE - 3 || ty >= MAINLAND_SIZE - 3) continue;
        const cur = getTile(tx + shiftX, ty + shiftY);
        if (cur === T_WATER || cur === T_LAVA) {
          setTile(tx, ty, T_BRIDGE);
        } else if (cur !== T_FLOOR_WOOD && cur !== T_FLOOR_STONE && cur !== T_BUILDING_ROOF) {
          setTile(tx, ty, T_ROAD);
        }
      }
    }
  }
}

function placeBuilding(b: BuildingDef) {
  WORLD_BUILDINGS.push({
    ...b,
    x: b.x + shiftX,
    y: b.y + shiftY,
    ...(b.doorX !== undefined && b.doorY !== undefined ? { doorX: b.doorX + shiftX, doorY: b.doorY + shiftY } : {}),
  });
  if (b.kind === 'closed') {
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        setTile(x, y, T_BUILDING_ROOF);
      }
    }
    return;
  }

  const floor = b.floorTile ?? T_FLOOR_WOOD;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      const isEdge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
      setTile(x, y, isEdge ? T_BUILDING_ROOF : floor);
    }
  }
  // Wide 3-tile welcoming doorway
  if (b.doorX !== undefined && b.doorY !== undefined) {
    const horizontalEdge = b.doorY === b.y || b.doorY === b.y + b.h - 1;
    setTile(b.doorX, b.doorY, floor);
    if (horizontalEdge) {
      if (b.doorX - 1 > b.x) setTile(b.doorX - 1, b.doorY, floor);
      if (b.doorX + 1 < b.x + b.w - 1) setTile(b.doorX + 1, b.doorY, floor);
      const outY = b.doorY === b.y ? b.doorY - 1 : b.doorY + 1;
      setTile(b.doorX, outY, T_ROAD);
      setTile(b.doorX - 1, outY, T_ROAD);
      setTile(b.doorX + 1, outY, T_ROAD);
    } else {
      if (b.doorY - 1 > b.y) setTile(b.doorX, b.doorY - 1, floor);
      if (b.doorY + 1 < b.y + b.h - 1) setTile(b.doorX, b.doorY + 1, floor);
      const outX = b.doorX === b.x ? b.doorX - 1 : b.doorX + 1;
      setTile(outX, b.doorY, T_ROAD);
      setTile(outX, b.doorY - 1, T_ROAD);
      setTile(outX, b.doorY + 1, T_ROAD);
    }
  }
}

const SAFE_TOWN_HALF: Record<keyof typeof TOWN_CENTERS, number> = {
  haven: 27, westwood: 9, eastbridge: 9, northwatch: 9, southwatch: 9,
  duskwatch: 12, frostveil: 12, reedhaven: 12, emberforge: 12,
};

export function isInSafeTown(x: number, y: number): boolean {
  if (isHouseInterior(x, y)) return true;
  for (const id of Object.keys(TOWN_CENTERS) as (keyof typeof TOWN_CENTERS)[]) {
    const c = TOWN_CENTERS[id];
    const h = SAFE_TOWN_HALF[id];
    if (Math.abs(x - c.x) <= h && Math.abs(y - c.y) <= h) return true;
  }
  return false;
}

export function getRegionAt(x: number, y: number): RegionInfo {
  if (Math.abs(x - HAVEN_X) <= 26 && Math.abs(y - HAVEN_Y) <= 26) return WORLD_REGIONS[0];
  const dist = Math.hypot(x - WORLD_CENTER_X, y - WORLD_CENTER_Y);
  if (dist < 82) {
    return { id: 'greenlands', name: 'Haven Greenlands', levelRange: 'Lv.2-10', x: HAVEN_X, y: HAVEN_Y, color: '#4ade80', tier: 'capital' };
  }
  let best = WORLD_REGIONS[0];
  let bestD = Infinity;
  for (const r of WORLD_REGIONS) {
    if (r.id === 'haven') continue;
    const d = Math.hypot(x - r.x, y - r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export const AETHER_BANDS = [
  { band: 1, id: 'aether_gloamreach', name: 'Gloamreach', minLvl: 1, maxLvl: 35, maxDepth: 341, color: '#7c3aed' },
  { band: 2, id: 'aether_dreadmoor', name: 'Dreadmoor', minLvl: 36, maxLvl: 62, maxDepth: 683, color: '#6d28d9' },
  { band: 3, id: 'aether_voidmaw', name: 'Voidmaw', minLvl: 63, maxLvl: 127, maxDepth: 1025, color: '#4c1d95' },
] as const;

export const AETHER_GATES = [
  { id: 'aether_gate_ne', x: 511, y: 52, side: 'east' },
  { id: 'aether_gate_se_e', x: 511, y: 460, side: 'east' },
  { id: 'aether_gate_e_mid', x: 511, y: 256, side: 'east' },
  { id: 'aether_gate_se_s', x: 460, y: 511, side: 'south' },
] as const;

export function isInAetherZone(x: number, y: number): boolean {
  return (x >= MAINLAND_SIZE || y >= MAINLAND_SIZE) && x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

/** Distance in tiles beyond the mainland edge (1..1024). */
export function getAetherDepth(x: number, y: number): number {
  return Math.max(1, Math.max(x, y) - (MAINLAND_SIZE - 1));
}

export function getAetherBand(x: number, y: number): (typeof AETHER_BANDS)[number] {
  const d = getAetherDepth(x, y);
  return AETHER_BANDS.find((b) => d < b.maxDepth) ?? AETHER_BANDS[2];
}

/** Thug level scales smoothly with depth inside each band (1-35, 36-62, 63-127). */
export function getAetherThugLevel(x: number, y: number): number {
  const d = getAetherDepth(x, y);
  const band = getAetherBand(x, y);
  const start = band.band === 1 ? 0 : AETHER_BANDS[band.band - 2].maxDepth;
  const frac = Math.min(1, Math.max(0, (d - start) / (band.maxDepth - start)));
  return Math.round(band.minLvl + (band.maxLvl - band.minLvl) * frac);
}
export function getZoneAt(x: number, y: number): { id: string; name: string; safe: boolean; multi: boolean; levelRange: string } {
  if (isHouseInterior(x, y)) {
    return { id: 'player_house', name: 'Player House (Safe Zone)', safe: true, multi: false, levelRange: 'Safe Zone' };
  }
  if (isInAetherZone(x, y)) {
    const band = getAetherBand(x, y);
    return {
      id: band.id,
      name: `Aether Zone: ${band.name} (Lv.${band.minLvl}-${band.maxLvl})`,
      safe: false,
      multi: true,
      levelRange: `Lv.${band.minLvl}-${band.maxLvl}`,
    };
  }
  const safe = isInSafeTown(x, y);
  const reg = getRegionAt(x, y);
  const dist = Math.hypot(x - WORLD_CENTER_X, y - WORLD_CENTER_Y);
  // Multi-combat is on everywhere outside safe towns once you leave Haven's immediate meadows
  const multi = !safe && dist >= 45;
  const levelRange = safe ? reg.levelRange : lvRange(x, y, 3, 4);
  return {
    id: reg.id,
    name: `${reg.name} (${levelRange})`,
    safe,
    multi,
    levelRange,
  };
}

type Biome = 'grass' | 'forest' | 'sand' | 'volcano' | 'caldera' | 'swamp' | 'snow' | 'ruins' | 'astral';

/** Voronoi anchors: each patch of the mainland takes the nearest anchor's biome (edges are warped by noise). */
const BIOME_ANCHORS: [number, number, Biome][] = [
  [60, 440, 'grass'], [130, 430, 'grass'], [100, 380, 'forest'], [170, 400, 'forest'], [60, 370, 'forest'],
  [200, 470, 'grass'], [260, 440, 'sand'], [300, 480, 'sand'], [340, 420, 'volcano'], [400, 470, 'volcano'],
  [462, 462, 'caldera'], [440, 380, 'volcano'], [480, 310, 'swamp'], [462, 256, 'swamp'], [470, 190, 'swamp'],
  [420, 120, 'snow'], [462, 50, 'snow'], [380, 60, 'astral'], [300, 100, 'snow'], [256, 40, 'astral'],
  [180, 60, 'ruins'], [110, 60, 'ruins'], [50, 50, 'astral'], [48, 130, 'swamp'], [60, 190, 'swamp'],
  [48, 250, 'ruins'], [110, 240, 'ruins'], [150, 160, 'forest'], [200, 200, 'ruins'], [250, 262, 'snow'],
  [310, 200, 'snow'], [360, 300, 'volcano'], [300, 340, 'volcano'], [200, 320, 'forest'], [250, 370, 'sand'],
  [400, 220, 'snow'], [130, 320, 'forest'], [330, 130, 'snow'],
];

function biomeTileAt(x: number, y: number): number {
  const wx = x + (smoothNoise(x, y, 24) - 0.5) * 44;
  const wy = y + (smoothNoise(x + 91, y + 37, 24) - 0.5) * 44;
  const dHaven = Math.hypot(x - HAVEN_X, y - HAVEN_Y);
  if (dHaven < 90) {
    const grove = smoothNoise(x + 17, y + 43, 14);
    return grove > 0.67 && dHaven > 34 ? T_FOREST : T_GRASS;
  }
  let best: Biome = 'grass';
  let bestD = Infinity;
  for (const [ax, ay, b] of BIOME_ANCHORS) {
    const d = (wx - ax) * (wx - ax) + (wy - ay) * (wy - ay);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  const n = smoothNoise(x + 53, y + 19, 14);
  switch (best) {
    case 'grass': return n > 0.67 ? T_FOREST : T_GRASS;
    case 'forest': return n > 0.45 ? T_FOREST : T_GRASS;
    case 'sand': return n > 0.4 ? T_SAND : T_GRASS;
    case 'volcano': return smoothNoise(x + 19, y + 59, 10) > 0.84 && progressAt(x, y) > 0.5 ? T_LAVA : T_VOLCANO;
    case 'caldera': return smoothNoise(x + 19, y + 59, 10) > 0.72 ? T_LAVA : T_VOLCANO;
    case 'swamp': return n > 0.76 ? T_RUINS : T_SWAMP;
    case 'snow': return n > 0.7 && progressAt(x, y) > 0.7 ? T_ASTRAL : T_SNOW;
    case 'ruins': return n > 0.42 ? T_RUINS : T_FOREST;
    default: return T_ASTRAL;
  }
}

export function generateWorldMap() {
  WORLD_BUILDINGS.length = 0;

  // 1. Base Organic Biome Canvas across 512x512 (262,144 tiles = 10.24x previous 160x160!)
  for (let y = 0; y < MAINLAND_SIZE; y++) {
    for (let x = 0; x < MAINLAND_SIZE; x++) {
      if (x <= 1 || y <= 1 || x >= MAINLAND_SIZE - 2 || y >= MAINLAND_SIZE - 2) {
        setTile(x, y, T_WALL);
        continue;
      }

      setTile(x, y, biomeTileAt(x, y));
    }
  }

  // 2. Rivers & lakes (every road bridges them)
  // Midlands river running north-to-south at x ~ 300
  for (let y = 18; y < MAINLAND_SIZE - 18; y++) {
    const cx = Math.round(300 + Math.sin(y * 0.032) * 16 + Math.cos(y * 0.013) * 8);
    const halfW = y > 300 && y < 400 ? 3 : 2;
    for (let dx = -halfW; dx <= halfW; dx++) setTile(cx + dx, y, T_WATER);
    setTile(cx - halfW - 1, y, T_SAND);
    setTile(cx + halfW + 1, y, T_SAND);
  }

  // Northern river running west-to-east at y ~ 188, cutting across the left road and the middle
  for (let x = 24; x < MAINLAND_SIZE - 24; x++) {
    const cy = Math.round(188 + Math.cos(x * 0.028) * 12 + Math.sin(x * 0.011) * 8);
    for (let dy = -2; dy <= 2; dy++) setTile(x, cy + dy, T_WATER);
    setTile(x, cy - 3, T_SAND);
    setTile(x, cy + 3, T_SAND);
  }

  // Lakes and ponds scattered across every level band so fishing is available along the whole journey
  const ponds: [number, number, number, number][] = [
    [118, 446, 10, 6.5], [92, 404, 9, 6], [206, 392, 12, 8], [158, 336, 10, 7],
    [112, 214, 11, 8], [250, 150, 13, 9], [360, 340, 12, 8], [420, 206, 12, 8],
    [180, 80, 11, 7], [370, 90, 12, 8], [430, 410, 10, 7], [260, 330, 9, 6],
  ];
  for (const [px, py, rx, ry] of ponds) {
    for (let y = Math.floor(py - ry - 2); y <= Math.ceil(py + ry + 2); y++) {
      for (let x = Math.floor(px - rx - 2); x <= Math.ceil(px + rx + 2); x++) {
        const d = Math.hypot((x - px) / rx, (y - py) / ry);
        if (d <= 1.0) setTile(x, y, T_WATER);
        else if (d <= 1.24) setTile(x, y, T_SAND);
      }
    }
  }

  // Obsidian Caldera magma ring around the BR frontier (carved open on the NW approach)
  const cal = FRONTIER_CENTERS.obsidian_caldera;
  for (let y = cal.y - 26; y <= cal.y + 26; y++) {
    for (let x = cal.x - 26; x <= cal.x + 26; x++) {
      const d = Math.hypot(x - cal.x, y - cal.y);
      if (d >= 19 && d <= 23 && !(x < cal.x - 8 && y < cal.y - 8) && x < MAINLAND_SIZE - 3 && y < MAINLAND_SIZE - 3) {
        setTile(x, y, T_LAVA);
      }
    }
  }

  // 3. Roads: three branches out of Haven (left edge, bottom edge, middle diagonal),
  // linked by cross-roads and joined into a ring around the mainland.
  const road = (pts: [number, number][], hw: number) => {
    for (let i = 0; i + 1 < pts.length; i++) carveRoadSegment(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw);
  };
  const TC = TOWN_CENTERS;
  const FC = FRONTIER_CENTERS;
  // Left-edge branch: Haven -> Northwatch -> Duskwatch -> Reedhaven -> Astral Rift
  road([[TC.haven.x, TC.haven.y - 24], [TC.northwatch.x, TC.northwatch.y], [TC.duskwatch.x, TC.duskwatch.y], [TC.reedhaven.x, TC.reedhaven.y], [FC.astral_rift.x, FC.astral_rift.y]], 2);
  // Bottom-edge branch: Haven -> Eastbridge -> Emberforge -> Obsidian Caldera
  road([[TC.haven.x + 24, TC.haven.y], [TC.eastbridge.x, TC.eastbridge.y], [TC.emberforge.x, TC.emberforge.y], [FC.obsidian_caldera.x - 14, FC.obsidian_caldera.y]], 2);
  // Middle diagonal: Haven -> Westwood -> Frostveil -> Celestial Peaks
  road([[TC.haven.x, TC.haven.y - 24], [96, 412], [TC.westwood.x, TC.westwood.y], [200, 330], [TC.frostveil.x, TC.frostveil.y], [330, 180], [400, 110], [FC.celestial_peaks.x, FC.celestial_peaks.y]], 2);
  // Outer ring: top edge and right edge
  road([[FC.astral_rift.x, FC.astral_rift.y], [256, 50], [FC.celestial_peaks.x, FC.celestial_peaks.y], [FC.abyssal_fen.x, FC.abyssal_fen.y], [FC.obsidian_caldera.x, FC.obsidian_caldera.y]], 1);
  // Cross-roads between the branches
  road([[TC.northwatch.x, TC.northwatch.y], [TC.southwatch.x, TC.southwatch.y], [TC.frostveil.x, TC.frostveil.y]], 1);
  road([[TC.westwood.x, TC.westwood.y], [TC.eastbridge.x, TC.eastbridge.y]], 1);
  road([[TC.duskwatch.x, TC.duskwatch.y], [160, 200], [TC.frostveil.x, TC.frostveil.y]], 1);
  road([[TC.emberforge.x, TC.emberforge.y], [400, 330], [FC.abyssal_fen.x, FC.abyssal_fen.y]], 1);
  road([[TC.reedhaven.x, TC.reedhaven.y], [150, 90], [256, 50]], 1);
  road([[TC.frostveil.x, TC.frostveil.y], [360, 300], [400, 330]], 1);

  // 4. HAVEN CAPITAL — Grand Safe City with Wide Boulevards (authored at 232..280, stamped at Haven's new home)
  shiftX = HAVEN_SHIFT.dx;
  shiftY = HAVEN_SHIFT.dy;
  fillRect(232, 232, 280, 280, T_PLAZA);
  // Decorative perimeter stone wall with 4 grand 7-tile gates
  for (let x = 232; x <= 280; x++) {
    if (x < 253 || x > 259) {
      setTile(x, 232, T_WALL);
      setTile(x, 280, T_WALL);
    } else {
      setTile(x, 232, T_ROAD);
      setTile(x, 280, T_ROAD);
    }
  }
  for (let y = 232; y <= 280; y++) {
    if (y < 253 || y > 259) {
      setTile(232, y, T_WALL);
      setTile(280, y, T_WALL);
    } else {
      setTile(232, y, T_ROAD);
      setTile(280, y, T_ROAD);
    }
  }
  // Paved inner cardinal avenues
  fillRect(253, 233, 259, 279, T_ROAD);
  fillRect(233, 253, 279, 259, T_ROAD);
  // Central Town Square Mosaic
  fillRect(251, 250, 261, 261, T_PLAZA);
  // Side skill courtyard, reached from the square by a short paved path
  carveRoadSegment(249, 259, 249, 262, 0);
  fillRect(246, 262, 252, 262, T_ROAD);
  fillRect(246, 263, 246, 270, T_ROAD);
  fillRect(252, 263, 252, 270, T_ROAD);
  fillRect(246, 270, 252, 270, T_ROAD);
  fillRect(247, 263, 251, 269, T_GRASS);
  // Minnow pond with a small sand shore in the courtyard's northwest corner
  setTile(247, 263, T_SAND);
  setTile(248, 263, T_SAND);
  setTile(247, 264, T_WATER);
  setTile(248, 264, T_WATER);
  setTile(247, 265, T_WATER);
  setTile(248, 265, T_WATER);
  setTile(249, 264, T_SAND);
  setTile(249, 265, T_SAND);
  setTile(247, 266, T_SAND);
  setTile(248, 266, T_SAND);
  // Grassy Pet Daycare Paddock inside SE Haven Capital
  fillRect(271, 263, 278, 269, T_GRASS);

  // NW Haven Quadrant: Bank, Gambit Guildhall, Grand Smithy
  placeBuilding({
    id: 'haven_bank', name: 'Royal Bank', kind: 'open',
    x: 235, y: 235, w: 7, h: 6, doorX: 238, doorY: 240,
    floorTile: T_FLOOR_STONE, roofColor: '#1e3a8a', trimColor: '#facc15', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_gambits', name: 'Gambit Guildhall', kind: 'open',
    x: 244, y: 235, w: 7, h: 6, doorX: 247, doorY: 240,
    floorTile: T_FLOOR_STONE, roofColor: '#4338ca', trimColor: '#38bdf8', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_smithy', name: 'Grand Smithy', kind: 'open',
    x: 235, y: 244, w: 11, h: 6, doorX: 240, doorY: 249,
    floorTile: T_FLOOR_STONE, roofColor: '#7c2d12', trimColor: '#f97316', regionId: 'haven',
  });

  // NE Haven Quadrant: General Goods, Bounty Guild, Tannery & Workshop
  placeBuilding({
    id: 'haven_shop', name: 'General Store', kind: 'open',
    x: 262, y: 235, w: 7, h: 6, doorX: 265, doorY: 240,
    floorTile: T_FLOOR_WOOD, roofColor: '#991b1b', trimColor: '#fef08a', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_bounty', name: 'Bounty Guild', kind: 'open',
    x: 271, y: 235, w: 7, h: 6, doorX: 274, doorY: 240,
    floorTile: T_FLOOR_WOOD, roofColor: '#854d0e', trimColor: '#fbbf24', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_tannery', name: 'Craft & Tannery', kind: 'open',
    x: 264, y: 244, w: 12, h: 6, doorX: 269, doorY: 249,
    floorTile: T_FLOOR_WOOD, roofColor: '#78350f', trimColor: '#d97706', regionId: 'haven',
  });

  // SW Haven Quadrant: Hearth Tavern & Salon, Devotion Chapel, Closed Townhouse
  placeBuilding({
    id: 'haven_tavern', name: 'Hearth & Style', kind: 'open',
    x: 235, y: 263, w: 11, h: 6, doorX: 240, doorY: 263,
    floorTile: T_FLOOR_WOOD, roofColor: '#9a3412', trimColor: '#fde047', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_shrine_hall', name: 'Devotion Chapel', kind: 'open',
    x: 235, y: 272, w: 7, h: 6, doorX: 238, doorY: 272,
    floorTile: T_FLOOR_STONE, roofColor: '#0369a1', trimColor: '#bae6fd', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_house_sw', name: 'Residence', kind: 'closed',
    x: 245, y: 272, w: 6, h: 5,
    roofColor: '#57534e', trimColor: '#a8a29e', regionId: 'haven',
  });

  // SE Haven Quadrant: Pet Sanctuary + Closed Cottages
  placeBuilding({
    id: 'haven_pets', name: 'Pet Sanctuary', kind: 'open',
    x: 262, y: 263, w: 7, h: 6, doorX: 265, doorY: 263,
    floorTile: T_FLOOR_WOOD, roofColor: '#166534', trimColor: '#86efac', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_house_se1', name: 'Residence', kind: 'closed',
    x: 262, y: 272, w: 6, h: 5,
    roofColor: '#6b4c35', trimColor: '#d6c3a5', regionId: 'haven',
  });
  placeBuilding({
    id: 'haven_house_se2', name: 'Residence', kind: 'closed',
    x: 271, y: 272, w: 6, h: 5,
    roofColor: '#475569', trimColor: '#cbd5e1', regionId: 'haven',
  });
  for (const [x, y0, y1] of [
    [247, 241, 253], [240, 250, 253],
    [277, 241, 253], [269, 250, 253],
    [240, 259, 262], [238, 259, 271], [265, 259, 262],
  ]) {
    carveRoadSegment(x, y0, x, y1, 0);
  }
  carveRoadSegment(238, 241, 247, 241, 0);
  carveRoadSegment(265, 241, 277, 241, 0);
  carveRoadSegment(274, 241, 277, 241, 0);
  for (let x = 246; x <= 252; x++) {
    if (x !== 249 && x !== 250) setTile(x, 262, T_FENCE);
    if (x !== 248 && x !== 249) setTile(x, 270, T_FENCE);
  }
  for (let y = 263; y < 270; y++) {
    setTile(246, y, T_FENCE);
    setTile(252, y, T_FENCE);
  }
  shiftX = 0;
  shiftY = 0;

  // 5. 4 CARDINAL HAMLETS (Westwood, Eastbridge, Northwatch, Southwatch)
  const buildHamlet = (
    id: string, cx: number, cy: number, roof: string, trim: string
  ) => {
    fillRect(cx - 8, cy - 8, cx + 8, cy + 8, T_PLAZA);
    placeBuilding({
      id: `${id}_bank`, name: 'Waystation Vault', kind: 'open',
      x: cx - 7, y: cy - 7, w: 6, h: 5, doorX: cx - 4, doorY: cy - 3,
      floorTile: T_FLOOR_WOOD, roofColor: roof, trimColor: trim, regionId: id,
    });
    placeBuilding({
      id: `${id}_inn`, name: 'Traveler Hearth', kind: 'open',
      x: cx + 2, y: cy - 7, w: 6, h: 5, doorX: cx + 5, doorY: cy - 3,
      floorTile: T_FLOOR_WOOD, roofColor: '#92400e', trimColor: '#fde047', regionId: id,
    });
    placeBuilding({
      id: `${id}_cottage`, name: 'Cottage', kind: 'closed',
      x: cx - 7, y: cy + 3, w: 5, h: 4,
      roofColor: '#57534e', trimColor: '#cbd5e1', regionId: id,
    });
    carveRoadSegment(cx, cy - 8, cx, cy + 8, 0);
    carveRoadSegment(cx - 8, cy, cx + 8, cy, 0);
    carveRoadSegment(cx - 4, cy - 2, cx, cy - 2, 0);
    carveRoadSegment(cx + 5, cy - 2, cx, cy - 2, 0);
  };
  buildHamlet('westwood', TC.westwood.x, TC.westwood.y, '#3f6212', '#bef264');
  buildHamlet('eastbridge', TC.eastbridge.x, TC.eastbridge.y, '#854d0e', '#fde047');
  buildHamlet('northwatch', TC.northwatch.x, TC.northwatch.y, '#1e40af', '#93c5fd');
  buildHamlet('southwatch', TC.southwatch.x, TC.southwatch.y, '#166534', '#86efac');

  // 6. 4 MID-RING CORNER OUTPOSTS (Duskwatch NW, Frostveil NE, Reedhaven SW, Emberforge SE)
  const buildOutpost = (
    id: string, cx: number, cy: number, roof: string, trim: string, floor: number
  ) => {
    fillRect(cx - 10, cy - 10, cx + 10, cy + 10, T_PLAZA);
    // Outpost corner walls with 4 wide 5-tile gates
    for (let x = cx - 10; x <= cx + 10; x++) {
      if (Math.abs(x - cx) > 2) {
        setTile(x, cy - 10, T_WALL);
        setTile(x, cy + 10, T_WALL);
      }
    }
    for (let y = cy - 10; y <= cy + 10; y++) {
      if (Math.abs(y - cy) > 2) {
        setTile(cx - 10, y, T_WALL);
        setTile(cx + 10, y, T_WALL);
      }
    }
    // Bank + Supply Hall (NW)
    placeBuilding({
      id: `${id}_bank`, name: 'Outpost Bank', kind: 'open',
      x: cx - 9, y: cy - 9, w: 6, h: 5, doorX: cx - 6, doorY: cy - 5,
      floorTile: floor, roofColor: roof, trimColor: trim, regionId: id,
    });
    // Gambit & Bounty Post (NE)
    placeBuilding({
      id: `${id}_gambit`, name: 'Gambit & Bounty Post', kind: 'open',
      x: cx + 3, y: cy - 9, w: 6, h: 5, doorX: cx + 6, doorY: cy - 5,
      floorTile: floor, roofColor: '#4338ca', trimColor: '#38bdf8', regionId: id,
    });
    // Outpost Forge / Craft (SW)
    placeBuilding({
      id: `${id}_craft`, name: 'Outpost Workshop', kind: 'open',
      x: cx - 9, y: cy + 4, w: 6, h: 5, doorX: cx - 6, doorY: cy + 4,
      floorTile: floor, roofColor: '#7c2d12', trimColor: '#f97316', regionId: id,
    });
    // Closed Garrison Keep (SE)
    placeBuilding({
      id: `${id}_barracks`, name: 'Garrison Keep', kind: 'closed',
      x: cx + 3, y: cy + 4, w: 6, h: 5,
      roofColor: '#334155', trimColor: '#94a3b8', regionId: id,
    });
    carveRoadSegment(cx, cy - 10, cx, cy + 10, 0);
    carveRoadSegment(cx - 10, cy, cx + 10, cy, 0);
    carveRoadSegment(cx - 6, cy - 4, cx, cy - 4, 0);
    carveRoadSegment(cx + 6, cy - 4, cx, cy - 4, 0);
    carveRoadSegment(cx - 6, cy + 5, cx, cy + 5, 0);
  };
  buildOutpost('duskwatch', TC.duskwatch.x, TC.duskwatch.y, '#475569', '#cbd5e1', T_FLOOR_STONE);
  buildOutpost('frostveil', TC.frostveil.x, TC.frostveil.y, '#0284c7', '#e0f2fe', T_FLOOR_STONE);
  buildOutpost('reedhaven', TC.reedhaven.x, TC.reedhaven.y, '#15803d', '#bbf7d0', T_FLOOR_WOOD);
  buildOutpost('emberforge', TC.emberforge.x, TC.emberforge.y, '#b91c1c', '#fdba74', T_FLOOR_STONE);

  // 7. Frontier Landing Pads at the endgame corners and the far east edge
  const pads: [number, number][] = [
    [FC.astral_rift.x, FC.astral_rift.y], [FC.celestial_peaks.x, FC.celestial_peaks.y],
    [FC.obsidian_caldera.x, FC.obsidian_caldera.y], [FC.abyssal_fen.x, FC.abyssal_fen.y],
  ];
  for (const [px, py] of pads) {
    fillRect(px - 4, py - 4, px + 4, py + 4, T_PLAZA);
  }

  for (const house of HOUSES) {
    const building = WORLD_BUILDINGS.find((entry) => entry.id === house.building);
    if (building) building.name = 'Player House';
  }
  placeBuilding({
    id: 'player_house_interior', name: 'Your House', kind: 'open',
    x: HOUSE_INTERIOR.minX, y: HOUSE_INTERIOR.minY,
    w: HOUSE_INTERIOR.maxX - HOUSE_INTERIOR.minX + 1,
    h: HOUSE_INTERIOR.maxY - HOUSE_INTERIOR.minY + 1,
    floorTile: T_FLOOR_WOOD, roofColor: '#713f12', trimColor: '#fbbf24',
  });
}

export function populateWorldObjects() {
  WORLD_OBJECTS.length = 0;
  blockedObjectTileSet.clear();

  const used = new Set<number>();
  const addObj = (raw: Omit<WorldObject, 'cooldown' | 'maxCooldown' | 'depleted'> & { maxCooldown?: number }) => {
    const o = shiftX || shiftY ? { ...raw, x: raw.x + shiftX, y: raw.y + shiftY } : raw;
    const k = tileIdx(o.x, o.y);
    if (used.has(k)) return;
    if (o.type !== 'fish' && !isWalkable(o.x, o.y)) return;
    used.add(k);
    WORLD_OBJECTS.push({
      ...o,
      cooldown: 0,
      maxCooldown: o.maxCooldown ?? 10,
      depleted: false,
    });
    // Mark solid tiles in O(1) lookup set (matching previous blocking semantics)
    if (o.type !== 'fish' && o.type !== 'trap' && o.type !== 'waypoint') {
      blockedObjectTileSet.add(k);
    }
  };

  // 1. Haven Capital Stations (inside open-top buildings, cleanly accessible); authored at the old
  // coordinates and stamped at Haven's new home through the shift.
  shiftX = HAVEN_SHIFT.dx;
  shiftY = HAVEN_SHIFT.dy;
  addObj({ id: 'bank_haven', type: 'station', station: 'bank', label: 'Royal Bank Vault', x: 238, y: 237, color: '#facc15' });
  addObj({ id: 'gambit_haven', type: 'station', station: 'gambit_shop', label: 'Gambit Guildhall Shop', x: 247, y: 237, color: '#38bdf8' });
  addObj({ id: 'furnace_haven', type: 'station', station: 'furnace', label: 'Grand Smelting Furnace', x: 238, y: 246, color: '#f97316' });
  addObj({ id: 'anvil_haven', type: 'station', station: 'anvil', label: 'Master Anvil', x: 242, y: 246, color: '#94a3b8' });
  addObj({ id: 'shop_haven', type: 'station', station: 'shop', label: 'Haven General Store', x: 265, y: 237, color: '#ef4444' });
  addObj({ id: 'bounty_haven', type: 'station', station: 'bounty', label: 'Haven Inquisition Broker & Bounty Board', x: 274, y: 237, color: '#f59e0b' });
  addObj({ id: 'tanning_haven', type: 'station', station: 'tanning', label: 'Leather Tanning Rack', x: 267, y: 246, color: '#d97706' });
  addObj({ id: 'workbench_haven', type: 'station', station: 'workbench', label: 'Artisan Workbench', x: 272, y: 246, color: '#a16207' });
  addObj({ id: 'cooking_haven', type: 'station', station: 'cooking', label: 'Tavern Cooking Hearth', x: 238, y: 266, color: '#ea580c' });
  addObj({ id: 'customizer_haven', type: 'station', station: 'customizer', label: 'Makeover Salon Mirror', x: 242, y: 266, color: '#facc15' });
  addObj({ id: 'shrine_haven', type: 'shrine', label: 'Shrine of Devotion', x: 238, y: 275, color: '#38bdf8' });
  addObj({ id: 'daycare_haven', type: 'station', station: 'daycare', label: 'Pet Sanctuary Daycare', x: 265, y: 266, color: '#22c55e' });
  // Haven Central Square Landmark: Aetherglen Marketplace
  addObj({ id: 'exchange_haven', type: 'station', station: 'exchange', label: 'Aetherglen Marketplace', x: 261, y: 252, color: '#10b981' });
  // Starter Skills Courtyard: training dummy, gathering nodes, and fishing pond
  addObj({ id: 'haven_dummy', type: 'dummy', label: 'Combat Training Dummy', x: 250, y: 264, color: '#ef4444' });
  addObj({ id: 'haven_starter_copper', type: 'rock', label: 'Courtyard Bronze Vein', resId: 'copper_ore', color: '#c87d48', reqLvl: 1, xp: 18, x: 247, y: 268, maxCooldown: getResourceRespawnSeconds('rock', 'copper_ore', 1) });
  addObj({ id: 'haven_starter_bronze_2', type: 'rock', label: 'Courtyard Bronze Vein', resId: 'copper_ore', color: '#c87d48', reqLvl: 1, xp: 18, x: 251, y: 268, maxCooldown: getResourceRespawnSeconds('rock', 'copper_ore', 1) });
  addObj({ id: 'haven_starter_oak', type: 'tree', label: 'Courtyard Oak Tree', resId: 'oak_logs', color: '#65a30d', reqLvl: 1, xp: 18, x: 249, y: 268, maxCooldown: getResourceRespawnSeconds('tree', 'oak_logs', 1) });
  addObj({ id: 'haven_starter_fish', type: 'fish', label: 'Courtyard Minnow Pond', resId: 'raw_shrimp', color: '#38bdf8', reqLvl: 1, xp: 18, x: 247, y: 264, maxCooldown: getResourceRespawnSeconds('fish', 'raw_shrimp', 1) });
  shiftX = 0;
  shiftY = 0;

  // 2. 4 Cardinal Hamlets Stations
  const hamlets: [string, number, number][] = [
    ['westwood', TOWN_CENTERS.westwood.x, TOWN_CENTERS.westwood.y],
    ['eastbridge', TOWN_CENTERS.eastbridge.x, TOWN_CENTERS.eastbridge.y],
    ['northwatch', TOWN_CENTERS.northwatch.x, TOWN_CENTERS.northwatch.y],
    ['southwatch', TOWN_CENTERS.southwatch.x, TOWN_CENTERS.southwatch.y],
  ];
  for (const [hid, cx, cy] of hamlets) {
    addObj({ id: `bank_${hid}`, type: 'station', station: 'bank', label: `${hid} Vault`, x: cx - 4, y: cy - 5, color: '#facc15' });
    addObj({ id: `cook_${hid}`, type: 'station', station: 'cooking', label: `${hid} Hearth`, x: cx + 5, y: cy - 5, color: '#f97316' });
  }

  // 3. 4 Mid-Ring Outposts Stations (Bank, Gambit Clerk, Bounty, Workshop)
  const outposts: [string, number, number, string, string][] = [
    ['duskwatch', TOWN_CENTERS.duskwatch.x, TOWN_CENTERS.duskwatch.y, 'anvil', 'Duskwatch Anvil'],
    ['frostveil', TOWN_CENTERS.frostveil.x, TOWN_CENTERS.frostveil.y, 'cooking', 'Frostveil Hearth'],
    ['reedhaven', TOWN_CENTERS.reedhaven.x, TOWN_CENTERS.reedhaven.y, 'tanning', 'Reedhaven Tannery'],
    ['emberforge', TOWN_CENTERS.emberforge.x, TOWN_CENTERS.emberforge.y, 'furnace', 'Emberforge Furnace'],
  ];
  for (const [oid, cx, cy, craftStation, craftLabel] of outposts) {
    addObj({ id: `bank_${oid}`, type: 'station', station: 'bank', label: `${oid} Bank`, x: cx - 6, y: cy - 7, color: '#facc15' });
    addObj({ id: `gambit_${oid}`, type: 'station', station: 'gambit_shop', label: `${oid} Gambit Clerk`, x: cx + 5, y: cy - 7, color: '#38bdf8' });
    addObj({ id: `bounty_${oid}`, type: 'station', station: 'bounty', label: `${oid} Bounty Board`, x: cx + 7, y: cy - 7, color: '#f59e0b' });
    addObj({ id: `craft_${oid}`, type: 'station', station: craftStation, label: craftLabel, x: cx - 6, y: cy + 6, color: '#f97316' });
  }

  // 4. All 13 Waypoints
  for (const wp of WAYPOINTS_DEF) {
    addObj({ id: `wp_${wp.id}`, type: 'waypoint', wpId: wp.id, label: `Waypoint: ${wp.name}`, x: wp.x, y: wp.y, color: wp.color });
  }

  for (const house of HOUSES) {
    addObj({ id: `house_${house.id}`, type: 'station', station: 'house', label: `${house.name} Player House`, x: house.x, y: house.y, color: '#b45309' });
  }
  addObj({ id: 'house_wardrobe', type: 'station', station: 'wardrobe', label: 'Outfit Wardrobe', x: 4, y: 5, color: '#a855f7' });
  addObj({ id: 'house_bank', type: 'station', station: 'bank', label: 'House Bank', x: 7, y: 5, color: '#facc15' });
  addObj({ id: 'house_waypoint', type: 'waypoint', wpId: 'haven', label: 'House Waypoint', x: 10, y: 5, color: '#38bdf8' });
  addObj({ id: 'house_gambits', type: 'station', station: 'gambit_shop', label: 'House Gambit Shop', x: 13, y: 5, color: '#38bdf8' });
  addObj({ id: 'house_mirror', type: 'station', station: 'customizer', label: 'Salon Mirror', x: 16, y: 5, color: '#facc15' });
  addObj({ id: 'house_hearth', type: 'station', station: 'cooking', label: 'Cooking Hearth', x: 4, y: 10, color: '#ea580c' });
  addObj({ id: 'house_shrine', type: 'shrine', label: 'Shrine of Devotion', x: 16, y: 10, color: '#38bdf8' });
  addObj({ id: 'house_daycare', type: 'station', station: 'daycare', label: 'Pet Sanctuary Daycare', x: 16, y: 13, color: '#22c55e' });
  addObj({ id: 'house_exit', type: 'station', station: 'house_exit', label: 'Leave House', x: 11, y: 14, color: '#92400e' });

  // 5. Tiered Gathering Nodes across the 512x512 world
  // Helper to scatter clusters cleanly on walkable tiles outside safe towns
  let seed = 42019;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const scatterResource = (
    prefix: string,
    type: WorldObject['type'],
    label: string,
    resId: string,
    color: string,
    reqLvl: number,
    xp: number,
    cx: number,
    cy: number,
    radius: number,
    count: number,
    extra?: Partial<WorldObject>
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 18 && placed < count; tries++) {
      const a = rand() * Math.PI * 2;
      const r = 3 + rand() * radius;
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r);
      if (x < 8 || y < 8 || x >= MAINLAND_SIZE - 8 || y >= MAINLAND_SIZE - 8) continue;
      if (isInSafeTown(x, y)) continue;
      const t = getTile(x, y);
      if (type === 'fish') {
        if (t !== T_WATER) continue;
        // Must touch an unblocked walkable shore tile
        const hasShore =
          !isStationOrBlockedTile(x + 1, y) ||
          !isStationOrBlockedTile(x - 1, y) ||
          !isStationOrBlockedTile(x, y + 1) ||
          !isStationOrBlockedTile(x, y - 1);
        if (!hasShore) continue;
      } else {
        if (!isWalkable(x, y) || t === T_ROAD || t === T_BRIDGE || t === T_PLAZA) continue;
        // Keep clean spacing so nodes never wall off each other or fishing shores
        if (
          used.has(tileIdx(x + 1, y)) ||
          used.has(tileIdx(x - 1, y)) ||
          used.has(tileIdx(x, y + 1)) ||
          used.has(tileIdx(x, y - 1))
        ) {
          continue;
        }
      }
      const respawnSec =
        type === 'tree' || type === 'rock' || type === 'fish' || type === 'trap'
          ? getResourceRespawnSeconds(type, resId, reqLvl)
          : 10;
      addObj({
        id: `${prefix}_${placed}`,
        type,
        label,
        resId,
        color,
        reqLvl,
        xp,
        x,
        y,
        maxCooldown: respawnSec,
        ...extra,
      });
      placed++;
    }
  };

  // Starter timber, ores, fishing and trapping around Haven (bottom-left)
  scatterResource('oak_w', 'tree', 'Oak Tree', 'oak_logs', '#65a30d', 1, 18, 96, 440, 20, 14);
  scatterResource('oak_n', 'tree', 'Oak Tree', 'oak_logs', '#65a30d', 1, 18, 60, 392, 18, 12);
  scatterResource('willow_s', 'tree', 'Silverleaf Tree', 'willow_logs', '#4d7c0f', 10, 32, 110, 400, 18, 12);
  scatterResource('bronze_e', 'rock', 'Bronze Vein', 'copper_ore', '#c87d48', 1, 18, 100, 470, 22, 18);
  scatterResource('iron_w', 'rock', 'Iron Vein', 'iron_ore', '#78716c', 10, 32, 76, 410, 18, 12);
  scatterResource('fish_shrimp', 'fish', 'River Minnow Shoal', 'raw_shrimp', '#fb7185', 1, 18, 118, 446, 14, 8);
  scatterResource('trap_swift', 'trap', 'Scarlet Swift Track', 'feather', '#ef4444', 1, 24, 120, 425, 18, 6, { charmId: 'crimson_charm', trapReq: 'bird_snare' });

  // Everything else is placed where the local difficulty matches its level requirement
  const scatterByLevel = (
    prefix: string,
    type: WorldObject['type'],
    label: string,
    resId: string,
    color: string,
    reqLvl: number,
    xp: number,
    count: number,
    extra?: Partial<WorldObject>
  ) => {
    const clusters = 4;
    let k = 0;
    for (let tries = 0; tries < 2500 && k < clusters; tries++) {
      const cx = 12 + Math.floor(rand() * (MAINLAND_SIZE - 24));
      const cy = 12 + Math.floor(rand() * (MAINLAND_SIZE - 24));
      const L = levelAt(cx, cy);
      if (L < reqLvl - 8 || L > reqLvl + 30) continue;
      if (type === 'fish' && getTile(cx, cy) !== T_WATER) continue;
      scatterResource(`${prefix}${k}`, type, label, resId, color, reqLvl, xp, cx, cy, type === 'fish' ? 10 : 16, Math.ceil(count / clusters), extra);
      k++;
    }
  };
  scatterByLevel('fish_trout', 'fish', 'Silverfin Rapids', 'raw_trout', '#94a3b8', 15, 42, 10);
  scatterByLevel('ash', 'tree', 'Ash Tree', 'ash_logs', '#a8a29e', 20, 52, 16);
  scatterByLevel('yew', 'tree', 'Duskwood Tree', 'yew_logs', '#7c2d12', 30, 78, 14);
  scatterByLevel('coal', 'rock', 'Coal Seam', 'coal_ore', '#334155', 20, 48, 24);
  scatterByLevel('gold', 'rock', 'Gold Vein', 'gold_ore', '#eab308', 25, 62, 14);
  scatterByLevel('fish_lobster', 'fish', 'Reef Crab Shoal', 'raw_lobster', '#dc2626', 30, 74, 10);
  scatterByLevel('trap_sal', 'trap', 'Bog Salamander Burrow', 'reptile_hide', '#22c55e', 18, 52, 12, { charmId: 'emerald_charm', trapReq: 'box_trap' });
  scatterByLevel('mithril', 'rock', 'Cobaltite Vein', 'mithril_ore', '#3b82f6', 30, 78, 16);
  scatterByLevel('adamant', 'rock', 'Verdantite Vein', 'adamant_ore', '#16a34a', 40, 108, 16);
  scatterByLevel('ironwood', 'tree', 'Ironwood Tree', 'ironwood_logs', '#475569', 40, 108, 16);
  scatterByLevel('elder', 'tree', 'Elder Tree', 'elder_logs', '#a855f7', 50, 145, 14);
  scatterByLevel('runite', 'rock', 'Aetherite Vein', 'runite_ore', '#14b8a6', 50, 148, 16);
  scatterByLevel('orichalcum', 'rock', 'Orichalcum Vein', 'orichalcum_ore', '#ea580c', 60, 195, 14);
  scatterByLevel('fish_sword', 'fish', 'Azure Marlin Deep', 'raw_swordfish', '#38bdf8', 50, 130, 10);
  scatterByLevel('trap_stalker', 'trap', 'Ruin Stalker Den', 'wyrm_hide', '#3b82f6', 35, 92, 12, { charmId: 'sapphire_charm', trapReq: 'box_trap' });
  scatterByLevel('dragonstone', 'rock', 'Dragonstone Vein', 'dragonstone_ore', '#dc2626', 70, 250, 14);
  scatterByLevel('celestial', 'rock', 'Celestial Ore Vein', 'celestial_ore', '#38bdf8', 80, 320, 14);
  scatterByLevel('aetherium', 'rock', 'Aetherium Rift Vein', 'aetherium_ore', '#c084fc', 90, 410, 14);
  scatterByLevel('bloodwood', 'tree', 'Bloodwood Tree', 'bloodwood_logs', '#991b1b', 60, 190, 14);
  scatterByLevel('obsidian', 'tree', 'Obsidian Timber', 'obsidian_logs', '#334155', 70, 245, 12);
  scatterByLevel('celestial_tree', 'tree', 'Celestial Pine', 'celestial_logs', '#38bdf8', 80, 315, 12);
  scatterByLevel('aether_tree', 'tree', 'Aether Greatwood', 'aether_logs', '#e879f9', 90, 395, 12);
  scatterByLevel('fish_koi', 'fish', 'Astral Koi Vortex', 'raw_astral_koi', '#c084fc', 75, 260, 8);
  scatterByLevel('trap_hound', 'trap', 'Basalt Hound Track', 'draconic_scales', '#f97316', 55, 155, 10, { charmId: 'obsidian_charm', trapReq: 'box_trap' });
  scatterByLevel('trap_drake', 'trap', 'Crystal Drake Roost', 'drake_scales', '#14b8a6', 70, 225, 10, { charmId: 'prismatic_charm', trapReq: 'box_trap' });
  scatterByLevel('trap_treant', 'trap', 'Ancient Treant Grove', 'treant_bark', '#ca8a04', 80, 310, 10, { charmId: 'heartwood_charm', trapReq: 'box_trap' });
  scatterByLevel('trap_wyrm', 'trap', 'Astral Wyrm Nest', 'astral_wyrm_hide', '#6366f1', 90, 420, 10, { charmId: 'astral_charm', trapReq: 'box_trap' });

  // Biome landmarks: one unique, walkable-adjacent monument per biome
  const placeLandmark = (id: string, kind: string, label: string, color: string, gx: number, gy: number) => {
    for (let r = 0; r <= 10; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = gx + dx;
          const y = gy + dy;
          const t = getTile(x, y);
          if (t === T_ROAD || t === T_BRIDGE || t === T_PLAZA || t === T_WATER || t === T_LAVA) continue;
          if (isInSafeTown(x, y) || !isWalkable(x, y) || used.has(tileIdx(x, y))) continue;
          addObj({ id, type: 'landmark', resId: kind, label, x, y, color });
          return;
        }
      }
    }
  };
  placeLandmark('lm_founders_oak', 'founders_oak', "Founders' Great Oak", '#4ade80', 120, 400);
  placeLandmark('lm_elderroot', 'elderroot_arch', 'Elderroot Archway', '#65a30d', 70, 300);
  placeLandmark('lm_sun_obelisk', 'sun_obelisk', 'Sunscar Obelisk', '#facc15', 270, 450);
  placeLandmark('lm_frost_spire', 'frost_spire', 'Frostfang Spire', '#bae6fd', 310, 190);
  placeLandmark('lm_lighthouse', 'drowned_lighthouse', 'Drowned Lighthouse', '#22d3ee', 160, 490);
  placeLandmark('lm_rift_monolith', 'rift_monolith', 'Rift Monolith', '#c084fc', 70, 80);
  placeLandmark('lm_sky_beacon', 'sky_beacon', 'Skyfall Beacon', '#60a5fa', 430, 90);
  placeLandmark('lm_sunken_idol', 'sunken_idol', 'Sunken Idol', '#14b8a6', 470, 230);
  placeLandmark('lm_magma_colossus', 'magma_colossus', 'Magma Colossus', '#f97316', 420, 440);
  placeLandmark('lm_gloam_spire', 'gloam_spire', 'Gloamwatch Spire', '#a78bfa', 680, 680);
  placeLandmark('lm_hollow_throne', 'hollow_throne', 'Hollow Throne', '#8b5cf6', 1021, 1021);
  placeLandmark('lm_black_maw', 'black_maw', 'The Black Maw', '#7e22ce', 1361, 1361);
  for (const g of AETHER_GATES) {
    const gx = g.side === 'east' ? MAINLAND_SIZE + 2 : g.x + 6;
    const gy = g.side === 'east' ? g.y : MAINLAND_SIZE + 2;
    placeLandmark(g.id, 'aether_gate', 'Aether Gate (Danger: Lv.1-127 thugs beyond)', '#a855f7', gx, gy - (g.side === 'east' ? 6 : 0));
  }
}

export function populateWorldEnemies() {
  WORLD_ENEMIES.length = 0;
  BOSS_SANCTUARIES.length = 0;

  let uidSeq = 1;
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const spawnedCoords: { x: number; y: number }[] = [];

  const spawnAt = (typeId: string, x: number, y: number, minSpacing = 4.0): boolean => {
    const def = MONSTERS_DEF[typeId];
    if (!def) return false;
    if (x < 8 || y < 8 || x >= MAINLAND_SIZE - 8 || y >= MAINLAND_SIZE - 8) return false;
    if (!isWalkable(x, y) || isStationOrBlockedTile(x, y) || isInSafeTown(x, y)) return false;
    const t = getTile(x, y);
    if (t === T_ROAD || t === T_BRIDGE || t === T_PLAZA || t === T_FLOOR_WOOD || t === T_FLOOR_STONE) return false;

    const isBossUnit = Boolean(def.isBoss || def.isMiniBoss);

    // Never spawn mobs far above the local difficulty (keeps Haven's surroundings safe)
    if (!isBossUnit && def.level > levelAt(x, y) + 4) return false;

    // Boss Sanctuary Isolation: NEVER spawn non-boss trash mobs within 20+ tiles of ANY boss or mini-boss!
    if (!isBossUnit) {
      for (const s of BOSS_SANCTUARIES) {
        if (Math.hypot(x - s.x, y - s.y) < s.radius) return false;
      }
    }

    for (const p of spawnedCoords) {
      if (Math.hypot(p.x - x, p.y - y) < minSpacing) return false;
    }

    spawnedCoords.push({ x, y });
    WORLD_ENEMIES.push({
      uid: `mob_${uidSeq++}_${typeId}`,
      typeId,
      name: def.name,
      x,
      y,
      visX: x,
      visY: y,
      homeX: x,
      homeY: y,
      hp: def.hp,
      maxHp: def.hp,
      alive: true,
      koTimer: 0,
      respawnTimer: 0,
      attackCooldown: 0,
      targetUid: null,
      hitFlash: 0,
      atkAnim: 0,
      animSeed: (uidSeq * 1.37) % 10,
      bossAttacks: 0,
      bossStyle: def.style,
      summonedImps: false,
      hazardPhase66: false,
      hazardPhase33: false,
      lastCombatTick: 0,
      armorBreakTicks: 0,
      stolen: false,
    });
    return true;
  };

  /** Spawns an isolated Boss or Mini-Boss first and registers a 20+ tile trash-free Boss Sanctuary around it */
  const spawnBossSanctuary = (typeId: string, cx: number, cy: number, radius: number) => {
    const def = MONSTERS_DEF[typeId];
    if (!def) return;
    let placedX = -1;
    let placedY = -1;
    if (spawnAt(typeId, cx, cy, 4.0)) {
      placedX = cx;
      placedY = cy;
    } else {
      outer: for (let r = 1; r <= 12; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            if (spawnAt(typeId, cx + dx, cy + dy, 4.0)) {
              placedX = cx + dx;
              placedY = cy + dy;
              break outer;
            }
          }
        }
      }
    }
    if (placedX >= 0 && placedY >= 0) {
      BOSS_SANCTUARIES.push({
        id: `sanctuary_${typeId}_${placedX}_${placedY}`,
        name: `${def.name}'s Sanctum`,
        bossTypeId: typeId,
        x: placedX,
        y: placedY,
        radius,
        isMajorBoss: Boolean(def.isBoss),
      });
    }
  };

  const spawnCluster = (typeId: string, cx: number, cy: number, radius: number, count: number, minSpacing = 4.5) => {
    let placed = 0;
    for (let tries = 0; tries < count * 30 && placed < count; tries++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r);
      if (spawnAt(typeId, x, y, minSpacing)) placed++;
    }
  };

  // =========================================================================
  // Boss sanctuaries are spawned first so procedural trash keeps clear of them
  spawnBossSanctuary('ruin_warlord', 96, 350, 21);
  spawnBossSanctuary('frostfang_yeti', 190, 270, 21);
  spawnBossSanctuary('bog_matriarch', 88, 232, 21);
  spawnBossSanctuary('ashhound_alpha', 350, 420, 21);
  spawnBossSanctuary('celestial_sentinel', 476, 36, 24);
  spawnBossSanctuary('crimson_sovereign', 472, 472, 24);
  spawnBossSanctuary('astral_rift_guardian', 34, 34, 24);

  // Procedural level-banded spawning: jittered grid cells, mob chosen by local difficulty and biome
  const CELL = 30;
  const biomeOk = (id: string, x: number, y: number): boolean => {
    const t = getTile(x, y);
    const snowy = t === T_SNOW || t === T_ASTRAL;
    const hot = t === T_VOLCANO || t === T_LAVA;
    switch (id) {
      case 'frost_stalker': case 'glacier_golem': return snowy;
      case 'magma_sentinel': case 'volcanic_drake': case 'obsidian_titan': case 'cinder_imp': return hot;
      case 'bog_witch': case 'mire_croc': case 'dread_hydra': return t === T_SWAMP;
      case 'void_stalker': case 'astral_behemoth': case 'storm_wyvern': return snowy;
      default: return true;
    }
  };
  const trashIds = Object.keys(MONSTERS_DEF).filter(id => {
    const d = MONSTERS_DEF[id];
    return !d.isBoss && !d.isMiniBoss && !id.startsWith('aether_thug') && !id.startsWith('infected_');
  });
  for (let cy = 0; cy < MAINLAND_SIZE; cy += CELL) {
    for (let cx = 0; cx < MAINLAND_SIZE; cx += CELL) {
      const px = Math.round(cx + CELL * (0.2 + rand() * 0.6));
      const py = Math.round(cy + CELL * (0.2 + rand() * 0.6));
      const L = levelAt(px, py);
      const radius = 8 + rand() * 4;
      const groups = 2;
      for (let g = 0; g < groups; g++) {
        const gx = Math.round(px + (rand() - 0.5) * CELL * 0.8);
        const gy = Math.round(py + (rand() - 0.5) * CELL * 0.8);
        const cand = trashIds.filter(id => {
          const lv = MONSTERS_DEF[id].level;
          return lv <= L + 4 && lv >= L - 26 && biomeOk(id, gx, gy);
        });
        if (cand.length === 0) continue;
        const weights = cand.map(id => 1 / (1 + Math.abs(MONSTERS_DEF[id].level - L)));
        let roll = rand() * weights.reduce((a, b) => a + b, 0);
        let pick = cand[0];
        for (let i = 0; i < cand.length; i++) {
          roll -= weights[i];
          if (roll <= 0) { pick = cand[i]; break; }
        }
        spawnCluster(pick, gx, gy, radius, 5 + Math.floor(rand() * 3), 4.5 + L / 40);
      }
    }
  }
  for (const id of ['infected_cow', 'infected_goblin', 'infected_crab']) {
    spawnCluster(id, 90, 435, 18, 6, 3.5);
  }
}

export function findPath(sx: number, sy: number, gx: number, gy: number, maxNodes = 4200): { x: number; y: number }[] {
  if (sx === gx && sy === gy) return [];
  if (!isWalkable(gx, gy) || isStationOrBlockedTile(gx, gy)) {
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    let best: { x: number; y: number; d: number } | null = null;
    for (const [dx, dy] of dirs) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (isWalkable(nx, ny) && !isStationOrBlockedTile(nx, ny)) {
        const d = Math.hypot(nx - sx, ny - sy);
        if (!best || d < best.d) best = { x: nx, y: ny, d };
      }
    }
    if (!best) return [];
    gx = best.x;
    gy = best.y;
  }

  const startKey = tileIdx(sx, sy);
  const goalKey = tileIdx(gx, gy);
  const gScore = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  const closed = new Uint8Array(MAP_W * MAP_H);

  // Binary min-heap for fast A* across 512x512 map
  const heapKeys: number[] = [startKey];
  const heapF: number[] = [Math.abs(gx - sx) + Math.abs(gy - sy)];

  const heapPush = (k: number, f: number) => {
    let i = heapKeys.length;
    heapKeys.push(k);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapKeys[i] = heapKeys[p];
      heapF[i] = heapF[p];
      i = p;
    }
    heapKeys[i] = k;
    heapF[i] = f;
  };

  const heapPop = (): number => {
    const top = heapKeys[0];
    const lastK = heapKeys.pop()!;
    const lastF = heapF.pop()!;
    if (heapKeys.length > 0) {
      let i = 0;
      const n = heapKeys.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let sm = i;
        if (l < n && heapF[l] < lastF) sm = l;
        if (r < n && heapF[r] < (sm === i ? lastF : heapF[sm])) sm = r;
        if (sm === i) break;
        heapKeys[i] = heapKeys[sm];
        heapF[i] = heapF[sm];
        i = sm;
      }
      heapKeys[i] = lastK;
      heapF[i] = lastF;
    }
    return top;
  };

  gScore.set(startKey, 0);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let iterations = 0;

  while (heapKeys.length > 0 && iterations++ < maxNodes) {
    const cur = heapPop();
    if (closed[cur]) continue;
    closed[cur] = 1;

    if (cur === goalKey) {
      const path: { x: number; y: number }[] = [];
      let c = cur;
      while (c !== startKey) {
        path.push({ x: c % MAP_W, y: Math.floor(c / MAP_W) });
        const prev = cameFrom.get(c);
        if (prev === undefined) break;
        c = prev;
      }
      path.reverse();
      return path;
    }

    const cx = cur % MAP_W;
    const cy = Math.floor(cur / MAP_W);
    const curG = gScore.get(cur) ?? 0;

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const nk = tileIdx(nx, ny);
      if (closed[nk]) continue;
      if (!isWalkable(nx, ny)) continue;
      if (nk !== goalKey && isStationOrBlockedTile(nx, ny)) continue;
      const ng = curG + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || ng < prevG) {
        cameFrom.set(nk, cur);
        gScore.set(nk, ng);
        heapPush(nk, ng + Math.abs(gx - nx) + Math.abs(gy - ny));
      }
    }
  }
  return [];
}

function generateAetherZone() {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (!(x >= MAINLAND_SIZE || y >= MAINLAND_SIZE)) continue;
      if (x >= MAP_W - 2 || y >= MAP_H - 2) {
        setTile(x, y, T_WALL);
        continue;
      }
      const band = getAetherBand(x, y).band;
      const n = smoothNoise(x + 311, y + 97, 12);
      const n2 = smoothNoise(x + 53, y + 211, 5);
      let t = band === 1 ? T_AETHER_OUTER : band === 2 ? T_AETHER_MID : T_AETHER_DEEP;
      if (band === 1 && n > 0.72) t = T_RUINS;
      else if (band === 2 && n > 0.74) t = T_ASTRAL;
      else if (band === 3 && n > 0.76) t = T_ASTRAL;
      if (band >= 2 && n2 > 0.9) t = T_WALL;
      setTile(x, y, t);
    }
  }
  // Seal the mainland border except for the Aether Gates
  for (const g of AETHER_GATES) {
    for (let k = -4; k <= 4; k++) {
      for (let d = 0; d < 3; d++) {
        if (g.side === 'east') setTile(MAINLAND_SIZE - 1 - d, g.y + k, T_ROAD);
        else setTile(g.x + k, MAINLAND_SIZE - 1 - d, T_ROAD);
      }
    }
  }
  // Keep the first strip beyond each gate clear of wall pillars
  for (const g of AETHER_GATES) {
    for (let k = -4; k <= 4; k++) {
      for (let d = 0; d < 6; d++) {
        if (g.side === 'east') setTile(MAINLAND_SIZE + d, g.y + k, T_AETHER_OUTER);
        else setTile(g.x + k, MAINLAND_SIZE + d, T_AETHER_OUTER);
      }
    }
  }
}

export function buildWorldMap() {
  generateWorldMap();
  generateAetherZone();
}
let dynamicEnemySeq = 1;
export function createEnemyInstance(typeId: string, x: number, y: number): EnemyEntity {
  const def = MONSTERS_DEF[typeId] || MONSTERS_DEF.pasture_cow;
  return {
    uid: `dyn_${dynamicEnemySeq++}_${typeId}`,
    typeId: def.id,
    name: def.name,
    x,
    y,
    visX: x,
    visY: y,
    homeX: x,
    homeY: y,
    hp: def.hp,
    maxHp: def.hp,
    alive: true,
    koTimer: 0,
    respawnTimer: 0,
    attackCooldown: 0,
    targetUid: null,
    hitFlash: 0,
    atkAnim: 0,
    animSeed: (dynamicEnemySeq * 1.37) % 10,
    bossAttacks: 0,
    bossStyle: def.style,
    summonedImps: false,
    hazardPhase66: false,
    hazardPhase33: false,
    lastCombatTick: 0,
    armorBreakTicks: 0,
    stolen: false,
  };
}

export function createInitialEnemies(): EnemyEntity[] {
  populateWorldEnemies();
  return WORLD_ENEMIES.map((e) => ({ ...e }));
}

function findNearestOpenGuardTile(x: number, y: number): { x: number; y: number } {
  if (isWalkable(x, y) && !isStationOrBlockedTile(x, y)) return { x, y };
  for (let r = 1; r <= 4; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (isWalkable(nx, ny) && !isStationOrBlockedTile(nx, ny)) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x, y };
}

/**
 * Stations Lv.10+ Immortal Area Guards outside every City, Hamlet, and Outpost perimeter.
 * Guards intercept and slay any mob attempting to enter or menace the settlement gates
 * and cannot be slayed by mobs.
 */
export function createCityGuards(): CityGuardEntity[] {
  const specs: {
    name: string;
    regionId: string;
    level: number;
    maxHit: number;
    armorColor: string;
    plumeColor: string;
    posts: [number, number][];
  }[] = [
    {
      name: 'Haven Gate Guard',
      regionId: 'haven',
      level: 15,
      maxHit: 22,
      armorColor: '#94a3b8',
      plumeColor: '#38bdf8',
      posts: [
        [253, 229], [259, 229], // North Gate
        [253, 283], [259, 283], // South Gate
        [229, 253], [229, 259], // West Gate
        [283, 253], [283, 259], // East Gate
      ],
    },
    {
      name: 'Westwood Sentinel',
      regionId: 'westwood',
      level: 18,
      maxHit: 26,
      armorColor: '#64748b',
      plumeColor: '#84cc16',
      posts: [[130, 254], [150, 258]],
    },
    {
      name: 'Eastbridge Warden',
      regionId: 'eastbridge',
      level: 18,
      maxHit: 26,
      armorColor: '#78716c',
      plumeColor: '#facc15',
      posts: [[362, 254], [382, 258]],
    },
    {
      name: 'Northwatch Guard',
      regionId: 'northwatch',
      level: 20,
      maxHit: 28,
      armorColor: '#64748b',
      plumeColor: '#60a5fa',
      posts: [[254, 130], [258, 150]],
    },
    {
      name: 'Southwatch Guard',
      regionId: 'southwatch',
      level: 20,
      maxHit: 28,
      armorColor: '#64748b',
      plumeColor: '#4ade80',
      posts: [[254, 362], [258, 382]],
    },
    {
      name: 'Duskwatch Vanguard',
      regionId: 'duskwatch',
      level: 28,
      maxHit: 36,
      armorColor: '#475569',
      plumeColor: '#c084fc',
      posts: [[140, 129], [144, 155], [129, 140], [155, 144]],
    },
    {
      name: 'Frostveil Paladin',
      regionId: 'frostveil',
      level: 40,
      maxHit: 48,
      armorColor: '#cbd5e1',
      plumeColor: '#38bdf8',
      posts: [[368, 129], [372, 155], [357, 140], [383, 144]],
    },
    {
      name: 'Reedhaven Marshal',
      regionId: 'reedhaven',
      level: 48,
      maxHit: 56,
      armorColor: '#4d7c0f',
      plumeColor: '#bef264',
      posts: [[140, 357], [144, 383], [129, 368], [155, 372]],
    },
    {
      name: 'Emberforge Bastion Guard',
      regionId: 'emberforge',
      level: 60,
      maxHit: 72,
      armorColor: '#450a0a',
      plumeColor: '#fb923c',
      posts: [[368, 357], [372, 383], [357, 368], [383, 372]],
    },
  ];

  const guards: CityGuardEntity[] = [];
  let seq = 1;
  for (const spec of specs) {
    const delta = townDelta(spec.regionId as TownId);
    for (const [px, py] of spec.posts) {
      const pos = findNearestOpenGuardTile(px + delta.dx, py + delta.dy);
      const maxHp = 400 + spec.level * 25;
      guards.push({
        uid: `guard_${seq}_${spec.regionId}`,
        name: spec.name,
        regionId: spec.regionId,
        level: spec.level,
        x: pos.x,
        y: pos.y,
        visX: pos.x,
        visY: pos.y,
        homeX: pos.x,
        homeY: pos.y,
        hp: maxHp,
        maxHp,
        maxHit: spec.maxHit,
        aggroRange: 10,
        leashRange: 14,
        attackCooldown: 0,
        targetEnemyUid: null,
        atkAnim: 0,
        animSeed: (seq * 1.19) % 10,
        armorColor: spec.armorColor,
        plumeColor: spec.plumeColor,
      });
      seq++;
    }
  }
  return guards;
}

/**
 * Populates Haven Capital, all 4 Cardinal Hamlets, and all 4 Corner Outposts with lively,
 * walking, talking multi-race NPCs to make settlements feel alive.
 */
export function createTownNpcs(): TownNpcEntity[] {
  const specs: {
    name: string;
    role: string;
    regionId: string;
    x: number;
    y: number;
    patrolRadius: number;
    interactive?: boolean;
    appearance: Partial<CharacterAppearance>;
    equipment?: Partial<EquipmentMap>;
    dialogue: string[];
    barks: string[];
    stationAction?: string;
    stationActions?: { id: string; label: string }[];
    blessingDesc?: string;
  }[] = [
    // === HAVEN CAPITAL — INTERACTIVE KEY NPCs (verified routes & valid gear IDs) ===
    {
      name: 'Aldric the Town Crier',
      role: 'Haven Herald',
      regionId: 'haven',
      interactive: true,
      x: 253,
      y: 251,
      patrolRadius: 3,
      appearance: { race: 'human', bodyType: 'male', hairStyle: 'short', hairColor: '#e2e8f0', facialHair: 'handlebar', outfitColor: '#b91c1c', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak' },
      dialogue: [
        'Hear ye, traveler! Haven Capital is guarded at all four gates by our sworn Halberdiers.',
        'Venture beyond Lv. 10 into the four corner outposts—Duskwatch, Frostveil, Reedhaven, and Emberforge—when your gear is forged and ready!',
        'Remember: fighting beasts 10 or more levels beneath you yields diminished training experience. Seek worthy foes!',
      ],
      barks: [
        'Hear ye! Fresh bounties posted in the plaza!',
        'Gate guards hold the perimeter—rest easy in Haven!',
        'Visit the Makeover Mirror to change race or style!',
      ],
      stationActions: [
        { id: 'bounty', label: 'Check Bounty Board' },
        { id: 'waypoint', label: 'Astral Waypoint Network' },
      ],
    },
    {
      name: 'Broker Aurelius',
      role: 'Marketplace Clerk',
      regionId: 'haven',
      interactive: true,
      x: 260,
      y: 254,
      patrolRadius: 2,
      appearance: { race: 'human', bodyType: 'male', skin: '#f4c7a1', hairStyle: 'wavy', hairColor: '#5c3a21', facialHair: 'pencil', outfitColor: '#0f766e', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak', amulet: 'emerald_amulet' },
      dialogue: [
        `Welcome to the Aetherglen Marketplace! At Combat Lv.${MARKET_UNLOCK_LEVEL}, you can post Buy or Sell orders for ores, food, gear, or rare Cosmetic Tokens.`,
        'Watch the 24h price sparklines closely—prices shift dynamically across the realm as caravans arrive!',
      ],
      barks: [
        'Marketplace is open! Trade ores, food & rare tokens!',
        'Post a Buy Order and let the market fill it!',
        'Fresh price trends posted on the Marketplace board!',
      ],
      stationActions: [
        { id: 'exchange', label: 'Open Marketplace' },
        { id: 'bank', label: 'Open Royal Bank Vault' },
      ],
    },
    {
      name: 'Brogda Stonehammer',
      role: 'Master Dwarven Smith',
      regionId: 'haven',
      interactive: true,
      x: 244,
      y: 249,
      patrolRadius: 2,
      appearance: { race: 'dwarf', bodyType: 'male', skin: '#d9a473', noseStyle: 'broad', hairStyle: 'braids', hairColor: '#b45309', facialHair: 'fullbeard', chestScale: 1.35, outfitColor: '#78350f', outfitStyle: 'adventurer' },
      equipment: { chest: 'iron_platebody', boots: 'leather_boots', gloves: 'leather_vambs' },
      dialogue: [
        'Finest steel in Aetherglen comes off my forge! Remember—your combat damage and defense come straight from the metal on your back.',
        'Smelt your raw ore into bars at the Furnace first, then hammer plate armor and blades on the Anvil!',
        'Stoneborn Dwarves gain +14 natural armor and a +15% Mining & Smithing bonus.',
      ],
      barks: [
        'Clang! Clang! Steel beats bronze every day!',
        'Smelt your ore before you head north!',
        'Good armor keeps healers sane!',
      ],
      stationActions: [
        { id: 'furnace', label: 'Smelt at Furnace' },
        { id: 'anvil', label: 'Smith at Anvil' },
      ],
    },
    {
      name: 'Seraphina Moonpetal',
      role: 'Sylvan Stylist',
      regionId: 'haven',
      interactive: true,
      x: 245,
      y: 266,
      patrolRadius: 2,
      appearance: { race: 'elf', bodyType: 'female', skin: '#fde2c8', earStyle: 'high_elf', noseStyle: 'upturned', lipStyle: 'full', lipColor: '#e288a4', eyeColor: '#10b981', hairStyle: 'wavy', hairColor: '#a855f7', chestScale: 1.25, hipScale: 1.2, outfitColor: '#7e22ce', outfitStyle: 'noble' },
      equipment: { helm: 'mystic_hat', cloak: 'traveler_cloak' },
      dialogue: [
        'Welcome to the Makeover Salon! Here you can reshape your face—lips, nose, elf or human ears—or embrace a new lineage altogether.',
        'Notice how my locks flow right beneath my mystic hat? No adventurer should ever look bald under fine headwear!',
      ],
      barks: [
        'New looks, new lineage—step up to the Mirror!',
        'Vampire fangs or high-elf ears? Your choice!',
        'Looking dashing today, adventurer!',
      ],
      stationActions: [{ id: 'customizer', label: 'Use Makeover Mirror' }],
    },
    {
      name: 'Lady Carmilla',
      role: 'Nocturne Archivist',
      regionId: 'haven',
      interactive: true,
      x: 265,
      y: 246,
      patrolRadius: 3,
      appearance: { race: 'vampire', bodyType: 'female', skin: '#e7e5f2', earStyle: 'vampire', noseStyle: 'aquiline', lipStyle: 'fanged', lipColor: '#9f1239', eyeColor: '#dc2626', hairStyle: 'long', hairColor: '#130d1d', chestScale: 1.3, hipScale: 1.25, outfitColor: '#be185d', outfitStyle: 'mystic' },
      equipment: { chest: 'linen_robe', mainhand: 'apprentice_staff', helm: 'satin_hat' },
      dialogue: [
        'Do not fret over my fangs, mortal. The Nocturne bloodline drinks only from monsters on the battlefield—10% lifesteal on every strike.',
        'At Crafting Lv. 35 you may fashion Teleport Crystals on the Workbench to fold space between realms.',
      ],
      barks: [
        'Nocturne blood drains life from every foe...',
        'Study the Gambit scrolls inside the Guildhall.',
        'The Astral Rift whispers from the far northwest.',
      ],
      stationActions: [
        { id: 'gambit_shop', label: 'Browse Gambit Shop' },
        { id: 'workbench', label: 'Use Crafting Workbench' },
      ],
    },
    {
      name: 'Krag Ironhide',
      role: 'Orcish Caravan Broker',
      regionId: 'haven',
      interactive: true,
      x: 268,
      y: 256,
      patrolRadius: 3,
      appearance: { race: 'orc', bodyType: 'male', skin: '#6c9a5f', earStyle: 'orc', noseStyle: 'broad', lipStyle: 'smirk', lipColor: '#56754b', eyeColor: '#f59e0b', hairStyle: 'spiky', hairColor: '#130d1d', chestScale: 1.4, outfitColor: '#b45309', outfitStyle: 'ranger' },
      equipment: { chest: 'leather_body', boots: 'leather_boots' },
      dialogue: [
        'Hah! Need supplies or looking to pawn monster hides? The General Store stays stocked dawn to dusk.',
        'Bring raw pelts to the Tanning Rack to craft fine Ranger armor, or buy tools and rations straight from my stall!',
      ],
      barks: [
        'Best prices east of Westwood!',
        'Sell your spare hides, buy better potions!',
        'Caravans run safe thanks to the gate guards!',
      ],
      stationActions: [
        { id: 'shop', label: 'Open Supply Shop' },
        { id: 'tanning', label: 'Use Tanning Rack' },
      ],
    },
    {
      name: 'Lirael the Wandering Bard',
      role: 'Plaza Minstrel',
      regionId: 'haven',
      interactive: true,
      x: 258,
      y: 261,
      patrolRadius: 4,
      appearance: { race: 'elf', bodyType: 'female', skin: '#f4c7a1', earStyle: 'elf', noseStyle: 'button', lipStyle: 'natural', lipColor: '#e0867e', eyeColor: '#38bdf8', hairStyle: 'braids', hairColor: '#eab308', outfitColor: '#0f766e', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak' },
      dialogue: [
        '♪ Raise a song for the squad of four, through mire and frost and caldera roar! ♪',
        'Take my ballad\'s blessing—your spirit and stride are refreshed!',
      ],
      barks: [
        '♪ Of dragons gold and blades of steel... ♪',
        'A fine day for a ballad in Haven Square!',
        'Speak to me for a traveler\'s melody!',
      ],
      blessingDesc: 'Restores Health, Spirit, Run Energy & Squad with a Bardic Melody!',
    },
    {
      name: 'Ignis Scaleweaver',
      role: 'Drakari Relic Keeper',
      regionId: 'haven',
      interactive: true,
      x: 255,
      y: 265,
      patrolRadius: 2,
      appearance: { race: 'dragonkin', bodyType: 'male', skin: '#c86058', earStyle: 'vampire', noseStyle: 'aquiline', lipStyle: 'smirk', lipColor: '#7f1d1d', eyeColor: '#facc15', hairStyle: 'long', hairColor: '#130d1d', outfitColor: '#b91c1c', outfitStyle: 'mystic' },
      equipment: { cloak: 'traveler_cloak', mainhand: 'fire_staff' },
      dialogue: [
        'Our Drakari ancestors walked the Obsidian Caldera before Haven\'s walls were laid. Treasure clings to our claws (+10% Rare Drop Luck).',
        'Store your rare boss cores safely in the Royal Bank—death on the frontier is unforgiving.',
      ],
      barks: [
        'Dragonblood draws rare treasure...',
        'Keep your valuables locked in the Bank.',
        'The Crimson Sovereign still slumbers southeast.',
      ],
      stationActions: [{ id: 'bank', label: 'Open Royal Bank Vault' }],
    },
    {
      name: 'Pippin Meadowbrook',
      role: 'Pet Sanctuary Caretaker',
      regionId: 'haven',
      interactive: true,
      x: 263,
      y: 268,
      patrolRadius: 2,
      appearance: { race: 'human', bodyType: 'female', skin: '#fde2c8', earStyle: 'human', noseStyle: 'button', lipStyle: 'natural', lipColor: '#e0867e', eyeColor: '#854d0e', hairStyle: 'ponytail', hairColor: '#a16207', outfitColor: '#15803d', outfitStyle: 'ranger' },
      dialogue: [
        'Look at the little familiars romping in the daycare pen! Don\'t forget to raise their star rank for stronger combat perks.',
        'Trees, ore veins, and fishing pools yield multiple harvests per node—gathering gets faster as your skill grows!',
      ],
      barks: [
        'Who\'s a good little Scarlet Swift?',
        'Check your Pet Sanctuary pen anytime!',
        'Familiars level up right beside you!',
      ],
      stationActions: [{ id: 'daycare', label: 'Open Pet Daycare Pen' }],
    },
    {
      name: 'Brother Caelum',
      role: 'Haven Shrine Keeper',
      regionId: 'haven',
      interactive: true,
      x: 247,
      y: 257,
      patrolRadius: 2,
      appearance: { race: 'human', bodyType: 'male', skin: '#855336', hairStyle: 'short', hairColor: '#130d1d', outfitColor: '#e2e8f0', outfitStyle: 'mystic' },
      equipment: { mainhand: 'apprentice_staff', chest: 'linen_robe' },
      dialogue: [
        'May the Aether watch over your squad. Kneel at any Shrine—or speak with me—whenever your Spirit runs dry.',
      ],
      barks: ['Blessings of the Aether upon you.', 'Devotion wards cut boss damage dramatically!'],
      blessingDesc: 'Shrine Keeper\'s prayer restores full Health, Spirit & Squad!',
    },
    // === 4 CARDINAL HAMLETS (Interactive Guides & Services) ===
    {
      name: 'Garrin Oakbow',
      role: 'Westwood Woodsman',
      regionId: 'westwood',
      interactive: true,
      x: 141,
      y: 254,
      patrolRadius: 3,
      appearance: { race: 'elf', bodyType: 'male', skin: '#f4c7a1', earStyle: 'elf', hairStyle: 'long', hairColor: '#5c3a21', outfitColor: '#15803d', outfitStyle: 'ranger' },
      equipment: { mainhand: 'oak_shortbow', chest: 'leather_body', helm: 'leather_cowl' },
      dialogue: [
        'Westwood timber burns hot and carves clean. Watch the wolf packs prowling south of the road!',
        'Use my workbench to fletch arrows and bows, or rest by the campfire to restore your squad.',
      ],
      barks: ['Fresh oak logs stacked by the mill!', 'Keep an eye on the western wolf packs!'],
      stationActions: [
        { id: 'workbench', label: 'Carve at Workbench' },
        { id: 'tanning', label: 'Use Tanning Rack' },
      ],
      blessingDesc: 'Westwood campfire warmth restores Health, Spirit & Run Energy!',
    },
    {
      name: 'Mirabel Coinpurse',
      role: 'Eastbridge Factor',
      regionId: 'eastbridge',
      interactive: true,
      x: 371,
      y: 254,
      patrolRadius: 3,
      appearance: { race: 'human', bodyType: 'female', skin: '#b67d52', lipStyle: 'full', lipColor: '#a63458', hairStyle: 'braids', hairColor: '#130d1d', outfitColor: '#b45309', outfitStyle: 'noble' },
      dialogue: [
        'Eastbridge is the gateway to Frostveil and Emberforge! Stock up on food and tune your gambits before crossing.',
      ],
      barks: ['Eastbridge Market—finest wares on the highway!', 'Frostveil lies northeast, Emberforge southeast!'],
      stationActions: [
        { id: 'shop', label: 'Open Supply Shop' },
        { id: 'bank', label: 'Open Royal Bank Vault' },
      ],
    },
    {
      name: 'Thorin Frostbeard',
      role: 'Northwatch Prospector',
      regionId: 'northwatch',
      interactive: true,
      x: 255,
      y: 142,
      patrolRadius: 3,
      appearance: { race: 'dwarf', bodyType: 'male', skin: '#f4c7a1', noseStyle: 'broad', hairStyle: 'short', hairColor: '#e2e8f0', facialHair: 'fullbeard', outfitColor: '#334155', outfitStyle: 'adventurer' },
      equipment: { chest: 'steel_platebody', boots: 'leather_boots' },
      dialogue: [
        'Rich iron and coal veins line this northern pass. Keep moving or the chill bites deep!',
      ],
      barks: ['Iron veins just off the north road!', 'The snowfields begin beyond the pass!'],
      stationActions: [{ id: 'furnace', label: 'Smelt at Furnace' }],
      blessingDesc: 'Dwarven spiced cider restores Health, Spirit & Squad!',
    },
    {
      name: 'Vessa Reedrunner',
      role: 'Southwatch Angler',
      regionId: 'southwatch',
      interactive: true,
      x: 255,
      y: 370,
      patrolRadius: 3,
      appearance: { race: 'orc', bodyType: 'female', skin: '#6c9a5f', earStyle: 'orc', lipStyle: 'smirk', lipColor: '#56754b', hairStyle: 'ponytail', hairColor: '#130d1d', outfitColor: '#0f766e', outfitStyle: 'ranger' },
      dialogue: [
        'Trout and bass bite thick along the southern causeway. Cook \'em up before heading into the swamps!',
      ],
      barks: ['Big catch on the line today!', 'Cooked fish saves lives in the mire!'],
      stationActions: [{ id: 'cooking', label: 'Use Cooking Range' }],
      blessingDesc: 'Fresh camp stew restores Health, Spirit & Run Energy!',
    },
    // === 4 CORNER OUTPOSTS (Interactive Tacticians & Quartermasters) ===
    {
      name: 'Captain Valeria',
      role: 'Duskwatch Tactician',
      regionId: 'duskwatch',
      interactive: true,
      x: 141,
      y: 141,
      patrolRadius: 3,
      appearance: { race: 'vampire', bodyType: 'female', skin: '#e7e5f2', earStyle: 'vampire', lipStyle: 'fanged', lipColor: '#581c52', eyeColor: '#9333ea', hairStyle: 'wavy', hairColor: '#e2e8f0', outfitColor: '#334155', outfitStyle: 'noble' },
      equipment: { chest: 'steel_platebody', mainhand: 'iron_scimitar', offhand: 'steel_kiteshield' },
      dialogue: [
        'Duskwatch holds the line against the Ruin Warlord and his shadow cultists. Tune your squad\'s Gambits before pushing deeper!',
      ],
      barks: ['Shadow cultists stir in the ruins!', 'Our Lv.28 Vanguards keep Duskwatch secure!'],
      stationActions: [
        { id: 'gambit_shop', label: 'Browse Gambit Shop' },
        { id: 'gambits', label: 'Edit Tactical Gambits' },
      ],
    },
    {
      name: 'Jarl Hrothgar',
      role: 'Frostveil Warden',
      regionId: 'frostveil',
      interactive: true,
      x: 371,
      y: 141,
      patrolRadius: 3,
      appearance: { race: 'human', bodyType: 'male', skin: '#fde2c8', hairStyle: 'long', hairColor: '#eab308', facialHair: 'fullbeard', outfitColor: '#2563eb', outfitStyle: 'noble' },
      equipment: { chest: 'mithril_platebody', cloak: 'traveler_cloak', mainhand: 'mithril_greatsword' },
      dialogue: [
        'Frostveil Hold endures the glacial wind. Don\'t challenge the Frostfang Yeti without Steel or Cobaltite plate on your frontline!',
      ],
      barks: ['Keep your blades warm against the glacier golems!', 'Celestial Peaks lie far to the northeast!'],
      stationActions: [{ id: 'bounty', label: 'Check Bounty Board' }],
      blessingDesc: 'Hearthfire warmth restores Health, Spirit & Run Energy!',
    },
    {
      name: 'Elder Syldra',
      role: 'Reedhaven Herbalist',
      regionId: 'reedhaven',
      interactive: true,
      x: 141,
      y: 371,
      patrolRadius: 3,
      appearance: { race: 'elf', bodyType: 'female', skin: '#e2ece9', earStyle: 'fae', lipStyle: 'full', lipColor: '#a63458', eyeColor: '#10b981', hairStyle: 'braids', hairColor: '#16a34a', outfitColor: '#15803d', outfitStyle: 'mystic' },
      equipment: { helm: 'initiate_hat', chest: 'initiate_robe', mainhand: 'earth_staff' },
      dialogue: [
        'The Bog Matriarch\'s venom seeps from the southwest fen. Keep a Cleric with Cura Gambits active at all times.',
      ],
      barks: ['Watch your footing in the Mire Marsh!', 'Antidotes and herbs, fresh from Reedhaven!'],
      stationActions: [{ id: 'cooking', label: 'Prepare Swamp Rations' }],
      blessingDesc: 'Herbal poultice restores full Health, Spirit & Squad!',
    },
    {
      name: 'Pyra Embercrest',
      role: 'Emberforge Quartermaster',
      regionId: 'emberforge',
      interactive: true,
      x: 371,
      y: 371,
      patrolRadius: 3,
      appearance: { race: 'dragonkin', bodyType: 'female', skin: '#c86058', earStyle: 'vampire', lipStyle: 'full', lipColor: '#9f1239', eyeColor: '#facc15', hairStyle: 'wavy', hairColor: '#b91c1c', outfitColor: '#b91c1c', outfitStyle: 'noble' },
      equipment: { chest: 'adamant_platebody', cloak: 'traveler_cloak', mainhand: 'adamant_scimitar' },
      dialogue: [
        'Emberforge Bastion stands at the lip of the volcanic caldera. Only Aetherite-forged heroes dare step toward the Crimson Sovereign!',
        'Use our high-heat Furnace and Anvil right here to forge Verdantite and Aetherite warplate.',
      ],
      barks: ['Volcanic drakes circle the southern ridge!', 'Forge Verdantite or Aetherite before the Caldera!'],
      stationActions: [
        { id: 'furnace', label: 'Smelt at Furnace' },
        { id: 'anvil', label: 'Smith at Anvil' },
      ],
    },

    // === NON-INTERACTIVE AMBIENT TOWNSFOLK (Living World Background — Clicks Pass Through!) ===
    {
      name: 'Bramwell',
      role: 'Haven Baker',
      regionId: 'haven',
      interactive: false,
      x: 251,
      y: 245,
      patrolRadius: 4,
      appearance: { race: 'human', bodyType: 'male', skin: '#f4c7a1', hairStyle: 'short', hairColor: '#92400e', facialHair: 'handlebar', outfitColor: '#e2e8f0', outfitStyle: 'adventurer' },
      dialogue: [],
      barks: ['Fresh honey loaves out of the hearth!', 'Smells like warm bread in Haven Square!'],
    },
    {
      name: 'Talia',
      role: 'Market Shopper',
      regionId: 'haven',
      interactive: false,
      x: 261,
      y: 253,
      patrolRadius: 5,
      appearance: { race: 'elf', bodyType: 'female', skin: '#fde2c8', earStyle: 'elf', hairStyle: 'ponytail', hairColor: '#d97706', outfitColor: '#0284c7', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak' },
      dialogue: [],
      barks: ['Such lovely silk ribbons at the stalls!', 'I wonder what the weather will bring today.'],
    },
    {
      name: 'Oren',
      role: 'Timber Hauler',
      regionId: 'haven',
      interactive: false,
      x: 242,
      y: 259,
      patrolRadius: 4,
      appearance: { race: 'orc', bodyType: 'male', skin: '#6c9a5f', earStyle: 'orc', hairStyle: 'spiky', hairColor: '#130d1d', outfitColor: '#78350f', outfitStyle: 'adventurer' },
      equipment: { boots: 'leather_boots' },
      dialogue: [],
      barks: ['Oak logs for the smithy fire!', 'Heavy load today, phew!'],
    },
    {
      name: 'Mireille',
      role: 'Plaza Scholar',
      regionId: 'haven',
      interactive: false,
      x: 255,
      y: 267,
      patrolRadius: 4,
      appearance: { race: 'human', bodyType: 'female', skin: '#b67d52', hairStyle: 'wavy', hairColor: '#130d1d', outfitColor: '#4f46e5', outfitStyle: 'mystic' },
      equipment: { helm: 'acolyte_hat', chest: 'acolyte_robe' },
      dialogue: [],
      barks: ['Fascinating ley-line currents today...', 'The clouds over Haven shift so swiftly!'],
    },
    {
      name: 'Corvin',
      role: 'Traveling Minstrel',
      regionId: 'haven',
      interactive: false,
      x: 266,
      y: 263,
      patrolRadius: 5,
      appearance: { race: 'vampire', bodyType: 'male', skin: '#e7e5f2', earStyle: 'vampire', hairStyle: 'long', hairColor: '#1e1b4b', outfitColor: '#9f1239', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak' },
      dialogue: [],
      barks: ['♪ La-la-la, another fine stroll through Haven... ♪', 'The tavern cider warms the bones.'],
    },
    {
      name: 'Dori',
      role: 'Apprentice Tinker',
      regionId: 'haven',
      interactive: false,
      x: 248,
      y: 243,
      patrolRadius: 3,
      appearance: { race: 'dwarf', bodyType: 'female', skin: '#d9a473', hairStyle: 'braids', hairColor: '#c2410c', outfitColor: '#0f766e', outfitStyle: 'adventurer' },
      dialogue: [],
      barks: ['Polishing rivets and checking hinges!', 'Master Brogda works the anvil all day!'],
    },
    {
      name: 'Kaelith Starwhisper',
      role: 'Frostveil Arcane Scholar',
      regionId: 'frostveil',
      interactive: false,
      x: 365,
      y: 145,
      patrolRadius: 3,
      appearance: { race: 'elf', bodyType: 'female', skin: '#9dc4e8', earStyle: 'high_elf', lipStyle: 'thin', lipColor: '#581c52', eyeColor: '#38bdf8', hairStyle: 'long', hairColor: '#e2e8f0', outfitColor: '#7e22ce', outfitStyle: 'mystic' },
      equipment: { helm: 'battlemage_hat', chest: 'battlemage_robe' },
      dialogue: [],
      barks: ['The northern aurora burns bright...', 'Snowflakes shimmer with arcane frost!'],
    },
    {
      name: 'Ronan',
      role: 'Westwood Woodcutter',
      regionId: 'westwood',
      interactive: false,
      x: 137,
      y: 251,
      patrolRadius: 4,
      appearance: { race: 'human', bodyType: 'male', skin: '#f4c7a1', hairStyle: 'short', hairColor: '#5c3a21', outfitColor: '#166534', outfitStyle: 'ranger' },
      dialogue: [],
      barks: ['Timber! Watch your head!', 'Quiet breeze through the pines today.'],
    },
    {
      name: 'Sera',
      role: 'Eastbridge Porter',
      regionId: 'eastbridge',
      interactive: false,
      x: 368,
      y: 258,
      patrolRadius: 4,
      appearance: { race: 'human', bodyType: 'female', skin: '#d9a473', hairStyle: 'ponytail', hairColor: '#78350f', outfitColor: '#92400e', outfitStyle: 'adventurer' },
      dialogue: [],
      barks: ['Crates bound for Haven Capital!', 'Bridge tolls paid and wagons rolling!'],
    },
    {
      name: 'Vark',
      role: 'Emberforge Scout',
      regionId: 'emberforge',
      interactive: false,
      x: 366,
      y: 368,
      patrolRadius: 4,
      appearance: { race: 'dragonkin', bodyType: 'male', skin: '#c86058', earStyle: 'vampire', hairStyle: 'spiky', hairColor: '#130d1d', outfitColor: '#991b1b', outfitStyle: 'ranger' },
      equipment: { chest: 'red_wyrm_body' },
      dialogue: [],
      barks: ['Heat rising off the caldera rim!', 'Drakes circling high above the peaks...'],
    },
    {
      name: 'Broker Vesper',
      role: 'Inquisition Broker',
      regionId: 'haven',
      interactive: true,
      x: 273,
      y: 238,
      patrolRadius: 0,
      appearance: { race: 'human', bodyType: 'female', hairStyle: 'wavy', hairColor: '#29203d', outfitColor: '#5b21b6', outfitStyle: 'noble' },
      equipment: { cloak: 'traveler_cloak' },
      dialogue: [
        "Welcome to the Inquisition, traveler. Choose a contract, defeat its named targets, then return to claim Broker Marks and Inquisition experience.",
        "The infected roam east of Haven. Accept their contract while holding a weapon and I'll bind a ward to it; ordinary weapons cannot harm them without the matching ward.",
        'You may reroll once until you complete a contract. Skips cost 50 Marks; blocks cost 200 and must leave at least six available tasks. The original Bounty Board is still available here.',
      ],
      barks: ['Fresh Inquisition contracts are posted!', 'Talk to me to learn about the infected.'],
      stationActions: [
        { id: 'inquisition', label: 'View Inquisition Contracts' },
        { id: 'bounty', label: 'Open Original Bounty Board' },
      ],
    },
  ];

  const npcs: TownNpcEntity[] = [];
  let idx = 1;
  for (const sp of specs) {
    const delta = townDelta(sp.regionId as TownId);
    const pos = findNearestOpenGuardTile(sp.x + delta.dx, sp.y + delta.dy);
    const isInteractive = sp.interactive !== false;
    const actions = sp.stationActions
      ? sp.stationActions
      : sp.stationAction
        ? [{ id: sp.stationAction, label: `Open ${sp.stationAction}` }]
        : undefined;
    npcs.push({
      uid: `npc_${idx}_${sp.regionId}`,
      name: sp.name,
      role: sp.role,
      regionId: sp.regionId,
      interactive: isInteractive,
      x: pos.x,
      y: pos.y,
      visX: pos.x,
      visY: pos.y,
      homeX: pos.x,
      homeY: pos.y,
      patrolRadius: sp.patrolRadius,
      moveCooldown: 4 + (idx % 6),
      appearance: createDefaultAppearance(sp.appearance),
      equipment: createEmptyEquipment(sp.equipment || {}),
      dialogue: sp.dialogue,
      barks: sp.barks,
      activeBark: idx <= 3 ? sp.barks[0] : null,
      barkTimer: idx <= 3 ? 7 + (idx % 4) : 0,
      nextBarkIn: 6 + ((idx * 5) % 14),
      stationAction: actions && actions.length > 0 ? actions[0].id : undefined,
      stationActions: actions,
      blessingDesc: sp.blessingDesc,
    });
    idx++;
  }
  return npcs;
}

/**
 * Populates Aetherglen's wilderness areas (meadows, woodland clearings, lakeside paths,
 * snowy Frostveil pines, mossy Reedhaven glades, and Haven outskirts) with ~190 non-hostile
 * animated ambient wildlife entities: deer, antlered stags, snow deer, songbirds, butterflies,
 * and woodland rabbits.
 */
export function createAmbientWildlife(): WildlifeEntity[] {
  const wildlife: WildlifeEntity[] = [];
  let seed = 884217;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let seq = 1;
  const addCluster = (
    cx: number,
    cy: number,
    radius: number,
    speciesPool: WildlifeSpecies[],
    count: number,
    allowNearTownEdge = false,
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 16 && placed < count; tries++) {
      const a = rand() * Math.PI * 2;
      const r = 1.5 + rand() * radius;
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r);
      if (x < 10 || y < 10 || x >= MAINLAND_SIZE - 10 || y >= MAINLAND_SIZE - 10) continue;
      if (!allowNearTownEdge && isInSafeTown(x, y)) continue;
      const t = getTile(x, y);
      if (!isWalkable(x, y) || isStationOrBlockedTile(x, y)) continue;
      if (t === T_ROAD || t === T_BRIDGE || t === T_WALL || t === T_LAVA || t === T_WATER || t === T_FLOOR_WOOD || t === T_FLOOR_STONE || t === T_BUILDING_ROOF) {
        continue;
      }

      const species = speciesPool[Math.floor(rand() * speciesPool.length)];
      const isButterfly = species.startsWith('butterfly_');
      const isBird = species.startsWith('songbird_');
      const speed = isButterfly ? 1.15 + rand() * 0.45 : isBird ? 2.1 + rand() * 0.7 : species === 'rabbit' ? 1.7 + rand() * 0.5 : 1.25 + rand() * 0.4;
      const wanderRadius = isButterfly ? 4.5 + rand() * 3.0 : isBird ? 6.5 + rand() * 4.0 : 5.5 + rand() * 4.5;

      wildlife.push({
        uid: `wild_${seq++}_${species}`,
        species,
        x,
        y,
        homeX: x,
        homeY: y,
        targetX: x,
        targetY: y,
        facing: rand() < 0.5 ? 1 : -1,
        state: isButterfly ? 'flutter' : 'idle',
        stateTimer: 0.4 + rand() * 2.8,
        speed,
        wanderRadius,
        animSeed: rand() * 12,
        altitude: isButterfly ? 10 : 0,
      });
      placed++;
    }
  };

  // 1. Haven meadows and woodland outskirts (bottom-left start area)
  addCluster(92, 466, 16, ['deer', 'stag', 'rabbit', 'butterfly_monarch', 'songbird_blue', 'songbird_goldfinch'], 14);
  addCluster(48, 418, 16, ['deer', 'rabbit', 'butterfly_monarch', 'butterfly_azure', 'songbird_cardinal', 'songbird_goldfinch'], 14);
  addCluster(96, 430, 16, ['deer', 'stag', 'songbird_blue', 'songbird_cardinal', 'butterfly_monarch', 'rabbit'], 14);
  addCluster(30, 490, 14, ['deer', 'rabbit', 'butterfly_azure', 'butterfly_monarch', 'songbird_blue', 'songbird_goldfinch'], 10);
  // Gentle garden butterflies & songbirds perched near Haven's green edge lawns (non-intrusive)
  addCluster(38, 462, 8, ['butterfly_monarch', 'butterfly_azure', 'songbird_blue'], 5, true);
  addCluster(58, 466, 8, ['butterfly_monarch', 'songbird_goldfinch', 'songbird_cardinal'], 5, true);

  // 2. Meadow pond and the road to Eastbridge
  addCluster(125, 448, 18, ['butterfly_azure', 'butterfly_monarch', 'songbird_blue', 'deer', 'rabbit'], 12);
  addCluster(170, 440, 22, ['deer', 'stag', 'songbird_cardinal', 'songbird_goldfinch', 'butterfly_monarch'], 12);

  // 3. Westwood, Northwatch and Southwatch corridors
  addCluster(120, 396, 26, ['deer', 'stag', 'rabbit', 'songbird_blue', 'butterfly_monarch'], 14);
  addCluster(70, 340, 24, ['deer', 'stag', 'rabbit', 'songbird_cardinal', 'butterfly_luna'], 12);
  addCluster(90, 310, 24, ['deer', 'stag', 'songbird_blue', 'butterfly_monarch', 'rabbit'], 12);
  addCluster(160, 350, 24, ['deer', 'rabbit', 'songbird_goldfinch', 'butterfly_azure', 'butterfly_monarch'], 12);

  // 4. Duskwatch ruins fringe and the ancient woods (left edge)
  addCluster(70, 260, 26, ['stag', 'deer', 'songbird_blue', 'butterfly_luna', 'rabbit'], 12);
  addCluster(150, 170, 24, ['stag', 'butterfly_luna', 'songbird_blue', 'deer'], 10);

  // 5. Frostveil snowfields and the northern ranges
  addCluster(260, 230, 26, ['snow_deer', 'songbird_blue', 'butterfly_luna'], 12);
  addCluster(330, 160, 28, ['snow_deer', 'songbird_blue', 'butterfly_luna'], 10);
  addCluster(420, 100, 24, ['snow_deer', 'butterfly_luna', 'butterfly_azure'], 8);

  // 6. Reedhaven marsh meadows
  addCluster(70, 150, 26, ['butterfly_azure', 'butterfly_luna', 'songbird_blue', 'deer'], 12);
  addCluster(210, 410, 26, ['butterfly_luna', 'butterfly_azure', 'songbird_goldfinch'], 8);

  // 7. Emberforge foothills (green/ash borders)
  addCluster(290, 440, 22, ['stag', 'songbird_cardinal', 'butterfly_monarch'], 8);

  return wildlife;
}

buildWorldMap();
populateWorldObjects();





