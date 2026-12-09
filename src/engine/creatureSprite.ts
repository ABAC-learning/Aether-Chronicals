import type { BuildingDef, MonsterDef, PetDef, WildlifeSpecies, WorldObject } from '../game/types';
import { INK_OUTLINE, shadeHex } from './characterSprite';

export const MODEL_CELL_INNER = 96;
export const MONSTER_CELL_INNER = 120;

function poly(
  g: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  stroke = INK_OUTLINE,
  lw = 1.8,
) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}

/**
 * Draws a polygon filled with a directional top-to-bottom cel-shaded gradient,
 * crisp dark ink outline, and optional specular rim highlight along its top edge.
 */
function shadedPoly(
  g: CanvasRenderingContext2D,
  pts: [number, number][],
  topCol: string,
  botCol: string,
  stroke = INK_OUTLINE,
  lw = 1.8,
  rimCol?: string,
) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const grad = g.createLinearGradient(0, minY, 0, Math.max(minY + 1, maxY));
  grad.addColorStop(0, topCol);
  grad.addColorStop(1, botCol);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  if (rimCol && pts.length >= 2) {
    g.save();
    g.clip();
    g.strokeStyle = rimCol;
    g.lineWidth = 2.0;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1] + 1);
    g.lineTo(pts[1][0], pts[1][1] + 1);
    g.stroke();
    g.restore();
  }
  if (lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}

/**
 * Draws a volumetric shaded ellipse using an off-center top-left radial highlight.
 */
function shadedEllipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  lightCol: string,
  midCol: string,
  darkCol: string,
  lw = 1.8,
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const rMax = Math.max(rx, ry, 2);
  const grad = g.createRadialGradient(-rx * 0.28, -ry * 0.32, rMax * 0.1, 0, 0, rMax * 1.05);
  grad.addColorStop(0, lightCol);
  grad.addColorStop(0.55, midCol);
  grad.addColorStop(1, darkCol);
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = grad;
  g.fill();
  if (lw > 0) {
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

function drawGlowEye(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, pupil = true) {
  g.save();
  // Soft emissive halo for glowing eyes
  if (!pupil) {
    const halo = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
    halo.addColorStop(0, col);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.45;
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, r * 2.2, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, r * 1.18, r * 0.88, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.0;
  g.stroke();
  if (pupil) {
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.ellipse(x, y + 0.15, r * 0.44, r * 0.52, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Crisp white specular catchlight
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x - r * 0.32, y - r * 0.28, Math.max(0.75, r * 0.28), 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawArticulatedLeg(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  mx: number,
  my: number,
  x1: number,
  y1: number,
  thickness: number,
  col: string,
  footCol?: string,
) {
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = thickness + 3.0;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(mx, my);
  g.lineTo(x1, y1);
  g.stroke();
  g.strokeStyle = col;
  g.lineWidth = thickness;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(mx, my);
  g.lineTo(x1, y1);
  g.stroke();
  if (footCol) {
    g.fillStyle = footCol;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(x1, y1 + 1.5, thickness * 0.68, thickness * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

function drawRibbedWing(
  g: CanvasRenderingContext2D,
  side: -1 | 1,
  ox: number,
  oy: number,
  spanX: number,
  spanY: number,
  memLight: string,
  memDark: string,
  boneCol: string,
  flapY: number,
) {
  const tx = ox + side * spanX;
  const ty = oy - spanY + flapY;
  const midX = ox + side * spanX * 0.56;
  const midY = oy - spanY * 0.84 + flapY * 0.7;
  const lowX = ox + side * spanX * 0.88;
  const lowY = oy + spanY * 0.12 + flapY * 0.45;
  const innerX = ox + side * spanX * 0.36;
  const innerY = oy + spanY * 0.24 + flapY * 0.2;

  const grad = g.createLinearGradient(ox, ty, ox, lowY);
  grad.addColorStop(0, memLight);
  grad.addColorStop(1, memDark);

  g.beginPath();
  g.moveTo(ox, oy);
  g.quadraticCurveTo(midX, midY - 6, tx, ty);
  g.quadraticCurveTo(tx + side * 2, (ty + lowY) * 0.52, lowX, lowY);
  g.quadraticCurveTo((lowX + innerX) * 0.5, lowY - 6, innerX, innerY);
  g.quadraticCurveTo((innerX + ox) * 0.5, innerY - 4, ox, oy + 8);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.9;
  g.stroke();

  // Wing ribs / bones
  g.strokeStyle = boneCol;
  g.lineWidth = 2.0;
  g.beginPath();
  g.moveTo(ox, oy);
  g.lineTo(midX, midY);
  g.lineTo(tx, ty);
  g.moveTo(midX, midY);
  g.lineTo(lowX, lowY);
  g.moveTo(midX, midY);
  g.lineTo(innerX, innerY);
  g.stroke();
}

function drawScaleRows(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cols: number,
  rows: number,
  r: number,
  col: string,
) {
  g.save();
  g.strokeStyle = col;
  g.lineWidth = 1.1;
  g.globalAlpha = 0.55;
  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * r * 0.9;
    for (let colIdx = 0; colIdx < cols; colIdx++) {
      const sx = cx + (colIdx - (cols - 1) / 2) * r * 1.7 + offset - r * 0.3;
      const sy = cy + row * r * 1.15;
      g.beginPath();
      g.arc(sx, sy, r * 0.72, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }
  }
  g.restore();
}

function drawCurvedHorn(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  tx: number,
  ty: number,
  baseW: number,
  baseCol: string,
  tipCol: string,
) {
  const grad = g.createLinearGradient(x0, y0, tx, ty);
  grad.addColorStop(0, baseCol);
  grad.addColorStop(1, tipCol);
  g.beginPath();
  g.moveTo(x0 - baseW * 0.5, y0);
  g.quadraticCurveTo(cx1 - baseW * 0.25, cy1, tx, ty);
  g.quadraticCurveTo(cx1 + baseW * 0.35, cy1 + 2, x0 + baseW * 0.5, y0 + 2);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.5;
  g.stroke();
}

function drawGlowingOrb(g: CanvasRenderingContext2D, x: number, y: number, r: number, core: string, rim: string) {
  g.save();
  const aura = g.createRadialGradient(x, y, r * 0.3, x, y, r * 2.0);
  aura.addColorStop(0, rim);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.45;
  g.fillStyle = aura;
  g.beginPath();
  g.arc(x, y, r * 2.0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, core);
  grad.addColorStop(1, rim);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();
}

/**
 * Draws richly shaded, articulated 2D fantasy monster models (120x120 inner canvas,
 * 4 distinct animation frames: 0 = idle breath, 1 = stride A, 2 = stride B, 3 = attack strike).
 */
export function drawMonsterModel(
  g: CanvasRenderingContext2D,
  def: MonsterDef,
  frameIdx: 0 | 1 | 2 | 3 = 0,
) {
  const cx = MONSTER_CELL_INNER / 2;
  const cy = MONSTER_CELL_INNER / 2 + 8;
  const col = def.color;
  const acc = def.accent;
  const dark = shadeHex(col, -42);
  const deep = shadeHex(col, -65);
  const light = shadeHex(col, 28);
  const bright = shadeHex(col, 48);
  const accLight = shadeHex(acc, 32);
  const accDark = shadeHex(acc, -36);

  // Per-frame articulation parameters (distinct stride, wing flap, weapon thrust)
  const strideL = frameIdx === 1 ? -4.5 : frameIdx === 2 ? 4.0 : frameIdx === 3 ? -3.0 : 0;
  const strideR = frameIdx === 1 ? 4.0 : frameIdx === 2 ? -4.5 : frameIdx === 3 ? 3.5 : 0;
  const flapY = frameIdx === 1 ? -7 : frameIdx === 2 ? 6 : frameIdx === 3 ? -10 : 0;
  const atkThrust = frameIdx === 3 ? -8 : 0;
  const breathY = frameIdx === 1 ? -1.8 : frameIdx === 2 ? 1.2 : frameIdx === 3 ? -2.2 : 0;

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Ground drop shadow
  g.fillStyle = 'rgba(8, 6, 18, 0.42)';
  g.beginPath();
  const shadowRx = def.isBoss ? 38 : def.isMiniBoss ? 32 : 26;
  g.ellipse(
    cx + (frameIdx === 3 ? -4 : 0),
    cy + 32,
    frameIdx === 1 ? shadowRx * 0.93 : shadowRx,
    def.isBoss ? 11 : 8,
    0,
    0,
    Math.PI * 2,
  );
  g.fill();

  // Subtle body lean around ground pivot
  g.translate(cx, cy + 18);
  if (frameIdx === 1) {
    g.translate(-1.2, -2.0);
    g.rotate(-0.036);
  } else if (frameIdx === 2) {
    g.translate(1.2, 1.2);
    g.rotate(0.036);
  } else if (frameIdx === 3) {
    g.translate(-4.0, -2.5);
    g.rotate(-0.068);
    g.scale(1.05, 1.03);
  }
  g.translate(-cx, -(cy + 18));

  // Attack-frame dynamic slash / arcane burst behind creature
  if (frameIdx === 3) {
    g.save();
    const arcCol = def.style === 'sorcery' ? '#38bdf8' : def.style === 'ranged' ? '#a3e635' : '#fde047';
    g.strokeStyle = arcCol;
    g.lineWidth = 4.6;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(cx - 10, cy - 2, def.isBoss ? 44 : 33, Math.PI * 0.68, Math.PI * 1.52);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.9;
    g.beginPath();
    g.arc(cx - 12, cy - 2, def.isBoss ? 40 : 29, Math.PI * 0.74, Math.PI * 1.44);
    g.stroke();
    g.restore();
  }

  switch (def.id.startsWith('aether_thug_') ? 'aether_thug' : def.id) {
    case 'aether_thug': {
      // Hooded Aether raider: tattered cloak, glowing eyes, weapon by combat style
      drawArticulatedLeg(g, cx - 7, cy + 12, cx - 8 + strideL * 0.5, cy + 22, cx - 8 + strideL, cy + 31, 5.5, dark, '#1c1917');
      drawArticulatedLeg(g, cx + 7, cy + 12, cx + 8 + strideR * 0.5, cy + 22, cx + 8 + strideR, cy + 31, 5.5, dark, '#1c1917');
      // Weapon
      if (def.style === 'ranged') {
        g.strokeStyle = '#78350f'; g.lineWidth = 3.2;
        g.beginPath(); g.arc(cx + 22, cy - 2, 17, -1.2, 1.2); g.stroke();
        g.strokeStyle = '#e5e7eb'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(cx + 22 + 17 * Math.cos(-1.2), cy - 2 + 17 * Math.sin(-1.2)); g.lineTo(cx + 22 + 17 * Math.cos(1.2), cy - 2 + 17 * Math.sin(1.2)); g.stroke();
      } else if (def.style === 'sorcery') {
        g.strokeStyle = '#44403c'; g.lineWidth = 3.4;
        g.beginPath(); g.moveTo(cx + 20, cy + 26); g.lineTo(cx + 22, cy - 22); g.stroke();
        g.fillStyle = acc;
        g.beginPath(); g.arc(cx + 22, cy - 25, 5.5 + (frameIdx === 3 ? 1.5 : 0), 0, Math.PI * 2); g.fill();
        g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.4; g.stroke();
      } else {
        g.strokeStyle = '#57534e'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(cx + 20, cy + 14 + atkThrust * 0.3); g.lineTo(cx + 30, cy - 18 + atkThrust); g.stroke();
        shadedPoly(g, [[cx + 26, cy - 14 + atkThrust], [cx + 38, cy - 20 + atkThrust], [cx + 35, cy - 4 + atkThrust]], '#cbd5e1', '#64748b', INK_OUTLINE, 1.4);
      }
      // Tattered cloak and torso
      shadedPoly(g, [[cx - 15, cy - 8 + breathY], [cx + 15, cy - 8 + breathY], [cx + 19, cy + 22], [cx + 8, cy + 16], [cx, cy + 24], [cx - 9, cy + 16], [cx - 19, cy + 22]], col, deep, INK_OUTLINE, 2.0, light);
      g.strokeStyle = acc; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx - 10, cy + 2); g.lineTo(cx + 10, cy + 2); g.stroke();
      // Hood and face
      shadedEllipse(g, cx, cy - 15 + breathY, 12.5, 13, 0, dark, deep, INK_OUTLINE, 2.0);
      shadedEllipse(g, cx, cy - 13 + breathY, 7.5, 7.5, 0, '#111827', '#030712', INK_OUTLINE, 0);
      drawGlowEye(g, cx - 3.4, cy - 13 + breathY, 2.2, '#fb7185', false);
      drawGlowEye(g, cx + 3.4, cy - 13 + breathY, 2.2, '#fb7185', false);
      break;
    }

    case 'pasture_cow': {
      // Swinging tail with dark tuft
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 4.0;
      g.beginPath(); g.moveTo(cx + 22, cy + 2); g.quadraticCurveTo(cx + 35, cy + 5 + strideR * 0.4, cx + 32, cy + 19); g.stroke();
      g.strokeStyle = '#e7e5e4'; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(cx + 22, cy + 2); g.quadraticCurveTo(cx + 35, cy + 5 + strideR * 0.4, cx + 32, cy + 19); g.stroke();
      shadedPoly(g, [[cx + 29, cy + 17], [cx + 36, cy + 22], [cx + 31, cy + 27], [cx + 27, cy + 22]], '#57534e', '#1c1917', INK_OUTLINE, 1.4);
      // 4 articulated stepping legs with cloven hooves
      drawArticulatedLeg(g, cx - 15, cy + 9, cx - 17 + strideL * 0.5, cy + 19, cx - 16 + strideL, cy + 29, 5.5, '#d6d3d1', '#292524');
      drawArticulatedLeg(g, cx + 12, cy + 9, cx + 13 + strideR * 0.5, cy + 19, cx + 14 + strideR, cy + 29, 5.5, '#d6d3d1', '#292524');
      drawArticulatedLeg(g, cx - 7, cy + 11, cx - 7 + strideR * 0.5, cy + 21, cx - 6 + strideR, cy + 31, 6.0, '#f5f5f4', '#1c1917');
      drawArticulatedLeg(g, cx + 19, cy + 10, cx + 20 + strideL * 0.5, cy + 20, cx + 20 + strideL, cy + 30, 6.0, '#f5f5f4', '#1c1917');
      // Udder under belly
      shadedEllipse(g, cx + 11, cy + 16, 6.5, 5.0, 0, '#fce7f3', '#f9a8d4', '#db2777', 1.4);
      // Volumetric barrel body + warm hide shading
      shadedEllipse(g, cx + 3, cy + 4 + breathY, 25, 15.5, -0.04, '#ffffff', '#f5f5f4', '#cbd5e1', 2.0);
      // Organic dairy spots
      g.save();
      g.beginPath(); g.ellipse(cx + 3, cy + 4 + breathY, 24, 14.5, -0.04, 0, Math.PI * 2); g.clip();
      shadedEllipse(g, cx + 11, cy - 2 + breathY, 10, 7, 0.25, '#57534e', '#3f3f46', '#18181b', 0);
      shadedEllipse(g, cx - 6, cy + 8 + breathY, 8, 6, -0.3, '#57534e', '#3f3f46', '#18181b', 0);
      shadedEllipse(g, cx + 22, cy + 8 + breathY, 6, 5, 0.2, '#44403c', '#292524', '#18181b', 0);
      g.restore();
      // Leather collar & gleaming golden cowbell
      g.strokeStyle = '#78350f'; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(cx - 19, cy + 1); g.quadraticCurveTo(cx - 13, cy + 10, cx - 7, cy + 3); g.stroke();
      shadedPoly(g, [[cx - 16, cy + 6], [cx - 10, cy + 6], [cx - 8, cy + 14], [cx - 18, cy + 14]], '#fef08a', '#b45309', INK_OUTLINE, 1.4, '#ffffff');
      // Ears & curved ivory horns
      shadedEllipse(g, cx - 28, cy - 11, 6, 3.2, -0.35, '#f5f5f4', '#e7e5e4', '#a8a29e', 1.5);
      shadedEllipse(g, cx - 4, cy - 11, 6, 3.2, 0.35, '#f5f5f4', '#e7e5e4', '#a8a29e', 1.5);
      drawCurvedHorn(g, cx - 23, cy - 16, cx - 31, cy - 23, cx - 26, cy - 30, 5.5, '#d6d3d1', '#fef9c3');
      drawCurvedHorn(g, cx - 9, cy - 16, cx - 1, cy - 23, cx - 6, cy - 30, 5.5, '#d6d3d1', '#fef9c3');
      // Sculpted cow head, spot & pink velvet muzzle
      shadedEllipse(g, cx - 16, cy - 7 + breathY, 12.5, 12.5, 0, '#ffffff', '#f5f5f4', '#d6d3d1', 1.9);
      shadedEllipse(g, cx - 21, cy - 11 + breathY, 5.5, 5.5, 0, '#57534e', '#3f3f46', '#1c1917', 0);
      shadedEllipse(g, cx - 16, cy + 2 + breathY, 10, 6.2, 0, '#fce7f3', '#fbcfe8', '#f472b6', 1.6);
      g.fillStyle = '#831843';
      g.beginPath(); g.ellipse(cx - 19.5, cy + 2 + breathY, 1.8, 1.3, -0.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx - 12.5, cy + 2 + breathY, 1.8, 1.3, 0.2, 0, Math.PI * 2); g.fill();
      drawGlowEye(g, cx - 21, cy - 10 + breathY, 2.7, '#ffffff', true);
      drawGlowEye(g, cx - 11, cy - 10 + breathY, 2.7, '#ffffff', true);
      break;
    }

    case 'cave_goblin': {
      // Articulated hunched legs with leather wraps
      drawArticulatedLeg(g, cx - 9, cy + 12, cx - 12 + strideL * 0.5, cy + 21, cx - 10 + strideL, cy + 31, 5.5, dark, '#451a03');
      drawArticulatedLeg(g, cx + 9, cy + 12, cx + 11 + strideR * 0.5, cy + 21, cx + 10 + strideR, cy + 31, 5.5, dark, '#451a03');
      // Muscular hunched torso + tattered leather harness & bone buckle
      shadedPoly(g, [[cx - 14, cy - 7], [cx + 14, cy - 7], [cx + 12, cy + 15], [cx - 12, cy + 15]], light, dark, INK_OUTLINE, 1.9, bright);
      shadedPoly(g, [[cx - 13, cy - 4], [cx + 13, cy - 4], [cx + 10, cy + 10], [cx - 10, cy + 10]], '#92400e', '#451a03', INK_OUTLINE, 1.5);
      // Cross-strap & tattered loincloth
      g.strokeStyle = '#d97706'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx - 11, cy - 5); g.lineTo(cx + 9, cy + 11); g.stroke();
      shadedPoly(g, [[cx - 11, cy + 9], [cx + 11, cy + 9], [cx + 13, cy + 20], [cx, cy + 17], [cx - 13, cy + 20]], accLight, accDark, INK_OUTLINE, 1.5);
      // Spiked wooden buckler on left arm
      shadedEllipse(g, cx - 20, cy + 4 + strideL * 0.4, 9.5, 11.5, -0.15, '#b45309', '#78350f', '#451a03', 1.8);
      shadedEllipse(g, cx - 20, cy + 4 + strideL * 0.4, 3.8, 3.8, 0, '#e2e8f0', '#94a3b8', '#475569', 1.3);
      // Jagged notched goblin scimitar in right hand (lunges forward on frame 3)
      g.save();
      g.translate(cx + 17 + atkThrust * 0.5, cy + 4);
      g.rotate(frameIdx === 3 ? -0.65 : -0.1);
      shadedPoly(g, [[0, 2], [18, -24], [24, -18], [16, -8], [20, -4], [7, 5]], '#f8fafc', '#64748b', INK_OUTLINE, 1.7, '#ffffff');
      shadedPoly(g, [[-4, 1], [8, 4], [6, 9], [-5, 6]], '#a16207', '#451a03', INK_OUTLINE, 1.4);
      g.restore();
      // Oversized veined pointed goblin ears
      shadedPoly(g, [[cx - 10, cy - 18], [cx - 32, cy - 27], [cx - 25, cy - 14], [cx - 11, cy - 9]], bright, dark, INK_OUTLINE, 1.8);
      shadedPoly(g, [[cx + 10, cy - 18], [cx + 32, cy - 27], [cx + 25, cy - 14], [cx + 11, cy - 9]], bright, dark, INK_OUTLINE, 1.8);
      // Expressive snarling goblin head, hooked nose, tusks & brow ridge
      shadedEllipse(g, cx, cy - 14 + breathY, 13.5, 11.5, 0, bright, light, dark, 1.9);
      shadedPoly(g, [[cx - 3.5, cy - 14], [cx + 3.5, cy - 14], [cx + 1, cy - 6], [cx - 2, cy - 7]], light, deep, INK_OUTLINE, 1.3);
      // Sneering mouth with ivory fangs
      g.fillStyle = '#3b0764'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(cx, cy - 5.5, 6.5, 2.8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      poly(g, [[cx - 4.5, cy - 7], [cx - 3, cy - 3.5], [cx - 1.5, cy - 7]], '#fefce8', INK_OUTLINE, 0.9);
      poly(g, [[cx + 1.5, cy - 7], [cx + 3, cy - 3.5], [cx + 4.5, cy - 7]], '#fefce8', INK_OUTLINE, 0.9);
      drawGlowEye(g, cx - 5.5, cy - 17, 3.0, '#fde047', true);
      drawGlowEye(g, cx + 5.5, cy - 17, 3.0, '#fde047', true);
      // Angry furrowed eyebrows
      g.strokeStyle = deep; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(cx - 9, cy - 21); g.lineTo(cx - 2, cy - 18.5); g.moveTo(cx + 9, cy - 21); g.lineTo(cx + 2, cy - 18.5); g.stroke();
      break;
    }

    case 'mire_archer': {
      // Quiver strapped behind shoulder with fletched arrows
      shadedPoly(g, [[cx + 7, cy - 28], [cx + 17, cy - 24], [cx + 13, cy + 4], [cx + 5, cy + 2]], '#92400e', '#451a03', INK_OUTLINE, 1.6);
      [-1, 3, 7].forEach((ox) => {
        g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx + 9 + ox * 0.7, cy - 26); g.lineTo(cx + 12 + ox, cy - 36); g.stroke();
        poly(g, [[cx + 10 + ox, cy - 35], [cx + 14 + ox, cy - 38], [cx + 13 + ox, cy - 32]], '#a3e635', INK_OUTLINE, 0.9);
      });
      // Ranger boots & legs
      drawArticulatedLeg(g, cx - 8, cy + 12, cx - 10 + strideL * 0.5, cy + 22, cx - 9 + strideL, cy + 31, 5.2, '#365314', '#292524');
      drawArticulatedLeg(g, cx + 8, cy + 12, cx + 9 + strideR * 0.5, cy + 22, cx + 9 + strideR, cy + 31, 5.2, '#365314', '#292524');
      // Layered tattered woodland ranger cloak + leather tunic & belt
      shadedPoly(g, [[cx - 15, cy - 10], [cx + 15, cy - 10], [cx + 21, cy + 22], [cx + 9, cy + 18], [cx, cy + 24], [cx - 9, cy + 18], [cx - 21, cy + 22]], light, deep, INK_OUTLINE, 1.9, bright);
      shadedPoly(g, [[cx - 10, cy - 7], [cx + 10, cy - 7], [cx + 9, cy + 13], [cx - 9, cy + 13]], '#713f12', '#422006', INK_OUTLINE, 1.5);
      shadedPoly(g, [[cx - 10, cy + 4], [cx + 10, cy + 4], [cx + 10, cy + 8], [cx - 10, cy + 8]], '#facc15', '#a16207', INK_OUTLINE, 1.2);
      // Leaf-trimmed deep hood & shadowed face
      shadedPoly(g, [[cx, cy - 34], [cx + 15, cy - 17], [cx + 13, cy - 5], [cx - 13, cy - 5], [cx - 15, cy - 17]], col, deep, INK_OUTLINE, 1.9, light);
      shadedEllipse(g, cx, cy - 13, 8.5, 7.5, 0, '#1e1b2e', '#0c0a18', '#020208', 1.2);
      drawGlowEye(g, cx - 4, cy - 13.5, 2.5, '#bef264', false);
      drawGlowEye(g, cx + 4, cy - 13.5, 2.5, '#bef264', false);
      // Ornate carved recurve bow + venom-tipped arrow drawn taut
      const pull = frameIdx === 3 ? 6 : 0;
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 6.2;
      g.beginPath(); g.arc(cx - 16, cy - 2, 20, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
      g.strokeStyle = accLight; g.lineWidth = 3.2;
      g.beginPath(); g.arc(cx - 16, cy - 2, 20, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
      // Bowstring
      g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(cx - 24, cy - 20);
      g.lineTo(cx - 13 + pull, cy - 2);
      g.lineTo(cx - 24, cy + 16);
      g.stroke();
      // Arrow shaft & glowing emerald arrowhead
      g.strokeStyle = '#fef3c7'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(cx - 12 + pull, cy - 2); g.lineTo(cx - 38 + atkThrust * 0.4, cy - 2); g.stroke();
      shadedPoly(g, [[cx - 43 + atkThrust * 0.4, cy - 2], [cx - 34 + atkThrust * 0.4, cy - 6], [cx - 36 + atkThrust * 0.4, cy - 2], [cx - 34 + atkThrust * 0.4, cy + 2]], '#bef264', '#16a34a', INK_OUTLINE, 1.2);
      break;
    }

    case 'shadow_cultist': {
      // Orbiting arcane rune ring beneath levitating robes
      g.save();
      g.strokeStyle = '#c084fc'; g.lineWidth = 1.6; g.globalAlpha = 0.65;
      g.beginPath(); g.ellipse(cx, cy + 27, 22, 6, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
      // Layered tattered dark arcane robes with violet lining
      shadedPoly(g, [[cx - 14, cy - 10], [cx + 14, cy - 10], [cx + 24, cy + 26 + breathY], [cx + 11, cy + 21], [cx + 4, cy + 29], [cx - 4, cy + 22], [cx - 12, cy + 28], [cx - 24, cy + 25 + breathY]], light, deep, INK_OUTLINE, 2.0, accLight);
      // Ornate gold-and-amethyst runic stole down the center
      shadedPoly(g, [[cx - 6, cy - 8], [cx + 6, cy - 8], [cx + 8, cy + 20], [cx, cy + 24], [cx - 8, cy + 20]], accLight, accDark, INK_OUTLINE, 1.4, '#fde047');
      g.strokeStyle = '#fef08a'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx, cy + 17); g.moveTo(cx - 4, cy + 3); g.lineTo(cx + 4, cy + 3); g.stroke();
      // Shoulder mantle + silver clasps
      shadedPoly(g, [[cx - 21, cy - 10], [cx, cy - 15], [cx + 21, cy - 10], [cx + 17, cy + 2], [cx - 17, cy + 2]], col, deep, INK_OUTLINE, 1.8);
      // Tall pointed necromancer hood
      shadedPoly(g, [[cx + 2, cy - 38], [cx + 16, cy - 17], [cx + 13, cy - 5], [cx - 13, cy - 5], [cx - 16, cy - 17]], col, deep, INK_OUTLINE, 2.0, accLight);
      shadedEllipse(g, cx, cy - 14, 8.5, 8.0, 0, '#120822', '#060310', '#000000', 1.2);
      drawGlowEye(g, cx - 3.8, cy - 14, 2.6, '#38bdf8', false);
      drawGlowEye(g, cx + 3.8, cy - 14, 2.6, '#38bdf8', false);
      // Gnarled obsidian staff with glowing floating amethyst crystal
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 5.4;
      g.beginPath(); g.moveTo(cx + 22, cy + 24); g.lineTo(cx + 24, cy - 22); g.stroke();
      g.strokeStyle = '#57534e'; g.lineWidth = 2.8;
      g.beginPath(); g.moveTo(cx + 22, cy + 24); g.lineTo(cx + 24, cy - 22); g.stroke();
      // Staff prongs
      g.strokeStyle = '#facc15'; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(cx + 24, cy - 20); g.lineTo(cx + 17, cy - 30); g.moveTo(cx + 24, cy - 20); g.lineTo(cx + 31, cy - 30); g.stroke();
      drawGlowingOrb(g, cx + 24, cy - 29 + breathY, 6.5, '#f0abfc', '#9333ea');
      break;
    }

    case 'ruin_berserker': {
      // Heavy iron-shod legs
      drawArticulatedLeg(g, cx - 11, cy + 12, cx - 13 + strideL * 0.5, cy + 22, cx - 12 + strideL, cy + 32, 7.2, '#475569', '#1e293b');
      drawArticulatedLeg(g, cx + 11, cy + 12, cx + 13 + strideR * 0.5, cy + 22, cx + 12 + strideR, cy + 32, 7.2, '#475569', '#1e293b');
      // Fur-lined battle kilt & scarred chestplate
      shadedPoly(g, [[cx - 15, cy + 8], [cx + 15, cy + 8], [cx + 18, cy + 22], [cx - 18, cy + 22]], '#78350f', '#451a03', INK_OUTLINE, 1.7);
      shadedPoly(g, [[cx - 18, cy - 12], [cx + 18, cy - 12], [cx + 15, cy + 14], [cx - 15, cy + 14]], light, dark, INK_OUTLINE, 2.0, bright);
      // Crossed leather baldric + iron belt buckle
      g.strokeStyle = '#451a03'; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(cx - 15, cy - 11); g.lineTo(cx + 14, cy + 12); g.stroke();
      shadedPoly(g, [[cx - 6, cy + 8], [cx + 6, cy + 8], [cx + 5, cy + 15], [cx - 5, cy + 15]], '#facc15', '#a16207', INK_OUTLINE, 1.3);
      // Spiked riveted steel pauldrons
      shadedPoly(g, [[cx - 27, cy - 14], [cx - 13, cy - 16], [cx - 13, cy - 1], [cx - 28, cy - 3]], '#cbd5e1', '#475569', INK_OUTLINE, 1.8, '#ffffff');
      shadedPoly(g, [[cx + 13, cy - 16], [cx + 27, cy - 14], [cx + 28, cy - 3], [cx + 13, cy - 1]], '#cbd5e1', '#475569', INK_OUTLINE, 1.8, '#ffffff');
      poly(g, [[cx - 24, cy - 14], [cx - 29, cy - 23], [cx - 19, cy - 15]], '#e2e8f0', INK_OUTLINE, 1.3);
      poly(g, [[cx + 24, cy - 14], [cx + 29, cy - 23], [cx + 19, cy - 15]], '#e2e8f0', INK_OUTLINE, 1.3);
      // Horned Viking helm + braided beard + blazing crimson eyes
      drawCurvedHorn(g, cx - 11, cy - 22, cx - 26, cy - 27, cx - 25, cy - 38, 6.2, '#94a3b8', '#f8fafc');
      drawCurvedHorn(g, cx + 11, cy - 22, cx + 26, cy - 27, cx + 25, cy - 38, 6.2, '#94a3b8', '#f8fafc');
      shadedPoly(g, [[cx - 12, cy - 28], [cx + 12, cy - 28], [cx + 11, cy - 10], [cx - 11, cy - 10]], '#94a3b8', '#334155', INK_OUTLINE, 1.9, '#f1f5f9');
      shadedPoly(g, [[cx - 9, cy - 12], [cx + 9, cy - 12], [cx + 6, cy - 2], [cx, cy + 1], [cx - 6, cy - 2]], '#92400e', '#451a03', INK_OUTLINE, 1.4);
      drawGlowEye(g, cx - 4.8, cy - 18, 2.7, '#f87171', false);
      drawGlowEye(g, cx + 4.8, cy - 18, 2.7, '#f87171', false);
      // Massive double-headed steel battleaxe (swings forward on attack frame)
      g.save();
      g.translate(cx - 28 + atkThrust * 0.4, cy - 4);
      g.rotate(frameIdx === 3 ? -0.58 : -0.08);
      shadedPoly(g, [[-2, -30], [2, -30], [2, 26], [-2, 26]], '#92400e', '#451a03', INK_OUTLINE, 1.5);
      shadedPoly(g, [[-14, -28], [-2, -21], [-2, -7], [-14, -1], [-18, -14]], '#f8fafc', '#64748b', INK_OUTLINE, 1.8, '#ffffff');
      shadedPoly(g, [[14, -28], [2, -21], [2, -7], [14, -1], [18, -14]], '#f8fafc', '#64748b', INK_OUTLINE, 1.8, '#ffffff');
      g.restore();
      break;
    }

    case 'ruin_warlord': {
      // Billowing crimson war-cape behind champion
      shadedPoly(g, [[cx - 20, cy - 14], [cx + 20, cy - 14], [cx + 32, cy + 30], [cx + 12, cy + 25], [cx, cy + 31], [cx - 12, cy + 25], [cx - 32, cy + 30]], '#dc2626', '#450a0a', INK_OUTLINE, 2.0);
      // Gilded steel greaves
      drawArticulatedLeg(g, cx - 12, cy + 12, cx - 14 + strideL * 0.5, cy + 23, cx - 13 + strideL, cy + 33, 8.0, '#475569', '#1e293b');
      drawArticulatedLeg(g, cx + 12, cy + 12, cx + 14 + strideR * 0.5, cy + 23, cx + 13 + strideR, cy + 33, 8.0, '#475569', '#1e293b');
      // Heavy gilded warlord cuirass & lion-crest pauldrons
      shadedPoly(g, [[cx - 21, cy - 14], [cx + 21, cy - 14], [cx + 17, cy + 16], [cx - 17, cy + 16]], light, deep, INK_OUTLINE, 2.1, bright);
      shadedPoly(g, [[cx - 11, cy - 10], [cx + 11, cy - 10], [cx + 8, cy + 10], [cx, cy + 14], [cx - 8, cy + 10]], accLight, accDark, INK_OUTLINE, 1.5, '#ffffff');
      shadedPoly(g, [[cx - 31, cy - 18], [cx - 16, cy - 18], [cx - 16, cy - 1], [cx - 30, cy - 2]], '#facc15', '#713f12', INK_OUTLINE, 1.8, '#fef9c3');
      shadedPoly(g, [[cx + 16, cy - 18], [cx + 31, cy - 18], [cx + 30, cy - 2], [cx + 16, cy - 1]], '#facc15', '#713f12', INK_OUTLINE, 1.8, '#fef9c3');
      // Crowned warlord greathelm
      shadedPoly(g, [[cx - 13, cy - 31], [cx + 13, cy - 31], [cx + 12, cy - 11], [cx - 12, cy - 11]], '#64748b', '#1e293b', INK_OUTLINE, 2.0, '#e2e8f0');
      shadedPoly(g, [[cx - 14, cy - 31], [cx - 9, cy - 44], [cx - 3, cy - 33], [cx, cy - 46], [cx + 3, cy - 33], [cx + 9, cy - 44], [cx + 14, cy - 31]], '#fef08a', '#b45309', INK_OUTLINE, 1.7);
      drawGlowEye(g, cx - 5, cy - 21, 2.8, '#fef08a', false);
      drawGlowEye(g, cx + 5, cy - 21, 2.8, '#fef08a', false);
      // Colossal runed greatsword
      g.save();
      g.translate(cx - 30 + atkThrust * 0.5, cy + 4);
      g.rotate(frameIdx === 3 ? -0.62 : -0.08);
      shadedPoly(g, [[-5, -40], [0, -48], [5, -40], [4, 8], [-4, 8]], '#f8fafc', '#64748b', INK_OUTLINE, 1.8, '#ffffff');
      g.strokeStyle = '#facc15'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -36); g.lineTo(0, 4); g.stroke();
      shadedPoly(g, [[-11, 6], [11, 6], [11, 11], [-11, 11]], '#fde047', '#854d0e', INK_OUTLINE, 1.5);
      g.restore();
      // Emblazoned tower kite shield
      shadedPoly(g, [[cx + 16, cy - 10], [cx + 34, cy - 10], [cx + 33, cy + 14], [cx + 25, cy + 25], [cx + 17, cy + 14]], '#cbd5e1', '#334155', INK_OUTLINE, 2.0, '#ffffff');
      shadedPoly(g, [[cx + 21, cy - 4], [cx + 29, cy - 4], [cx + 28, cy + 11], [cx + 25, cy + 16], [cx + 22, cy + 11]], '#facc15', '#b45309', INK_OUTLINE, 1.2);
      break;
    }

    case 'shellback_crab': {
      // 6 multi-jointed crab legs that scuttle across frames
      [-1, 1].forEach((side) => {
        const sOff = side < 0 ? strideL * 0.7 : strideR * 0.7;
        [
          [-18, 4, -30, 0, -38, 12 + sOff],
          [-20, 10, -34, 8, -41, 21 - sOff],
          [-15, 16, -27, 17, -33, 29 + sOff * 0.8],
        ].forEach(([x0, y0, mx, my, x1, y1]) => {
          drawArticulatedLeg(g, cx + side * x0, cy + y0, cx + side * mx, cy + my, cx + side * x1, cy + y1, 4.4, dark, '#7c2d12');
        });
      });
      // Massive serrated pincer claws
      g.save();
      g.translate(cx - 26 + atkThrust * 0.4, cy - 6);
      g.rotate(frameIdx === 3 ? -0.35 : 0);
      shadedPoly(g, [[10, 6], [-8, -14], [-17, -6], [-11, 0], [-18, 5], [-6, 12], [9, 10]], bright, dark, INK_OUTLINE, 1.9, '#ffffff');
      g.restore();
      g.save();
      g.translate(cx + 26 - atkThrust * 0.2, cy - 6);
      g.rotate(frameIdx === 3 ? 0.35 : 0);
      shadedPoly(g, [[-10, 6], [8, -16], [19, -5], [11, 0], [18, 6], [6, 13], [-9, 10]], bright, dark, INK_OUTLINE, 1.9, '#ffffff');
      g.restore();
      // Scalloped armored carapace with dorsal ridges & spikes
      shadedPoly(g, [[cx - 24, cy + 4], [cx - 20, cy - 14], [cx - 10, cy - 23], [cx, cy - 26], [cx + 10, cy - 23], [cx + 20, cy - 14], [cx + 24, cy + 4], [cx + 16, cy + 17], [cx - 16, cy + 17]], bright, deep, INK_OUTLINE, 2.2, '#ffffff');
      shadedPoly(g, [[cx - 14, cy - 11], [cx, cy - 19], [cx + 14, cy - 11], [cx + 10, cy + 8], [cx - 10, cy + 8]], accLight, accDark, INK_OUTLINE, 1.5);
      // Shell spikes
      [-14, 0, 14].forEach((sx) => {
        poly(g, [[cx + sx - 3.5, cy - 19 + Math.abs(sx) * 0.25], [cx + sx, cy - 28 + Math.abs(sx) * 0.25], [cx + sx + 3.5, cy - 19 + Math.abs(sx) * 0.25]], '#fef3c7', INK_OUTLINE, 1.2);
      });
      // Stalked expressive crab eyes
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(cx - 8, cy - 16); g.lineTo(cx - 10, cy - 25); g.moveTo(cx + 8, cy - 16); g.lineTo(cx + 10, cy - 25); g.stroke();
      drawGlowEye(g, cx - 10, cy - 26, 3.4, '#ffffff', true);
      drawGlowEye(g, cx + 10, cy - 26, 3.4, '#ffffff', true);
      break;
    }

    case 'mire_croc': {
      // Sweeping ridged alligator tail
      shadedPoly(g, [[cx + 15, cy + 3], [cx + 38, cy - 5 + strideR * 0.6], [cx + 46, cy + 2 + strideR * 0.8], [cx + 37, cy + 12 + strideR * 0.4], [cx + 17, cy + 15]], col, deep, INK_OUTLINE, 1.9);
      // 4 clawed swamp legs
      drawArticulatedLeg(g, cx - 13, cy + 9, cx - 18 + strideL * 0.5, cy + 18, cx - 16 + strideL, cy + 26, 6.2, dark, '#14532d');
      drawArticulatedLeg(g, cx + 12, cy + 10, cx + 16 + strideR * 0.5, cy + 19, cx + 15 + strideR, cy + 26, 6.2, dark, '#14532d');
      // Muscular armored torso with cream underbelly & scale rows
      shadedEllipse(g, cx + 2, cy + 5, 22, 12.5, -0.05, light, col, deep, 2.0);
      shadedEllipse(g, cx + 2, cy + 11, 17, 5.5, 0, '#fef9c3', '#d9f99d', '#65a30d', 1.2);
      drawScaleRows(g, cx + 2, cy + 1, 5, 2, 3.4, '#052e16');
      // Dorsal scute ridge plates
      [-10, -2, 6, 14, 24].forEach((sx) => {
        shadedPoly(g, [[cx + sx - 4, cy - 5], [cx + sx, cy - 14], [cx + sx + 4, cy - 5]], accLight, accDark, INK_OUTLINE, 1.3);
      });
      // Gaping fanged crocodile jaws (snaps wide on frame 3!)
      const jawOpen = frameIdx === 3 ? 6 : 1.5;
      shadedPoly(g, [[cx - 14, cy + 4], [cx - 40 + atkThrust * 0.3, cy + 7 + jawOpen], [cx - 38 + atkThrust * 0.3, cy + 13 + jawOpen], [cx - 12, cy + 11]], col, deep, INK_OUTLINE, 1.8);
      shadedPoly(g, [[cx - 14, cy - 9], [cx - 43 + atkThrust * 0.3, cy - 3 - jawOpen * 0.4], [cx - 41 + atkThrust * 0.3, cy + 4 - jawOpen * 0.3], [cx - 13, cy + 5]], bright, dark, INK_OUTLINE, 1.9, '#ffffff');
      // Razor ivory fangs
      [-37, -31, -25, -19].forEach((tx) => {
        poly(g, [[cx + tx + atkThrust * 0.3, cy + 3], [cx + tx + 2 + atkThrust * 0.3, cy + 8.5], [cx + tx + 4 + atkThrust * 0.3, cy + 3]], '#fefce8', INK_OUTLINE, 0.9);
      });
      // Ridged brow & piercing yellow slit eye
      shadedEllipse(g, cx - 19, cy - 9, 5.5, 4.5, 0, light, col, dark, 1.5);
      drawGlowEye(g, cx - 19, cy - 9.5, 3.0, '#fde047', true);
      break;
    }

    case 'bog_witch': {
      // Patchwork tattered swamp shawl & skirt
      shadedPoly(g, [[cx - 14, cy - 5], [cx + 14, cy - 5], [cx + 22, cy + 28], [cx + 8, cy + 23], [cx, cy + 30], [cx - 8, cy + 24], [cx - 22, cy + 27]], light, deep, INK_OUTLINE, 2.0);
      shadedPoly(g, [[cx - 8, cy - 3], [cx + 8, cy - 3], [cx + 6, cy + 20], [cx - 6, cy + 20]], accLight, accDark, INK_OUTLINE, 1.3);
      // Gnarled crooked green hag face with hooked nose & cackling grin
      shadedEllipse(g, cx, cy - 11, 10.5, 9.5, 0, '#bef264', '#84cc16', '#3f6212', 1.8);
      poly(g, [[cx - 2, cy - 11], [cx + 3, cy - 11], [cx + 1, cy - 5]], '#65a30d', INK_OUTLINE, 1.1);
      // Wide-brimmed crooked witch hat with buckle & glowing mushroom
      shadedEllipse(g, cx, cy - 17, 25, 6.5, -0.05, col, dark, deep, 1.9);
      shadedPoly(g, [[cx - 13, cy - 17], [cx - 4, cy - 43], [cx + 12, cy - 37], [cx + 5, cy - 28], [cx + 13, cy - 17]], col, deep, INK_OUTLINE, 1.9, accLight);
      shadedPoly(g, [[cx - 12, cy - 21], [cx + 12, cy - 21], [cx + 13, cy - 17], [cx - 13, cy - 17]], '#a855f7', '#581c87', INK_OUTLINE, 1.2);
      shadedPoly(g, [[cx - 3, cy - 22], [cx + 3, cy - 22], [cx + 3, cy - 16], [cx - 3, cy - 16]], '#fde047', '#a16207', INK_OUTLINE, 1.0);
      drawGlowEye(g, cx - 4.2, cy - 12, 2.6, '#e879f9', false);
      drawGlowEye(g, cx + 4.2, cy - 12, 2.6, '#e879f9', false);
      // Twisted root staff with bubbling glowing poison orb
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 5.6;
      g.beginPath(); g.moveTo(cx + 21, cy + 27); g.quadraticCurveTo(cx + 26, cy + 4, cx + 23, cy - 18); g.stroke();
      g.strokeStyle = '#78350f'; g.lineWidth = 3.0;
      g.beginPath(); g.moveTo(cx + 21, cy + 27); g.quadraticCurveTo(cx + 26, cy + 4, cx + 23, cy - 18); g.stroke();
      drawGlowingOrb(g, cx + 23, cy - 23 + breathY, 7.2, '#d9f99d', '#65a30d');
      break;
    }

    case 'bog_matriarch': {
      // Swirling mossy root-vine mantle
      shadedPoly(g, [[cx - 21, cy - 11], [cx + 21, cy - 11], [cx + 30, cy + 31], [cx + 12, cy + 25], [cx, cy + 32], [cx - 12, cy + 25], [cx - 30, cy + 31]], light, deep, INK_OUTLINE, 2.1);
      shadedPoly(g, [[cx - 10, cy - 8], [cx + 10, cy - 8], [cx + 11, cy + 24], [cx, cy + 28], [cx - 11, cy + 24]], accLight, accDark, INK_OUTLINE, 1.4);
      // Branching stag antler crown with hanging bone fetishes
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 6.2;
      g.beginPath();
      g.moveTo(cx - 8, cy - 25); g.lineTo(cx - 23, cy - 44); g.moveTo(cx - 16, cy - 35); g.lineTo(cx - 29, cy - 32); g.moveTo(cx - 14, cy - 33); g.lineTo(cx - 13, cy - 45);
      g.moveTo(cx + 8, cy - 25); g.lineTo(cx + 23, cy - 44); g.moveTo(cx + 16, cy - 35); g.lineTo(cx + 29, cy - 32); g.moveTo(cx + 14, cy - 33); g.lineTo(cx + 13, cy - 45);
      g.stroke();
      g.strokeStyle = '#a16207'; g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(cx - 8, cy - 25); g.lineTo(cx - 23, cy - 44); g.moveTo(cx - 16, cy - 35); g.lineTo(cx - 29, cy - 32); g.moveTo(cx - 14, cy - 33); g.lineTo(cx - 13, cy - 45);
      g.moveTo(cx + 8, cy - 25); g.lineTo(cx + 23, cy - 44); g.moveTo(cx + 16, cy - 35); g.lineTo(cx + 29, cy - 32); g.moveTo(cx + 14, cy - 33); g.lineTo(cx + 13, cy - 45);
      g.stroke();
      // Matriarch sculpted visage & glowing twin venom spirit orbs
      shadedPoly(g, [[cx - 12, cy - 29], [cx + 12, cy - 29], [cx + 10, cy - 9], [cx, cy - 5], [cx - 10, cy - 9]], '#84cc16', '#365314', INK_OUTLINE, 1.9);
      drawGlowEye(g, cx - 4.8, cy - 19, 3.0, '#d9f99d', false);
      drawGlowEye(g, cx + 4.8, cy - 19, 3.0, '#d9f99d', false);
      drawGlowingOrb(g, cx - 30, cy - 2 + strideL * 0.7, 7.5, '#bef264', '#16a34a');
      drawGlowingOrb(g, cx + 30, cy - 2 + strideR * 0.7, 7.5, '#bef264', '#16a34a');
      break;
    }

    case 'magma_sentinel': {
      // Heavy cracked basalt legs
      drawArticulatedLeg(g, cx - 13, cy + 13, cx - 15 + strideL * 0.4, cy + 23, cx - 14 + strideL, cy + 33, 9.0, '#44403c', '#1c1917');
      drawArticulatedLeg(g, cx + 13, cy + 13, cx + 15 + strideR * 0.4, cy + 23, cx + 14 + strideR, cy + 33, 9.0, '#44403c', '#1c1917');
      // Hulking cracked volcanic torso with molten magma veins & core
      shadedPoly(g, [[cx - 24, cy - 16], [cx + 24, cy - 16], [cx + 18, cy + 16], [cx - 18, cy + 16]], '#57534e', '#1c1917', INK_OUTLINE, 2.3, '#a8a29e');
      // Glowing molten furnace core & cracks
      g.strokeStyle = '#fb923c'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(cx - 16, cy - 12); g.lineTo(cx - 6, cy - 3); g.moveTo(cx + 17, cy - 10); g.lineTo(cx + 6, cy - 2); g.moveTo(cx - 12, cy + 11); g.lineTo(cx, cy + 4); g.lineTo(cx + 13, cy + 12); g.stroke();
      drawGlowingOrb(g, cx, cy - 1, 7.5, '#fef08a', '#ea580c');
      // Floating rocky shoulders & blazing magma fists
      shadedPoly(g, [[cx - 37, cy - 19], [cx - 20, cy - 23], [cx - 21, cy - 3], [cx - 36, cy - 3]], '#78716c', '#292524', INK_OUTLINE, 1.9, '#d6d3d1');
      shadedPoly(g, [[cx + 20, cy - 23], [cx + 37, cy - 19], [cx + 36, cy - 3], [cx + 21, cy - 3]], '#78716c', '#292524', INK_OUTLINE, 1.9, '#d6d3d1');
      shadedPoly(g, [[cx - 38 + atkThrust * 0.6, cy + 3], [cx - 21 + atkThrust * 0.6, cy + 3], [cx - 22 + atkThrust * 0.6, cy + 21], [cx - 39 + atkThrust * 0.6, cy + 21]], '#fde047', '#c2410c', INK_OUTLINE, 1.9);
      shadedPoly(g, [[cx + 21, cy + 3], [cx + 38, cy + 3], [cx + 39, cy + 21], [cx + 22, cy + 21]], '#fde047', '#c2410c', INK_OUTLINE, 1.9);
      // Angular basalt monolith head with fiery ridge
      shadedPoly(g, [[cx - 12, cy - 32], [cx, cy - 37], [cx + 12, cy - 32], [cx + 10, cy - 14], [cx - 10, cy - 14]], '#57534e', '#1c1917', INK_OUTLINE, 2.0, '#a8a29e');
      drawGlowEye(g, cx - 4.8, cy - 23, 2.9, '#fef08a', false);
      drawGlowEye(g, cx + 4.8, cy - 23, 2.9, '#fef08a', false);
      break;
    }

    case 'volcanic_drake': {
      // Barbed whip dragon tail
      shadedPoly(g, [[cx + 12, cy + 10], [cx + 36, cy + 17], [cx + 44, cy + 6 + strideR * 0.5], [cx + 48, cy + 18 + strideR * 0.5], [cx + 35, cy + 25], [cx + 11, cy + 16]], col, deep, INK_OUTLINE, 1.9);
      // Wide ribbed fire-lit dragon wings that flap per frame
      drawRibbedWing(g, -1, cx - 8, cy - 8, 40, 32, '#fb923c', '#7f1d1d', '#450a0a', flapY);
      drawRibbedWing(g, 1, cx + 8, cy - 8, 40, 32, '#fb923c', '#7f1d1d', '#450a0a', flapY);
      // Taloned hind legs
      drawArticulatedLeg(g, cx - 12, cy + 11, cx - 15 + strideL * 0.4, cy + 22, cx - 14 + strideL, cy + 31, 6.4, dark, '#fef3c7');
      drawArticulatedLeg(g, cx + 12, cy + 11, cx + 15 + strideR * 0.4, cy + 22, cx + 14 + strideR, cy + 31, 6.4, dark, '#fef3c7');
      // Scaled dragon torso + glowing golden ribbed belly plates
      shadedEllipse(g, cx, cy + 2, 16, 16, 0, light, col, deep, 2.1);
      shadedPoly(g, [[cx - 8, cy - 8], [cx + 8, cy - 8], [cx + 7, cy + 14], [cx, cy + 18], [cx - 7, cy + 14]], '#fef08a', '#ea580c', INK_OUTLINE, 1.3);
      for (let ry = -4; ry <= 10; ry += 5) {
        g.strokeStyle = '#9a3412'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(cx - 6, cy + ry); g.lineTo(cx + 6, cy + ry); g.stroke();
      }
      // Sculpted horned dragon skull
      drawCurvedHorn(g, cx - 9, cy - 28, cx - 20, cy - 36, cx - 22, cy - 45, 5.5, '#d6d3d1', '#fef9c3');
      drawCurvedHorn(g, cx + 9, cy - 28, cx + 20, cy - 36, cx + 22, cy - 45, 5.5, '#d6d3d1', '#fef9c3');
      shadedPoly(g, [[cx - 13, cy - 30], [cx, cy - 34], [cx + 13, cy - 30], [cx + 10, cy - 11], [cx, cy - 7], [cx - 10, cy - 11]], bright, dark, INK_OUTLINE, 2.0, '#ffffff');
      // Fangs & glowing golden dragon eyes
      poly(g, [[cx - 6, cy - 11], [cx - 4.5, cy - 6], [cx - 3, cy - 11]], '#ffffff', INK_OUTLINE, 0.9);
      poly(g, [[cx + 3, cy - 11], [cx + 4.5, cy - 6], [cx + 6, cy - 11]], '#ffffff', INK_OUTLINE, 0.9);
      drawGlowEye(g, cx - 5.2, cy - 21, 2.8, '#fde047', true);
      drawGlowEye(g, cx + 5.2, cy - 21, 2.8, '#fde047', true);
      if (frameIdx === 3) {
        drawGlowingOrb(g, cx, cy - 6, 6.5, '#fef08a', '#f97316');
      }
      break;
    }

    case 'cinder_imp': {
      // Barbed devil tail
      g.strokeStyle = INK_OUTLINE; g.lineWidth = 3.8;
      g.beginPath(); g.moveTo(cx + 8, cy + 8); g.quadraticCurveTo(cx + 24, cy + 16, cx + 22, cy + 2); g.stroke();
      poly(g, [[cx + 19, cy + 2], [cx + 26, cy - 3], [cx + 25, cy + 5]], '#ef4444', INK_OUTLINE, 1.2);
      // Flickering flame wings
      drawRibbedWing(g, -1, cx - 7, cy - 3, 24, 19, '#fde047', '#ea580c', '#991b1b', flapY * 0.8);
      drawRibbedWing(g, 1, cx + 7, cy - 3, 24, 19, '#fde047', '#ea580c', '#991b1b', flapY * 0.8);
      // Imp torso & curled horns
      shadedEllipse(g, cx, cy + 1, 11, 13.5, 0, bright, col, deep, 1.9);
      drawCurvedHorn(g, cx - 7, cy - 14, cx - 15, cy - 22, cx - 12, cy - 29, 4.5, '#f97316', '#fef08a');
      drawCurvedHorn(g, cx + 7, cy - 14, cx + 15, cy - 22, cx + 12, cy - 29, 4.5, '#f97316', '#fef08a');
      drawGlowEye(g, cx - 4.2, cy - 6, 2.5, '#fef08a', false);
      drawGlowEye(g, cx + 4.2, cy - 6, 2.5, '#fef08a', false);
      drawGlowingOrb(g, cx - 14, cy + 6, 4.2, '#fef08a', '#f97316');
      break;
    }

    case 'crimson_sovereign': {
      // Colossal ribbed crimson demon-lord wings
      drawRibbedWing(g, -1, cx - 12, cy - 14, 46, 38, '#ef4444', '#450a0a', '#1c0404', flapY);
      drawRibbedWing(g, 1, cx + 12, cy - 14, 46, 38, '#ef4444', '#450a0a', '#1c0404', flapY);
      // Heavy demon legs & gilded obsidian greaves
      drawArticulatedLeg(g, cx - 14, cy + 13, cx - 16 + strideL * 0.4, cy + 25, cx - 15 + strideL, cy + 36, 9.5, '#450a0a', '#facc15');
      drawArticulatedLeg(g, cx + 14, cy + 13, cx + 16 + strideR * 0.4, cy + 25, cx + 15 + strideR, cy + 36, 9.5, '#450a0a', '#facc15');
      // Sovereign obsidian-and-gold armored chestplate with blazing furnace heart
      shadedPoly(g, [[cx - 24, cy - 17], [cx + 24, cy - 17], [cx + 19, cy + 18], [cx - 19, cy + 18]], '#991b1b', '#2a0404', INK_OUTLINE, 2.4, '#f87171');
      shadedPoly(g, [[cx - 13, cy - 13], [cx + 13, cy - 13], [cx + 9, cy + 11], [cx, cy + 16], [cx - 9, cy + 11]], '#fde047', '#b45309', INK_OUTLINE, 1.6, '#ffffff');
      drawGlowingOrb(g, cx, cy - 2, 6.2, '#ffffff', '#f97316');
      // Spiked demonic pauldrons
      shadedPoly(g, [[cx - 35, cy - 21], [cx - 18, cy - 21], [cx - 18, cy - 3], [cx - 34, cy - 5]], '#450a0a', '#1c0404', INK_OUTLINE, 1.9, '#facc15');
      shadedPoly(g, [[cx + 18, cy - 21], [cx + 35, cy - 21], [cx + 34, cy - 5], [cx + 18, cy - 3]], '#450a0a', '#1c0404', INK_OUTLINE, 1.9, '#facc15');
      // Grand swept demon horns & burning crown
      drawCurvedHorn(g, cx - 10, cy - 30, cx - 28, cy - 38, cx - 30, cy - 50, 7.2, '#b45309', '#fef08a');
      drawCurvedHorn(g, cx + 10, cy - 30, cx + 28, cy - 38, cx + 30, cy - 50, 7.2, '#b45309', '#fef08a');
      shadedPoly(g, [[cx - 14, cy - 33], [cx + 14, cy - 33], [cx + 12, cy - 13], [cx, cy - 9], [cx - 12, cy - 13]], '#450a0a', '#140202', INK_OUTLINE, 2.1, '#ef4444');
      drawGlowEye(g, cx - 5.5, cy - 23, 3.2, '#fef08a', false);
      drawGlowEye(g, cx + 5.5, cy - 23, 3.2, '#fef08a', false);
      // Blazing volcanic sovereign greatsword
      g.save();
      g.translate(cx - 35 + atkThrust * 0.5, cy + 5);
      g.rotate(frameIdx === 3 ? -0.68 : -0.06);
      shadedPoly(g, [[-6, -44], [0, -54], [6, -44], [5, 11], [-5, 11]], '#fef08a', '#dc2626', INK_OUTLINE, 2.0, '#ffffff');
      shadedPoly(g, [[-13, 9], [13, 9], [13, 15], [-13, 15]], '#facc15', '#92400e', INK_OUTLINE, 1.6);
      g.restore();
      break;
    }

    case 'void_stalker': {
      // Lashing twin-barbed shadow tail
      shadedPoly(g, [[cx + 15, cy + 3], [cx + 42, cy - 13 + strideR * 0.8], [cx + 38, cy + 3 + strideR * 0.5], [cx + 18, cy + 13]], accLight, deep, INK_OUTLINE, 1.8);
      // 4 sleek muscular panther legs with glowing scythe claws
      drawArticulatedLeg(g, cx - 16, cy + 8, cx - 20 + strideL * 0.6, cy + 19, cx - 18 + strideL, cy + 30, 5.4, deep, '#e879f9');
      drawArticulatedLeg(g, cx - 5, cy + 10, cx - 6 + strideR * 0.6, cy + 21, cx - 5 + strideR, cy + 31, 5.8, dark, '#e879f9');
      drawArticulatedLeg(g, cx + 10, cy + 10, cx + 12 + strideL * 0.6, cy + 21, cx + 11 + strideL, cy + 31, 5.8, dark, '#e879f9');
      drawArticulatedLeg(g, cx + 18, cy + 8, cx + 21 + strideR * 0.6, cy + 19, cx + 20 + strideR, cy + 30, 5.4, deep, '#e879f9');
      // Sleek void panther body + radiant crystal dorsal spines
      shadedEllipse(g, cx + 1, cy + 2, 22, 11.5, -0.08, light, col, deep, 2.0);
      [[-8, -19], [2, -21], [11, -17]].forEach(([sx, sy]) => {
        shadedPoly(g, [[cx + sx - 4, cy - 7], [cx + sx + 1, cy + sy], [cx + sx + 6, cy - 7]], '#f0abfc', '#7e22ce', INK_OUTLINE, 1.4);
      });
      // Predatory feline skull, swept horns & magenta eyes
      shadedPoly(g, [[cx - 34 + atkThrust * 0.3, cy - 10], [cx - 15, cy - 18], [cx - 10, cy], [cx - 28 + atkThrust * 0.3, cy + 5]], bright, dark, INK_OUTLINE, 1.9, '#f0abfc');
      drawCurvedHorn(g, cx - 18, cy - 16, cx - 12, cy - 27, cx - 5, cy - 31, 4.8, '#a855f7', '#f5d0fe');
      drawGlowEye(g, cx - 25 + atkThrust * 0.3, cy - 7, 2.9, '#f0abfc', false);
      drawGlowEye(g, cx - 17 + atkThrust * 0.3, cy - 7, 2.9, '#f0abfc', false);
      break;
    }

    case 'astral_behemoth': {
      // Orbiting cosmic gravity ring
      g.save();
      g.strokeStyle = '#38bdf8'; g.lineWidth = 2.0; g.globalAlpha = 0.7;
      g.beginPath(); g.ellipse(cx, cy - 4, 42, 12, -0.22, 0, Math.PI * 2); g.stroke();
      g.restore();
      // Heavy titan legs
      drawArticulatedLeg(g, cx - 14, cy + 13, cx - 16 + strideL * 0.4, cy + 24, cx - 15 + strideL, cy + 34, 9.2, '#312e81', '#0f172a');
      drawArticulatedLeg(g, cx + 14, cy + 13, cx + 16 + strideR * 0.4, cy + 24, cx + 15 + strideR, cy + 34, 9.2, '#312e81', '#0f172a');
      // Floating rune-etched monolith pauldrons
      shadedPoly(g, [[cx - 41, cy - 24], [cx - 24, cy - 29], [cx - 25, cy - 3], [cx - 42, cy - 4]], '#4f46e5', '#1e1b4b', INK_OUTLINE, 2.0, '#a5b4fc');
      shadedPoly(g, [[cx + 24, cy - 29], [cx + 41, cy - 24], [cx + 42, cy - 4], [cx + 25, cy - 3]], '#4f46e5', '#1e1b4b', INK_OUTLINE, 2.0, '#a5b4fc');
      // Astral torso & radiant cyan star-core
      shadedPoly(g, [[cx - 25, cy - 17], [cx + 25, cy - 17], [cx + 19, cy + 17], [cx - 19, cy + 17]], light, deep, INK_OUTLINE, 2.3, '#818cf8');
      drawGlowingOrb(g, cx, cy - 1, 8.2, '#e0f2fe', '#0284c7');
      // Radiant visor monolith head
      shadedPoly(g, [[cx - 12, cy - 34], [cx + 12, cy - 34], [cx + 11, cy - 16], [cx - 11, cy - 16]], '#312e81', '#0f172a', INK_OUTLINE, 2.0, '#818cf8');
      shadedPoly(g, [[cx - 9, cy - 26], [cx + 9, cy - 26], [cx + 7, cy - 21], [cx - 7, cy - 21]], '#ffffff', '#38bdf8', INK_OUTLINE, 1.1);
      // Colossal crystalline warhammer
      g.save();
      g.translate(cx + 30, cy - 4);
      g.rotate(frameIdx === 3 ? -0.55 : 0.08);
      shadedPoly(g, [[-2.5, -34], [2.5, -34], [2.5, 28], [-2.5, 28]], '#94a3b8', '#334155', INK_OUTLINE, 1.5);
      shadedPoly(g, [[-12, -39], [12, -39], [15, -29], [12, -20], [-12, -20], [-15, -29]], '#bae6fd', '#0284c7', INK_OUTLINE, 1.8, '#ffffff');
      g.restore();
      break;
    }

    case 'astral_rift_guardian': {
      // Rotating dual celestial astrolabe halos
      g.save();
      g.strokeStyle = '#fde047'; g.lineWidth = 3.0;
      g.beginPath(); g.arc(cx, cy - 14, 39, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#38bdf8'; g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(cx, cy - 14, 46, 16, -0.35 + (frameIdx === 1 ? 0.12 : frameIdx === 2 ? -0.12 : 0), 0, Math.PI * 2); g.stroke();
      g.restore();
      // Crystalline archon wings
      drawRibbedWing(g, -1, cx - 12, cy - 13, 44, 34, '#bae6fd', '#0369a1', '#facc15', flapY);
      drawRibbedWing(g, 1, cx + 12, cy - 13, 44, 34, '#bae6fd', '#0369a1', '#facc15', flapY);
      // Flowing starfield mantle
      shadedPoly(g, [[cx - 18, cy - 16], [cx + 18, cy - 16], [cx + 27, cy + 33], [cx + 10, cy + 27], [cx, cy + 35], [cx - 10, cy + 27], [cx - 27, cy + 33]], light, deep, INK_OUTLINE, 2.3, '#c084fc');
      drawGlowingOrb(g, cx, cy + 2, 8.5, '#f5d0fe', '#9333ea');
      // Crowned cosmic archon visage
      shadedPoly(g, [[cx - 13, cy - 35], [cx, cy - 47], [cx + 13, cy - 35], [cx + 11, cy - 15], [cx - 11, cy - 15]], '#312e81', '#0f172a', INK_OUTLINE, 2.1, '#facc15');
      drawGlowEye(g, cx - 5, cy - 25, 3.1, '#38bdf8', false);
      drawGlowEye(g, cx + 5, cy - 25, 3.1, '#38bdf8', false);
      // Sun-gold cosmic halberd
      g.save();
      g.translate(cx - 34 + atkThrust * 0.5, cy);
      g.rotate(frameIdx === 3 ? -0.6 : -0.05);
      shadedPoly(g, [[-2, -44], [2, -44], [2, 32], [-2, 32]], '#f8fafc', '#64748b', INK_OUTLINE, 1.5);
      shadedPoly(g, [[-11, -47], [0, -54], [10, -34], [0, -24], [-9, -35]], '#fef08a', '#d97706', INK_OUTLINE, 1.8, '#ffffff');
      g.restore();
      break;
    }

    case 'frost_stalker': {
      // Swept crystalline frost wolf tail
      shadedPoly(g, [[cx + 14, cy + 4], [cx + 40, cy - 9 + strideR * 0.6], [cx + 35, cy + 8 + strideR * 0.4], [cx + 17, cy + 14]], '#e0f2fe', '#0284c7', INK_OUTLINE, 1.8);
      // 4 articulated dire-wolf legs
      drawArticulatedLeg(g, cx - 15, cy + 8, cx - 19 + strideL * 0.6, cy + 19, cx - 17 + strideL, cy + 30, 5.6, dark, '#e0f2fe');
      drawArticulatedLeg(g, cx - 5, cy + 10, cx - 6 + strideR * 0.6, cy + 21, cx - 5 + strideR, cy + 31, 6.0, col, '#e0f2fe');
      drawArticulatedLeg(g, cx + 10, cy + 10, cx + 12 + strideL * 0.6, cy + 21, cx + 11 + strideL, cy + 31, 6.0, col, '#e0f2fe');
      drawArticulatedLeg(g, cx + 18, cy + 8, cx + 21 + strideR * 0.6, cy + 19, cx + 20 + strideR, cy + 30, 5.6, dark, '#e0f2fe');
      // Muscular frost-maned wolf body & translucent ice dorsal spines
      shadedEllipse(g, cx + 1, cy + 2, 22, 12, -0.05, bright, col, deep, 2.0);
      [[-10, -20], [0, -22], [10, -18]].forEach(([sx, sy]) => {
        shadedPoly(g, [[cx + sx - 4.5, cy - 7], [cx + sx, cy + sy], [cx + sx + 5.5, cy - 7]], '#ffffff', '#0284c7', INK_OUTLINE, 1.4);
      });
      // Dire wolf head, pointed ears & fanged muzzle
      shadedPoly(g, [[cx - 35 + atkThrust * 0.3, cy - 7], [cx - 15, cy - 18], [cx - 10, cy + 2], [cx - 28 + atkThrust * 0.3, cy + 6]], '#f0f9ff', col, INK_OUTLINE, 1.9, '#ffffff');
      shadedPoly(g, [[cx - 20, cy - 15], [cx - 16, cy - 28], [cx - 11, cy - 15]], '#e0f2fe', dark, INK_OUTLINE, 1.5);
      poly(g, [[cx - 30 + atkThrust * 0.3, cy + 4], [cx - 27 + atkThrust * 0.3, cy + 10], [cx - 24 + atkThrust * 0.3, cy + 4]], '#ffffff', INK_OUTLINE, 0.9);
      drawGlowEye(g, cx - 23 + atkThrust * 0.3, cy - 6, 2.8, '#67e8f9', false);
      break;
    }

    case 'glacier_golem': {
      // Heavy glacial crystal legs
      drawArticulatedLeg(g, cx - 13, cy + 13, cx - 15 + strideL * 0.4, cy + 24, cx - 14 + strideL, cy + 34, 9.2, '#0369a1', '#0c4a6e');
      drawArticulatedLeg(g, cx + 13, cy + 13, cx + 15 + strideR * 0.4, cy + 24, cx + 14 + strideR, cy + 34, 9.2, '#0369a1', '#0c4a6e');
      // Faceted crystalline ice torso + radiant frost-heart core
      shadedPoly(g, [[cx - 24, cy - 17], [cx + 24, cy - 17], [cx + 18, cy + 16], [cx - 18, cy + 16]], '#e0f2fe', '#0369a1', INK_OUTLINE, 2.2, '#ffffff');
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.globalAlpha = 0.65;
      g.beginPath(); g.moveTo(cx - 19, cy - 13); g.lineTo(cx, cy - 2); g.lineTo(cx + 19, cy - 13); g.moveTo(cx, cy - 2); g.lineTo(cx, cy + 14); g.stroke();
      g.globalAlpha = 1;
      drawGlowingOrb(g, cx, cy - 1, 7.5, '#ffffff', '#22d3ee');
      // Jagged icicle shoulders & massive frost boulder fists
      shadedPoly(g, [[cx - 38, cy - 25], [cx - 28, cy - 34], [cx - 20, cy - 22], [cx - 21, cy - 2], [cx - 36, cy - 3]], '#f0f9ff', '#0284c7', INK_OUTLINE, 1.9, '#ffffff');
      shadedPoly(g, [[cx + 20, cy - 22], [cx + 28, cy - 34], [cx + 38, cy - 25], [cx + 36, cy - 3], [cx + 21, cy - 2]], '#f0f9ff', '#0284c7', INK_OUTLINE, 1.9, '#ffffff');
      shadedPoly(g, [[cx - 38 + atkThrust * 0.6, cy + 4], [cx - 21 + atkThrust * 0.6, cy + 4], [cx - 22 + atkThrust * 0.6, cy + 22], [cx - 39 + atkThrust * 0.6, cy + 22]], '#e0f2fe', '#0369a1', INK_OUTLINE, 1.9);
      shadedPoly(g, [[cx + 21, cy + 4], [cx + 38, cy + 4], [cx + 39, cy + 22], [cx + 22, cy + 22]], '#e0f2fe', '#0369a1', INK_OUTLINE, 1.9);
      // Faceted crystal head
      shadedPoly(g, [[cx - 12, cy - 33], [cx, cy - 39], [cx + 12, cy - 33], [cx + 10, cy - 15], [cx - 10, cy - 15]], '#f0f9ff', '#0284c7', INK_OUTLINE, 2.0, '#ffffff');
      drawGlowEye(g, cx - 4.8, cy - 24, 2.8, '#22d3ee', false);
      drawGlowEye(g, cx + 4.8, cy - 24, 2.8, '#22d3ee', false);
      break;
    }

    case 'frostfang_yeti': {
      // Broad furred yeti legs
      drawArticulatedLeg(g, cx - 14, cy + 13, cx - 17 + strideL * 0.4, cy + 24, cx - 16 + strideL, cy + 34, 9.8, '#cbd5e1', '#475569');
      drawArticulatedLeg(g, cx + 14, cy + 13, cx + 17 + strideR * 0.4, cy + 24, cx + 16 + strideR, cy + 34, 9.8, '#cbd5e1', '#475569');
      // Hulking shaggy frost-ape torso with layered fur silhouette
      shadedPoly(g, [[cx - 27, cy - 16], [cx - 12, cy - 21], [cx + 12, cy - 21], [cx + 27, cy - 16], [cx + 22, cy + 16], [cx + 9, cy + 19], [cx, cy + 15], [cx - 9, cy + 19], [cx - 22, cy + 16]], '#ffffff', '#94a3b8', INK_OUTLINE, 2.2, '#ffffff');
      shadedEllipse(g, cx, cy + 2, 13, 10, 0, '#cbd5e1', '#94a3b8', '#64748b', 1.3);
      // Massive frost-knuckle gorilla arms
      shadedPoly(g, [[cx - 39 + atkThrust * 0.5, cy - 6], [cx - 23 + atkThrust * 0.5, cy - 10], [cx - 22 + atkThrust * 0.5, cy + 22], [cx - 38 + atkThrust * 0.5, cy + 22]], '#f8fafc', '#64748b', INK_OUTLINE, 2.0);
      shadedPoly(g, [[cx + 23, cy - 10], [cx + 39, cy - 6], [cx + 38, cy + 22], [cx + 22, cy + 22]], '#f8fafc', '#64748b', INK_OUTLINE, 2.0);
      // Curved glacier-ice horns + ferocious fanged ape face
      drawCurvedHorn(g, cx - 12, cy - 29, cx - 25, cy - 35, cx - 25, cy - 45, 6.2, '#38bdf8', '#e0f2fe');
      drawCurvedHorn(g, cx + 12, cy - 29, cx + 25, cy - 35, cx + 25, cy - 45, 6.2, '#38bdf8', '#e0f2fe');
      shadedEllipse(g, cx, cy - 22, 14.5, 11.5, 0, '#94a3b8', '#64748b', '#334155', 2.0);
      // Snarling jaw & fangs
      g.fillStyle = '#1e293b'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(cx, cy - 15, 7.5, 3.6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      poly(g, [[cx - 5.5, cy - 17], [cx - 3.5, cy - 12], [cx - 1.5, cy - 17]], '#ffffff', INK_OUTLINE, 0.9);
      poly(g, [[cx + 1.5, cy - 17], [cx + 3.5, cy - 12], [cx + 5.5, cy - 17]], '#ffffff', INK_OUTLINE, 0.9);
      drawGlowEye(g, cx - 5.5, cy - 24, 3.0, '#38bdf8', false);
      drawGlowEye(g, cx + 5.5, cy - 24, 3.0, '#38bdf8', false);
      break;
    }

    case 'ashhound_alpha': {
      // Blazing flame wolf tail
      shadedPoly(g, [[cx + 15, cy + 3], [cx + 42, cy - 10 + strideR * 0.7], [cx + 38, cy + 7 + strideR * 0.4], [cx + 18, cy + 13]], '#fef08a', '#ea580c', INK_OUTLINE, 1.8);
      // 4 charred basalt wolf legs with ember paws
      drawArticulatedLeg(g, cx - 15, cy + 8, cx - 19 + strideL * 0.6, cy + 19, cx - 17 + strideL, cy + 30, 5.8, '#292524', '#f97316');
      drawArticulatedLeg(g, cx - 5, cy + 10, cx - 6 + strideR * 0.6, cy + 21, cx - 5 + strideR, cy + 31, 6.2, '#1c1917', '#f97316');
      drawArticulatedLeg(g, cx + 10, cy + 10, cx + 12 + strideL * 0.6, cy + 21, cx + 11 + strideL, cy + 31, 6.2, '#1c1917', '#f97316');
      drawArticulatedLeg(g, cx + 18, cy + 8, cx + 21 + strideR * 0.6, cy + 19, cx + 20 + strideR, cy + 30, 5.8, '#292524', '#f97316');
      // Charred volcanic hound torso + glowing ember rib cracks & flame mane
      shadedEllipse(g, cx + 1, cy + 2, 23, 12.5, -0.05, '#57534e', '#292524', '#0c0a09', 2.0);
      g.strokeStyle = '#fb923c'; g.lineWidth = 2.0;
      [-4, 3, 10].forEach((rx) => {
        g.beginPath(); g.moveTo(cx + rx, cy - 4); g.lineTo(cx + rx - 2, cy + 8); g.stroke();
      });
      [[-10, -20], [0, -22], [10, -17]].forEach(([sx, sy]) => {
        shadedPoly(g, [[cx + sx - 5, cy - 6], [cx + sx, cy + sy], [cx + sx + 5, cy - 6]], '#fef08a', '#dc2626', INK_OUTLINE, 1.4);
      });
      // Horned hellhound skull with blazing golden eye & fangs
      shadedPoly(g, [[cx - 36 + atkThrust * 0.3, cy - 7], [cx - 15, cy - 18], [cx - 10, cy + 3], [cx - 29 + atkThrust * 0.3, cy + 6]], '#44403c', '#0c0a09', INK_OUTLINE, 2.0);
      drawCurvedHorn(g, cx - 18, cy - 16, cx - 11, cy - 27, cx - 4, cy - 30, 5.0, '#7c2d12', '#fde047');
      poly(g, [[cx - 31 + atkThrust * 0.3, cy + 4], [cx - 28 + atkThrust * 0.3, cy + 10], [cx - 25 + atkThrust * 0.3, cy + 4]], '#fef08a', INK_OUTLINE, 0.9);
      drawGlowEye(g, cx - 24 + atkThrust * 0.3, cy - 6, 3.0, '#fde047', false);
      break;
    }

    case 'dread_hydra': {
      // Colossal armored swamp reptile body & gleaming belly plates
      shadedEllipse(g, cx, cy + 14, 24, 15, 0, light, col, deep, 2.2);
      shadedPoly(g, [[cx - 12, cy + 6], [cx + 12, cy + 6], [cx + 10, cy + 27], [cx - 10, cy + 27]], accLight, accDark, INK_OUTLINE, 1.4);
      drawScaleRows(g, cx, cy + 9, 4, 3, 3.6, '#052e16');
      // 3 sinuous curving serpentine necks & distinct snapping fanged heads
      const heads: [number, number, number, number][] = [
        [-24 + strideL * 0.5, -26 + atkThrust * 0.25, -12, -8],
        [0, -37 + atkThrust * 0.4, 0, -12],
        [24 + strideR * 0.5, -26 + atkThrust * 0.25, 12, -8],
      ];
      heads.forEach(([hx, hy, nx, ny]) => {
        g.strokeStyle = INK_OUTLINE; g.lineWidth = 10.5;
        g.beginPath(); g.moveTo(cx + nx, cy + 6); g.quadraticCurveTo(cx + nx * 1.4, cy + ny, cx + hx, cy + hy + 6); g.stroke();
        g.strokeStyle = dark; g.lineWidth = 6.5;
        g.beginPath(); g.moveTo(cx + nx, cy + 6); g.quadraticCurveTo(cx + nx * 1.4, cy + ny, cx + hx, cy + hy + 6); g.stroke();
        // Fin crest behind each hydra head
        shadedPoly(g, [[cx + hx - 9, cy + hy - 2], [cx + hx, cy + hy - 14], [cx + hx + 9, cy + hy - 2]], '#a3e635', '#15803d', INK_OUTLINE, 1.4);
        shadedPoly(g, [[cx + hx - 9, cy + hy - 6], [cx + hx + 9, cy + hy - 6], [cx + hx + 7, cy + hy + 9], [cx + hx, cy + hy + 12], [cx + hx - 7, cy + hy + 9]], bright, dark, INK_OUTLINE, 1.8);
        poly(g, [[cx + hx - 4.5, cy + hy + 7], [cx + hx - 3, cy + hy + 12.5], [cx + hx - 1.5, cy + hy + 7]], '#fefce8', INK_OUTLINE, 0.8);
        poly(g, [[cx + hx + 1.5, cy + hy + 7], [cx + hx + 3, cy + hy + 12.5], [cx + hx + 4.5, cy + hy + 7]], '#fefce8', INK_OUTLINE, 0.8);
        drawGlowEye(g, cx + hx - 3.2, cy + hy, 2.2, '#bef264', false);
        drawGlowEye(g, cx + hx + 3.2, cy + hy, 2.2, '#bef264', false);
      });
      break;
    }

    case 'storm_wyvern': {
      // Lightning-barbed wyvern tail
      shadedPoly(g, [[cx + 12, cy + 10], [cx + 40, cy + 16], [cx + 47, cy + 4 + strideR * 0.6], [cx + 35, cy + 25], [cx + 11, cy + 16]], col, deep, INK_OUTLINE, 1.9);
      // Wide crackling tempest dragon wings
      drawRibbedWing(g, -1, cx - 8, cy - 8, 43, 34, '#7dd3fc', '#0369a1', '#0c4a6e', flapY);
      drawRibbedWing(g, 1, cx + 8, cy - 8, 43, 34, '#7dd3fc', '#0369a1', '#0c4a6e', flapY);
      // Lightning veins across wings
      g.strokeStyle = '#fef08a'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx - 18, cy - 16 + flapY * 0.5); g.lineTo(cx - 30, cy - 22 + flapY * 0.7); g.lineTo(cx - 38, cy - 14 + flapY * 0.6); g.stroke();
      g.beginPath(); g.moveTo(cx + 18, cy - 16 + flapY * 0.5); g.lineTo(cx + 30, cy - 22 + flapY * 0.7); g.lineTo(cx + 38, cy - 14 + flapY * 0.6); g.stroke();
      // Scaled azure chest & white-gold storm belly
      shadedEllipse(g, cx, cy + 2, 16, 16.5, 0, bright, col, deep, 2.1);
      shadedPoly(g, [[cx - 8, cy - 8], [cx + 8, cy - 8], [cx + 7, cy + 14], [cx, cy + 18], [cx - 7, cy + 14]], '#f0f9ff', '#38bdf8', INK_OUTLINE, 1.3);
      // Golden storm-horned wyvern head
      drawCurvedHorn(g, cx - 9, cy - 28, cx - 22, cy - 37, cx - 24, cy - 47, 5.5, '#eab308', '#fef9c3');
      drawCurvedHorn(g, cx + 9, cy - 28, cx + 22, cy - 37, cx + 24, cy - 47, 5.5, '#eab308', '#fef9c3');
      shadedPoly(g, [[cx - 13, cy - 30], [cx, cy - 35], [cx + 13, cy - 30], [cx + 10, cy - 11], [cx, cy - 7], [cx - 10, cy - 11]], '#e0f2fe', '#0284c7', INK_OUTLINE, 2.0, '#ffffff');
      drawGlowEye(g, cx - 5, cy - 21, 2.8, '#fef08a', false);
      drawGlowEye(g, cx + 5, cy - 21, 2.8, '#fef08a', false);
      break;
    }

    case 'obsidian_titan': {
      // Heavy jagged obsidian legs
      drawArticulatedLeg(g, cx - 14, cy + 13, cx - 16 + strideL * 0.4, cy + 24, cx - 15 + strideL, cy + 35, 9.8, '#292524', '#0c0a09');
      drawArticulatedLeg(g, cx + 14, cy + 13, cx + 16 + strideR * 0.4, cy + 24, cx + 15 + strideR, cy + 35, 9.8, '#292524', '#0c0a09');
      // Towering cracked obsidian chestplate with magma furnace core
      shadedPoly(g, [[cx - 26, cy - 17], [cx + 26, cy - 17], [cx + 20, cy + 18], [cx - 20, cy + 18]], '#44403c', '#0c0a09', INK_OUTLINE, 2.3, '#a8a29e');
      shadedPoly(g, [[cx - 10, cy - 10], [cx + 10, cy - 10], [cx + 7, cy + 10], [cx - 7, cy + 10]], '#fef08a', '#dc2626', INK_OUTLINE, 1.5);
      // Spiked furnace pauldrons
      shadedPoly(g, [[cx - 39, cy - 23], [cx - 21, cy - 24], [cx - 22, cy - 3], [cx - 40, cy - 5]], '#57534e', '#1c1917', INK_OUTLINE, 1.9, '#fb923c');
      shadedPoly(g, [[cx + 21, cy - 24], [cx + 39, cy - 23], [cx + 40, cy - 5], [cx + 22, cy - 3]], '#57534e', '#1c1917', INK_OUTLINE, 1.9, '#fb923c');
      // Horned obsidian iron mask
      drawCurvedHorn(g, cx - 11, cy - 31, cx - 21, cy - 37, cx - 20, cy - 45, 5.2, '#44403c', '#fb923c');
      drawCurvedHorn(g, cx + 11, cy - 31, cx + 21, cy - 37, cx + 20, cy - 45, 5.2, '#44403c', '#fb923c');
      shadedPoly(g, [[cx - 13, cy - 34], [cx + 13, cy - 34], [cx + 11, cy - 15], [cx - 11, cy - 15]], '#292524', '#0c0a09', INK_OUTLINE, 2.1);
      drawGlowEye(g, cx - 5, cy - 24, 3.0, '#fb923c', false);
      drawGlowEye(g, cx + 5, cy - 24, 3.0, '#fb923c', false);
      // Colossal spiked magma war-mace
      g.save();
      g.translate(cx + 32, cy - 2);
      g.rotate(frameIdx === 3 ? -0.58 : 0.08);
      shadedPoly(g, [[-2.5, -36], [2.5, -36], [2.5, 28], [-2.5, 28]], '#78350f', '#292524', INK_OUTLINE, 1.5);
      shadedPoly(g, [[-11, -43], [11, -43], [14, -33], [11, -23], [-11, -23], [-14, -33]], '#fde047', '#dc2626', INK_OUTLINE, 1.8, '#ffffff');
      g.restore();
      break;
    }

    case 'celestial_sentinel': {
      // Radiant solar halo
      g.save();
      g.strokeStyle = '#fde047'; g.lineWidth = 3.2;
      g.beginPath(); g.arc(cx, cy - 22, 29, 0, Math.PI * 2); g.stroke();
      g.restore();
      // Seraphic gold-and-cyan feathered wings
      drawRibbedWing(g, -1, cx - 11, cy - 13, 42, 32, '#fef08a', '#ca8a04', '#ffffff', flapY);
      drawRibbedWing(g, 1, cx + 11, cy - 13, 42, 32, '#fef08a', '#ca8a04', '#ffffff', flapY);
      // Gilded archon armor & sapphire chest gem
      drawArticulatedLeg(g, cx - 9, cy + 14, cx - 10 + strideL * 0.4, cy + 25, cx - 9 + strideL, cy + 34, 6.8, '#cbd5e1', '#facc15');
      drawArticulatedLeg(g, cx + 9, cy + 14, cx + 10 + strideR * 0.4, cy + 25, cx + 9 + strideR, cy + 34, 6.8, '#cbd5e1', '#facc15');
      shadedPoly(g, [[cx - 17, cy - 16], [cx + 17, cy - 16], [cx + 14, cy + 19], [cx - 14, cy + 19]], '#f8fafc', '#475569', INK_OUTLINE, 2.1, '#ffffff');
      drawGlowingOrb(g, cx, cy + 1, 7.2, '#e0f2fe', '#0284c7');
      // Winged golden helm
      shadedPoly(g, [[cx - 12, cy - 34], [cx, cy - 45], [cx + 12, cy - 34], [cx + 10, cy - 15], [cx - 10, cy - 15]], '#fef08a', '#b45309', INK_OUTLINE, 2.0, '#ffffff');
      drawGlowEye(g, cx - 4.5, cy - 24, 2.8, '#38bdf8', false);
      drawGlowEye(g, cx + 4.5, cy - 24, 2.8, '#38bdf8', false);
      // Radiant solar blade
      g.save();
      g.translate(cx - 32 + atkThrust * 0.5, cy + 2);
      g.rotate(frameIdx === 3 ? -0.6 : -0.06);
      shadedPoly(g, [[-4.5, -40], [0, -49], [4.5, -40], [3.5, 10], [-3.5, 10]], '#ffffff', '#eab308', INK_OUTLINE, 1.7);
      shadedPoly(g, [[-10, 8], [10, 8], [10, 13], [-10, 13]], '#facc15', '#854d0e', INK_OUTLINE, 1.4);
      g.restore();
      break;
    }

    default: {
      shadedPoly(g, [[cx - 16, cy - 14], [cx + 16, cy - 14], [cx + 14, cy + 18], [cx - 14, cy + 18]], light, deep, INK_OUTLINE, 2.0);
      drawGlowEye(g, cx - 5, cy - 6, 2.8, '#ffffff', true);
      drawGlowEye(g, cx + 5, cy - 6, 2.8, '#ffffff', true);
      break;
    }
  }

  g.restore();
}

/**
 * Draws an armored City / Outpost Area Guard Halberdier (120x120 inner canvas, 4 animation frames).
 * Features polished fluted steel plate, regional heraldic cape & tabard, plumed knight helm,
 * emblazoned kite shield, and a gleaming halberd that thrusts on frame 3.
 */
export function drawCityGuardModel(
  g: CanvasRenderingContext2D,
  armorColor: string,
  plumeColor: string,
  frameIdx: 0 | 1 | 2 | 3 = 0,
) {
  const cx = MONSTER_CELL_INNER / 2;
  const cy = MONSTER_CELL_INNER / 2 + 8;
  const armorLight = shadeHex(armorColor, 38);
  const armorDark = shadeHex(armorColor, -42);
  const plumeLight = shadeHex(plumeColor, 35);
  const plumeDark = shadeHex(plumeColor, -40);
  const strideL = frameIdx === 1 ? -4.5 : frameIdx === 2 ? 4.0 : frameIdx === 3 ? -3.0 : 0;
  const strideR = frameIdx === 1 ? 4.0 : frameIdx === 2 ? -4.5 : frameIdx === 3 ? 3.5 : 0;
  const atkThrust = frameIdx === 3 ? -10 : 0;

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Ground shadow
  g.fillStyle = 'rgba(8, 12, 24, 0.42)';
  g.beginPath();
  g.ellipse(cx, cy + 32, 24, 7.5, 0, 0, Math.PI * 2);
  g.fill();

  g.translate(cx, cy + 18);
  if (frameIdx === 1) {
    g.translate(-1.0, -1.8);
    g.rotate(-0.03);
  } else if (frameIdx === 2) {
    g.translate(1.0, 1.0);
    g.rotate(0.03);
  } else if (frameIdx === 3) {
    g.translate(-3.8, -2.0);
    g.rotate(-0.06);
  }
  g.translate(-cx, -(cy + 18));

  // Silver-gold halberd slash arc on attack frame
  if (frameIdx === 3) {
    g.save();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 4.4;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(cx - 12, cy - 4, 34, Math.PI * 0.72, Math.PI * 1.48);
    g.stroke();
    g.strokeStyle = '#fef08a';
    g.lineWidth = 2.0;
    g.beginPath();
    g.arc(cx - 14, cy - 4, 30, Math.PI * 0.78, Math.PI * 1.42);
    g.stroke();
    g.restore();
  }

  // Flowing regional guard cloak
  shadedPoly(g, [[cx - 16, cy - 12], [cx + 16, cy - 12], [cx + 22, cy + 26], [cx, cy + 29], [cx - 22, cy + 26]], plumeColor, plumeDark, INK_OUTLINE, 1.8);

  // Articulated steel greaves & sabatons
  drawArticulatedLeg(g, cx - 9, cy + 12, cx - 10 + strideL * 0.5, cy + 22, cx - 9 + strideL, cy + 32, 6.8, armorDark, '#1e293b');
  drawArticulatedLeg(g, cx + 9, cy + 12, cx + 10 + strideR * 0.5, cy + 22, cx + 9 + strideR, cy + 32, 6.8, armorDark, '#1e293b');

  // Fluted steel cuirass + regional heraldic tabard + gold belt
  shadedPoly(g, [[cx - 16, cy - 12], [cx + 16, cy - 12], [cx + 14, cy + 14], [cx - 14, cy + 14]], armorLight, armorDark, INK_OUTLINE, 2.0, '#ffffff');
  shadedPoly(g, [[cx - 8, cy - 9], [cx + 8, cy - 9], [cx + 7, cy + 19], [cx, cy + 23], [cx - 7, cy + 19]], plumeLight, plumeDark, INK_OUTLINE, 1.4, '#fef08a');
  // Gold crest chevron on tabard
  poly(g, [[cx, cy - 4], [cx + 4.5, cy + 2], [cx, cy + 8], [cx - 4.5, cy + 2]], '#facc15', INK_OUTLINE, 1.0);
  shadedPoly(g, [[cx - 14, cy + 8], [cx + 14, cy + 8], [cx + 14, cy + 12], [cx - 14, cy + 12]], '#facc15', '#854d0e', INK_OUTLINE, 1.2);

  // Gold-trimmed layered pauldrons
  shadedPoly(g, [[cx - 25, cy - 14], [cx - 13, cy - 15], [cx - 13, cy - 1], [cx - 24, cy - 2]], armorLight, armorDark, INK_OUTLINE, 1.8, '#facc15');
  shadedPoly(g, [[cx + 13, cy - 15], [cx + 25, cy - 14], [cx + 24, cy - 2], [cx + 13, cy - 1]], armorLight, armorDark, INK_OUTLINE, 1.8, '#facc15');

  // Sweeping regional helm plume
  shadedPoly(g, [[cx - 2, cy - 32], [cx + 6, cy - 46], [cx + 18, cy - 42], [cx + 15, cy - 32], [cx + 5, cy - 30]], plumeLight, plumeDark, INK_OUTLINE, 1.6);

  // Polished steel knight visor helm with gold crown rim
  shadedPoly(g, [[cx - 11, cy - 30], [cx, cy - 35], [cx + 11, cy - 30], [cx + 10, cy - 12], [cx, cy - 9], [cx - 10, cy - 12]], armorLight, armorDark, INK_OUTLINE, 2.0, '#ffffff');
  // Visor eye slit + stern determined eyes
  poly(g, [[cx - 8, cy - 23], [cx + 8, cy - 23], [cx + 7, cy - 18.5], [cx - 7, cy - 18.5]], '#0f172a', INK_OUTLINE, 1.0);
  drawGlowEye(g, cx - 3.6, cy - 20.8, 1.7, '#e0f2fe', false);
  drawGlowEye(g, cx + 3.6, cy - 20.8, 1.7, '#e0f2fe', false);

  // Gleaming polearm / Royal Halberd (thrusts/slashes forward on frame 3)
  g.save();
  g.translate(cx - 26 + atkThrust * 0.6, cy);
  g.rotate(frameIdx === 3 ? -0.62 : -0.05);
  shadedPoly(g, [[-2, -40], [2, -40], [2, 30], [-2, 30]], '#a16207', '#451a03', INK_OUTLINE, 1.4);
  // Halberd spear tip + crescent axe head + back spike
  shadedPoly(g, [[-3, -40], [0, -52], [3, -40]], '#ffffff', '#94a3b8', INK_OUTLINE, 1.5);
  shadedPoly(g, [[-2, -39], [-15, -36], [-17, -26], [-11, -18], [-2, -22]], '#f8fafc', '#64748b', INK_OUTLINE, 1.7, '#ffffff');
  poly(g, [[2, -34], [10, -31], [2, -28]], '#facc15', INK_OUTLINE, 1.3);
  g.restore();

  // Emblazoned City Kite Shield on right arm
  shadedPoly(g, [[cx + 14, cy - 9], [cx + 31, cy - 9], [cx + 30, cy + 12], [cx + 22.5, cy + 22], [cx + 15, cy + 12]], plumeLight, plumeDark, INK_OUTLINE, 2.0, '#facc15');
  // Gold shield border & star emblem
  g.strokeStyle = '#facc15'; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(cx + 17, cy - 6); g.lineTo(cx + 28, cy - 6); g.lineTo(cx + 27, cy + 10); g.lineTo(cx + 22.5, cy + 17); g.lineTo(cx + 18, cy + 10); g.closePath(); g.stroke();
  poly(g, [[cx + 22.5, cy - 2], [cx + 26, cy + 4], [cx + 22.5, cy + 10], [cx + 19, cy + 4]], '#fef08a', INK_OUTLINE, 1.0);

  g.restore();
}

/**
 * Draws highly detailed, dynamically animated 2D pet companion models (84x84 inner box, 4 distinct frames).
 */
export function drawPetModel(g: CanvasRenderingContext2D, def: PetDef, frameIdx: 0 | 1 | 2 | 3 = 0) {
  const cx = 42;
  const cy = 46;
  const darkCol = shadeHex(def.color, -34);
  const lightCol = shadeHex(def.color, 26);
  const brightAcc = shadeHex(def.accent, 22);
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  if (def.id === 'scarlet_swift') {
    // Dynamic crested phoenix-songbird with full 4-frame sweeping wing beats & golden tail plumes
    const hoverY = frameIdx === 1 ? -5 : frameIdx === 2 ? -2 : frameIdx === 3 ? 2 : -1;
    const wingY = frameIdx === 1 ? -22 : frameIdx === 2 ? -7 : frameIdx === 3 ? 11 : -13;
    const wingTipX = frameIdx === 1 ? 26 : frameIdx === 2 ? 31 : frameIdx === 3 ? 24 : 29;
    const tailWag = frameIdx === 1 ? -3 : frameIdx === 3 ? 3 : 0;

    // Ground shadow scales inversely with hover height
    g.fillStyle = 'rgba(10, 8, 22, 0.28)';
    g.beginPath(); g.ellipse(cx, cy + 24, 14 - hoverY * 0.4, 4.5, 0, 0, Math.PI * 2); g.fill();

    g.translate(0, hoverY);

    // Sweeping back tail feathers (3 layered plumes)
    poly(g, [[cx - 5, cy + 8], [cx - 17 + tailWag, cy + 20], [cx - 7 + tailWag, cy + 16]], '#b91c1c', INK_OUTLINE, 1.5);
    poly(g, [[cx, cy + 9], [cx + tailWag, cy + 24], [cx + 6 + tailWag, cy + 15]], def.accent, INK_OUTLINE, 1.5);
    poly(g, [[cx + 5, cy + 8], [cx + 16 + tailWag, cy + 20], [cx + 8 + tailWag, cy + 15]], '#dc2626', INK_OUTLINE, 1.5);

    // Left & Right sweeping multi-feather wings
    poly(
      g,
      [[cx - 8, cy - 3], [cx - wingTipX, cy + wingY], [cx - wingTipX + 4, cy + wingY + 11], [cx - 12, cy + 7]],
      def.color,
      INK_OUTLINE,
      1.8,
    );
    poly(
      g,
      [[cx - 10, cy - 1], [cx - wingTipX + 4, cy + wingY + 4], [cx - wingTipX + 8, cy + wingY + 11], [cx - 13, cy + 5]],
      def.accent,
      INK_OUTLINE,
      1.2,
    );
    poly(
      g,
      [[cx + 8, cy - 3], [cx + wingTipX, cy + wingY], [cx + wingTipX - 4, cy + wingY + 11], [cx + 12, cy + 7]],
      def.color,
      INK_OUTLINE,
      1.8,
    );
    poly(
      g,
      [[cx + 10, cy - 1], [cx + wingTipX - 4, cy + wingY + 4], [cx + wingTipX - 8, cy + wingY + 11], [cx + 13, cy + 5]],
      def.accent,
      INK_OUTLINE,
      1.2,
    );

    // Rounded aerodynamic torso + warm cream-gold breast plumage
    g.fillStyle = def.color;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 1.9;
    g.beginPath(); g.ellipse(cx, cy + 2, 12.5, 13.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fef3c7';
    g.beginPath(); g.ellipse(cx, cy + 5, 7.5, 8.5, 0, 0, Math.PI * 2); g.fill();

    // Head & regal 3-feather fiery crest
    poly(g, [[cx - 4, cy - 14], [cx - 8, cy - 26], [cx, cy - 16]], def.accent, INK_OUTLINE, 1.4);
    poly(g, [[cx - 1, cy - 15], [cx + 1, cy - 29], [cx + 4, cy - 15]], '#f97316', INK_OUTLINE, 1.4);
    poly(g, [[cx + 3, cy - 14], [cx + 10, cy - 24], [cx + 6, cy - 12]], def.accent, INK_OUTLINE, 1.3);
    g.fillStyle = lightCol;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(cx, cy - 8, 9.5, 0, Math.PI * 2); g.fill(); g.stroke();

    // Golden hooked beak + bright expressive eyes + subtle wing spark
    poly(g, [[cx - 3.5, cy - 7], [cx + 3.5, cy - 7], [cx, cy - 0.5]], '#facc15', INK_OUTLINE, 1.4);
    drawGlowEye(g, cx - 4.5, cy - 9.5, 2.3, '#ffffff', true);
    drawGlowEye(g, cx + 4.5, cy - 9.5, 2.3, '#ffffff', true);
    // Tiny tucked talons
    g.strokeStyle = '#f59e0b'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - 4, cy + 14); g.lineTo(cx - 6, cy + 18);
    g.moveTo(cx + 4, cy + 14); g.lineTo(cx + 6, cy + 18);
    g.stroke();
  } else if (def.id === 'bog_salamander') {
    // Expressive glowing river salamander with undulating tail, stepping webbed paws & glowing gill-frills
    const stepA = frameIdx === 1 ? -3 : frameIdx === 3 ? 3 : 0;
    const stepB = -stepA;
    const tailCurve = frameIdx === 1 ? -7 : frameIdx === 2 ? 0 : frameIdx === 3 ? 7 : 3;
    const gillPulse = frameIdx === 1 || frameIdx === 3 ? 2 : 0;

    g.fillStyle = 'rgba(10, 8, 22, 0.34)';
    g.beginPath(); g.ellipse(cx + 2, cy + 20, 21, 6, 0, 0, Math.PI * 2); g.fill();

    // Long curved amphibious tail with bioluminescent fin ridge
    poly(
      g,
      [
        [cx + 10, cy + 5],
        [cx + 25, cy + 2 + tailCurve * 0.4],
        [cx + 36, cy + 8 + tailCurve],
        [cx + 26, cy + 16 + tailCurve * 0.5],
        [cx + 9, cy + 14],
      ],
      darkCol,
      INK_OUTLINE,
      1.8,
    );
    poly(
      g,
      [
        [cx + 12, cy + 4],
        [cx + 25, cy + tailCurve * 0.4],
        [cx + 34, cy + 6 + tailCurve],
        [cx + 23, cy + 9 + tailCurve * 0.4],
      ],
      def.accent,
      INK_OUTLINE,
      1.1,
    );

    // Webbed stepping legs
    poly(g, [[cx - 15 + stepA, cy + 10], [cx - 8 + stepA, cy + 10], [cx - 10 + stepA, cy + 21], [cx - 19 + stepA, cy + 21]], darkCol, INK_OUTLINE, 1.6);
    poly(g, [[cx + 6 + stepB, cy + 11], [cx + 14 + stepB, cy + 11], [cx + 16 + stepB, cy + 21], [cx + 6 + stepB, cy + 21]], darkCol, INK_OUTLINE, 1.6);

    // Plump rounded torso with pale jade belly and glowing lime dorsal spots
    g.fillStyle = def.color;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 2.0;
    g.beginPath(); g.ellipse(cx, cy + 7, 17, 11.5, -0.08, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#dcfce7';
    g.beginPath(); g.ellipse(cx - 2, cy + 11, 11, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = brightAcc;
    g.beginPath();
    g.arc(cx - 2, cy + 2, 2.8, 0, Math.PI * 2);
    g.arc(cx + 6, cy + 4, 2.3, 0, Math.PI * 2);
    g.arc(cx + 12, cy + 7, 1.8, 0, Math.PI * 2);
    g.fill();

    // Axolotl-inspired glowing gill-frills fanning out behind head
    const gillOffsets = [-10, -4, 2];
    for (const gy of gillOffsets) {
      poly(
        g,
        [[cx - 12, cy - 3 + gy * 0.5], [cx - 25 - gillPulse, cy - 9 + gy], [cx - 21 - gillPulse, cy - 2 + gy]],
        def.accent,
        INK_OUTLINE,
        1.3,
      );
      poly(
        g,
        [[cx + 3, cy - 4 + gy * 0.5], [cx + 16 + gillPulse, cy - 10 + gy], [cx + 13 + gillPulse, cy - 3 + gy]],
        def.accent,
        INK_OUTLINE,
        1.3,
      );
    }

    // Broad cheerful amphibian head
    g.fillStyle = lightCol;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 1.9;
    g.beginPath(); g.ellipse(cx - 5, cy - 4, 13, 10, 0.05, 0, Math.PI * 2); g.fill(); g.stroke();
    // Friendly smile & luminous golden eyes
    g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx - 5, cy - 1, 5.5, 0.2, Math.PI - 0.2); g.stroke();
    drawGlowEye(g, cx - 10, cy - 6, 2.6, '#fef08a', true);
    drawGlowEye(g, cx, cy - 6, 2.6, '#fef08a', true);
  } else if (def.id === 'ruin_stalker') {
    // Sleek Shadow Fox familiar with bounding stride, huge swaying twin-wisp plume tail & arcane collar
    const boundY = frameIdx === 1 ? -4 : frameIdx === 3 ? -2 : 0;
    const legSpread = frameIdx === 1 ? 6 : frameIdx === 3 ? -5 : frameIdx === 2 ? 2 : 0;
    const tailSway = frameIdx === 1 ? -6 : frameIdx === 2 ? -2 : frameIdx === 3 ? 6 : 2;

    g.fillStyle = 'rgba(10, 8, 22, 0.34)';
    g.beginPath(); g.ellipse(cx, cy + 21, 19 - Math.abs(boundY) * 0.4, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, boundY);

    // Sweeping giant celestial fox tail with glowing violet-white tip
    poly(
      g,
      [
        [cx + 8, cy + 6],
        [cx + 22, cy - 8 + tailSway * 0.5],
        [cx + 35, cy - 16 + tailSway],
        [cx + 32, cy + 2 + tailSway * 0.7],
        [cx + 16, cy + 13],
      ],
      def.color,
      INK_OUTLINE,
      1.9,
    );
    poly(
      g,
      [
        [cx + 23, cy - 8 + tailSway * 0.5],
        [cx + 35, cy - 16 + tailSway],
        [cx + 32, cy - 2 + tailSway * 0.7],
        [cx + 24, cy - 1 + tailSway * 0.5],
      ],
      def.accent,
      INK_OUTLINE,
      1.3,
    );

    // Bounding fox legs (back pair + front pair)
    poly(g, [[cx + 5, cy + 9], [cx + 11, cy + 9], [cx + 14 + legSpread, cy + 21], [cx + 8 + legSpread, cy + 21]], darkCol, INK_OUTLINE, 1.6);
    poly(g, [[cx - 11, cy + 9], [cx - 5, cy + 9], [cx - 8 - legSpread, cy + 21], [cx - 14 - legSpread, cy + 21]], darkCol, INK_OUTLINE, 1.6);

    // Sleek arched torso & luminous silver-lavender ruff collar
    g.fillStyle = def.color;
    g.strokeStyle = INK_OUTLINE;
    g.lineWidth = 1.9;
    g.beginPath(); g.ellipse(cx + 1, cy + 5, 14.5, 9.5, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
    poly(g, [[cx - 13, cy + 1], [cx - 4, cy + 12], [cx + 4, cy + 4], [cx - 2, cy - 5]], '#e0e7ff', INK_OUTLINE, 1.5);

    // Tall pointed arcane ears (with bright glowing inner rune)
    poly(g, [[cx - 14, cy - 9], [cx - 20, cy - 28], [cx - 5, cy - 14]], def.color, INK_OUTLINE, 1.8);
    poly(g, [[cx - 14, cy - 11], [cx - 17, cy - 23], [cx - 8, cy - 14]], def.accent, INK_OUTLINE, 1.1);
    poly(g, [[cx - 1, cy - 11], [cx + 5, cy - 28], [cx + 7, cy - 10]], def.color, INK_OUTLINE, 1.8);
    poly(g, [[cx + 1, cy - 12], [cx + 4, cy - 23], [cx + 5, cy - 12]], def.accent, INK_OUTLINE, 1.1);

    // Sharp fox head & snout
    poly(
      g,
      [[cx - 17, cy - 7], [cx - 8, cy - 16], [cx + 5, cy - 14], [cx + 7, cy - 3], [cx - 5, cy + 3], [cx - 18, cy - 1]],
      lightCol,
      INK_OUTLINE,
      1.9,
    );
    // Dark nose tip + glowing magenta eyes + floating arcane orb wisp
    g.fillStyle = '#0f172a';
    g.beginPath(); g.arc(cx - 16.5, cy - 2.5, 2.1, 0, Math.PI * 2); g.fill();
    drawGlowEye(g, cx - 10.5, cy - 7.5, 2.5, '#f0abfc', false);
    drawGlowEye(g, cx - 1.5, cy - 7.5, 2.5, '#f0abfc', false);
    // Orbiting phantom wisp spark
    const wx = cx + 22 + Math.cos(frameIdx * 1.57) * 5;
    const wy = cy - 16 + Math.sin(frameIdx * 1.57) * 4;
    g.fillStyle = 'rgba(232, 121, 249, 0.45)';
    g.beginPath(); g.arc(wx, wy, 4.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(wx, wy, 2.0, 0, Math.PI * 2); g.fill();
  } else if (def.id === 'basalt_hound') {
    // Heavy volcanic armored hound with pulsing molten fissures, curved basalt horns & heavy trotting paws
    const step = frameIdx === 1 ? 4 : frameIdx === 3 ? -4 : 0;
    const bob = frameIdx === 1 || frameIdx === 3 ? -2 : 0;
    const magmaBright = frameIdx % 2 === 1 ? '#fef08a' : '#fb923c';

    g.fillStyle = 'rgba(10, 8, 22, 0.38)';
    g.beginPath(); g.ellipse(cx, cy + 22, 22, 6.5, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, bob);

    // Flaming spiky obsidian tail
    poly(g, [[cx + 12, cy + 2], [cx + 28, cy - 8 + step * 0.5], [cx + 24, cy + 7]], '#292524', INK_OUTLINE, 1.8);
    poly(g, [[cx + 22, cy - 4 + step * 0.5], [cx + 33, cy - 13 + step * 0.6], [cx + 26, cy + 1]], magmaBright, INK_OUTLINE, 1.3);

    // Heavy stone-armored legs with molten ankle bands
    poly(g, [[cx + 6, cy + 9], [cx + 15, cy + 9], [cx + 16 - step, cy + 22], [cx + 7 - step, cy + 22]], '#292524', INK_OUTLINE, 1.9);
    poly(g, [[cx - 14, cy + 9], [cx - 5, cy + 9], [cx - 6 + step, cy + 22], [cx - 15 + step, cy + 22]], '#292524', INK_OUTLINE, 1.9);
    g.fillStyle = magmaBright;
    g.fillRect(cx + 8 - step * 0.6, cy + 17, 6, 2.5);
    g.fillRect(cx - 13 + step * 0.6, cy + 17, 6, 2.5);

    // Armored basalt body + glowing magma shoulder mane
    poly(
      g,
      [[cx - 17, cy - 4], [cx + 14, cy - 6], [cx + 19, cy + 8], [cx + 12, cy + 15], [cx - 15, cy + 15]],
      '#44403c',
      INK_OUTLINE,
      2.1,
    );
    // Glowing lava veins across back plates
    g.strokeStyle = magmaBright; g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - 8, cy - 4); g.lineTo(cx - 2, cy + 5); g.lineTo(cx + 7, cy + 2);
    g.moveTo(cx + 2, cy - 5); g.lineTo(cx + 11, cy + 7);
    g.stroke();
    // Fiery spiked collar mane
    poly(g, [[cx - 16, cy - 7], [cx - 8, cy - 14], [cx + 2, cy - 7], [cx - 6, cy + 6]], def.color, INK_OUTLINE, 1.7);

    // Curved volcanic horns & heavy armored hound head
    poly(g, [[cx - 14, cy - 12], [cx - 23, cy - 26], [cx - 8, cy - 17]], '#1c1917', INK_OUTLINE, 1.8);
    poly(g, [[cx - 2, cy - 13], [cx + 6, cy - 26], [cx + 4, cy - 12]], '#1c1917', INK_OUTLINE, 1.8);
    poly(
      g,
      [[cx - 19, cy - 12], [cx + 3, cy - 14], [cx + 6, cy + 2], [cx - 10, cy + 6], [cx - 21, cy + 1]],
      '#292524',
      INK_OUTLINE,
      2.0,
    );
    // Glowing jaw vent & blazing eyes
    poly(g, [[cx - 18, cy + 1], [cx - 9, cy + 1], [cx - 12, cy + 5]], magmaBright, INK_OUTLINE, 1.1);
    drawGlowEye(g, cx - 13, cy - 6.5, 2.7, '#fef08a', false);
    drawGlowEye(g, cx - 3, cy - 6.5, 2.7, '#fef08a', false);
  } else if (def.id === 'crystal_drake' || def.id === 'astral_wyrm') {
    // Winged drake / wyrm: crystal shards for the drake, star-speckled void body for the wyrm
    const wyrm = def.id === 'astral_wyrm';
    const flap = frameIdx === 1 ? -12 : frameIdx === 3 ? 6 : -3;
    const bob = frameIdx === 1 ? -3 : frameIdx === 3 ? 1 : 0;
    g.fillStyle = 'rgba(10, 8, 22, 0.34)';
    g.beginPath(); g.ellipse(cx, cy + 22, 18, 5, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, bob);
    // Wings
    poly(g, [[cx - 4, cy - 2], [cx - 30, cy + flap - 8], [cx - 22, cy + flap + 6], [cx - 8, cy + 6]], shadeHex(def.color, -40), INK_OUTLINE, 1.8);
    poly(g, [[cx + 4, cy - 2], [cx + 28, cy + flap - 8], [cx + 20, cy + flap + 6], [cx + 8, cy + 6]], shadeHex(def.color, -40), INK_OUTLINE, 1.8);
    // Tail
    poly(g, [[cx + 6, cy + 8], [cx + 28, cy + 16], [cx + 18, cy + 18], [cx + 4, cy + 14]], def.color, INK_OUTLINE, 1.6);
    poly(g, [[cx + 26, cy + 13], [cx + 34, cy + 14], [cx + 27, cy + 20]], def.accent, INK_OUTLINE, 1.2);
    // Body and belly
    poly(g, [[cx - 10, cy - 4], [cx + 10, cy - 4], [cx + 12, cy + 14], [cx, cy + 20], [cx - 12, cy + 14]], def.color, INK_OUTLINE, 2.0);
    poly(g, [[cx - 5, cy + 2], [cx + 5, cy + 2], [cx + 6, cy + 14], [cx, cy + 17], [cx - 6, cy + 14]], def.accent, INK_OUTLINE, 0);
    // Head with horns/crystals
    poly(g, [[cx - 9, cy - 22], [cx + 9, cy - 22], [cx + 11, cy - 6], [cx - 11, cy - 6]], def.color, INK_OUTLINE, 2.0);
    poly(g, [[cx - 8, cy - 21], [cx - 14, cy - 33], [cx - 3, cy - 22]], def.accent, INK_OUTLINE, 1.5);
    poly(g, [[cx + 8, cy - 21], [cx + 14, cy - 33], [cx + 3, cy - 22]], def.accent, INK_OUTLINE, 1.5);
    drawGlowEye(g, cx - 5, cy - 15, 2.4, wyrm ? '#e0e7ff' : '#fef08a', false);
    drawGlowEye(g, cx + 5, cy - 15, 2.4, wyrm ? '#e0e7ff' : '#fef08a', false);
    if (wyrm) {
      g.fillStyle = '#ffffff';
      g.fillRect(cx - 6, cy + 4, 1.6, 1.6);
      g.fillRect(cx + 3, cy + 9, 1.6, 1.6);
      g.fillRect(cx - 2, cy - 1, 1.6, 1.6);
    }
  } else if (def.id === 'ancient_treant') {
    // Walking sapling-giant with bark body, leafy crown and glowing eyes
    const step = frameIdx === 1 ? 3 : frameIdx === 3 ? -3 : 0;
    const sway = frameIdx === 1 ? -2 : frameIdx === 3 ? 2 : 0;
    g.fillStyle = 'rgba(10, 8, 22, 0.34)';
    g.beginPath(); g.ellipse(cx, cy + 22, 18, 5, 0, 0, Math.PI * 2); g.fill();
    // Root legs
    poly(g, [[cx - 12, cy + 8], [cx - 4, cy + 8], [cx - 5 + step, cy + 22], [cx - 15 + step, cy + 22]], '#713f12', INK_OUTLINE, 1.8);
    poly(g, [[cx + 4, cy + 8], [cx + 12, cy + 8], [cx + 15 - step, cy + 22], [cx + 5 - step, cy + 22]], '#713f12', INK_OUTLINE, 1.8);
    // Arms
    poly(g, [[cx - 11, cy - 6], [cx - 24, cy + 2 + sway], [cx - 22, cy + 8 + sway], [cx - 9, cy + 2]], '#854d0e', INK_OUTLINE, 1.7);
    poly(g, [[cx + 11, cy - 6], [cx + 24, cy + 2 - sway], [cx + 22, cy + 8 - sway], [cx + 9, cy + 2]], '#854d0e', INK_OUTLINE, 1.7);
    // Trunk body
    poly(g, [[cx - 12, cy - 8], [cx + 12, cy - 8], [cx + 14, cy + 12], [cx - 14, cy + 12]], '#92400e', INK_OUTLINE, 2.0);
    g.strokeStyle = '#451a03'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(cx - 5, cy - 6); g.lineTo(cx - 3, cy + 10); g.moveTo(cx + 5, cy - 6); g.lineTo(cx + 6, cy + 10); g.stroke();
    // Leafy crown
    g.fillStyle = def.color; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.8;
    for (const [lx, ly, lr] of [[-9, -16, 8], [0, -22, 9], [9, -16, 8]] as const) {
      g.beginPath(); g.arc(cx + lx, cy + ly + sway * 0.4, lr, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.fillStyle = def.accent;
    g.beginPath(); g.arc(cx - 2, cy - 24, 2.4, 0, Math.PI * 2); g.arc(cx + 8, cy - 15, 2, 0, Math.PI * 2); g.fill();
    drawGlowEye(g, cx - 5, cy - 2, 2.3, '#fde047', false);
    drawGlowEye(g, cx + 5, cy - 2, 2.3, '#fde047', false);
  } else {
    // Mini Crimson Sovereign — regal hovering dragonet with 4-frame wing beats, gold crown horns, chest core & tail flame!
    const hoverY = frameIdx === 1 ? -6 : frameIdx === 2 ? -2 : frameIdx === 3 ? 2 : -1;
    const wY = frameIdx === 1 ? -24 : frameIdx === 2 ? -8 : frameIdx === 3 ? 9 : -15;
    const wX = frameIdx === 1 ? 30 : frameIdx === 2 ? 35 : frameIdx === 3 ? 26 : 32;
    const flameFlip = frameIdx % 2 === 1 ? 1.25 : 0.9;

    g.fillStyle = 'rgba(10, 8, 22, 0.34)';
    g.beginPath(); g.ellipse(cx, cy + 25, 18 - hoverY * 0.4, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, hoverY);

    // Sweeping crimson dragon wings (membranes + gold wing-claws)
    poly(
      g,
      [[cx - 7, cy - 4], [cx - wX, cy + wY], [cx - wX + 3, cy + wY + 14], [cx - 19, cy + wY + 18], [cx - 10, cy + 8]],
      '#7f1d1d',
      INK_OUTLINE,
      1.9,
    );
    poly(
      g,
      [[cx - 9, cy - 2], [cx - wX + 5, cy + wY + 4], [cx - 18, cy + wY + 14], [cx - 11, cy + 5]],
      '#dc2626',
      INK_OUTLINE,
      1.1,
    );
    poly(
      g,
      [[cx + 7, cy - 4], [cx + wX, cy + wY], [cx + wX - 3, cy + wY + 14], [cx + 19, cy + wY + 18], [cx + 10, cy + 8]],
      '#7f1d1d',
      INK_OUTLINE,
      1.9,
    );
    poly(
      g,
      [[cx + 9, cy - 2], [cx + wX - 5, cy + wY + 4], [cx + 18, cy + wY + 14], [cx + 11, cy + 5]],
      '#dc2626',
      INK_OUTLINE,
      1.1,
    );

    // Curled dragon tail with burning sovereign flame tip
    poly(g, [[cx + 7, cy + 12], [cx + 22, cy + 16], [cx + 28, cy + 7], [cx + 22, cy + 10], [cx + 9, cy + 7]], '#991b1b', INK_OUTLINE, 1.7);
    poly(
      g,
      [[cx + 25, cy + 7], [cx + 29, cy - 5 * flameFlip], [cx + 33, cy + 6], [cx + 28, cy + 10]],
      '#facc15',
      INK_OUTLINE,
      1.3,
    );

    // Armored dragonet torso with golden belly plates & glowing core gem
    poly(g, [[cx - 11, cy - 6], [cx + 11, cy - 6], [cx + 13, cy + 14], [cx, cy + 19], [cx - 13, cy + 14]], def.color, INK_OUTLINE, 2.0);
    poly(g, [[cx - 6, cy - 2], [cx + 6, cy - 2], [cx + 5, cy + 14], [cx - 5, cy + 14]], '#f59e0b', INK_OUTLINE, 1.3);
    poly(g, [[cx, cy + 1], [cx + 4, cy + 6], [cx, cy + 11], [cx - 4, cy + 6]], '#fef08a', INK_OUTLINE, 1.1);

    // Regal Sovereign horned crown & fierce dragon head
    poly(g, [[cx - 7, cy - 16], [cx - 16, cy - 30], [cx - 3, cy - 19]], def.accent, INK_OUTLINE, 1.7);
    poly(g, [[cx + 7, cy - 16], [cx + 16, cy - 30], [cx + 3, cy - 19]], def.accent, INK_OUTLINE, 1.7);
    poly(g, [[cx - 2, cy - 18], [cx, cy - 28], [cx + 2, cy - 18]], '#fef08a', INK_OUTLINE, 1.3);
    poly(
      g,
      [[cx - 11, cy - 17], [cx + 11, cy - 17], [cx + 12, cy - 5], [cx, cy - 1], [cx - 12, cy - 5]],
      lightCol,
      INK_OUTLINE,
      2.0,
    );
    drawGlowEye(g, cx - 5, cy - 11, 2.7, '#fef08a', false);
    drawGlowEye(g, cx + 5, cy - 11, 2.7, '#fef08a', false);
  }
  g.restore();
}

/**
 * Draws tidy, finely crafted pitched-roof town buildings indicating closed/residential structures (96x96).
 */
export function drawClosedBuildingModel(g: CanvasRenderingContext2D, b: BuildingDef) {
  const sz = MODEL_CELL_INNER;
  const cx = sz / 2;
  const roof = b.roofColor || '#7f1d1d';
  const trim = b.trimColor || '#e2d4bc';
  const darkRoof = shadeHex(roof, -26);
  const lightRoof = shadeHex(roof, 18);
  const plaster = '#e8dfd1';
  const plasterShade = '#d6c9b4';

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Crisp grounded cast shadow beneath building footprint
  g.fillStyle = 'rgba(10, 10, 22, 0.36)';
  g.beginPath();
  g.roundRect(7, 22, sz - 12, sz - 24, 5);
  g.fill();

  // Dressed stone foundation plinth along bottom edge
  poly(g, [[9, sz - 15], [sz - 9, sz - 15], [sz - 9, sz - 7], [9, sz - 7]], '#64748b', INK_OUTLINE, 1.8);
  g.strokeStyle = 'rgba(20, 24, 34, 0.35)'; g.lineWidth = 1.1;
  for (let sx = 22; sx < sz - 14; sx += 14) {
    g.beginPath(); g.moveTo(sx, sz - 15); g.lineTo(sx, sz - 7); g.stroke();
  }

  // Tidy half-timbered plaster front facade wall
  poly(g, [[10, 54], [sz - 10, 54], [sz - 10, sz - 15], [10, sz - 15]], plaster, INK_OUTLINE, 2.0);
  // Subtle underside eave shadow cast onto plaster wall
  g.fillStyle = plasterShade;
  g.fillRect(11, 55, sz - 22, 6);

  // Dark oak timber framing posts & corner beams
  g.fillStyle = '#5c3a21';
  g.fillRect(10, 54, 4.5, sz - 69);
  g.fillRect(sz - 14.5, 54, 4.5, sz - 69);
  g.fillRect(cx - 12, 54, 3, sz - 69);
  g.fillRect(cx + 9, 54, 3, sz - 69);

  // Arched oak front door with stone sill, iron strap hinges & brass ring handle
  g.fillStyle = '#4a2810';
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(cx - 8, sz - 13);
  g.lineTo(cx - 8, 66);
  g.arc(cx, 66, 8, Math.PI, 0);
  g.lineTo(cx + 8, sz - 13);
  g.closePath();
  g.fill();
  g.stroke();
  // Door plank seam & brass knocker
  g.strokeStyle = 'rgba(15, 10, 8, 0.45)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(cx, 59); g.lineTo(cx, sz - 14); g.stroke();
  g.fillStyle = '#facc15';
  g.beginPath(); g.arc(cx + 4.2, 72, 1.8, 0, Math.PI * 2); g.fill();

  // Warm mullioned paned windows with wooden shutters & flowerboxes
  const drawWindow = (wx: number) => {
    // Shutters
    poly(g, [[wx - 3.5, 62], [wx, 62], [wx, 74], [wx - 3.5, 74]], darkRoof, INK_OUTLINE, 1.1);
    poly(g, [[wx + 12, 62], [wx + 15.5, 62], [wx + 15.5, 74], [wx + 12, 74]], darkRoof, INK_OUTLINE, 1.1);
    // Warm sunlit glass pane + cross mullions
    poly(g, [[wx, 62], [wx + 12, 62], [wx + 12, 74], [wx, 74]], '#fde68a', INK_OUTLINE, 1.4);
    g.strokeStyle = '#5c3a21'; g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(wx + 6, 62); g.lineTo(wx + 6, 74);
    g.moveTo(wx, 68); g.lineTo(wx + 12, 68);
    g.stroke();
    // Wooden windowsill & subtle greenery
    poly(g, [[wx - 2, 74], [wx + 14, 74], [wx + 13, 77.5], [wx - 1, 77.5]], '#78350f', INK_OUTLINE, 1.1);
  };
  drawWindow(18);
  drawWindow(sz - 30);

  // Full pitched shingled roof with clean overhang & bargeboard trim
  poly(g, [[5, 57], [15, 16], [sz - 15, 16], [sz - 5, 57]], roof, INK_OUTLINE, 2.2);
  // Subtle left sunlit slope & right shaded slope
  poly(g, [[8, 55], [17, 19], [cx, 19], [cx, 55]], lightRoof, INK_OUTLINE, 0.9);
  poly(g, [[cx, 19], [sz - 17, 19], [sz - 8, 55], [cx, 55]], darkRoof, INK_OUTLINE, 0.9);

  // Crisp overlapping shingle courses
  g.strokeStyle = 'rgba(18, 12, 24, 0.28)';
  g.lineWidth = 1.2;
  for (let row = 0; row < 5; row++) {
    const ry = 24 + row * 6.5;
    const inset = 15 - row * 1.8;
    g.beginPath();
    g.moveTo(inset, ry);
    g.lineTo(sz - inset, ry);
    g.stroke();
    for (let sx = inset + 6 + (row % 2) * 5; sx < sz - inset - 4; sx += 11) {
      g.beginPath(); g.moveTo(sx, ry - 6.5); g.lineTo(sx, ry); g.stroke();
    }
  }

  // Timber eaves trim & roof ridge beam with finials
  poly(g, [[5, 55], [sz - 5, 55], [sz - 6, 59], [6, 59]], trim, INK_OUTLINE, 1.4);
  poly(g, [[13, 14], [sz - 13, 14], [sz - 13, 19.5], [13, 19.5]], '#5c3a21', INK_OUTLINE, 1.7);
  // Neat dressed-stone chimney with brick cap
  poly(g, [[sz - 28, 8], [sz - 18, 8], [sz - 18, 28], [sz - 28, 28]], '#64748b', INK_OUTLINE, 1.7);
  poly(g, [[sz - 30, 6], [sz - 16, 6], [sz - 16, 10.5], [sz - 30, 10.5]], '#94a3b8', INK_OUTLINE, 1.5);

  g.restore();
}

function drawLandmarkModel(g: CanvasRenderingContext2D, kind: string, col: string, cx: number, cy: number) {
  const dark = shadeHex(col, -45);
  const light = shadeHex(col, 40);
  const ink = INK_OUTLINE;
  const stone = '#57534e';
  const stoneDark = '#292524';
  const glow = (x: number, y: number, r: number, c: string) => {
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, c);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  switch (kind) {
    case 'founders_oak': {
      poly(g, [[cx - 9, cy + 26], [cx - 6, cy - 4], [cx + 6, cy - 4], [cx + 10, cy + 26]], '#6b4222', ink, 2.2);
      g.fillStyle = dark; g.beginPath(); g.arc(cx + 8, cy - 14, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(cx - 6, cy - 20, 27, 0, Math.PI * 2); g.fill();
      g.fillStyle = light; g.beginPath(); g.arc(cx - 12, cy - 28, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fde047';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(cx - 18 + i * 8, cy - 24 + (i % 2) * 14, 2, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'elderroot_arch': {
      g.strokeStyle = '#4d2f17'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(cx - 24, cy + 26); g.bezierCurveTo(cx - 28, cy - 30, cx + 28, cy - 30, cx + 24, cy + 26); g.stroke();
      g.strokeStyle = col; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx - 24, cy + 26); g.bezierCurveTo(cx - 28, cy - 30, cx + 28, cy - 30, cx + 24, cy + 26); g.stroke();
      glow(cx, cy + 6, 16, 'rgba(163,230,53,0.55)');
      break;
    }
    case 'sun_obelisk': {
      poly(g, [[cx - 11, cy + 26], [cx - 7, cy - 30], [cx, cy - 38], [cx + 7, cy - 30], [cx + 11, cy + 26]], '#d6b98a', ink, 2.2);
      poly(g, [[cx, cy - 38], [cx + 7, cy - 30], [cx + 11, cy + 26], [cx + 2, cy + 26]], '#b8955f', ink, 1.4);
      glow(cx, cy - 10, 12, col);
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy - 10, 5, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'frost_spire': {
      poly(g, [[cx - 22, cy + 26], [cx - 12, cy - 6], [cx - 5, cy + 26]], '#bae6fd', ink, 1.8);
      poly(g, [[cx - 12, cy + 26], [cx, cy - 40], [cx + 12, cy + 26]], '#e0f2fe', ink, 2.2);
      poly(g, [[cx + 4, cy + 26], [cx + 14, cy - 12], [cx + 24, cy + 26]], '#93c5fd', ink, 1.8);
      poly(g, [[cx, cy - 40], [cx + 12, cy + 26], [cx + 2, cy + 26]], '#7dd3fc', ink, 1.2);
      break;
    }
    case 'drowned_lighthouse': {
      poly(g, [[cx - 12, cy + 26], [cx - 8, cy - 22], [cx + 8, cy - 22], [cx + 12, cy + 26]], '#e5e7eb', ink, 2.2);
      poly(g, [[cx - 11, cy + 4], [cx + 11, cy + 4], [cx + 11, cy + 12], [cx - 11, cy + 12]], '#0e7490', ink, 1.2);
      poly(g, [[cx - 10, cy - 22], [cx + 10, cy - 22], [cx + 6, cy - 32], [cx - 6, cy - 32]], '#334155', ink, 1.8);
      glow(cx, cy - 27, 20, 'rgba(34,211,238,0.7)');
      g.fillStyle = '#67e8f9'; g.fillRect(cx - 4, cy - 30, 8, 6);
      g.fillStyle = 'rgba(34,211,238,0.45)'; g.fillRect(cx - 30, cy + 22, 60, 5);
      break;
    }
    case 'rift_monolith': {
      glow(cx, cy - 6, 30, 'rgba(192,132,252,0.55)');
      poly(g, [[cx - 12, cy + 18], [cx - 9, cy - 34], [cx + 8, cy - 38], [cx + 13, cy + 14]], '#2e1065', ink, 2.2);
      poly(g, [[cx - 4, cy + 10], [cx - 2, cy - 26], [cx + 3, cy - 28], [cx + 5, cy + 8]], col, ink, 1.2);
      break;
    }
    case 'sky_beacon': {
      poly(g, [[cx - 9, cy + 26], [cx - 5, cy - 14], [cx + 5, cy - 14], [cx + 9, cy + 26]], '#475569', ink, 2.2);
      poly(g, [[cx - 14, cy - 14], [cx + 14, cy - 14], [cx + 10, cy - 20], [cx - 10, cy - 20]], '#1e293b', ink, 1.6);
      glow(cx, cy - 30, 24, 'rgba(96,165,250,0.75)');
      poly(g, [[cx, cy - 44], [cx + 7, cy - 26], [cx, cy - 20], [cx - 7, cy - 26]], col, ink, 1.4);
      break;
    }
    case 'sunken_idol': {
      poly(g, [[cx - 18, cy + 26], [cx - 15, cy - 20], [cx + 15, cy - 20], [cx + 18, cy + 26]], '#0f766e', ink, 2.2);
      poly(g, [[cx - 20, cy - 20], [cx + 20, cy - 20], [cx + 14, cy - 34], [cx - 14, cy - 34]], '#115e59', ink, 1.8);
      g.fillStyle = col; g.fillRect(cx - 9, cy - 12, 5, 6); g.fillRect(cx + 4, cy - 12, 5, 6);
      g.fillStyle = '#042f2e'; g.fillRect(cx - 7, cy + 2, 14, 4);
      g.fillStyle = 'rgba(94,234,212,0.5)'; g.fillRect(cx - 24, cy + 24, 48, 4);
      break;
    }
    case 'magma_colossus': {
      poly(g, [[cx - 24, cy + 26], [cx - 20, cy - 10], [cx - 10, cy - 22], [cx + 10, cy - 22], [cx + 20, cy - 10], [cx + 24, cy + 26]], '#44403c', ink, 2.4);
      poly(g, [[cx - 8, cy - 40], [cx + 8, cy - 40], [cx + 10, cy - 22], [cx - 10, cy - 22]], '#57534e', ink, 2.0);
      glow(cx, cy, 22, 'rgba(249,115,22,0.65)');
      g.strokeStyle = col; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx - 12, cy - 8); g.lineTo(cx - 2, cy + 6); g.lineTo(cx + 8, cy - 4); g.lineTo(cx + 14, cy + 14); g.stroke();
      g.fillStyle = '#fb923c'; g.fillRect(cx - 5, cy - 33, 3, 3); g.fillRect(cx + 3, cy - 33, 3, 3);
      break;
    }
    case 'gloam_spire': {
      glow(cx, cy - 10, 26, 'rgba(167,139,250,0.4)');
      poly(g, [[cx - 12, cy + 26], [cx - 4, cy - 40], [cx + 4, cy - 40], [cx + 12, cy + 26]], '#1c1233', ink, 2.2);
      poly(g, [[cx - 22, cy + 26], [cx - 14, cy - 8], [cx - 8, cy + 26]], '#2e1065', ink, 1.8);
      poly(g, [[cx + 8, cy + 26], [cx + 14, cy - 14], [cx + 22, cy + 26]], '#2e1065', ink, 1.8);
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy - 36, 3.5, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'hollow_throne': {
      poly(g, [[cx - 20, cy + 26], [cx - 20, cy - 8], [cx - 14, cy - 36], [cx + 14, cy - 36], [cx + 20, cy - 8], [cx + 20, cy + 26]], '#1c1233', ink, 2.4);
      poly(g, [[cx - 12, cy + 26], [cx - 12, cy - 2], [cx + 12, cy - 2], [cx + 12, cy + 26]], '#0b0618', ink, 1.6);
      glow(cx, cy - 18, 14, 'rgba(139,92,246,0.7)');
      g.fillStyle = '#fb7185'; g.beginPath(); g.arc(cx - 5, cy - 18, 2, 0, Math.PI * 2); g.arc(cx + 5, cy - 18, 2, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'black_maw': {
      glow(cx, cy, 38, 'rgba(126,34,206,0.5)');
      g.fillStyle = '#050208'; g.beginPath(); g.ellipse(cx, cy + 6, 26, 20, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = ink; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = '#d8b4fe';
      for (let i = -3; i <= 3; i++) {
        poly(g, [[cx + i * 7 - 3, cy - 12], [cx + i * 7 + 3, cy - 12], [cx + i * 7, cy - 2]], '#ddd6fe', ink, 1.0);
        poly(g, [[cx + i * 7 - 3, cy + 24], [cx + i * 7 + 3, cy + 24], [cx + i * 7, cy + 14]], '#ddd6fe', ink, 1.0);
      }
      break;
    }
    case 'aether_gate': {
      glow(cx, cy, 28, 'rgba(168,85,247,0.55)');
      poly(g, [[cx - 28, cy + 26], [cx - 28, cy - 30], [cx - 16, cy - 36], [cx - 16, cy + 26]], stone, ink, 2.2);
      poly(g, [[cx + 16, cy + 26], [cx + 16, cy - 36], [cx + 28, cy - 30], [cx + 28, cy + 26]], stone, ink, 2.2);
      poly(g, [[cx - 30, cy - 30], [cx + 30, cy - 30], [cx + 24, cy - 42], [cx - 24, cy - 42]], stoneDark, ink, 2.0);
      g.fillStyle = 'rgba(88,28,135,0.8)'; g.fillRect(cx - 16, cy - 28, 32, 54);
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy - 36, 3, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'tombstone': {
      glow(cx, cy, 24, 'rgba(239,68,68,0.45)');
      poly(g, [[cx - 12, cy + 24], [cx - 12, cy - 8], [cx - 6, cy - 18], [cx + 6, cy - 18], [cx + 12, cy - 8], [cx + 12, cy + 24]], '#94a3b8', ink, 2.2);
      g.strokeStyle = '#ef4444'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx, cy + 6); g.moveTo(cx - 6, cy - 6); g.lineTo(cx + 6, cy - 6); g.stroke();
      break;
    }
    default: {
      poly(g, [[cx - 14, cy + 26], [cx - 10, cy - 30], [cx + 10, cy - 30], [cx + 14, cy + 26]], stone, ink, 2.2);
      glow(cx, cy - 6, 14, dark);
      g.fillStyle = light; g.beginPath(); g.arc(cx, cy - 6, 4, 0, Math.PI * 2); g.fill();
    }
  }
}
/**
 * Draws rich, detailed 2D RPG stations, stores, shrines, grand ornate waypoints, campfires, training dummies, trees, and rocks (96x96).
 */
export function drawWorldPropModel(g: CanvasRenderingContext2D, o: WorldObject) {
  const cx = MODEL_CELL_INNER / 2;
  const cy = MODEL_CELL_INNER / 2 + 6;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Soft ground shadow (grand waypoint gets wider dais shadow)
  g.fillStyle = 'rgba(12, 10, 24, 0.34)';
  if (o.type === 'waypoint') {
    g.beginPath(); g.ellipse(cx, cy + 28, 38, 12, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath(); g.ellipse(cx, cy + 24, 26, o.type === 'tree' && !o.depleted ? 4 : 8, 0, 0, Math.PI * 2); g.fill();
  }

  if (o.type === 'landmark') {
    drawLandmarkModel(g, o.resId || '', o.color || '#a78bfa', cx, cy);
    g.restore();
    return;
  }

  if (o.type === 'tree') {
    if (o.depleted) {
      poly(g, [[cx - 7, cy + 17], [cx + 7, cy + 17], [cx + 9, cy + 26], [cx - 9, cy + 26]], '#6b4222', INK_OUTLINE, 2);
      g.fillStyle = '#d6b37c'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(cx, cy + 17, 7, 3, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#936c43'; g.lineWidth = 1;
      g.beginPath(); g.ellipse(cx, cy + 17, 3, 1.2, 0, 0, Math.PI * 2); g.stroke();
    } else {
      const dark = shadeHex(o.color, -45);
      const mid = shadeHex(o.color, -15);
      const light = shadeHex(o.color, 28);
      if (o.resId === 'celestial_logs') {
        poly(g, [
          [cx - 5, cy - 10], [cx + 5, cy - 10], [cx + 6, cy + 19],
          [cx + 13, cy + 27], [cx + 4, cy + 25], [cx, cy + 28],
          [cx - 5, cy + 25], [cx - 13, cy + 27], [cx - 6, cy + 19],
        ], '#694126', INK_OUTLINE, 2);
        g.strokeStyle = '#b0804d'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx - 2, cy + 3); g.lineTo(cx - 3, cy + 20);
        g.moveTo(cx + 3, cy + 9); g.lineTo(cx + 2, cy + 22); g.stroke();
        poly(g, [
          [cx, cy - 45], [cx - 12, cy - 26], [cx - 7, cy - 27],
          [cx - 21, cy - 10], [cx - 14, cy - 12], [cx - 29, cy + 5],
          [cx - 16, cy + 3], [cx - 24, cy + 12], [cx, cy + 8],
          [cx + 24, cy + 12], [cx + 16, cy + 3], [cx + 29, cy + 5],
          [cx + 14, cy - 12], [cx + 21, cy - 10], [cx + 7, cy - 27],
          [cx + 12, cy - 26],
        ], dark, INK_OUTLINE, 2);
        poly(g, [[cx, cy - 41], [cx - 10, cy - 25], [cx - 4, cy - 27], [cx - 18, cy - 11],
          [cx - 10, cy - 13], [cx - 24, cy + 3], [cx, cy - 3], [cx + 20, cy + 3],
          [cx + 10, cy - 13], [cx + 15, cy - 11], [cx + 4, cy - 27], [cx + 9, cy - 25]], o.color, INK_OUTLINE, 0);
        g.strokeStyle = light; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx - 2, cy - 35); g.lineTo(cx - 8, cy - 25);
        g.moveTo(cx - 5, cy - 21); g.lineTo(cx - 15, cy - 12);
        g.moveTo(cx - 8, cy - 7); g.lineTo(cx - 20, cy + 1); g.stroke();
      } else {
        g.beginPath();
        g.moveTo(cx - 13, cy + 27);
        g.quadraticCurveTo(cx - 7, cy + 24, cx - 6, cy + 19);
        g.bezierCurveTo(cx - 5, cy + 12, cx - 7, cy + 5, cx - 10, cy);
        g.quadraticCurveTo(cx - 13, cy - 5, cx - 19, cy - 12);
        g.lineTo(cx - 15, cy - 16);
        g.quadraticCurveTo(cx - 10, cy - 8, cx - 2, cy + 1);
        g.quadraticCurveTo(cx - 2, cy - 13, cx - 5, cy - 24);
        g.lineTo(cx + 2, cy - 25);
        g.quadraticCurveTo(cx + 5, cy - 12, cx + 3, cy - 2);
        g.quadraticCurveTo(cx + 10, cy - 12, cx + 16, cy - 20);
        g.lineTo(cx + 20, cy - 17);
        g.quadraticCurveTo(cx + 14, cy - 6, cx + 8, cy - 2);
        g.bezierCurveTo(cx + 4, cy + 4, cx + 5, cy + 14, cx + 6, cy + 19);
        g.quadraticCurveTo(cx + 7, cy + 24, cx + 13, cy + 27);
        g.quadraticCurveTo(cx + 6, cy + 27, cx + 3, cy + 25);
        g.lineTo(cx, cy + 28);
        g.lineTo(cx - 4, cy + 25);
        g.quadraticCurveTo(cx - 8, cy + 27, cx - 13, cy + 27);
        g.closePath();
        const bark = g.createLinearGradient(cx - 10, 0, cx + 10, 0);
        bark.addColorStop(0, '#4e301d');
        bark.addColorStop(0.42, '#96613a');
        bark.addColorStop(1, '#53321f');
        g.fillStyle = bark; g.fill(); g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.6; g.stroke();
        g.strokeStyle = '#c28e58'; g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx - 2, cy + 21); g.bezierCurveTo(cx - 3, cy + 13, cx - 2, cy + 7, cx - 5, cy + 1);
        g.moveTo(cx - 7, cy - 4); g.quadraticCurveTo(cx - 10, cy - 8, cx - 14, cy - 11);
        g.moveTo(cx + 3, cy + 16); g.quadraticCurveTo(cx + 2, cy + 9, cx + 3, cy + 5);
        g.stroke();

        g.save();
        g.translate(0, cy - 40);
        g.scale(1, 0.7);
        g.translate(0, -(cy - 40));
        g.beginPath();
        g.moveTo(cx - 22, cy + 2);
        g.bezierCurveTo(cx - 34, cy + 1, cx - 35, cy - 12, cx - 27, cy - 18);
        g.bezierCurveTo(cx - 29, cy - 29, cx - 19, cy - 34, cx - 12, cy - 32);
        g.bezierCurveTo(cx - 7, cy - 43, cx + 7, cy - 43, cx + 13, cy - 34);
        g.bezierCurveTo(cx + 23, cy - 36, cx + 30, cy - 28, cx + 28, cy - 19);
        g.bezierCurveTo(cx + 37, cy - 13, cx + 33, cy - 1, cx + 23, cy + 2);
        g.bezierCurveTo(cx + 16, cy + 8, cx + 8, cy + 6, cx + 3, cy + 2);
        g.bezierCurveTo(cx - 4, cy + 8, cx - 15, cy + 8, cx - 22, cy + 2);
        g.closePath(); g.fillStyle = dark; g.fill(); g.strokeStyle = INK_OUTLINE; g.lineWidth = 2; g.stroke();

        const foliage: [number, number, number, number, string][] = [
          [-21, -16, 11, 9, mid], [19, -17, 11, 9, mid],
          [-13, -28, 12, 9, o.color], [5, -31, 13, 9, o.color],
          [18, -23, 9, 8, o.color], [-5, -16, 14, 10, o.color],
          [11, -11, 11, 8, mid], [-18, -7, 9, 7, mid],
          [-15, -29, 6, 3, light], [2, -34, 7, 3, light], [-6, -19, 7, 3, light],
        ];
        for (const [x, y, rx, ry, color] of foliage) {
          g.fillStyle = color;
          g.beginPath(); g.ellipse(cx + x, cy + y, rx, ry, -0.25, 0, Math.PI * 2); g.fill();
        }
        g.restore();
      }
    }
  } else if (o.type === 'rock') {
    poly(
      g,
      [[cx - 28, cy + 15], [cx - 26, cy - 2], [cx - 17, cy - 15], [cx - 6, cy - 23],
        [cx + 8, cy - 21], [cx + 21, cy - 12], [cx + 29, cy + 5], [cx + 24, cy + 19],
        [cx + 10, cy + 24], [cx - 12, cy + 24]],
      o.depleted ? '#484641' : '#696761',
      INK_OUTLINE,
      2.1,
    );
    poly(g, [[cx - 26, cy - 2], [cx - 17, cy - 15], [cx - 6, cy - 23], [cx + 8, cy - 21],
      [cx + 3, cy - 10], [cx - 11, cy - 4], [cx - 20, cy + 8]],
      o.depleted ? '#5d5a54' : '#8b8880', INK_OUTLINE, 0);
    poly(g, [[cx + 8, cy - 21], [cx + 21, cy - 12], [cx + 29, cy + 5], [cx + 24, cy + 19],
      [cx + 10, cy + 24], [cx + 15, cy + 8], [cx + 3, cy - 10]],
      o.depleted ? '#383834' : '#504f4b', INK_OUTLINE, 0);
    poly(g, [[cx - 28, cy + 15], [cx - 20, cy + 8], [cx - 11, cy - 4], [cx - 4, cy + 8],
      [cx - 12, cy + 24]], o.depleted ? '#41403c' : '#585750', INK_OUTLINE, 0);
    g.strokeStyle = o.depleted ? '#302f2c' : '#45443f'; g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(cx - 11, cy - 4); g.lineTo(cx - 4, cy + 8); g.lineTo(cx - 7, cy + 17);
    g.moveTo(cx + 3, cy - 10); g.lineTo(cx + 15, cy + 8); g.lineTo(cx + 10, cy + 20);
    g.stroke();
    if (!o.depleted) {
      const mineralDark = shadeHex(o.color, -30);
      const mineralLight = shadeHex(o.color, 50);
      poly(g, [[cx - 21, cy + 8], [cx - 16, cy + 1], [cx - 11, cy - 1], [cx - 8, cy - 9],
        [cx - 3, cy - 11], [cx, cy - 17], [cx + 5, cy - 18], [cx + 2, cy - 10],
        [cx - 3, cy - 7], [cx - 5, cy], [cx - 11, cy + 3], [cx - 15, cy + 10]],
        mineralDark, INK_OUTLINE, 0.8);
      poly(g, [[cx - 20, cy + 7], [cx - 15, cy + 3], [cx - 10, cy + 1], [cx - 7, cy - 7],
        [cx - 2, cy - 9], [cx + 1, cy - 16], [cx + 3, cy - 16], [cx, cy - 9],
        [cx - 4, cy - 5], [cx - 6, cy + 1], [cx - 12, cy + 5], [cx - 16, cy + 9]],
        o.color, INK_OUTLINE, 0);
      poly(g, [[cx + 7, cy - 4], [cx + 13, cy - 7], [cx + 17, cy - 4], [cx + 16, cy + 1],
        [cx + 21, cy + 4], [cx + 19, cy + 10], [cx + 13, cy + 12], [cx + 10, cy + 6],
        [cx + 5, cy + 4]], mineralDark, INK_OUTLINE, 0.8);
      poly(g, [[cx + 8, cy - 3], [cx + 13, cy - 5], [cx + 15, cy - 3], [cx + 14, cy + 2],
        [cx + 19, cy + 5], [cx + 17, cy + 8], [cx + 14, cy + 9], [cx + 12, cy + 4],
        [cx + 7, cy + 3]], o.color, INK_OUTLINE, 0);
      g.strokeStyle = mineralLight; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx - 14, cy + 2); g.lineTo(cx - 10, cy);
      g.moveTo(cx - 6, cy - 7); g.lineTo(cx - 2, cy - 10);
      g.moveTo(cx + 9, cy - 2); g.lineTo(cx + 12, cy - 4);
      g.moveTo(cx + 15, cy + 5); g.lineTo(cx + 17, cy + 6); g.stroke();
    }
  } else if (o.type === 'shrine') {
    poly(g, [[cx - 20, cy + 10], [cx + 20, cy + 10], [cx + 22, cy + 24], [cx - 22, cy + 24]], '#94a3b8', INK_OUTLINE, 2.0);
    poly(g, [[cx - 14, cy + 2], [cx + 14, cy + 2], [cx + 16, cy + 11], [cx - 16, cy + 11]], '#cbd5e1', INK_OUTLINE, 1.7);
    poly(g, [[cx, cy - 32], [cx + 16, cy - 6], [cx, cy + 10], [cx - 16, cy - 6]], '#38bdf8', INK_OUTLINE, 2.0);
    poly(g, [[cx, cy - 25], [cx + 7, cy - 6], [cx, cy + 4], [cx - 7, cy - 6]], '#bae6fd', INK_OUTLINE, 1.0);
  } else if (o.type === 'waypoint') {
    // GRAND ORNATE WAYPOINT CRYSTAL OBELISK (tiered rune dais, gilded arches, huge faceted floating crystal spire & satellite shards)
    const cMain = o.color || '#38bdf8';
    const cDark = shadeHex(cMain, -40);
    const cLight = shadeHex(cMain, 42);

    // Tiered octagonal carved marble & slate dais
    poly(
      g,
      [[cx - 34, cy + 25], [cx - 26, cy + 16], [cx + 26, cy + 16], [cx + 34, cy + 25], [cx + 24, cy + 33], [cx - 24, cy + 33]],
      '#475569',
      INK_OUTLINE,
      2.1,
    );
    poly(
      g,
      [[cx - 26, cy + 19], [cx - 20, cy + 11], [cx + 20, cy + 11], [cx + 26, cy + 19], [cx + 19, cy + 25], [cx - 19, cy + 25]],
      '#64748b',
      INK_OUTLINE,
      1.8,
    );
    // Glowing rune inlay ring on upper dais
    g.strokeStyle = cLight;
    g.lineWidth = 2.0;
    g.beginPath(); g.ellipse(cx, cy + 18, 17, 5.5, 0, 0, Math.PI * 2); g.stroke();

    // Twin gilded ornate stone cradle pillars flanking the crystal
    poly(g, [[cx - 24, cy + 19], [cx - 20, cy - 5], [cx - 14, cy - 11], [cx - 12, cy + 17]], '#334155', INK_OUTLINE, 1.8);
    poly(g, [[cx - 22, cy - 2], [cx - 15, cy - 8], [cx - 14, cy + 1], [cx - 21, cy + 4]], '#eab308', INK_OUTLINE, 1.2);
    poly(g, [[cx + 24, cy + 19], [cx + 20, cy - 5], [cx + 14, cy - 11], [cx + 12, cy + 17]], '#334155', INK_OUTLINE, 1.8);
    poly(g, [[cx + 22, cy - 2], [cx + 15, cy - 8], [cx + 14, cy + 1], [cx + 21, cy + 4]], '#eab308', INK_OUTLINE, 1.2);

    // Ornate golden cradle crown beneath the levitating crystal
    poly(g, [[cx - 15, cy + 10], [cx - 9, cy + 16], [cx + 9, cy + 16], [cx + 15, cy + 10], [cx, cy + 19]], '#d97706', INK_OUTLINE, 1.6);
    poly(g, [[cx - 11, cy + 11], [cx + 11, cy + 11], [cx, cy + 16]], '#facc15', INK_OUTLINE, 1.1);

    // Soft luminous aura behind the main crystal spire
    const aura = g.createRadialGradient(cx, cy - 14, 4, cx, cy - 14, 30);
    aura.addColorStop(0, `${cLight}aa`);
    aura.addColorStop(0.55, `${cMain}38`);
    aura.addColorStop(1, `${cMain}00`);
    g.fillStyle = aura;
    g.beginPath(); g.arc(cx, cy - 14, 30, 0, Math.PI * 2); g.fill();

    // Towering multi-faceted main Waypoint Crystal Spire
    poly(
      g,
      [[cx, cy - 48], [cx + 15, cy - 18], [cx + 11, cy + 5], [cx, cy + 14], [cx - 11, cy + 5], [cx - 15, cy - 18]],
      cMain,
      INK_OUTLINE,
      2.2,
    );
    // Left sunlit crystal facet
    poly(g, [[cx, cy - 46], [cx - 13, cy - 18], [cx - 9, cy + 4], [cx, cy + 12]], cLight, INK_OUTLINE, 0.9);
    // Right deep crystal facet
    poly(g, [[cx, cy - 46], [cx + 13, cy - 18], [cx + 9, cy + 4], [cx, cy + 12]], cDark, INK_OUTLINE, 0.9);
    // Central bright refractive prism core + crisp specular glint
    poly(g, [[cx, cy - 35], [cx + 5.5, cy - 16], [cx, cy + 3], [cx - 5.5, cy - 16]], '#ffffff', INK_OUTLINE, 0.7);
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    g.beginPath(); g.ellipse(cx - 5, cy - 26, 2.2, 5.5, -0.25, 0, Math.PI * 2); g.fill();

    // Floating twin arcane satellite shards + gilded halo band
    poly(g, [[cx - 25, cy - 24], [cx - 21, cy - 33], [cx - 18, cy - 22], [cx - 22, cy - 15]], cLight, INK_OUTLINE, 1.4);
    poly(g, [[cx + 25, cy - 22], [cx + 22, cy - 32], [cx + 18, cy - 21], [cx + 22, cy - 14]], cLight, INK_OUTLINE, 1.4);
    g.strokeStyle = '#fde047';
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(cx, cy - 14, 21, 6, -0.18, 0.15, Math.PI - 0.15); g.stroke();
  } else if (o.type === 'campfire') {
    // Crackling Campfire for FTUE Firemaking & Cooking
    const stones = [[-16, 16], [-10, 22], [0, 24], [10, 22], [16, 16], [12, 10], [-12, 10]];
    for (const [sx, sy] of stones) {
      g.fillStyle = '#64748b'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(cx + sx, cy + sy, 5.5, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // Crossed oak logs
    poly(g, [[cx - 15, cy + 10], [cx + 15, cy + 18], [cx + 13, cy + 23], [cx - 17, cy + 15]], '#78350f', INK_OUTLINE, 1.7);
    poly(g, [[cx + 15, cy + 10], [cx - 15, cy + 18], [cx - 13, cy + 23], [cx + 17, cy + 15]], '#92400e', INK_OUTLINE, 1.7);
    // Layered flames
    poly(g, [[cx - 13, cy + 14], [cx - 8, cy - 6], [cx, cy - 22], [cx + 9, cy - 5], [cx + 13, cy + 14]], '#ea580c', INK_OUTLINE, 1.8);
    poly(g, [[cx - 8, cy + 14], [cx - 4, cy - 2], [cx + 1, cy - 14], [cx + 7, cy + 2], [cx + 8, cy + 14]], '#facc15', INK_OUTLINE, 1.2);
    poly(g, [[cx - 4, cy + 13], [cx, cy - 3], [cx + 4, cy + 13]], '#fef9c3', INK_OUTLINE, 0.8);
  } else if (o.type === 'dummy') {
    // Straw-stuffed wooden Combat Training Dummy with painted bullseye & wooden buckler
    poly(g, [[cx - 14, cy + 18], [cx + 14, cy + 18], [cx + 17, cy + 25], [cx - 17, cy + 25]], '#78350f', INK_OUTLINE, 1.9);
    poly(g, [[cx - 4, cy - 10], [cx + 4, cy - 10], [cx + 4, cy + 20], [cx - 4, cy + 20]], '#92400e', INK_OUTLINE, 1.8);
    // Crossbar arms
    poly(g, [[cx - 24, cy - 8], [cx + 24, cy - 8], [cx + 24, cy - 2], [cx - 24, cy - 2]], '#92400e', INK_OUTLINE, 1.8);
    // Burlap torso sack with red target rings
    poly(g, [[cx - 12, cy - 11], [cx + 12, cy - 11], [cx + 10, cy + 11], [cx - 10, cy + 11]], '#d6b37c', INK_OUTLINE, 2.0);
    g.strokeStyle = '#dc2626'; g.lineWidth = 2.0;
    g.beginPath(); g.arc(cx, cy, 6.5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#dc2626';
    g.beginPath(); g.arc(cx, cy, 2.5, 0, Math.PI * 2); g.fill();
    // Wooden buckler on left arm
    g.fillStyle = '#64748b'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.7;
    g.beginPath(); g.arc(cx - 19, cy - 2, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    // Burlap head with iron training cap
    g.fillStyle = '#e5cfa0'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.8;
    g.beginPath(); g.arc(cx, cy - 20, 8.5, 0, Math.PI * 2); g.fill(); g.stroke();
    poly(g, [[cx - 9, cy - 22], [cx + 9, cy - 22], [cx + 6, cy - 30], [cx - 6, cy - 30]], '#64748b', INK_OUTLINE, 1.7);
  } else {
    const st = o.station;
    if (st === 'bank') {
      // Heavy iron-bound mahogany bank vault chest with gold padlock + coin pile
      poly(g, [[cx - 24, cy - 14], [cx + 24, cy - 14], [cx + 24, cy + 20], [cx - 24, cy + 20]], '#78350f', INK_OUTLINE, 2.2);
      poly(g, [[cx - 26, cy - 20], [cx + 26, cy - 20], [cx + 24, cy - 6], [cx - 24, cy - 6]], '#92400e', INK_OUTLINE, 2.1);
      poly(g, [[cx - 24, cy - 8], [cx + 24, cy - 8], [cx + 24, cy - 1], [cx - 24, cy - 1]], '#facc15', INK_OUTLINE, 1.6);
      poly(g, [[cx - 6, cy - 10], [cx + 6, cy - 10], [cx + 6, cy + 4], [cx - 6, cy + 4]], '#fde047', INK_OUTLINE, 1.8);
    } else if (st === 'exchange') {
      // Grand Marketplace / Exchange trading counter with gilded balance scales & emerald awning
      poly(g, [[cx - 28, cy - 3], [cx + 28, cy - 3], [cx + 28, cy + 23], [cx - 28, cy + 23]], '#451a03', INK_OUTLINE, 2.2);
      poly(g, [[cx - 25, cy + 1], [cx + 25, cy + 1], [cx + 25, cy + 8], [cx - 25, cy + 8]], '#b45309', INK_OUTLINE, 1.6);
      // Emerald & gold royal market canopy
      poly(g, [[cx - 31, cy - 27], [cx + 31, cy - 27], [cx + 33, cy - 3], [cx - 33, cy - 3]], '#047857', INK_OUTLINE, 2.2);
      [-20, -4, 12].forEach((ax) => {
        poly(g, [[cx + ax, cy - 26], [cx + ax + 8, cy - 26], [cx + ax + 8, cy - 4], [cx + ax, cy - 4]], '#fef08a', INK_OUTLINE, 1.2);
      });
      // Golden scales emblem crest atop pavilion
      poly(g, [[cx - 12, cy - 31], [cx + 12, cy - 31], [cx + 10, cy - 26], [cx - 10, cy - 26]], '#facc15', INK_OUTLINE, 1.6);
      g.strokeStyle = '#fde047'; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(cx, cy - 37); g.lineTo(cx, cy - 30); g.moveTo(cx - 10, cy - 35); g.lineTo(cx + 10, cy - 35); g.stroke();
      g.fillStyle = '#fde047';
      g.beginPath(); g.arc(cx - 10, cy - 32, 3, 0, Math.PI * 2); g.arc(cx + 10, cy - 32, 3, 0, Math.PI * 2); g.fill();
    } else if (st === 'shop') {
      // Detailed Merchant Booth with striped awning roof, counter & wares
      poly(g, [[cx - 26, cy - 4], [cx + 26, cy - 4], [cx + 26, cy + 22], [cx - 26, cy + 22]], '#78350f', INK_OUTLINE, 2.2);
      poly(g, [[cx - 22, cy + 2], [cx + 22, cy + 2], [cx + 22, cy + 8], [cx - 22, cy + 8]], '#b45309', INK_OUTLINE, 1.6);
      // Crimson & cream striped awning
      poly(g, [[cx - 29, cy - 26], [cx + 29, cy - 26], [cx + 31, cy - 4], [cx - 31, cy - 4]], '#dc2626', INK_OUTLINE, 2.2);
      [-18, -2, 14].forEach((ax) => {
        poly(g, [[cx + ax, cy - 25], [cx + ax + 8, cy - 25], [cx + ax + 8, cy - 5], [cx + ax, cy - 5]], '#fef2f2', INK_OUTLINE, 1.2);
      });
      // Potion & coin jar on counter
      poly(g, [[cx - 14, cy - 4], [cx - 7, cy - 4], [cx - 7, cy + 2], [cx - 14, cy + 2]], '#38bdf8', INK_OUTLINE, 1.2);
      poly(g, [[cx + 7, cy - 5], [cx + 15, cy - 5], [cx + 15, cy + 2], [cx + 7, cy + 2]], '#facc15', INK_OUTLINE, 1.2);
    } else if (st === 'customizer') {
      // Ornate gilded Makeover Mirror on pedestal
      poly(g, [[cx - 14, cy + 16], [cx + 14, cy + 16], [cx + 18, cy + 24], [cx - 18, cy + 24]], '#92400e', INK_OUTLINE, 1.9);
      g.fillStyle = '#eab308'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 2.1;
      g.beginPath(); g.ellipse(cx, cy - 6, 18, 25, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#bae6fd';
      g.beginPath(); g.ellipse(cx, cy - 6, 13, 20, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(cx - 7, cy - 17); g.lineTo(cx + 5, cy - 5); g.stroke();
    } else if (st === 'bounty') {
      // Shingled wooden bounty notice board with wanted scrolls
      poly(g, [[cx - 21, cy + 8], [cx - 15, cy + 8], [cx - 15, cy + 25], [cx - 21, cy + 25]], '#78350f', INK_OUTLINE, 1.8);
      poly(g, [[cx + 15, cy + 8], [cx + 21, cy + 8], [cx + 21, cy + 25], [cx + 15, cy + 25]], '#78350f', INK_OUTLINE, 1.8);
      poly(g, [[cx - 26, cy - 24], [cx + 26, cy - 24], [cx + 26, cy + 12], [cx - 26, cy + 12]], '#92400e', INK_OUTLINE, 2.1);
      poly(g, [[cx - 20, cy - 18], [cx - 4, cy - 18], [cx - 4, cy + 2], [cx - 20, cy + 2]], '#fef3c7', INK_OUTLINE, 1.4);
      poly(g, [[cx + 3, cy - 16], [cx + 19, cy - 16], [cx + 19, cy + 4], [cx + 3, cy + 4]], '#fde68a', INK_OUTLINE, 1.4);
    } else if (st === 'furnace') {
      // Stone smelting furnace with glowing molten hearth
      poly(g, [[cx - 12, cy - 33], [cx + 12, cy - 33], [cx + 14, cy - 20], [cx - 14, cy - 20]], '#44403c', INK_OUTLINE, 1.9);
      poly(g, [[cx - 25, cy - 21], [cx + 25, cy - 21], [cx + 27, cy + 23], [cx - 27, cy + 23]], '#57534e', INK_OUTLINE, 2.2);
      g.fillStyle = '#f97316'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.9;
      g.beginPath(); g.arc(cx, cy + 5, 13, Math.PI, 0); g.lineTo(cx + 13, cy + 22); g.lineTo(cx - 13, cy + 22); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fde047';
      g.beginPath(); g.arc(cx, cy + 10, 7, Math.PI, 0); g.lineTo(cx + 7, cy + 21); g.lineTo(cx - 7, cy + 21); g.closePath(); g.fill();
    } else if (st === 'anvil') {
      poly(g, [[cx - 15, cy + 4], [cx + 15, cy + 4], [cx + 17, cy + 23], [cx - 17, cy + 23]], '#78350f', INK_OUTLINE, 2.0);
      poly(g, [[cx - 28, cy - 14], [cx + 27, cy - 14], [cx + 17, cy + 5], [cx - 17, cy + 5]], '#64748b', INK_OUTLINE, 2.1);
      poly(g, [[cx - 22, cy - 14], [cx + 20, cy - 14], [cx + 15, cy - 7], [cx - 17, cy - 7]], '#94a3b8', INK_OUTLINE, 1.0);
    } else if (st === 'daycare') {
      // Cozy green-roofed Pet Sanctuary kennel arch
      poly(g, [[cx - 25, cy - 8], [cx + 25, cy - 8], [cx + 25, cy + 22], [cx - 25, cy + 22]], '#a16207', INK_OUTLINE, 2.1);
      poly(g, [[cx, cy - 30], [cx + 30, cy - 8], [cx - 30, cy - 8]], '#16a34a', INK_OUTLINE, 2.1);
      g.fillStyle = '#1e1b22';
      g.beginPath(); g.arc(cx, cy + 8, 10, Math.PI, 0); g.lineTo(cx + 10, cy + 22); g.lineTo(cx - 10, cy + 22); g.closePath(); g.fill();
    } else if (st === 'workbench') {
      // Carpenter & Tinker Workbench with tools and parchment blueprint
      poly(g, [[cx - 22, cy + 2], [cx - 16, cy + 2], [cx - 16, cy + 23], [cx - 22, cy + 23]], '#78350f', INK_OUTLINE, 1.9);
      poly(g, [[cx + 16, cy + 2], [cx + 22, cy + 2], [cx + 22, cy + 23], [cx + 16, cy + 23]], '#78350f', INK_OUTLINE, 1.9);
      poly(g, [[cx - 28, cy - 12], [cx + 28, cy - 12], [cx + 26, cy + 6], [cx - 26, cy + 6]], '#a16207', INK_OUTLINE, 2.2);
      poly(g, [[cx - 23, cy - 9], [cx + 4, cy - 9], [cx + 4, cy + 2], [cx - 23, cy + 2]], '#e0f2fe', INK_OUTLINE, 1.4);
      // Hammer & saw blade
      poly(g, [[cx + 9, cy - 14], [cx + 20, cy - 14], [cx + 20, cy - 7], [cx + 9, cy - 7]], '#94a3b8', INK_OUTLINE, 1.5);
      poly(g, [[cx + 13, cy - 7], [cx + 17, cy - 7], [cx + 17, cy + 3], [cx + 13, cy + 3]], '#78350f', INK_OUTLINE, 1.3);
    } else if (st === 'tanning') {
      // Wooden leatherworking rack with stretched hide & dye tub
      poly(g, [[cx - 22, cy - 26], [cx - 17, cy - 26], [cx - 17, cy + 22], [cx - 22, cy + 22]], '#78350f', INK_OUTLINE, 1.9);
      poly(g, [[cx + 17, cy - 26], [cx + 22, cy - 26], [cx + 22, cy + 22], [cx + 17, cy + 22]], '#78350f', INK_OUTLINE, 1.9);
      poly(g, [[cx - 25, cy - 22], [cx + 25, cy - 22], [cx + 25, cy - 16], [cx - 25, cy - 16]], '#92400e', INK_OUTLINE, 1.8);
      poly(g, [[cx - 15, cy - 15], [cx + 15, cy - 15], [cx + 18, cy + 5], [cx + 9, cy + 16], [cx - 9, cy + 16], [cx - 18, cy + 5]], '#d97706', INK_OUTLINE, 2.0);
      poly(g, [[cx - 9, cy - 9], [cx + 9, cy - 9], [cx + 10, cy + 5], [cx - 10, cy + 5]], '#f59e0b', INK_OUTLINE, 1.1);
    } else if (st === 'cooking') {
      // Stone camp stove with cast-iron skillet & simmering stew pot
      poly(g, [[cx - 25, cy - 4], [cx + 25, cy - 4], [cx + 25, cy + 22], [cx - 25, cy + 22]], '#57534e', INK_OUTLINE, 2.2);
      poly(g, [[cx - 13, cy + 6], [cx + 13, cy + 6], [cx + 13, cy + 22], [cx - 13, cy + 22]], '#f97316', INK_OUTLINE, 1.8);
      poly(g, [[cx - 7, cy + 11], [cx + 7, cy + 11], [cx + 7, cy + 21], [cx - 7, cy + 21]], '#fde047', INK_OUTLINE, 1.0);
      // Simmering copper pot
      poly(g, [[cx - 14, cy - 19], [cx + 14, cy - 19], [cx + 16, cy - 3], [cx - 16, cy - 3]], '#b45309', INK_OUTLINE, 2.0);
      g.fillStyle = '#fef3c7';
      g.beginPath(); g.arc(cx - 5, cy - 25, 4, 0, Math.PI * 2); g.arc(cx + 4, cy - 28, 3.2, 0, Math.PI * 2); g.fill();
    } else if (st === 'gambit_shop') {
      // Ornate royal-blue & gilded Gambit Guildhall tactical lectern with glowing scroll
      poly(g, [[cx - 14, cy + 12], [cx + 14, cy + 12], [cx + 18, cy + 23], [cx - 18, cy + 23]], '#4c1d95', INK_OUTLINE, 2.0);
      poly(g, [[cx - 7, cy - 2], [cx + 7, cy - 2], [cx + 9, cy + 14], [cx - 9, cy + 14]], '#b45309', INK_OUTLINE, 1.9);
      poly(g, [[cx - 26, cy - 22], [cx + 26, cy - 22], [cx + 22, cy + 2], [cx - 22, cy + 2]], '#1d4ed8', INK_OUTLINE, 2.2);
      poly(g, [[cx - 20, cy - 17], [cx + 20, cy - 17], [cx + 17, cy - 3], [cx - 17, cy - 3]], '#fef3c7', INK_OUTLINE, 1.5);
      // Glowing cyan gambit circuit sigil on scroll
      poly(g, [[cx, cy - 15], [cx + 9, cy - 10], [cx, cy - 5], [cx - 9, cy - 10]], '#38bdf8', INK_OUTLINE, 1.3);
      poly(g, [[cx - 24, cy - 25], [cx + 24, cy - 25], [cx + 24, cy - 20], [cx - 24, cy - 20]], '#facc15', INK_OUTLINE, 1.4);
    } else if (st === 'wardrobe') {
      poly(g, [[cx - 24, cy - 29], [cx + 24, cy - 29], [cx + 24, cy + 22], [cx - 24, cy + 22]], '#78350f', INK_OUTLINE, 2.2);
      poly(g, [[cx - 19, cy - 23], [cx - 2, cy - 23], [cx - 2, cy + 17], [cx - 19, cy + 17]], '#a16207', INK_OUTLINE, 1.5);
      poly(g, [[cx + 2, cy - 23], [cx + 19, cy - 23], [cx + 19, cy + 17], [cx + 2, cy + 17]], '#a16207', INK_OUTLINE, 1.5);
      g.fillStyle = '#fde047';
      g.beginPath(); g.arc(cx - 5, cy - 3, 2, 0, Math.PI * 2); g.arc(cx + 5, cy - 3, 2, 0, Math.PI * 2); g.fill();
    } else {
      // Generic craft station
      poly(g, [[cx - 25, cy - 18], [cx + 25, cy - 18], [cx + 25, cy + 21], [cx - 25, cy + 21]], o.color || '#a16207', INK_OUTLINE, 2.1);
      poly(g, [[cx - 20, cy - 13], [cx + 20, cy - 13], [cx + 20, cy - 2], [cx - 20, cy - 2]], shadeHex(o.color || '#a16207', 24), INK_OUTLINE, 1.5);
    }
  }
  g.restore();
}

/**
 * Draws a crisp 2D wild critter sprite (bird / hare / lizard) for Trapping nodes (60x60).
 */
export function drawCritterModel(g: CanvasRenderingContext2D, color: string) {
  const cx = 30;
  const cy = 32;
  const c = color || '#ef4444';
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.fillStyle = 'rgba(12, 10, 24, 0.28)';
  g.beginPath(); g.ellipse(cx, cy + 14, 13, 4.5, 0, 0, Math.PI * 2); g.fill();

  const isHare = c.toLowerCase().includes('10b') || c.toLowerCase().includes('22c');
  if (isHare) {
    // Woodland Hare
    poly(g, [[cx - 9, cy - 18], [cx - 4, cy - 18], [cx - 2, cy - 4], [cx - 8, cy - 4]], c, INK_OUTLINE, 1.8);
    poly(g, [[cx + 3, cy - 18], [cx + 8, cy - 18], [cx + 7, cy - 4], [cx + 1, cy - 4]], c, INK_OUTLINE, 1.8);
    poly(g, [[cx - 12, cy + 4], [cx - 10, cy - 8], [cx + 11, cy - 8], [cx + 14, cy + 8], [cx - 10, cy + 12]], c, INK_OUTLINE, 2.0);
    g.fillStyle = '#fef2f2'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.4;
    g.beginPath(); g.arc(cx + 14, cy + 5, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
    drawGlowEye(g, cx - 5, cy - 2, 2.2, '#fef08a', false);
  } else {
    // Tufted Wild Songbird / Frost Finch / Ember Bird
    poly(g, [[cx - 16, cy - 2], [cx - 24, cy - 10], [cx - 12, cy + 6]], shadeHex(c, -28), INK_OUTLINE, 1.8);
    poly(g, [[cx - 11, cy + 2], [cx - 6, cy - 12], [cx + 11, cy - 12], [cx + 13, cy + 6], [cx - 6, cy + 11]], c, INK_OUTLINE, 2.1);
    // Wing & crest
    poly(g, [[cx - 4, cy - 12], [cx, cy - 20], [cx + 5, cy - 12]], shadeHex(c, 22), INK_OUTLINE, 1.7);
    poly(g, [[cx - 8, cy - 2], [cx + 3, cy - 5], [cx + 1, cy + 6], [cx - 10, cy + 5]], shadeHex(c, -22), INK_OUTLINE, 1.6);
    // Golden beak & feet
    poly(g, [[cx + 11, cy - 7], [cx + 19, cy - 4], [cx + 11, cy - 1]], '#facc15', INK_OUTLINE, 1.5);
    g.strokeStyle = '#f59e0b'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx - 2, cy + 10); g.lineTo(cx - 3, cy + 15); g.moveTo(cx + 4, cy + 10); g.lineTo(cx + 5, cy + 15); g.stroke();
    drawGlowEye(g, cx + 6, cy - 6, 2.1, '#fef08a', false);
  }
  g.restore();
}

/**
 * Draws a crisp 4-frame animated 2D ambient wildlife sprite (72x72) for wilderness areas:
 * - Deer, Antlered Stag, Snow Deer (grazing, alert, trot A, trot B)
 * - Songbirds: Bluebird, Cardinal, Goldfinch (perched, hop, wings up, wings down)
 * - Butterflies: Monarch, Azure, Luna Moth (open, mid-flap, closed, glide)
 * - Woodland Rabbit (crouch, alert, mid-hop, settle)
 */
export function drawWildlifeModel(
  g: CanvasRenderingContext2D,
  species: WildlifeSpecies,
  frameIdx: 0 | 1 | 2 | 3 = 0,
) {
  const cx = 36;
  const cy = 40;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  if (species === 'deer' || species === 'stag' || species === 'snow_deer') {
    const isStag = species === 'stag';
    const isSnow = species === 'snow_deer';
    const coat = isSnow ? '#d8e4ef' : isStag ? '#9a5b32' : '#c07a45';
    const coatHi = isSnow ? '#f8fafc' : isStag ? '#be7b4b' : '#df9c66';
    const coatShade = isSnow ? '#8ea4ba' : isStag ? '#6b3a1c' : '#8a5028';
    const belly = isSnow ? '#f1f5f9' : '#f5e6cc';
    const hoof = '#271e1a';

    // Frame animation kinematics: 0 = grazing, 1 = alert, 2 = stride A, 3 = stride B
    const legA = frameIdx === 2 ? -6.5 : frameIdx === 3 ? 6.0 : -1.0;
    const legB = frameIdx === 2 ? 6.0 : frameIdx === 3 ? -6.0 : 1.0;
    const bodyLift = frameIdx === 2 || frameIdx === 3 ? -2.2 : 0;
    const headDip = frameIdx === 0 ? 7.5 : frameIdx === 1 ? -1.5 : 0.5;
    const neckX = cx + 11 + (frameIdx === 0 ? 3.5 : 0);
    const neckY = cy - 11 + bodyLift + headDip * 0.65;
    const headX = neckX + 6 + (frameIdx === 0 ? 2 : 0);
    const headY = neckY - 6 + headDip * 0.45;

    // Back legs (far side, slightly darker)
    drawArticulatedLeg(g, cx - 10, cy + 2 + bodyLift, cx - 12 + legB * 0.5, cy + 12, cx - 11 + legB, cy + 21, 3.0, coatShade, hoof);
    drawArticulatedLeg(g, cx + 8, cy + 1 + bodyLift, cx + 9 + legA * 0.5, cy + 12, cx + 8 + legA, cy + 21, 3.0, coatShade, hoof);

    // Fluffy white tail tuft
    poly(
      g,
      [
        [cx - 16, cy - 4 + bodyLift],
        [cx - 22, cy - 8 + bodyLift + (frameIdx === 2 ? -2 : 0)],
        [cx - 20, cy - 1 + bodyLift],
        [cx - 14, cy + 1 + bodyLift],
      ],
      belly,
      INK_OUTLINE,
      1.5,
    );

    // Sculpted torso with warm top-lit gradient
    shadedEllipse(g, cx - 1, cy - 1 + bodyLift, 16.5, 9.2, -0.06, coatHi, coat, coatShade, 2.0);
    // Soft cream underbelly
    g.fillStyle = belly;
    g.beginPath();
    g.ellipse(cx - 1, cy + 4.4 + bodyLift, 11.2, 3.4, 0, 0, Math.PI * 2);
    g.fill();

    // Fawn spots on doe / subtle flank sheen on stag
    if (species === 'deer') {
      g.fillStyle = '#fef3c7';
      g.globalAlpha = 0.82;
      g.beginPath();
      g.arc(cx - 7, cy - 4 + bodyLift, 1.5, 0, Math.PI * 2);
      g.arc(cx - 2, cy - 5.2 + bodyLift, 1.7, 0, Math.PI * 2);
      g.arc(cx + 3, cy - 3.6 + bodyLift, 1.4, 0, Math.PI * 2);
      g.arc(cx - 5, cy - 1 + bodyLift, 1.3, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    } else if (isStag) {
      // Dark chest ruff
      shadedEllipse(g, cx + 9.5, cy - 3.5 + bodyLift, 5.5, 6.2, 0.2, coat, coatShade, '#432310', 1.4);
    }

    // Near legs
    drawArticulatedLeg(g, cx - 8, cy + 3 + bodyLift, cx - 10 + legA * 0.55, cy + 13, cx - 9 + legA, cy + 22, 3.3, coat, hoof);
    drawArticulatedLeg(g, cx + 10, cy + 2 + bodyLift, cx + 11 + legB * 0.55, cy + 13, cx + 10 + legB, cy + 22, 3.3, coat, hoof);

    // Neck
    shadedPoly(
      g,
      [
        [cx + 6, cy - 6 + bodyLift],
        [neckX - 3, neckY - 2],
        [neckX + 4, neckY + 1],
        [cx + 13, cy + 1 + bodyLift],
      ],
      coatHi,
      coat,
      INK_OUTLINE,
      1.9,
    );

    // Ears
    poly(
      g,
      [
        [headX - 4, headY - 3],
        [headX - 10, headY - 10],
        [headX - 2, headY - 7],
      ],
      coatShade,
      INK_OUTLINE,
      1.4,
    );
    poly(
      g,
      [
        [headX - 2, headY - 4],
        [headX - 6, headY - 11],
        [headX + 1, headY - 6],
      ],
      coatHi,
      INK_OUTLINE,
      1.4,
    );

    // Branching antlers for Stag and Snow Deer
    if (isStag || isSnow) {
      const antCol = isSnow ? '#bae6fd' : '#e7d5b5';
      g.strokeStyle = INK_OUTLINE;
      g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(headX - 2, headY - 5);
      g.lineTo(headX - 5, headY - 14);
      g.lineTo(headX - 11, headY - 20);
      g.moveTo(headX - 5, headY - 13);
      g.lineTo(headX + 1, headY - 20);
      g.moveTo(headX + 1, headY - 5);
      g.lineTo(headX + 4, headY - 15);
      g.lineTo(headX + 10, headY - 21);
      g.moveTo(headX + 4, headY - 13);
      g.lineTo(headX + 9, headY - 14);
      g.stroke();

      g.strokeStyle = antCol;
      g.lineWidth = 2.1;
      g.beginPath();
      g.moveTo(headX - 2, headY - 5);
      g.lineTo(headX - 5, headY - 14);
      g.lineTo(headX - 11, headY - 20);
      g.moveTo(headX - 5, headY - 13);
      g.lineTo(headX + 1, headY - 20);
      g.moveTo(headX + 1, headY - 5);
      g.lineTo(headX + 4, headY - 15);
      g.lineTo(headX + 10, headY - 21);
      g.moveTo(headX + 4, headY - 13);
      g.lineTo(headX + 9, headY - 14);
      g.stroke();
    }

    // Head & tapered snout
    shadedEllipse(g, headX, headY, 6.2, 4.8, 0.14, coatHi, coat, coatShade, 1.8);
    poly(
      g,
      [
        [headX + 3, headY - 2.5],
        [headX + 10, headY - 0.5],
        [headX + 9.2, headY + 2.8],
        [headX + 2.5, headY + 3.2],
      ],
      coatHi,
      INK_OUTLINE,
      1.5,
    );
    // Dark nose tip & expressive dark eye with white catchlight
    g.fillStyle = '#1e1614';
    g.beginPath();
    g.arc(headX + 9.4, headY + 0.6, 1.6, 0, Math.PI * 2);
    g.fill();
    drawGlowEye(g, headX + 1.8, headY - 1.1, 1.8, '#291c14', false);
    g.restore();
    return;
  }

  if (species === 'songbird_blue' || species === 'songbird_cardinal' || species === 'songbird_goldfinch') {
    const primary =
      species === 'songbird_blue' ? '#38bdf8' : species === 'songbird_cardinal' ? '#ef4444' : '#facc15';
    const shade =
      species === 'songbird_blue' ? '#1d4ed8' : species === 'songbird_cardinal' ? '#991b1b' : '#b45309';
    const breast =
      species === 'songbird_blue' ? '#fdba74' : species === 'songbird_cardinal' ? '#fca5a5' : '#fef9c3';
    const wingDark =
      species === 'songbird_blue' ? '#1e3a8a' : species === 'songbird_cardinal' ? '#7f1d1d' : '#1e293b';

    const hopY = frameIdx === 1 ? -4 : frameIdx === 2 ? -7 : frameIdx === 3 ? -3 : 0;
    const by = cy + 2 + hopY;

    // Fanned tail feathers
    shadedPoly(
      g,
      [
        [cx - 8, by + 1],
        [cx - 21, by - 5 + (frameIdx === 2 ? 3 : 0)],
        [cx - 20, by + 3],
        [cx - 9, by + 5],
      ],
      shade,
      wingDark,
      INK_OUTLINE,
      1.6,
    );

    // Back wing (visible on upstroke/glide)
    if (frameIdx === 2 || frameIdx === 3) {
      const tipY = frameIdx === 2 ? by - 22 : by - 12;
      shadedPoly(
        g,
        [
          [cx - 3, by - 4],
          [cx - 12, tipY],
          [cx + 2, tipY + 4],
          [cx + 4, by - 2],
        ],
        primary,
        wingDark,
        INK_OUTLINE,
        1.6,
      );
    }

    // Plump songbird body
    shadedEllipse(g, cx, by, 11.5, 8.2, -0.18, shadeHex(primary, 24), primary, shade, 1.9);
    // Warm feathered breast highlight
    g.fillStyle = breast;
    g.beginPath();
    g.ellipse(cx + 3.5, by + 2.8, 6.4, 4.4, -0.2, 0, Math.PI * 2);
    g.fill();

    // Head & tufted crest
    shadedEllipse(g, cx + 8, by - 6, 6.2, 5.6, 0, shadeHex(primary, 26), primary, shade, 1.8);
    poly(
      g,
      [
        [cx + 4, by - 10],
        [cx + 6.5, by - 17],
        [cx + 10.5, by - 10.5],
      ],
      primary,
      INK_OUTLINE,
      1.5,
    );
    // Golden beak
    poly(
      g,
      [
        [cx + 13, by - 7.5],
        [cx + 20, by - 5.2],
        [cx + 13, by - 3.2],
      ],
      '#f59e0b',
      INK_OUTLINE,
      1.5,
    );
    drawGlowEye(g, cx + 9.8, by - 6.6, 1.75, '#0f172a', false);

    // Front animated wing
    if (frameIdx === 0) {
      shadedEllipse(g, cx - 2, by, 8.2, 4.5, -0.22, primary, shade, wingDark, 1.7);
    } else if (frameIdx === 1) {
      shadedPoly(
        g,
        [
          [cx - 4, by - 1],
          [cx - 14, by - 13],
          [cx + 2, by - 11],
          [cx + 4, by + 1],
        ],
        shadeHex(primary, 16),
        wingDark,
        INK_OUTLINE,
        1.7,
      );
    } else if (frameIdx === 2) {
      shadedPoly(
        g,
        [
          [cx - 3, by - 2],
          [cx - 15, by - 21],
          [cx + 3, by - 17],
          [cx + 5, by - 1],
        ],
        shadeHex(primary, 22),
        wingDark,
        INK_OUTLINE,
        1.7,
      );
    } else {
      shadedPoly(
        g,
        [
          [cx - 4, by + 1],
          [cx - 15, by + 11],
          [cx + 2, by + 12],
          [cx + 5, by + 2],
        ],
        primary,
        wingDark,
        INK_OUTLINE,
        1.7,
      );
    }

    // Delicate legs when perched or hopping
    if (frameIdx === 0 || frameIdx === 1) {
      g.strokeStyle = '#92400e';
      g.lineWidth = 1.9;
      g.beginPath();
      g.moveTo(cx - 1, by + 7);
      g.lineTo(cx - 2, by + 13);
      g.moveTo(cx + 3, by + 7);
      g.lineTo(cx + 4, by + 13);
      g.stroke();
    }
    g.restore();
    return;
  }

  if (species === 'butterfly_monarch' || species === 'butterfly_azure' || species === 'butterfly_luna') {
    const wingA =
      species === 'butterfly_monarch' ? '#f97316' : species === 'butterfly_azure' ? '#38bdf8' : '#6ee7b7';
    const wingB =
      species === 'butterfly_monarch' ? '#fbbf24' : species === 'butterfly_azure' ? '#2563eb' : '#a7f3d0';
    const edge =
      species === 'butterfly_monarch' ? '#1c1917' : species === 'butterfly_azure' ? '#1e1b4b' : '#065f46';

    // Wing flap openness: 0 = wide open, 1 = mid, 2 = closed vertical, 3 = gliding open
    const spread = frameIdx === 0 ? 1.0 : frameIdx === 1 ? 0.62 : frameIdx === 2 ? 0.24 : 0.78;
    const liftY = frameIdx === 0 ? 0 : frameIdx === 1 ? -3 : frameIdx === 2 ? -6 : -2;
    const by = cy - 2 + liftY;

    // Draw symmetric left & right veined forewings + hindwings
    for (const side of [-1, 1] as const) {
      const sx = side * spread;
      // Forewing
      g.beginPath();
      g.moveTo(cx, by - 2);
      g.bezierCurveTo(cx + sx * 10, by - 18, cx + sx * 24, by - 15, cx + sx * 20, by - 1);
      g.bezierCurveTo(cx + sx * 16, by + 5, cx + sx * 6, by + 3, cx, by + 1);
      g.closePath();
      const fg = g.createLinearGradient(cx, by - 14, cx + sx * 20, by + 2);
      fg.addColorStop(0, wingB);
      fg.addColorStop(0.75, wingA);
      fg.addColorStop(1, edge);
      g.fillStyle = fg;
      g.fill();
      g.strokeStyle = edge;
      g.lineWidth = 1.9;
      g.stroke();

      // Hindwing (with swallowtail tip for Luna moth)
      g.beginPath();
      g.moveTo(cx, by + 1);
      g.bezierCurveTo(cx + sx * 16, by + 2, cx + sx * 17, by + 13, cx + sx * 8, by + 14);
      if (species === 'butterfly_luna') {
        g.lineTo(cx + sx * 11, by + 21);
        g.lineTo(cx + sx * 4, by + 13);
      }
      g.bezierCurveTo(cx + sx * 3, by + 12, cx + sx * 2, by + 7, cx, by + 4);
      g.closePath();
      g.fillStyle = wingA;
      g.fill();
      g.strokeStyle = edge;
      g.lineWidth = 1.7;
      g.stroke();

      // Wing accent spots / vein shimmer
      if (spread > 0.35) {
        g.fillStyle = species === 'butterfly_luna' ? '#fef08a' : '#ffffff';
        g.globalAlpha = 0.88;
        g.beginPath();
        g.arc(cx + sx * 13.5, by - 7.5, 2.0 * spread, 0, Math.PI * 2);
        g.arc(cx + sx * 15.5, by - 3.2, 1.3 * spread, 0, Math.PI * 2);
        g.arc(cx + sx * 9.2, by + 7.6, 1.5 * spread, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
    }

    // Slender dark thorax & curled antennae
    g.fillStyle = '#18181b';
    g.beginPath();
    g.ellipse(cx, by + 1, 2.2, 7.6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#18181b';
    g.lineWidth = 1.25;
    g.beginPath();
    g.moveTo(cx - 0.8, by - 6);
    g.quadraticCurveTo(cx - 5, by - 13, cx - 7, by - 11);
    g.moveTo(cx + 0.8, by - 6);
    g.quadraticCurveTo(cx + 5, by - 13, cx + 7, by - 11);
    g.stroke();
    g.restore();
    return;
  }

  // Woodland Rabbit (4-frame hop cycle)
  const fur = '#b08968';
  const furHi = '#ddb892';
  const furShade = '#7f5539';
  const hopLift = frameIdx === 2 ? -8.5 : frameIdx === 3 ? -3.0 : 0;
  const stretch = frameIdx === 2 ? 2.5 : 0;
  const ry = cy + 6 + hopLift;

  // Fluffy cotton tail
  g.fillStyle = '#f8fafc';
  g.strokeStyle = INK_OUTLINE;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(cx - 12 - stretch * 0.6, ry + 1, 4.6, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Hind leg
  shadedEllipse(g, cx - 6 - stretch * 0.4, ry + 5, 6.2, 4.6, frameIdx === 2 ? -0.45 : 0, furHi, fur, furShade, 1.7);
  // Plump rabbit body
  shadedEllipse(g, cx, ry, 11.2 + stretch, 7.8 - stretch * 0.4, frameIdx === 2 ? -0.22 : -0.05, furHi, fur, furShade, 1.9);
  // Front paws
  shadedEllipse(g, cx + 8 + stretch * 0.5, ry + 6.2, 3.6, 2.4, 0, furHi, fur, furShade, 1.5);

  // Ears
  const earTilt = frameIdx === 2 ? -5 : frameIdx === 1 ? 1.5 : -1.5;
  poly(
    g,
    [
      [cx + 6, ry - 9],
      [cx + 3 + earTilt, ry - 22],
      [cx + 9 + earTilt, ry - 20],
      [cx + 10, ry - 9],
    ],
    furShade,
    INK_OUTLINE,
    1.5,
  );
  poly(
    g,
    [
      [cx + 8, ry - 9],
      [cx + 7 + earTilt, ry - 23],
      [cx + 13 + earTilt, ry - 21],
      [cx + 12, ry - 8],
    ],
    furHi,
    INK_OUTLINE,
    1.5,
  );
  // Inner pink ear
  g.fillStyle = '#f9a8d4';
  g.beginPath();
  g.ellipse(cx + 9.5 + earTilt * 0.7, ry - 15.5, 1.3, 4.2, -0.1, 0, Math.PI * 2);
  g.fill();

  // Head, pink nose & glossy eye
  shadedEllipse(g, cx + 10 + stretch * 0.4, ry - 4.5, 6.4, 5.5, 0, furHi, fur, furShade, 1.8);
  g.fillStyle = '#f472b6';
  g.beginPath();
  g.arc(cx + 16 + stretch * 0.4, ry - 3.6, 1.6, 0, Math.PI * 2);
  g.fill();
  drawGlowEye(g, cx + 11.8 + stretch * 0.4, ry - 5.6, 1.8, '#1e1b4b', false);
  g.restore();
}


