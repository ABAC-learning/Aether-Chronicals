/**
 * Mainland layout: Haven sits in the bottom-left corner and difficulty rises along
 * three branches (left edge, bottom edge, and the diagonal through the middle) toward
 * the endgame corners, with the top-right as the deepest point.
 */

export type TownId =
  | 'haven' | 'westwood' | 'eastbridge' | 'northwatch' | 'southwatch'
  | 'duskwatch' | 'frostveil' | 'reedhaven' | 'emberforge';

export const MAINLAND_EXTENT = 512;

/** Where each settlement was originally authored (its local layout is rigid and reused). */
export const TOWN_AUTHORED: Record<TownId, { x: number; y: number }> = {
  haven: { x: 256, y: 256 },
  westwood: { x: 140, y: 256 },
  eastbridge: { x: 372, y: 256 },
  northwatch: { x: 256, y: 140 },
  southwatch: { x: 256, y: 372 },
  duskwatch: { x: 142, y: 142 },
  frostveil: { x: 370, y: 142 },
  reedhaven: { x: 142, y: 370 },
  emberforge: { x: 370, y: 370 },
};

export const TOWN_CENTERS: Record<TownId, { x: number; y: number }> = {
  haven: { x: 48, y: 464 },
  westwood: { x: 140, y: 390 },
  eastbridge: { x: 200, y: 462 },
  northwatch: { x: 48, y: 330 },
  southwatch: { x: 112, y: 300 },
  duskwatch: { x: 48, y: 250 },
  frostveil: { x: 250, y: 262 },
  reedhaven: { x: 48, y: 130 },
  emberforge: { x: 340, y: 462 },
};

export const HAVEN_X = TOWN_CENTERS.haven.x;
export const HAVEN_Y = TOWN_CENTERS.haven.y;

export const FRONTIER_CENTERS = {
  astral_rift: { x: 50, y: 50 },
  celestial_peaks: { x: 462, y: 50 },
  obsidian_caldera: { x: 462, y: 462 },
  abyssal_fen: { x: 462, y: 256 },
} as const;

export function townDelta(id: string): { dx: number; dy: number } {
  const a = TOWN_AUTHORED[id as TownId];
  const n = TOWN_CENTERS[id as TownId];
  if (!a || !n) return { dx: 0, dy: 0 };
  return { dx: n.x - a.x, dy: n.y - a.y };
}

/** Maps an authored (old-layout) coordinate belonging to a town to its new position. */
export function shiftToTown(id: string, x: number, y: number): { x: number; y: number } {
  const d = townDelta(id);
  return { x: x + d.dx, y: y + d.dy };
}

const SPAN = 424;

/** 0 at Haven, ~0.88 at the two side endgame corners, 1 at the top-right. */
export function progressAt(x: number, y: number): number {
  const u = Math.max(0, Math.min(1, (x - HAVEN_X) / SPAN));
  const v = Math.max(0, Math.min(1, (HAVEN_Y - y) / SPAN));
  return Math.min(1, 0.6 * Math.max(u, v) + (0.4 * Math.hypot(u, v)) / Math.SQRT2);
}

export function levelFromProgress(p: number): number {
  return Math.max(1, Math.min(95, Math.round(1 + 94 * Math.pow(p, 1.25))));
}

/** Recommended combat level for a mainland coordinate. */
export function levelAt(x: number, y: number): number {
  return levelFromProgress(progressAt(x, y));
}
