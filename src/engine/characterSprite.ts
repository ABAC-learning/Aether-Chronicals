import { ITEMS_DEF } from '../game/data';
import { createDefaultAppearance } from '../game/rules';
import type { CharacterAppearance, EquipmentMap, FacialExpression } from '../game/types';

export const INK_OUTLINE = '#19142b';

// World-space display dimensions for characters (crisp, heroic RPG proportions)
export const CHAR_W = 52;
export const CHAR_H = 62;

// High-resolution texture backing (4x body = 208x248, 5x+ face = 100x78) for 5x+ detail
export const CHAR_TEX_SCALE = 4;
export const CHAR_TEX_W = CHAR_W * CHAR_TEX_SCALE; // 208
export const CHAR_TEX_H = CHAR_H * CHAR_TEX_SCALE; // 248

// Dedicated facial sub-mesh bounds in world-space units inside CHAR_W x CHAR_H
export const FACE_BOX = {
  x: 16,
  y: 5.5,
  w: 20,
  h: 15.5,
};

export const FACE_TEX_SCALE = 5;
export const FACE_TEX_W = Math.round(FACE_BOX.w * FACE_TEX_SCALE); // 100
export const FACE_TEX_H = Math.round(FACE_BOX.h * FACE_TEX_SCALE); // 78

export function shadeHex(hex: string, amt: number): string {
  let c = (hex || '#888888').replace('#', '');
  if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  const num = parseInt(c, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string): [number, number, number] => {
    let c = (h || '#888888').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const n = parseInt(c, 16);
    return Number.isNaN(n) ? [128, 128, 128] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(hexA);
  const b = parse(hexB);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
}

export interface CharacterLayerSet {
  baseCanvas: HTMLCanvasElement;     // 208x248 body, anatomy, layered attire, gear, head + ears + back hair
  faceCanvas: HTMLCanvasElement;     // 100x78 ultra-detailed facial plane (eyes, brows, nose, lips, fangs/tusks, beard)
  overlayCanvas: HTMLCanvasElement;  // 208x248 front hair bangs, locks under hats, hats, helms, horns, crowns
}

function makeHiResCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  return [c, g];
}

function fillShadedShape(
  g: CanvasRenderingContext2D,
  drawPath: () => void,
  baseCol: string,
  hiCol: string,
  shadeCol: string,
  strokeCol: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lineWidth = 1.15,
) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, hiCol);
  grad.addColorStop(0.45, baseCol);
  grad.addColorStop(1, shadeCol);
  g.beginPath();
  drawPath();
  g.fillStyle = grad;
  g.fill();
  if (lineWidth > 0) {
    g.strokeStyle = strokeCol;
    g.lineWidth = lineWidth;
    g.stroke();
  }
}

function drawRoundedLimb(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  baseCol: string,
  hiCol: string,
  shadeCol: string,
  strokeCol: string,
) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  fillShadedShape(
    g,
    () => {
      g.moveTo(x0 + nx * w0, y0 + ny * w0);
      g.lineTo(x1 + nx * w1, y1 + ny * w1);
      g.arc(x1, y1, w1, ang + Math.PI / 2, ang - Math.PI / 2, true);
      g.lineTo(x0 - nx * w0, y0 - ny * w0);
      g.arc(x0, y0, w0, ang - Math.PI / 2, ang + Math.PI / 2, true);
      g.closePath();
    },
    baseCol,
    hiCol,
    shadeCol,
    strokeCol,
    x0 - w0,
    y0,
    x1 + w1,
    y1,
    0.95,
  );
}

/**
 * Renders 5x+ detailed 3-layer character textures using smooth, shaded vector-on-canvas art:
 * - Layer 0 (Base 208x248): back hair (always preserved under hats!), cloak, sculpted anatomy,
 *   tailored layered fantasy clothing or forged armor, detailed weapons/shields, head & ears.
 * - Layer 1 (Face 100x78): high-detail eyes with irises/lashes/catchlights, arched eyebrows,
 *   5 nose styles, 5 lip styles + custom lip colors, vampire fangs, orc tusks, cheek shading, facial hair.
 * - Layer 2 (Overlay 208x248): front bangs & side locks that stay visible underneath hats/helms,
 *   dragonkin horns, wizard hats, armored helms, and crowns.
 */
export function renderCharacterLayerSet(
  appearanceInput?: Partial<CharacterAppearance>,
  equipmentInput?: Partial<EquipmentMap>,
  expressionOverride?: FacialExpression,
  walkPhase?: 0 | 1,
): CharacterLayerSet {
  const [baseCanvas, b] = makeHiResCanvas(CHAR_TEX_W, CHAR_TEX_H);
  const [faceCanvas, f] = makeHiResCanvas(FACE_TEX_W, FACE_TEX_H);
  const [overlayCanvas, o] = makeHiResCanvas(CHAR_TEX_W, CHAR_TEX_H);

  // Scale base and overlay contexts to world-space units (52 x 62) with 4x subpixel crispness
  b.scale(CHAR_TEX_SCALE, CHAR_TEX_SCALE);
  o.scale(CHAR_TEX_SCALE, CHAR_TEX_SCALE);
  // Scale face context to FACE_BOX world-space units (20 x 15.5) with 5x subpixel crispness
  f.scale(FACE_TEX_SCALE, FACE_TEX_SCALE);

  const app = createDefaultAppearance(appearanceInput);
  const expr = expressionOverride || app.expression || 'neutral';
  const eq = equipmentInput || {};
  const isFemale = app.bodyType === 'female';
  const walkSign = walkPhase === undefined ? 0 : walkPhase === 0 ? 1 : -1;
  const race = app.race || 'human';
  const isDwarf = race === 'dwarf';
  const isOrc = race === 'orc';
  const isVampire = race === 'vampire';
  const isDragonkin = race === 'dragonkin';

  const mh = eq.mainhand ? ITEMS_DEF[eq.mainhand] : null;
  const oh = eq.offhand ? ITEMS_DEF[eq.offhand] : null;
  const ch = eq.chest ? ITEMS_DEF[eq.chest] : null;
  const lg = eq.legs ? ITEMS_DEF[eq.legs] : null;
  const hm = eq.helm ? ITEMS_DEF[eq.helm] : null;
  const cl = eq.cloak ? ITEMS_DEF[eq.cloak] : null;
  const gl = eq.gloves ? ITEMS_DEF[eq.gloves] : null;
  const bt = eq.boots ? ITEMS_DEF[eq.boots] : null;
  const am = eq.amulet ? ITEMS_DEF[eq.amulet] : null;
  const rg = eq.ring ? ITEMS_DEF[eq.ring] : null;

  const chestScale = Math.max(0.7, Math.min(1.8, Number(app.chestScale) || 1));
  const hipScale = Math.max(0.75, Math.min(1.65, Number(app.hipScale) || 1));
  const cx = CHAR_W / 2; // 26

  // Color ramps
  const skinCol = app.skin;
  const skinHi = mixHex(skinCol, '#ffffff', 0.28);
  const skinShade = mixHex(skinCol, '#2e1d44', 0.26);
  const skinDeep = mixHex(skinCol, '#19102c', 0.56);

  const hairBase = app.hairColor;
  const hairHi = mixHex(hairBase, '#ffffff', 0.32);
  const hairShade = mixHex(hairBase, '#110a24', 0.42);
  const hairStroke = mixHex(hairBase, '#0b0718', 0.72);

  const outfitBase = ch ? ch.color : app.outfitColor;
  const outfitHi = mixHex(outfitBase, '#ffffff', 0.34);
  const outfitShade = mixHex(outfitBase, '#191433', 0.38);
  const outfitStroke = mixHex(outfitBase, '#100c22', 0.72);
  const outfitTrim = ch ? ch.trim || '#facc15' : app.outfitStyle === 'noble' ? '#facc15' : app.outfitStyle === 'mystic' ? '#c084fc' : '#d6b37c';
  const outfitStyle = app.outfitStyle || 'adventurer';
  const isOpenOutfit = isFemale && !ch && (outfitStyle === 'corsair' || outfitStyle === 'moonlit');

  const isArmorPlate = Boolean(ch && ch.style === 'melee');
  const isRobeOrDress =
    (ch && (ch.style === 'sorcery' || /Robe|Linen|Silk|Weave/i.test(ch.name || ''))) ||
    (!ch && (outfitStyle === 'mystic' || (isFemale && outfitStyle === 'noble')));

  const legBase = lg ? lg.color : isRobeOrDress ? outfitBase : outfitStyle === 'ranger' ? '#3f352a' : '#2f3a4f';
  const legHi = mixHex(legBase, '#ffffff', 0.28);
  const legShade = mixHex(legBase, '#151228', 0.38);
  const legStroke = mixHex(legBase, '#0e0b1c', 0.72);

  const bootBase = bt ? bt.color : '#59361f';
  const bootHi = mixHex(bootBase, '#ffffff', 0.28);
  const bootShade = mixHex(bootBase, '#160f24', 0.44);
  const bootStroke = mixHex(bootBase, '#0d0917', 0.78);

  const hasHat = Boolean(hm && /Hat|Cap|Hood/i.test(hm.name || ''));
  const hasCrown = Boolean(hm && eq.helm === 'crown_of_eternal');
  const hasFullHelm = Boolean(hm && !hasHat && !hasCrown);

  // =========================================================================
  // 1. CLOAK (behind back & hair)
  // =========================================================================
  if (cl) {
    const clCol = cl.color;
    const clHi = mixHex(clCol, '#ffffff', 0.22);
    const clShade = mixHex(clCol, '#130e26', 0.44);
    const clTrim = cl.trim || '#facc15';
    const topW = isFemale ? 6.8 : 8.0;
    const botW = (isFemale ? 10.2 : 11.4) * (0.85 + hipScale * 0.15);
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - topW, 20.5);
        b.quadraticCurveTo(cx - botW * 0.9, 34, cx - botW, 47.5);
        b.quadraticCurveTo(cx, 50.2, cx + botW, 47.5);
        b.quadraticCurveTo(cx + botW * 0.9, 34, cx + topW, 20.5);
        b.closePath();
      },
      clCol,
      clHi,
      clShade,
      mixHex(clCol, '#0c081a', 0.76),
      cx - botW,
      21,
      cx + botW,
      49,
      1.0,
    );
    // Hem embroidery border & fabric folds
    b.strokeStyle = clTrim;
    b.lineWidth = 1.1;
    b.beginPath();
    b.moveTo(cx - botW + 1.1, 46.2);
    b.quadraticCurveTo(cx, 48.6, cx + botW - 1.1, 46.2);
    b.stroke();
    b.strokeStyle = clShade;
    b.lineWidth = 0.7;
    b.beginPath();
    b.moveTo(cx - 3.5, 25);
    b.quadraticCurveTo(cx - 4.8, 36, cx - 5.5, 46);
    b.moveTo(cx + 3.5, 25);
    b.quadraticCurveTo(cx + 4.8, 36, cx + 5.5, 46);
    b.stroke();
  }

  // =========================================================================
  // 2. BACK HAIR (ALWAYS drawn underneath hats, crowns, and helms — NEVER bald!)
  // =========================================================================
  if (app.hairStyle !== 'bald') {
    if (app.hairStyle === 'wavy') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(cx - 6.8, 10.5);
          b.bezierCurveTo(cx - 12.2, 16, cx - 10.5, 25, cx - 12.6, 33.5);
          b.bezierCurveTo(cx - 13.4, 38.5, cx - 9.8, 43.2, cx - 6.8, 44.2);
          b.quadraticCurveTo(cx, 45.8, cx + 6.8, 44.2);
          b.bezierCurveTo(cx + 9.8, 43.2, cx + 13.4, 38.5, cx + 12.6, 33.5);
          b.bezierCurveTo(cx + 10.5, 25, cx + 12.2, 16, cx + 6.8, 10.5);
          b.closePath();
        },
        hairBase,
        hairHi,
        hairShade,
        hairStroke,
        cx - 12,
        11,
        cx + 12,
        44,
        1.0,
      );
      // Flowing wavy strand ridges
      b.strokeStyle = hairHi;
      b.lineWidth = 0.75;
      [-8.5, -5.2, 5.2, 8.5].forEach((ox) => {
        b.beginPath();
        b.moveTo(cx + ox * 0.7, 15);
        b.bezierCurveTo(cx + ox * 1.15, 24, cx + ox * 0.85, 32, cx + ox * 1.05, 41);
        b.stroke();
      });
    } else if (app.hairStyle === 'long') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(cx - 6.6, 10);
          b.quadraticCurveTo(cx - 9.6, 23, cx - 9.2, 39.5);
          b.quadraticCurveTo(cx, 42.5, cx + 9.2, 39.5);
          b.quadraticCurveTo(cx + 9.6, 23, cx + 6.6, 10);
          b.closePath();
        },
        hairBase,
        hairHi,
        hairShade,
        hairStroke,
        cx - 9,
        11,
        cx + 9,
        40,
        1.0,
      );
      b.strokeStyle = hairHi;
      b.lineWidth = 0.65;
      [-6.5, 6.5].forEach((ox) => {
        b.beginPath();
        b.moveTo(cx + ox * 0.85, 16);
        b.lineTo(cx + ox, 37.5);
        b.stroke();
      });
    } else if (app.hairStyle === 'braids') {
      // Twin woven shoulder braids
      [-1, 1].forEach((dir) => {
        for (let seg = 0; seg < 6; seg++) {
          const sy = 15.5 + seg * 3.7;
          const sx = cx + dir * (6.2 + seg * 0.35);
          fillShadedShape(
            b,
            () => b.ellipse(sx, sy, 2.05, 2.2, dir * 0.25, 0, Math.PI * 2),
            hairBase,
            hairHi,
            hairShade,
            hairStroke,
            sx - 2,
            sy - 2,
            sx + 2,
            sy + 2,
            0.85,
          );
        }
        // Ribbon tie at bottom of braid
        b.fillStyle = outfitTrim;
        b.fillRect(cx + dir * 8.0 - 1.2, 36.8, 2.4, 1.3);
      });
    } else if (app.hairStyle === 'ponytail') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(cx + 4.8, 11.2);
          b.bezierCurveTo(cx + 12.2, 11.5, cx + 13.8, 22, cx + 10.6, 32.5);
          b.quadraticCurveTo(cx + 8.4, 34, cx + 7.2, 30.8);
          b.bezierCurveTo(cx + 9.6, 23, cx + 8.5, 16.5, cx + 4.4, 14.5);
          b.closePath();
        },
        hairBase,
        hairHi,
        hairShade,
        hairStroke,
        cx + 5,
        11,
        cx + 13,
        32,
        0.95,
      );
      // Hair tie clasp
      b.fillStyle = outfitTrim;
      b.beginPath();
      b.ellipse(cx + 6.4, 12.6, 1.4, 1.0, 0.3, 0, Math.PI * 2);
      b.fill();
    } else if (app.hairStyle === 'hooded') {
      const hdCol = outfitBase;
      const hdDark = mixHex(hdCol, '#120d26', 0.45);
      fillShadedShape(
        b,
        () => {
          b.moveTo(cx - 7.8, 12);
          b.quadraticCurveTo(cx - 8.8, 22, cx - 6.8, 25);
          b.lineTo(cx + 6.8, 25);
          b.quadraticCurveTo(cx + 8.8, 22, cx + 7.8, 12);
          b.closePath();
        },
        hdDark,
        hdCol,
        mixHex(hdDark, '#080512', 0.5),
        outfitStroke,
        cx - 8,
        12,
        cx + 8,
        25,
        1.0,
      );
    } else {
      // Short / spiky nape hair peeks behind neck & under hats
      fillShadedShape(
        b,
        () => {
          b.ellipse(cx, 15.2, 6.2, 4.8, 0, 0, Math.PI * 2);
        },
        hairShade,
        hairBase,
        hairStroke,
        hairStroke,
        cx - 6,
        11,
        cx + 6,
        19,
        0.9,
      );
    }
  }

  // =========================================================================
  // 3. LEGS, TAILORED SKIRT/TROUSERS & CUFFED BOOTS (Grounded cleanly at y=58)
  // =========================================================================
  const legTopY = isDwarf ? 34.5 : 33.5;
  const kneeY = isDwarf ? 44.5 : 44.0;
  const ankleY = 55.2;
  const hipHalfW = (isFemale ? 5.6 + (hipScale - 1) * 3.1 : 5.3 + (hipScale - 1) * 1.9) * (isDwarf ? 1.08 : 1.0);
  const legSpread = isFemale ? 2.6 : 3.0;
  const hipSway = walkSign * (isFemale ? 0.8 : 0.15);

  // Individual sculpted legs (thighs + shins + knee armor/creases)
  [-1, 1].forEach((dir) => {
    const lxTop = cx + hipSway + dir * (legSpread * 0.9);
    const crossStep = walkSign * dir * (isFemale ? -0.8 : 0.8);
    const lxAnk = cx + hipSway + dir * (legSpread * 1.08) + crossStep;
    const thighW = isFemale ? 2.35 : 2.55;
    const calfW = isFemale ? 1.75 : 2.15;
    const legSwing = walkSign * dir * (isFemale ? -0.16 : 0.22);
    const legLift = walkSign * dir > 0 ? (isFemale ? 1.1 : 1.8) : 0;

    b.save();
    b.translate(lxTop, legTopY + 1.5);
    b.rotate(legSwing);
    b.translate(0, -legLift);
    b.translate(-lxTop, -(legTopY + 1.5));

    // Upper thigh (pants or skin beneath tunic/skirt)
    const showBareThigh = isFemale && !lg &&
      ((isRobeOrDress && outfitStyle !== 'mystic') || isOpenOutfit);
    drawRoundedLimb(
      b,
      lxTop,
      legTopY + 1.5,
      lxAnk,
      kneeY + 1.5,
      thighW,
      calfW * 1.05,
      showBareThigh ? skinCol : legBase,
      showBareThigh ? skinHi : legHi,
      showBareThigh ? skinShade : legShade,
      showBareThigh ? skinDeep : legStroke,
    );
    // Lower shin
    drawRoundedLimb(
      b,
      lxAnk,
      kneeY + 1.0,
      lxAnk,
      ankleY - 1.5,
      calfW,
      calfW * 0.85,
      legBase,
      legHi,
      legShade,
      legStroke,
    );

    // Armored knee cop if equipped legs are plate
    if (lg && lg.style === 'melee') {
      fillShadedShape(
        b,
        () => b.ellipse(lxAnk, kneeY + 0.5, calfW * 1.05, 1.7, 0, 0, Math.PI * 2),
        legHi,
        '#ffffff',
        legShade,
        legStroke,
        lxAnk - 2,
        kneeY - 1,
        lxAnk + 2,
        kneeY + 2,
        0.75,
      );
    }

    // Detailed Cuffed Boot with sole & buckle (feet firmly grounded at y=58.2)
    const bootTop = 48.2;
    fillShadedShape(
      b,
      () => {
        b.moveTo(lxAnk - calfW * 1.05, bootTop);
        b.lineTo(lxAnk + calfW * 1.05, bootTop);
        b.lineTo(lxAnk + calfW * 1.15, 55.2);
        b.quadraticCurveTo(lxAnk + dir * 2.2 + calfW * 0.6, 56.2, lxAnk + dir * 2.0 + calfW * 0.5, 58.0);
        b.lineTo(lxAnk - calfW * 1.1, 58.0);
        b.closePath();
      },
      bootBase,
      bootHi,
      bootShade,
      bootStroke,
      lxAnk - 3,
      bootTop,
      lxAnk + 3,
      58,
      0.95,
    );
    // Boot folded cuff + brass buckle
    fillShadedShape(
      b,
      () => {
        b.roundRect(lxAnk - calfW * 1.18, bootTop - 1.1, calfW * 2.36, 2.3, 0.8);
      },
      mixHex(bootBase, bootHi, 0.35),
      bootHi,
      bootShade,
      bootStroke,
      lxAnk - 2.5,
      bootTop - 1,
      lxAnk + 2.5,
      bootTop + 1.5,
      0.7,
    );
    b.fillStyle = '#facc15';
    b.fillRect(lxAnk - 0.65, bootTop + 1.6, 1.3, 0.9);
    // Dark grounded boot sole
    b.fillStyle = '#140f1f';
    b.fillRect(lxAnk - calfW * 1.15, 57.3, calfW * 2.5 + (dir > 0 ? 1.2 : 0.4), 1.05);
    b.restore();
  });

  // Layered Skirt / Tassets / Tailored Surcoat Tails over hips
  if (isOpenOutfit && !lg) {
    const hem = outfitStyle === 'moonlit' ? 39.4 : 37.2;
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - hipHalfW * 0.9, 32.5);
        b.lineTo(cx - hipHalfW, hem);
        b.quadraticCurveTo(cx - 2.2, hem + 0.7, cx, hem - 0.4);
        b.quadraticCurveTo(cx + 2.2, hem + 0.7, cx + hipHalfW, hem);
        b.lineTo(cx + hipHalfW * 0.9, 32.5);
        b.closePath();
      },
      outfitBase, outfitHi, outfitShade, outfitStroke,
      cx - hipHalfW, 32.5, cx + hipHalfW, hem + 1, 0.8,
    );
    b.strokeStyle = outfitTrim;
    b.lineWidth = 0.65;
    b.beginPath();
    b.moveTo(cx - hipHalfW + 0.5, hem - 0.5);
    b.quadraticCurveTo(cx, hem + 0.5, cx + hipHalfW - 0.5, hem - 0.5);
    b.stroke();
  } else if (isRobeOrDress) {
    const skirtBot = outfitStyle === 'mystic' ? 50.5 : isFemale ? 44.5 : 46.5;
    const skirtFlare = hipHalfW + (outfitStyle === 'mystic' ? 3.2 : 2.0);
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - hipHalfW * 0.86, 32.5);
        b.quadraticCurveTo(cx - skirtFlare * 0.92, (32.5 + skirtBot) * 0.5, cx - skirtFlare, skirtBot);
        b.quadraticCurveTo(cx, skirtBot + 2.2, cx + skirtFlare, skirtBot);
        b.quadraticCurveTo(cx + skirtFlare * 0.92, (32.5 + skirtBot) * 0.5, cx + hipHalfW * 0.86, 32.5);
        b.closePath();
      },
      outfitBase,
      outfitHi,
      outfitShade,
      outfitStroke,
      cx - skirtFlare,
      33,
      cx + skirtFlare,
      skirtBot + 2,
      1.0,
    );
    // Pleated skirt shadows + ornamental border hem
    b.strokeStyle = outfitShade;
    b.lineWidth = 0.7;
    [-skirtFlare * 0.45, 0, skirtFlare * 0.45].forEach((ox) => {
      b.beginPath();
      b.moveTo(cx + ox * 0.65, 34.5);
      b.lineTo(cx + ox, skirtBot - 0.5);
      b.stroke();
    });
    b.strokeStyle = outfitTrim;
    b.lineWidth = 1.2;
    b.beginPath();
    b.moveTo(cx - skirtFlare + 0.8, skirtBot - 1.2);
    b.quadraticCurveTo(cx, skirtBot + 0.8, cx + skirtFlare - 0.8, skirtBot - 1.2);
    b.stroke();
  } else {
    // Tailored coat tails / armored tasset flaps over upper thighs
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - hipHalfW * 0.9, 32.0);
        b.lineTo(cx - hipHalfW * 1.08, 41.2);
        b.lineTo(cx - 1.2, 40.0);
        b.lineTo(cx, 36.2);
        b.lineTo(cx + 1.2, 40.0);
        b.lineTo(cx + hipHalfW * 1.08, 41.2);
        b.lineTo(cx + hipHalfW * 0.9, 32.0);
        b.closePath();
      },
      outfitBase,
      outfitHi,
      outfitShade,
      outfitStroke,
      cx - hipHalfW,
      32,
      cx + hipHalfW,
      41,
      0.9,
    );
    // Gold/leather trim edging along coat split
    b.strokeStyle = outfitTrim;
    b.lineWidth = 0.8;
    b.beginPath();
    b.moveTo(cx - hipHalfW * 1.02, 40.6);
    b.lineTo(cx - 1.2, 39.4);
    b.lineTo(cx, 35.8);
    b.lineTo(cx + 1.2, 39.4);
    b.lineTo(cx + hipHalfW * 1.02, 40.6);
    b.stroke();
  }

  // =========================================================================
  // 4. NECK, COLLARBONE & SCULPTED LAYERED TORSO
  // =========================================================================
  // Neck & collarbone shadow
  fillShadedShape(
    b,
    () => {
      b.moveTo(cx - 2.3, 17.5);
      b.lineTo(cx + 2.3, 17.5);
      b.lineTo(cx + 3.2, 22.8);
      b.lineTo(cx - 3.2, 22.8);
      b.closePath();
    },
    skinCol,
    skinHi,
    skinShade,
    skinDeep,
    cx - 3,
    18,
    cx + 3,
    23,
    0.8,
  );

  const shoulderW = (isFemale ? 6.2 + (chestScale - 1) * 1.6 : 7.6 * Math.min(1.38, 0.84 + chestScale * 0.22)) * (isOrc || isDwarf ? 1.1 : 1.0);
  const waistW = (isFemale ? 3.9 + (hipScale - 1) * 0.9 : 5.2 + (hipScale - 1) * 1.0) * (isDwarf ? 1.1 : 1.0);

  // Main torso silhouette
  fillShadedShape(
    b,
    () => {
      b.moveTo(cx - shoulderW, 21.8);
      b.quadraticCurveTo(cx, 20.5, cx + shoulderW, 21.8);
      b.bezierCurveTo(cx + shoulderW * 0.95, 26.5, cx + waistW * 1.12, 29.8, cx + waistW, 33.4);
      b.lineTo(cx - waistW, 33.4);
      b.bezierCurveTo(cx - waistW * 1.12, 29.8, cx - shoulderW * 0.95, 26.5, cx - shoulderW, 21.8);
      b.closePath();
    },
    outfitBase,
    outfitHi,
    outfitShade,
    outfitStroke,
    cx - shoulderW,
    21,
    cx + shoulderW,
    34,
    1.05,
  );

  // Layered Clothing Detail (Under-shirt, lacing, lapels, breastplate ridge, embroidery)
  const linenCol = '#f1ead8';
  const linenShade = '#cfc4ab';
  if (!isArmorPlate) {
    // Cream linen under-shirt V-collar with cross-lacing
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - 2.9, 21.2);
        b.lineTo(cx + 2.9, 21.2);
        b.lineTo(cx, 26.2);
        b.closePath();
      },
      isFemale && isRobeOrDress ? skinCol : linenCol,
      isFemale && isRobeOrDress ? skinHi : '#ffffff',
      isFemale && isRobeOrDress ? skinShade : linenShade,
      outfitStroke,
      cx - 3,
      21,
      cx + 3,
      26,
      0.7,
    );
    // Tailored lapels / vest seams
    b.strokeStyle = outfitTrim;
    b.lineWidth = 0.95;
    b.beginPath();
    b.moveTo(cx - 3.6, 21.3);
    b.lineTo(cx, 26.8);
    b.lineTo(cx + 3.6, 21.3);
    b.stroke();

    if (outfitStyle === 'adventurer' || outfitStyle === 'ranger') {
      // Cross-chest leather baldric strap with metal buckle
      b.strokeStyle = '#4a2d18';
      b.lineWidth = 1.9;
      b.beginPath();
      b.moveTo(cx - shoulderW + 1.2, 22.0);
      b.lineTo(cx + waistW - 0.6, 32.5);
      b.stroke();
      b.strokeStyle = '#925d36';
      b.lineWidth = 0.7;
      b.beginPath();
      b.moveTo(cx - shoulderW + 1.4, 21.8);
      b.lineTo(cx + waistW - 0.4, 32.3);
      b.stroke();
      b.fillStyle = '#facc15';
      b.fillRect(cx - 1.3, 26.2, 2.2, 1.8);
    } else if (outfitStyle === 'noble') {
      // Gold embroidered doublet buttons & filigree trim
      b.fillStyle = '#fde047';
      [26.8, 28.8, 30.8].forEach((by) => {
        b.beginPath();
        b.arc(cx, by, 0.55, 0, Math.PI * 2);
        b.fill();
      });
    } else if (outfitStyle === 'mystic') {
      // Arcane stole & glowing chest sigil gem
      b.strokeStyle = outfitTrim;
      b.lineWidth = 1.2;
      b.beginPath();
      b.moveTo(cx - 2.6, 21.8);
      b.lineTo(cx - 2.0, 32.8);
      b.moveTo(cx + 2.6, 21.8);
      b.lineTo(cx + 2.0, 32.8);
      b.stroke();
      b.fillStyle = '#38bdf8';
      b.beginPath();
      b.arc(cx, 26.5, 1.35, 0, Math.PI * 2);
      b.fill();
      b.strokeStyle = '#fde047';
      b.lineWidth = 0.65;
      b.stroke();
    }
  } else {
    // Forged Steel/Plate Cuirass: gorget, raised breastplate ridge, rib plates, crest gem & layered pauldrons
    const chTier = ch?.tier || 1;
    // Ornate gorget collar
    b.strokeStyle = outfitTrim;
    b.lineWidth = 1.35;
    b.beginPath();
    b.moveTo(cx - shoulderW * 0.72, 22.0);
    b.quadraticCurveTo(cx, 25.4, cx + shoulderW * 0.72, 22.0);
    b.stroke();
    // Beveled pectoral & rib plates
    b.strokeStyle = mixHex(outfitShade, outfitStroke, 0.65);
    b.lineWidth = 0.75;
    b.beginPath();
    b.moveTo(cx - shoulderW * 0.68, 26.8);
    b.lineTo(cx, 28.4);
    b.lineTo(cx + shoulderW * 0.68, 26.8);
    b.moveTo(cx - waistW * 0.92, 29.6);
    b.lineTo(cx, 31.0);
    b.lineTo(cx + waistW * 0.92, 29.6);
    b.stroke();
    // Center armor ridge & specular steel sheen
    b.strokeStyle = mixHex(outfitHi, '#ffffff', 0.58);
    b.lineWidth = 1.05;
    b.beginPath();
    b.moveTo(cx - 0.25, 22.8);
    b.lineTo(cx - 0.25, 31.8);
    b.stroke();
    // Heraldic chest crest diamond & inlaid tier gem
    b.fillStyle = outfitTrim;
    b.beginPath();
    b.moveTo(cx, 23.8);
    b.lineTo(cx + 1.9, 25.7);
    b.lineTo(cx, 27.6);
    b.lineTo(cx - 1.9, 25.7);
    b.closePath();
    b.fill();
    b.fillStyle = chTier >= 4 ? '#38bdf8' : mixHex(outfitHi, '#ffffff', 0.45);
    b.beginPath();
    b.arc(cx, 25.7, 0.85, 0, Math.PI * 2);
    b.fill();
    // Sculpted dual-tier shoulder pauldrons with rim filigree & rivets
    [-1, 1].forEach((dir) => {
      const px = cx + dir * (shoulderW + 0.4);
      // Lower pauldron lame
      fillShadedShape(
        b,
        () => b.ellipse(px + dir * 0.3, 24.0, 2.75, 1.8, dir * 0.26, 0, Math.PI * 2),
        outfitShade,
        outfitBase,
        outfitStroke,
        outfitStroke,
        px - 2.4,
        22,
        px + 2.4,
        26,
        0.75,
      );
      // Upper sculpted pauldron dome
      fillShadedShape(
        b,
        () => b.ellipse(px, 22.2, 3.15, 2.35, dir * 0.28, 0, Math.PI * 2),
        outfitBase,
        '#ffffff',
        outfitShade,
        outfitStroke,
        px - 2.6,
        19.8,
        px + 2.6,
        24.6,
        0.9,
      );
      // Rim trim & metallic rivets
      b.strokeStyle = outfitTrim;
      b.lineWidth = 0.85;
      b.beginPath();
      b.arc(px, 22.3, 2.4, dir > 0 ? -0.8 : Math.PI - 0.8, dir > 0 ? 1.1 : Math.PI + 1.1);
      b.stroke();
      b.fillStyle = '#fef08a';
      b.beginPath();
      b.arc(px, 21.8, 0.6, 0, Math.PI * 2);
      b.fill();
    });
  }

  // Female anatomical bust contouring (softly shaded cloth drape)
  if (isFemale) {
    const bustRx = Math.max(1.8, 1.95 + chestScale * 1.65);
    const bustRy = Math.max(1.5, 1.45 + chestScale * 1.15);
    const bustOff = 1.75 + chestScale * 0.75;
    const bustCy = 25.4 + (chestScale - 1) * 0.55;
    [-1, 1].forEach((dir) => {
      const bx = cx + dir * bustOff;
      b.save();
      const grad = b.createRadialGradient(bx - 0.6, bustCy - 0.8, 0.3, bx, bustCy, bustRx * 1.15);
      grad.addColorStop(0, mixHex(outfitHi, '#ffffff', 0.25));
      grad.addColorStop(0.55, outfitBase);
      grad.addColorStop(1, outfitShade);
      b.fillStyle = grad;
      b.beginPath();
      b.ellipse(bx, bustCy, bustRx, bustRy, dir * 0.12, 0, Math.PI * 2);
      b.fill();
      b.strokeStyle = mixHex(outfitShade, outfitStroke, 0.55);
      b.lineWidth = 0.55;
      b.beginPath();
      b.arc(bx, bustCy + 0.2, bustRx * 0.85, 0.25, Math.PI - 0.25);
      b.stroke();
      b.restore();
    });
  }

  if (isOpenOutfit) {
    const neckline = outfitStyle === 'moonlit' ? 26.9 : 26.1;
    fillShadedShape(
      b,
      () => {
        b.moveTo(cx - 3.2, 21.5);
        b.quadraticCurveTo(cx - 3.1, 23.8, cx, neckline);
        b.quadraticCurveTo(cx + 3.1, 23.8, cx + 3.2, 21.5);
        b.quadraticCurveTo(cx, 22.5, cx - 3.2, 21.5);
        b.closePath();
      },
      skinCol, skinHi, skinShade, skinShade,
      cx - 3.2, 21.5, cx + 3.2, neckline, 0.35,
    );
    b.strokeStyle = outfitTrim;
    b.lineWidth = 0.75;
    b.beginPath();
    b.moveTo(cx - 3.2, 21.5);
    b.quadraticCurveTo(cx - 3.1, 23.8, cx, neckline);
    b.quadraticCurveTo(cx + 3.1, 23.8, cx + 3.2, 21.5);
    b.stroke();
    b.strokeStyle = mixHex(skinShade, skinCol, 0.45);
    b.lineWidth = 0.4;
    b.beginPath();
    b.moveTo(cx, neckline - 1.5);
    b.quadraticCurveTo(cx - 0.25, neckline - 0.7, cx, neckline - 0.2);
    b.stroke();
    if (outfitStyle === 'moonlit') {
      b.fillStyle = '#d8b4fe';
      b.beginPath();
      b.arc(cx, neckline + 0.8, 0.65, 0, Math.PI * 2);
      b.fill();
    }
  }

  // Embossed Leather Belt with Side Pouch & Brass Buckle
  fillShadedShape(
    b,
    () => {
      b.roundRect(cx - waistW - 0.5, 31.6, (waistW + 0.5) * 2, 2.35, 0.7);
    },
    '#52321b',
    '#8c5832',
    '#2a170c',
    '#160c06',
    cx - waistW,
    31.5,
    cx + waistW,
    34,
    0.85,
  );
  // Gold belt buckle
  fillShadedShape(
    b,
    () => b.roundRect(cx - 1.55, 31.4, 3.1, 2.7, 0.5),
    '#facc15',
    '#fef08a',
    '#a16207',
    '#3f2207',
    cx - 1.5,
    31.4,
    cx + 1.5,
    34.1,
    0.7,
  );
  // Side leather travel pouch
  fillShadedShape(
    b,
    () => b.roundRect(cx + waistW - 2.1, 33.4, 2.5, 2.6, 0.6),
    '#6b3f22',
    '#9a613a',
    '#361f0f',
    '#1a0e06',
    cx + waistW - 2,
    33.4,
    cx + waistW + 0.5,
    36,
    0.65,
  );

  // Equipped Amulet gemstone
  if (am) {
    b.strokeStyle = '#fde047';
    b.lineWidth = 0.65;
    b.beginPath();
    b.arc(cx, 21.5, 2.3, 0.25, Math.PI - 0.25);
    b.stroke();
    fillShadedShape(
      b,
      () => b.ellipse(cx, 24.0, 1.35, 1.55, 0, 0, Math.PI * 2),
      am.color,
      '#ffffff',
      mixHex(am.color, '#120c22', 0.45),
      '#22153a',
      cx - 1,
      22.5,
      cx + 1,
      25.5,
      0.65,
    );
  }

  // =========================================================================
  // 5. SCULPTED ARMS, SLEEVE CUFFS, GLOVES & HANDS
  // =========================================================================
  const sleeveCol = isOpenOutfit ? skinCol : ch ? outfitBase : outfitStyle === 'adventurer' ? linenCol : outfitBase;
  const sleeveHi = isOpenOutfit ? skinHi : ch ? outfitHi : outfitStyle === 'adventurer' ? '#ffffff' : outfitHi;
  const sleeveShade = isOpenOutfit ? skinShade : ch ? outfitShade : outfitStyle === 'adventurer' ? linenShade : outfitShade;
  const sleeveStroke = isOpenOutfit ? skinDeep : outfitStroke;
  const handCol = gl ? gl.color : skinCol;
  const handHi = gl ? mixHex(gl.color, '#ffffff', 0.3) : skinHi;
  const handShade = gl ? mixHex(gl.color, '#161128', 0.4) : skinShade;

  const handLX = cx - shoulderW - (isFemale ? 3.8 : 2.8);
  const handRX = cx + shoulderW + (isFemale ? 3.8 : 2.8);
  const handY = 34.4;

  [-1, 1].forEach((dir) => {
    const shX = cx + dir * (shoulderW + 0.2);
    const shY = 22.8;
    const elbX = cx + dir * (shoulderW + (isFemale ? 2.5 : 2.0));
    const holdingGear = dir > 0 ? Boolean(mh) : Boolean(oh);
    const armSwing = walkSign && !holdingGear ? -walkSign * dir * (isFemale ? 0.9 : 1.5) : 0;
    const elbY = 28.8 + armSwing * 0.45;
    const hx = dir < 0 ? handLX : handRX;
    const armW = isFemale ? 1.55 : 1.9;
    const movingHandY = handY + armSwing;

    // Upper sleeve
    drawRoundedLimb(b, shX, shY, elbX, elbY, armW, armW * 0.9, sleeveCol, sleeveHi, sleeveShade, sleeveStroke);
    // Forearm / Bracer
    const bracerCol = gl ? gl.color : isArmorPlate ? outfitBase : '#5c3a21';
    drawRoundedLimb(
      b,
      elbX,
      elbY,
      hx,
      movingHandY - 1.1,
      armW * 0.88,
      armW * 0.78,
      bracerCol,
      mixHex(bracerCol, '#ffffff', 0.28),
      mixHex(bracerCol, '#140f24', 0.42),
      '#1a1126',
    );
    // Cuff trim ring
    b.strokeStyle = outfitTrim;
    b.lineWidth = 0.8;
    b.beginPath();
    b.moveTo(elbX - armW * 0.8, elbY + 0.2);
    b.lineTo(elbX + armW * 0.8, elbY + 0.2);
    b.stroke();

    // Sculpted Hand with thumb silhouette
    fillShadedShape(
      b,
      () => b.ellipse(hx, movingHandY, armW * 0.95, 1.75, dir * 0.15, 0, Math.PI * 2),
      handCol,
      handHi,
      handShade,
      skinDeep,
      hx - 2,
      handY - 2,
      hx + 2,
      handY + 2,
      0.8,
    );
  });

  if (rg) {
    b.fillStyle = rg.color;
    b.beginPath();
    b.arc(handRX, handY + 0.4, 0.85, 0, Math.PI * 2);
    b.fill();
  }

  // =========================================================================
  // 6. HEAD SILHOUETTE + CUSTOMIZABLE EARS (Elf, High Elf, Orc, Vampire, Fae, Normal)
  // =========================================================================
  const headCy = 13.4;
  const headRx = isFemale ? 5.65 : isOrc || isDwarf ? 6.15 : 5.85;
  const headRy = 6.2;

  // Draw ears attached cleanly behind the temples (visible for all races & hairstyles)
  const earStyle = app.earStyle || 'human';
  [-1, 1].forEach((dir) => {
    const ex = cx + dir * (headRx - 0.35);
    const ey = headCy + 0.45;
    if (earStyle === 'elf' || earStyle === 'high_elf') {
      const len = earStyle === 'high_elf' ? 5.8 : 4.1;
      const lift = earStyle === 'high_elf' ? 2.8 : 1.7;
      fillShadedShape(
        b,
        () => {
          b.moveTo(ex, ey - 1.5);
          b.quadraticCurveTo(ex + dir * (len * 0.55), ey - lift - 0.5, ex + dir * len, ey - lift);
          b.quadraticCurveTo(ex + dir * (len * 0.55), ey + 0.9, ex, ey + 1.6);
          b.closePath();
        },
        skinCol,
        skinHi,
        skinShade,
        skinDeep,
        ex,
        ey - lift,
        ex + dir * len,
        ey + 1.6,
        0.85,
      );
      // Inner ear shadow groove
      b.strokeStyle = skinShade;
      b.lineWidth = 0.65;
      b.beginPath();
      b.moveTo(ex + dir * 0.6, ey);
      b.lineTo(ex + dir * (len * 0.7), ey - lift * 0.72);
      b.stroke();
      // High Elf golden ear cuff
      if (earStyle === 'high_elf') {
        b.strokeStyle = '#facc15';
        b.lineWidth = 0.95;
        b.beginPath();
        b.moveTo(ex + dir * 2.5, ey - 1.6);
        b.lineTo(ex + dir * 3.1, ey - 0.1);
        b.stroke();
      }
    } else if (earStyle === 'vampire') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(ex, ey - 1.4);
          b.quadraticCurveTo(ex + dir * 2.3, ey - 1.9, ex + dir * 3.1, ey - 1.2);
          b.quadraticCurveTo(ex + dir * 2.1, ey + 0.9, ex, ey + 1.5);
          b.closePath();
        },
        skinCol,
        skinHi,
        skinShade,
        skinDeep,
        ex,
        ey - 2,
        ex + dir * 3.2,
        ey + 1.5,
        0.8,
      );
    } else if (earStyle === 'orc') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(ex, ey - 1.6);
          b.lineTo(ex + dir * 3.5, ey - 1.8);
          b.lineTo(ex + dir * 2.7, ey - 0.3);
          b.lineTo(ex + dir * 3.2, ey + 0.4);
          b.quadraticCurveTo(ex + dir * 1.8, ey + 1.7, ex, ey + 1.7);
          b.closePath();
        },
        skinCol,
        skinHi,
        skinShade,
        skinDeep,
        ex,
        ey - 2,
        ex + dir * 3.5,
        ey + 1.8,
        0.85,
      );
      // Gold warrior ear ring
      b.strokeStyle = '#facc15';
      b.lineWidth = 0.75;
      b.beginPath();
      b.arc(ex + dir * 1.5, ey + 1.6, 0.85, 0, Math.PI * 2);
      b.stroke();
    } else if (earStyle === 'fae') {
      fillShadedShape(
        b,
        () => {
          b.moveTo(ex, ey - 1.5);
          b.bezierCurveTo(ex + dir * 3.2, ey - 3.6, ex + dir * 4.8, ey - 2.6, ex + dir * 4.4, ey - 0.8);
          b.quadraticCurveTo(ex + dir * 2.8, ey + 1.4, ex, ey + 1.5);
          b.closePath();
        },
        skinCol,
        '#ffffff',
        skinShade,
        skinDeep,
        ex,
        ey - 3,
        ex + dir * 4.5,
        ey + 1.5,
        0.8,
      );
    } else {
      // Sculpted human ear with inner helix
      fillShadedShape(
        b,
        () => b.ellipse(ex + dir * 0.65, ey, 1.35, 1.9, dir * -0.1, 0, Math.PI * 2),
        skinCol,
        skinHi,
        skinShade,
        skinDeep,
        ex - 1,
        ey - 2,
        ex + 2,
        ey + 2,
        0.8,
      );
      b.strokeStyle = skinShade;
      b.lineWidth = 0.55;
      b.beginPath();
      b.arc(ex + dir * 0.55, ey, 0.65, 0, Math.PI * 1.4);
      b.stroke();
    }
  });

  // Sculpted Head Oval with Soft Jawline Taper & Radial Volume Shading
  b.save();
  const headGrad = b.createRadialGradient(cx - 2.1, headCy - 2.2, 0.8, cx, headCy, headRy * 1.25);
  headGrad.addColorStop(0, skinHi);
  headGrad.addColorStop(0.55, skinCol);
  headGrad.addColorStop(1, skinShade);
  b.fillStyle = headGrad;
  b.beginPath();
  if (app.faceShape !== 'classic' && app.faceShape) {
    const jaw = app.faceShape === 'round' ? 0.91 : app.faceShape === 'heart' ? 0.68 : 0.94;
    const chin = app.faceShape === 'round' ? 3.3 : app.faceShape === 'heart' ? 1.35 : 3.45;
    const chinY = headCy + headRy * (app.faceShape === 'round' ? 0.91 : 0.98);
    b.moveTo(cx, headCy - headRy);
    b.bezierCurveTo(cx + headRx * 1.05, headCy - headRy, cx + headRx * 1.04, headCy + 0.6, cx + headRx * jaw, headCy + headRy * 0.58);
    b.quadraticCurveTo(cx + chin, chinY, cx, chinY);
    b.quadraticCurveTo(cx - chin, chinY, cx - headRx * jaw, headCy + headRy * 0.58);
    b.bezierCurveTo(cx - headRx * 1.04, headCy + 0.6, cx - headRx * 1.05, headCy - headRy, cx, headCy - headRy);
  } else if (isFemale) {
    // Graceful heart/oval jawline
    b.moveTo(cx, headCy - headRy);
    b.bezierCurveTo(cx + headRx * 1.05, headCy - headRy, cx + headRx * 1.04, headCy + 0.6, cx + headRx * 0.72, headCy + headRy * 0.58);
    b.quadraticCurveTo(cx + 2.0, headCy + headRy * 1.02, cx, headCy + headRy * 0.98);
    b.quadraticCurveTo(cx - 2.0, headCy + headRy * 1.02, cx - headRx * 0.72, headCy + headRy * 0.58);
    b.bezierCurveTo(cx - headRx * 1.04, headCy + 0.6, cx - headRx * 1.05, headCy - headRy, cx, headCy - headRy);
  } else {
    // Heroic sculpted male/orc/dwarf jaw
    const jawW = isOrc || isDwarf ? headRx * 0.84 : headRx * 0.76;
    b.moveTo(cx, headCy - headRy);
    b.bezierCurveTo(cx + headRx * 1.04, headCy - headRy, cx + headRx * 1.04, headCy + 1.0, cx + jawW, headCy + headRy * 0.62);
    b.quadraticCurveTo(cx + 2.6, headCy + headRy * 1.02, cx, headCy + headRy);
    b.quadraticCurveTo(cx - 2.6, headCy + headRy * 1.02, cx - jawW, headCy + headRy * 0.62);
    b.bezierCurveTo(cx - headRx * 1.04, headCy + 1.0, cx - headRx * 1.04, headCy - headRy, cx, headCy - headRy);
  }
  b.closePath();
  b.fill();
  b.strokeStyle = skinDeep;
  b.lineWidth = 0.95;
  b.stroke();

  // Subtle chin shadow & cheekbone highlight
  b.fillStyle = 'rgba(255,255,255,0.16)';
  b.beginPath();
  b.ellipse(cx - 2.2, headCy - 2.6, 2.2, 1.3, -0.25, 0, Math.PI * 2);
  b.fill();
  b.restore();

  // =========================================================================
  // 6B. ULTRA-DETAILED 5x FACIAL PLANE (Layer 1: 100x78 px, local 20 x 15.5)
  // =========================================================================
  const fcx = cx - FACE_BOX.x; // 10.0
  const fyOff = -FACE_BOX.y;   // -5.5
  const eyeY = 13.0 + fyOff;   // 7.5
  const browY = 10.7 + fyOff;  // 5.2
  const noseY = 15.0 + fyOff;  // 9.5
  const mouthY = 17.0 + fyOff; // 11.5

  const eyeIris = app.eyeColor || '#3b82f6';
  const eyeIrisDark = mixHex(eyeIris, '#0b0818', 0.45);
  const eyeIrisLight = mixHex(eyeIris, '#ffffff', 0.45);
  const lipBase = app.lipColor || '#c97b74';
  const lipUpper = mixHex(lipBase, skinShade, 0.24);
  const lipLower = mixHex(lipBase, skinHi, 0.28);
  const lipStroke = mixHex(lipBase, skinDeep, 0.4);

  // Soft cheek blush / racial cheek markings
  [-3.45, 3.45].forEach((ox) => {
    const blushCol = isVampire ? 'rgba(159, 18, 57, 0.10)' : isOrc ? 'rgba(42, 74, 38, 0.16)' : 'rgba(244, 114, 152, 0.14)';
    const bg = f.createRadialGradient(fcx + ox, eyeY + 2.0, 0.1, fcx + ox, eyeY + 2.0, 1.75);
    bg.addColorStop(0, blushCol);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = bg;
    f.beginPath();
    f.ellipse(fcx + ox, eyeY + 2.0, 1.75, 1.05, 0, 0, Math.PI * 2);
    f.fill();

    // Dragonkin subtle shimmering cheek scales
    if (isDragonkin) {
      f.fillStyle = 'rgba(250, 204, 21, 0.38)';
      f.beginPath();
      f.arc(fcx + ox + (ox < 0 ? -0.4 : 0.4), eyeY + 1.8, 0.35, 0, Math.PI * 2);
      f.arc(fcx + ox, eyeY + 2.35, 0.3, 0, Math.PI * 2);
      f.fill();
    }
  });

  // Expressive High-Detail Eyes & Sculpted Eyebrows
  [-1, 1].forEach((dir) => {
    const ex = fcx + dir * 2.55;
    const eyeRx = isFemale ? 1.62 : 1.42;
    const eyeRy = isFemale ? 1.16 : 1.05;

    // Eyebrow
    f.strokeStyle = mixHex(hairBase, '#140c24', 0.35);
    f.lineWidth = isOrc || isDwarf ? 0.92 : isFemale ? 0.58 : 0.76;
    f.beginPath();
    if (expr === 'fierce') {
      f.moveTo(ex - dir * 1.45, browY + 0.55);
      f.quadraticCurveTo(ex, browY - 0.15, ex + dir * 1.65, browY - 0.7);
    } else if (expr === 'happy') {
      f.moveTo(ex - dir * 1.35, browY - 0.1);
      f.quadraticCurveTo(ex, browY - 0.95, ex + dir * 1.55, browY - 0.15);
    } else if (expr === 'hurt') {
      f.moveTo(ex - dir * 1.35, browY - 0.25);
      f.quadraticCurveTo(ex, browY - 0.45, ex + dir * 1.5, browY + 0.2);
    } else {
      f.moveTo(ex - dir * 1.35, browY + 0.1);
      f.quadraticCurveTo(ex + dir * 0.2, browY - 0.65, ex + dir * 1.6, browY + 0.05);
    }
    f.stroke();

    // Eye expressions
    if (expr === 'blink') {
      f.strokeStyle = '#181128';
      f.lineWidth = 0.72;
      f.beginPath();
      f.moveTo(ex - eyeRx, eyeY + 0.15);
      f.quadraticCurveTo(ex, eyeY + 0.95, ex + eyeRx, eyeY + 0.1);
      f.stroke();
      if (isFemale) {
        // Winged lashes on blink
        f.lineWidth = 0.52;
        f.beginPath();
        f.moveTo(ex + dir * eyeRx, eyeY + 0.1);
        f.lineTo(ex + dir * (eyeRx + 0.48), eyeY - 0.2);
        f.stroke();
      }
    } else if (expr === 'happy') {
      f.strokeStyle = '#181128';
      f.lineWidth = 0.76;
      f.beginPath();
      f.moveTo(ex - eyeRx, eyeY + 0.35);
      f.quadraticCurveTo(ex, eyeY - 0.95, ex + eyeRx, eyeY + 0.35);
      f.stroke();
    } else if (expr === 'hurt') {
      f.strokeStyle = '#181128';
      f.lineWidth = 0.62;
      f.beginPath();
      f.moveTo(ex - eyeRx * 0.9, eyeY);
      f.quadraticCurveTo(ex, eyeY + 0.5, ex + eyeRx * 0.9, eyeY);
      f.stroke();
    } else {
      // Full high-detail eye: sclera + upper lid shadow + gradient iris + pupil + dual catchlights + lash line
      f.save();
      f.beginPath();
      if (isFemale) {
        f.moveTo(ex - eyeRx, eyeY);
        f.quadraticCurveTo(ex, eyeY - eyeRy * 1.6, ex + eyeRx, eyeY);
        f.quadraticCurveTo(ex, eyeY + eyeRy * 1.3, ex - eyeRx, eyeY);
        f.closePath();
      } else {
        f.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
      }
      f.fillStyle = isVampire ? '#faf5f7' : '#ffffff';
      f.fill();
      f.clip();

      // Subtle upper sclera shadow
      f.fillStyle = 'rgba(30, 22, 58, 0.16)';
      f.fillRect(ex - eyeRx, eyeY - eyeRy, eyeRx * 2, eyeRy * 0.55);

      // Gradient Iris
      const irisR = eyeRy * 0.88;
      const ig = f.createRadialGradient(ex, eyeY + 0.35, 0.12, ex, eyeY, irisR);
      ig.addColorStop(0, eyeIrisLight);
      ig.addColorStop(0.58, eyeIris);
      ig.addColorStop(1, eyeIrisDark);
      f.fillStyle = ig;
      f.beginPath();
      f.arc(ex, eyeY + 0.08, irisR, 0, Math.PI * 2);
      f.fill();

      // Pupil (draconic vertical slit for Dragonkin, crisp round pupil for others)
      f.fillStyle = '#0f0a1d';
      f.beginPath();
      if (isDragonkin) {
        f.ellipse(ex, eyeY + 0.08, irisR * 0.24, irisR * 0.78, 0, 0, Math.PI * 2);
      } else {
        f.arc(ex, eyeY + 0.08, irisR * 0.48, 0, Math.PI * 2);
      }
      f.fill();

      // Dual specular catchlights
      f.fillStyle = '#ffffff';
      f.beginPath();
      f.arc(ex - 0.42, eyeY - 0.36, 0.36, 0, Math.PI * 2);
      f.arc(ex + 0.38, eyeY + 0.38, 0.16, 0, Math.PI * 2);
      f.fill();
      f.restore();

      // Sculpted Upper Lash Line with outer wing
      f.strokeStyle = '#140e24';
      f.lineWidth = isFemale ? 0.58 : 0.62;
      f.beginPath();
      f.moveTo(ex - dir * (eyeRx + 0.1), eyeY + 0.12);
      f.quadraticCurveTo(ex, eyeY - eyeRy - 0.18, ex + dir * (eyeRx + (isFemale ? 0.45 : 0.15)), eyeY - (isFemale ? 0.22 : 0.02));
      f.stroke();
      if (isFemale) {
        f.lineWidth = 0.4;
        f.beginPath();
        f.moveTo(ex + dir * eyeRx * 0.7, eyeY - 0.55);
        f.lineTo(ex + dir * (eyeRx + 0.15), eyeY - 0.9);
        f.stroke();
      }

      // Soft lower lid line
      f.strokeStyle = mixHex(skinShade, '#1a112b', 0.45);
      f.lineWidth = 0.32;
      f.beginPath();
      f.arc(ex, eyeY + 0.05, eyeRx * 0.82, 0.35, Math.PI - 0.35);
      f.stroke();
    }
  });

  // =========================================================================
  // CUSTOMIZABLE NOSE (5 distinct sculpted styles)
  // =========================================================================
  const noseStyle = app.noseStyle || 'straight';
  f.save();
  if (noseStyle === 'button') {
    f.fillStyle = skinShade;
    f.beginPath();
    f.ellipse(fcx, noseY + 0.2, 0.72, 0.42, 0, 0, Math.PI * 2);
    f.fill();
    f.fillStyle = skinHi;
    f.beginPath();
    f.arc(fcx - 0.18, noseY - 0.05, 0.32, 0, Math.PI * 2);
    f.fill();
    f.strokeStyle = skinDeep;
    f.lineWidth = 0.36;
    f.beginPath();
    f.arc(fcx, noseY + 0.15, 0.55, 0.3, Math.PI - 0.3);
    f.stroke();
  } else if (noseStyle === 'upturned') {
    f.strokeStyle = skinShade;
    f.lineWidth = 0.44;
    f.beginPath();
    f.moveTo(fcx + 0.15, noseY - 1.25);
    f.quadraticCurveTo(fcx + 0.35, noseY - 0.2, fcx + 0.55, noseY + 0.1);
    f.stroke();
    f.strokeStyle = skinDeep;
    f.lineWidth = 0.42;
    f.beginPath();
    f.moveTo(fcx - 0.55, noseY + 0.2);
    f.quadraticCurveTo(fcx, noseY + 0.55, fcx + 0.6, noseY + 0.08);
    f.stroke();
    f.fillStyle = skinHi;
    f.beginPath();
    f.arc(fcx - 0.1, noseY - 0.05, 0.28, 0, Math.PI * 2);
    f.fill();
  } else if (noseStyle === 'aquiline') {
    f.strokeStyle = skinShade;
    f.lineWidth = 0.52;
    f.beginPath();
    f.moveTo(fcx + 0.1, noseY - 1.75);
    f.quadraticCurveTo(fcx + 0.78, noseY - 0.55, fcx + 0.45, noseY + 0.42);
    f.stroke();
    f.strokeStyle = skinDeep;
    f.lineWidth = 0.42;
    f.beginPath();
    f.moveTo(fcx - 0.5, noseY + 0.32);
    f.quadraticCurveTo(fcx, noseY + 0.75, fcx + 0.55, noseY + 0.32);
    f.stroke();
    f.fillStyle = skinHi;
    f.beginPath();
    f.moveTo(fcx - 0.15, noseY - 1.3);
    f.lineTo(fcx - 0.05, noseY + 0.15);
    f.strokeStyle = skinHi;
    f.lineWidth = 0.36;
    f.stroke();
  } else if (noseStyle === 'broad') {
    f.fillStyle = skinShade;
    f.beginPath();
    f.ellipse(fcx, noseY + 0.15, 1.15, 0.62, 0, 0, Math.PI * 2);
    f.fill();
    f.strokeStyle = skinDeep;
    f.lineWidth = 0.42;
    f.beginPath();
    f.arc(fcx - 0.62, noseY + 0.22, 0.32, 0.1, Math.PI);
    f.moveTo(fcx + 0.3, noseY + 0.22);
    f.arc(fcx + 0.62, noseY + 0.22, 0.32, 0.1, Math.PI);
    f.stroke();
    f.fillStyle = skinHi;
    f.beginPath();
    f.ellipse(fcx - 0.15, noseY - 0.22, 0.48, 0.28, 0, 0, Math.PI * 2);
    f.fill();
  } else {
    // Classic straight sculpted nose
    f.strokeStyle = skinShade;
    f.lineWidth = 0.48;
    f.beginPath();
    f.moveTo(fcx + 0.22, noseY - 1.45);
    f.lineTo(fcx + 0.32, noseY + 0.25);
    f.stroke();
    f.strokeStyle = skinDeep;
    f.lineWidth = 0.38;
    f.beginPath();
    f.moveTo(fcx - 0.52, noseY + 0.28);
    f.quadraticCurveTo(fcx, noseY + 0.58, fcx + 0.55, noseY + 0.26);
    f.stroke();
    f.strokeStyle = skinHi;
    f.lineWidth = 0.32;
    f.beginPath();
    f.moveTo(fcx - 0.15, noseY - 1.1);
    f.lineTo(fcx - 0.1, noseY + 0.05);
    f.stroke();
  }
  f.restore();

  // =========================================================================
  // CUSTOMIZABLE LIPS (5 styles + custom lipColor + Fangs + Orc Tusks)
  // =========================================================================
  const lipStyle = app.lipStyle || 'natural';
  const lipW = lipStyle === 'full' ? 1.72 : lipStyle === 'thin' ? 1.32 : lipStyle === 'smirk' ? 1.55 : 1.48;
  const lipH = lipStyle === 'full' ? 0.60 : lipStyle === 'thin' ? 0.28 : 0.43;

  f.save();
  if (expr === 'hurt') {
    f.strokeStyle = lipStroke;
    f.lineWidth = 0.4;
    f.beginPath();
    f.moveTo(fcx - lipW * 0.75, mouthY + 0.28);
    f.quadraticCurveTo(fcx, mouthY - 0.28, fcx + lipW * 0.75, mouthY + 0.28);
    f.stroke();
  } else if (expr === 'happy') {
    f.strokeStyle = lipStroke;
    f.lineWidth = 0.32;
    f.beginPath();
    f.moveTo(fcx - lipW, mouthY - 0.1);
    f.quadraticCurveTo(fcx, mouthY + 0.85, fcx + lipW, mouthY - 0.1);
    f.stroke();
    f.strokeStyle = lipLower;
    f.lineWidth = Math.max(0.18, lipH * 0.45);
    f.beginPath();
    f.moveTo(fcx - lipW * 0.55, mouthY + 0.48);
    f.quadraticCurveTo(fcx, mouthY + 0.7, fcx + lipW * 0.55, mouthY + 0.48);
    f.stroke();
  } else if (expr === 'fierce') {
    // Determined scowl
    f.fillStyle = lipBase;
    f.beginPath();
    f.moveTo(fcx - lipW, mouthY + 0.35);
    f.quadraticCurveTo(fcx, mouthY - 0.55, fcx + lipW, mouthY + 0.35);
    f.quadraticCurveTo(fcx, mouthY + 0.25, fcx - lipW, mouthY + 0.35);
    f.closePath();
    f.fill();
    f.strokeStyle = lipStroke;
    f.lineWidth = 0.42;
    f.stroke();
  } else {
    // Neutral / Blink — Detailed Cupid's Bow Upper Lip + Shaded Lower Lip + Gloss
    const smirkTilt = lipStyle === 'smirk' ? -0.25 : 0;
    // Upper lip (Cupid's bow)
    f.fillStyle = lipUpper;
    f.beginPath();
    f.moveTo(fcx - lipW, mouthY + 0.05);
    f.quadraticCurveTo(fcx - lipW * 0.45, mouthY - lipH * 0.7, fcx, mouthY - lipH * 0.32);
    f.quadraticCurveTo(fcx + lipW * 0.45, mouthY - lipH * 0.7 + smirkTilt * 0.4, fcx + lipW, mouthY + 0.05 + smirkTilt);
    f.quadraticCurveTo(fcx, mouthY + 0.1, fcx - lipW, mouthY + 0.05);
    f.closePath();
    f.fill();

    // Lower lip (fuller, lighter, curved)
    f.fillStyle = lipLower;
    f.beginPath();
    f.moveTo(fcx - lipW * 0.88, mouthY + 0.08);
    f.quadraticCurveTo(fcx, mouthY + lipH * 1.3, fcx + lipW * 0.88, mouthY + 0.08 + smirkTilt * 0.85);
    f.quadraticCurveTo(fcx, mouthY + 0.12, fcx - lipW * 0.88, mouthY + 0.08);
    f.closePath();
    f.fill();

    // Mouth parting line
    f.strokeStyle = lipStroke;
    f.lineWidth = 0.22;
    f.beginPath();
    f.moveTo(fcx - lipW * 0.95, mouthY + 0.06);
    f.quadraticCurveTo(fcx, mouthY + 0.17, fcx + lipW * 0.95, mouthY + 0.06 + smirkTilt);
    f.stroke();

    // Specular lip gloss dot
    f.fillStyle = 'rgba(255,255,255,0.28)';
    f.beginPath();
    f.ellipse(fcx - 0.2, mouthY + lipH * 0.45, 0.32, 0.1, 0, 0, Math.PI * 2);
    f.fill();
  }

  // Vampire Fangs (on 'fanged' lip style or vampire race)
  if (lipStyle === 'fanged' || (isVampire && expr !== 'blink')) {
    f.fillStyle = '#ffffff';
    f.strokeStyle = '#331c2e';
    f.lineWidth = 0.22;
    [-0.92, 0.92].forEach((fx) => {
      f.beginPath();
      f.moveTo(fcx + fx - 0.26, mouthY + 0.08);
      f.lineTo(fcx + fx, mouthY + 0.95);
      f.lineTo(fcx + fx + 0.26, mouthY + 0.08);
      f.closePath();
      f.fill();
      f.stroke();
    });
  }

  // Orcish Lower Tusks curving upward from mouth corners
  if (isOrc) {
    f.fillStyle = '#f8f3de';
    f.strokeStyle = '#2c2214';
    f.lineWidth = 0.28;
    [-1, 1].forEach((dir) => {
      const tx = fcx + dir * (lipW * 0.82);
      f.beginPath();
      f.moveTo(tx - dir * 0.32, mouthY + 0.38);
      f.quadraticCurveTo(tx + dir * 0.15, mouthY - 0.55, tx + dir * 0.45, mouthY - 1.15);
      f.quadraticCurveTo(tx + dir * 0.5, mouthY - 0.1, tx + dir * 0.28, mouthY + 0.42);
      f.closePath();
      f.fill();
      f.stroke();
    });
  }
  f.restore();

  // =========================================================================
  // FACIAL HAIR (Layered shaded beard/mustache below nose & mouth)
  // =========================================================================
  if (app.facialHair && app.facialHair !== 'none') {
    f.save();
    f.fillStyle = hairBase;
    f.strokeStyle = hairStroke;
    f.lineWidth = 0.42;
    if (app.facialHair === 'pencil') {
      f.beginPath();
      f.moveTo(fcx - 2.3, mouthY - 0.65);
      f.quadraticCurveTo(fcx, mouthY - 1.15, fcx + 2.3, mouthY - 0.65);
      f.strokeStyle = hairBase;
      f.lineWidth = 0.62;
      f.stroke();
    } else if (app.facialHair === 'handlebar') {
      f.strokeStyle = hairBase;
      f.lineWidth = 0.82;
      f.beginPath();
      f.moveTo(fcx - 3.3, mouthY + 0.25);
      f.quadraticCurveTo(fcx - 1.8, mouthY - 1.2, fcx, mouthY - 0.65);
      f.quadraticCurveTo(fcx + 1.8, mouthY - 1.2, fcx + 3.3, mouthY + 0.25);
      f.stroke();
    } else if (app.facialHair === 'goatee') {
      f.beginPath();
      f.moveTo(fcx - 1.7, mouthY + 0.4);
      f.quadraticCurveTo(fcx - 1.6, mouthY + 2.5, fcx, mouthY + 3.15);
      f.quadraticCurveTo(fcx + 1.6, mouthY + 2.5, fcx + 1.7, mouthY + 0.4);
      f.quadraticCurveTo(fcx, mouthY + 1.2, fcx - 1.7, mouthY + 0.4);
      f.closePath();
      f.fill();
      f.stroke();
    } else if (app.facialHair === 'fullbeard') {
      const bg = f.createLinearGradient(fcx, mouthY - 0.8, fcx, mouthY + 3.8);
      bg.addColorStop(0, hairBase);
      bg.addColorStop(1, hairShade);
      f.fillStyle = bg;
      f.beginPath();
      f.moveTo(fcx - 4.7, eyeY + 1.8);
      f.quadraticCurveTo(fcx - 4.8, mouthY + 2.6, fcx, mouthY + 3.8);
      f.quadraticCurveTo(fcx + 4.8, mouthY + 2.6, fcx + 4.7, eyeY + 1.8);
      f.quadraticCurveTo(fcx + 3.2, mouthY + 1.2, fcx + 2.0, mouthY + 0.7);
      f.quadraticCurveTo(fcx, mouthY + 1.4, fcx - 2.0, mouthY + 0.7);
      f.quadraticCurveTo(fcx - 3.2, mouthY + 1.2, fcx - 4.7, eyeY + 1.8);
      f.closePath();
      f.fill();
      f.stroke();
      // Mustache arch
      f.strokeStyle = hairHi;
      f.lineWidth = 0.65;
      f.beginPath();
      f.moveTo(fcx - 2.3, mouthY - 0.35);
      f.quadraticCurveTo(fcx, mouthY - 0.95, fcx + 2.3, mouthY - 0.35);
      f.stroke();
    } else if (app.facialHair === 'muttonchops') {
      [-1, 1].forEach((dir) => {
        f.beginPath();
        f.moveTo(fcx + dir * 4.7, eyeY + 0.6);
        f.quadraticCurveTo(fcx + dir * 5.0, mouthY + 1.2, fcx + dir * 2.7, mouthY + 1.4);
        f.quadraticCurveTo(fcx + dir * 3.1, eyeY + 1.6, fcx + dir * 4.7, eyeY + 0.6);
        f.closePath();
        f.fill();
        f.stroke();
      });
    }
    f.restore();
  }

  // =========================================================================
  // 7. LAYER 2 OVERLAY: FRONT HAIR / SIDE LOCKS (PRESERVED UNDER HATS!) + HORNS + HEADWEAR
  // =========================================================================
  // 7A. Front Hair & Side-Framing Locks (Always drawn unless bald; trimmed cleanly under hats/helms!)
  if (app.hairStyle !== 'bald') {
    const drawSideLocks = () => {
      // Side locks framing cheeks — STAY VISIBLE underneath hats AND helmets!
      const lockLen =
        app.hairStyle === 'long' || app.hairStyle === 'wavy'
          ? 24.5
          : app.hairStyle === 'braids'
            ? 23.0
            : app.hairStyle === 'ponytail'
              ? 18.8
              : 15.8;
      [-1, 1].forEach((dir) => {
        fillShadedShape(
          o,
          () => {
            o.moveTo(cx + dir * (headRx - 1.1), 10.2);
            o.quadraticCurveTo(cx + dir * (headRx + 1.3), 14.5, cx + dir * (headRx + 0.4), lockLen);
            o.quadraticCurveTo(cx + dir * (headRx - 1.2), lockLen - 2.2, cx + dir * (headRx - 1.6), 13.4);
            o.closePath();
          },
          hairBase,
          hairHi,
          hairShade,
          hairStroke,
          cx + dir * headRx - 1.5,
          10,
          cx + dir * headRx + 1.5,
          lockLen,
          0.75,
        );
      });
    };

    if (app.hairStyle === 'hooded' && !hm) {
      const hd = outfitBase;
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - 7.4, 13.8);
          o.bezierCurveTo(cx - 8.2, 5.2, cx + 8.2, 5.2, cx + 7.4, 13.8);
          o.quadraticCurveTo(cx + 5.8, 9.4, cx, 9.1);
          o.quadraticCurveTo(cx - 5.8, 9.4, cx - 7.4, 13.8);
          o.closePath();
        },
        hd,
        outfitHi,
        outfitShade,
        outfitStroke,
        cx - 8,
        5,
        cx + 8,
        14,
        0.95,
      );
    } else {
      // Always render cheek-framing locks (even under Wizard Hats & Helms — fixes bald hat look!)
      drawSideLocks();

      // Forehead bangs (rendered under hats & bare heads, tucked beneath plate helms)
      if (!hasFullHelm) {
        fillShadedShape(
          o,
          () => {
            o.moveTo(cx - headRx - 0.6, 12.2);
            o.bezierCurveTo(cx - headRx - 0.4, 5.2, cx + headRx + 0.4, 5.2, cx + headRx + 0.6, 12.2);
            // Swept bangs parted above eyes (y <= 10.6 so eyes at y=13 never clip!)
            o.quadraticCurveTo(cx + 3.6, 9.4, cx + 1.8, 10.5);
            o.quadraticCurveTo(cx + 0.3, 8.6, cx - 1.2, 10.6);
            o.quadraticCurveTo(cx - 3.6, 9.3, cx - headRx - 0.6, 12.2);
            o.closePath();
          },
          hairBase,
          hairHi,
          hairShade,
          hairStroke,
          cx - headRx,
          5.5,
          cx + headRx,
          12.2,
          0.85,
        );

        // Specular anime hair shine arc
        o.strokeStyle = mixHex(hairHi, '#ffffff', 0.35);
        o.lineWidth = 0.85;
        o.beginPath();
        o.arc(cx - 0.4, 9.8, 3.6, Math.PI * 1.15, Math.PI * 1.82);
        o.stroke();

        if (!hasHat && app.hairStyle === 'spiky') {
          [
            [-4.6, 8.0, -6.5, 4.2, -2.5, 6.8],
            [-1.8, 6.8, -0.5, 2.8, 1.4, 6.6],
            [2.4, 6.8, 5.8, 3.8, 4.8, 8.2],
          ].forEach(([x0, y0, tx, ty, x1, y1]) => {
            fillShadedShape(
              o,
              () => {
                o.moveTo(cx + x0, y0);
                o.lineTo(cx + tx, ty);
                o.lineTo(cx + x1, y1);
                o.closePath();
              },
              hairBase,
              hairHi,
              hairShade,
              hairStroke,
              cx + x0,
              ty,
              cx + x1,
              y0,
              0.75,
            );
          });
        } else if (!hasHat && app.hairStyle === 'wavy') {
          // Delicate ahoge crown curl
          o.strokeStyle = hairBase;
          o.lineWidth = 1.15;
          o.beginPath();
          o.moveTo(cx, 6.4);
          o.quadraticCurveTo(cx + 2.4, 3.4, cx + 4.0, 5.2);
          o.stroke();
        }
      }
    }
  }

  // 7B. Dragonkin Curved Ridged Horns
  if (isDragonkin) {
    [-1, 1].forEach((dir) => {
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx + dir * 3.8, 8.4);
          o.bezierCurveTo(cx + dir * 6.8, 5.4, cx + dir * 8.6, 3.6, cx + dir * 9.2, 1.8);
          o.bezierCurveTo(cx + dir * 7.2, 4.6, cx + dir * 6.0, 7.2, cx + dir * 4.8, 9.6);
          o.closePath();
        },
        '#473b4f',
        '#facc15',
        '#1e1626',
        '#0f0a16',
        cx + dir * 4,
        2,
        cx + dir * 9,
        9.5,
        0.75,
      );
    });
  }

  // 7C. Equipped Headwear (Hats sit NATURALLY ON TOP of hair; Helms & Cowls frame face cleanly)
  if (hm) {
    const hCol = hm.color;
    const hHi = mixHex(hCol, '#ffffff', 0.42);
    const hShade = mixHex(hCol, '#140e28', 0.44);
    const hStroke = mixHex(hCol, '#0c081a', 0.76);
    const hTrim = hm.trim || '#facc15';
    const hTier = hm.tier || 1;
    const isCowl = hm.name.toLowerCase().includes('cowl');

    if (hasCrown) {
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - 5.2, 8.2);
          o.lineTo(cx - 5.6, 3.8);
          o.lineTo(cx - 2.6, 6.0);
          o.lineTo(cx, 2.4);
          o.lineTo(cx + 2.6, 6.0);
          o.lineTo(cx + 5.6, 3.8);
          o.lineTo(cx + 5.2, 8.2);
          o.closePath();
        },
        hCol,
        '#fef9c3',
        hShade,
        hStroke,
        cx - 5.5,
        2.5,
        cx + 5.5,
        8.2,
        0.85,
      );
      // Jeweled crown band & center gem
      o.fillStyle = hTrim;
      o.fillRect(cx - 4.8, 6.9, 9.6, 1.2);
      o.fillStyle = '#38bdf8';
      o.beginPath();
      o.arc(cx, 5.9, 1.15, 0, Math.PI * 2);
      o.fill();
      o.fillStyle = '#ffffff';
      o.beginPath();
      o.arc(cx - 0.3, 5.6, 0.4, 0, Math.PI * 2);
      o.fill();
    } else if (hasHat) {
      // Wizard / Arcane Pointed Hat sitting cleanly OVER full bangs & side locks!
      fillShadedShape(
        o,
        () => o.ellipse(cx, 8.6, 9.9, 2.35, 0, 0, Math.PI * 2),
        hCol,
        hHi,
        hShade,
        hStroke,
        cx - 9.8,
        6.4,
        cx + 9.8,
        10.9,
        0.9,
      );
      // Gold stitched brim edge
      o.strokeStyle = hTrim;
      o.lineWidth = 0.7;
      o.beginPath();
      o.ellipse(cx, 8.6, 9.0, 1.85, 0, 0.15, Math.PI - 0.15);
      o.stroke();
      // Curved wizard cone with specular fold
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - 5.9, 8.4);
          o.quadraticCurveTo(cx - 4.3, 3.1, cx + 2.0, 0.8);
          o.quadraticCurveTo(cx + 3.8, 3.8, cx + 5.9, 8.4);
          o.quadraticCurveTo(cx, 9.5, cx - 5.9, 8.4);
          o.closePath();
        },
        hCol,
        hHi,
        hShade,
        hStroke,
        cx - 6,
        1,
        cx + 6,
        9.2,
        0.9,
      );
      // Ribbon band, filigree buckle & tier rune star
      o.strokeStyle = hTrim;
      o.lineWidth = 1.45;
      o.beginPath();
      o.moveTo(cx - 5.5, 7.6);
      o.quadraticCurveTo(cx, 8.8, cx + 5.5, 7.6);
      o.stroke();
      o.fillStyle = '#fef08a';
      o.fillRect(cx - 1.25, 7.2, 2.5, 1.65);
      o.fillStyle = hStroke;
      o.fillRect(cx - 0.55, 7.6, 1.1, 0.85);
      if (hTier >= 3) {
        o.fillStyle = '#fef9c3';
        o.beginPath();
        o.arc(cx + 0.5, 4.4, 0.75, 0, Math.PI * 2);
        o.fill();
      }
    } else if (isCowl) {
      // Draped Ranger Cowl hood framing hair bangs & face cleanly
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - headRx - 1.2, 13.8);
          o.bezierCurveTo(cx - headRx - 1.4, 4.4, cx + headRx + 1.4, 4.4, cx + headRx + 1.2, 13.8);
          o.quadraticCurveTo(cx + headRx - 0.2, 8.8, cx, 8.4);
          o.quadraticCurveTo(cx - headRx + 0.2, 8.8, cx - headRx - 1.2, 13.8);
          o.closePath();
        },
        hCol,
        hHi,
        hShade,
        hStroke,
        cx - headRx - 1.4,
        4.4,
        cx + headRx + 1.4,
        13.8,
        0.9,
      );
      o.strokeStyle = hTrim;
      o.lineWidth = 0.85;
      o.beginPath();
      o.moveTo(cx - headRx - 0.4, 12.2);
      o.quadraticCurveTo(cx, 7.6, cx + headRx + 0.4, 12.2);
      o.stroke();
    } else {
      // Open-faced Heroic Knight Greathelm with beveled steel dome, rivets, cheek guards & crest plume
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - headRx - 0.9, 13.2);
          o.bezierCurveTo(cx - headRx - 0.7, 4.2, cx + headRx + 0.7, 4.2, cx + headRx + 0.9, 13.2);
          o.lineTo(cx + headRx - 0.7, 10.6);
          o.lineTo(cx + 1.3, 9.7);
          o.lineTo(cx, 11.6);
          o.lineTo(cx - 1.3, 9.7);
          o.lineTo(cx - headRx + 0.7, 10.6);
          o.closePath();
        },
        hCol,
        hHi,
        hShade,
        hStroke,
        cx - headRx,
        4.2,
        cx + headRx,
        13.2,
        0.95,
      );
      // Brow filigree rim & rivets
      o.strokeStyle = hTrim;
      o.lineWidth = 0.9;
      o.beginPath();
      o.moveTo(cx - headRx + 0.3, 10.5);
      o.lineTo(cx - 1.3, 9.7);
      o.lineTo(cx, 11.4);
      o.lineTo(cx + 1.3, 9.7);
      o.lineTo(cx + headRx - 0.3, 10.5);
      o.stroke();
      // Metallic dome sheen
      o.strokeStyle = 'rgba(255,255,255,0.55)';
      o.lineWidth = 0.85;
      o.beginPath();
      o.arc(cx - 1.2, 8.2, 3.2, Math.PI * 1.15, Math.PI * 1.65);
      o.stroke();
      // Central crest & sweeping plume
      fillShadedShape(
        o,
        () => {
          o.moveTo(cx - 1.15, 5.8);
          o.quadraticCurveTo(cx, 1.8, cx + 1.15, 5.8);
          o.lineTo(cx + 0.8, 9.8);
          o.lineTo(cx - 0.8, 9.8);
          o.closePath();
        },
        hTrim,
        '#ffffff',
        mixHex(hTrim, '#1e142e', 0.38),
        hStroke,
        cx - 1.2,
        2.0,
        cx + 1.2,
        9.8,
        0.65,
      );
      // Forehead crest jewel
      o.fillStyle = hTier >= 4 ? '#38bdf8' : '#fef08a';
      o.beginPath();
      o.arc(cx, 8.8, 0.75, 0, Math.PI * 2);
      o.fill();
    }
  }

  // =========================================================================
  // 8. OFF-HAND SHIELD / TOME / QUIVER (Layer 0 — Highly Detailed Heraldry)
  // =========================================================================
  if (oh) {
    const ohCol = oh.color;
    const ohHi = mixHex(ohCol, '#ffffff', 0.42);
    const ohShade = mixHex(ohCol, '#140f28', 0.46);
    const ohStroke = mixHex(ohCol, '#0c081a', 0.76);
    const ohTrim = oh.trim || '#facc15';
    const ohTier = oh.tier || 1;

    if (oh.shape === 'shield') {
      const sx = handLX - 0.5;
      const sy = 33.8;
      // Outer metallic riveted rim
      fillShadedShape(
        b,
        () => {
          b.moveTo(sx - 4.7, sy - 5.6);
          b.lineTo(sx, sy - 6.3);
          b.lineTo(sx + 4.7, sy - 5.6);
          b.lineTo(sx + 4.4, sy + 1.6);
          b.quadraticCurveTo(sx + 2.4, sy + 5.2, sx, sy + 6.9);
          b.quadraticCurveTo(sx - 2.4, sy + 5.2, sx - 4.4, sy + 1.6);
          b.closePath();
        },
        ohTrim,
        '#fef9c3',
        mixHex(ohTrim, '#1c1006', 0.45),
        ohStroke,
        sx - 4.7,
        sy - 6.3,
        sx + 4.7,
        sy + 6.9,
        0.9,
      );
      // Inner heraldic shield field
      fillShadedShape(
        b,
        () => {
          b.moveTo(sx - 3.6, sy - 4.6);
          b.lineTo(sx, sy - 5.2);
          b.lineTo(sx + 3.6, sy - 4.6);
          b.lineTo(sx + 3.4, sy + 1.3);
          b.quadraticCurveTo(sx + 1.8, sy + 4.2, sx, sy + 5.5);
          b.quadraticCurveTo(sx - 1.8, sy + 4.2, sx - 3.4, sy + 1.3);
          b.closePath();
        },
        ohCol,
        ohHi,
        ohShade,
        ohStroke,
        sx - 3.6,
        sy - 5.2,
        sx + 3.6,
        sy + 5.5,
        0.7,
      );
      // Diagonal specular steel gleam
      b.strokeStyle = 'rgba(255,255,255,0.42)';
      b.lineWidth = 1.0;
      b.beginPath();
      b.moveTo(sx - 2.6, sy - 3.4);
      b.lineTo(sx + 0.6, sy - 4.0);
      b.stroke();
      // Heraldic cross trim & faceted boss gem
      b.strokeStyle = ohTrim;
      b.lineWidth = 1.25;
      b.beginPath();
      b.moveTo(sx, sy - 4.6);
      b.lineTo(sx, sy + 4.9);
      b.moveTo(sx - 3.2, sy - 1.0);
      b.lineTo(sx + 3.2, sy - 1.0);
      b.stroke();
      b.fillStyle = ohTier >= 5 ? '#38bdf8' : '#fef08a';
      b.beginPath();
      b.arc(sx, sy - 1.0, 1.25, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = '#ffffff';
      b.beginPath();
      b.arc(sx - 0.35, sy - 1.35, 0.4, 0, Math.PI * 2);
      b.fill();
    } else if (oh.shape === 'tome') {
      const tx = handLX - 0.2;
      const ty = 34.0;
      fillShadedShape(
        b,
        () => b.roundRect(tx - 3.2, ty - 4.4, 6.4, 8.0, 0.8),
        ohCol,
        ohHi,
        ohShade,
        ohStroke,
        tx - 3.2,
        ty - 4.4,
        tx + 3.2,
        ty + 3.6,
        0.85,
      );
      // Gilded page edge & metallic clasps
      b.fillStyle = '#f5ecd7';
      b.fillRect(tx + 2.2, ty - 3.7, 0.8, 6.6);
      b.strokeStyle = ohTrim;
      b.lineWidth = 0.85;
      b.strokeRect(tx - 2.2, ty - 3.3, 4.0, 5.8);
      // Glowing arcane star seal
      b.fillStyle = '#fde047';
      b.beginPath();
      b.arc(tx - 0.2, ty - 0.4, 1.2, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = '#ffffff';
      b.beginPath();
      b.arc(tx - 0.45, ty - 0.65, 0.4, 0, Math.PI * 2);
      b.fill();
    } else if (oh.shape === 'arrows') {
      const qx = handLX + 0.5;
      fillShadedShape(
        b,
        () => b.roundRect(qx - 2.0, 25.4, 4.0, 9.8, 0.8),
        '#6b3f22',
        '#a5693c',
        '#361f0f',
        '#1b0f06',
        qx - 2,
        25,
        qx + 2,
        35,
        0.8,
      );
      b.strokeStyle = ohTrim;
      b.lineWidth = 0.9;
      b.beginPath();
      b.moveTo(qx - 1.9, 27.0);
      b.lineTo(qx + 1.9, 27.0);
      b.stroke();
      [-1.1, 0, 1.1].forEach((ox) => {
        b.strokeStyle = '#c89258';
        b.lineWidth = 0.7;
        b.beginPath();
        b.moveTo(qx + ox, 25.4);
        b.lineTo(qx + ox, 22.8);
        b.stroke();
        b.fillStyle = '#f8fafc';
        b.beginPath();
        b.moveTo(qx + ox, 24.4);
        b.lineTo(qx + ox - 0.85, 22.5);
        b.lineTo(qx + ox + 0.85, 22.5);
        b.closePath();
        b.fill();
        b.fillStyle = ohCol;
        b.fillRect(qx + ox - 0.35, 22.1, 0.7, 0.7);
      });
    }
  }

  // =========================================================================
  // 9. MAIN-HAND WEAPON (Ornate Shaded Blades, Recurve Bows & Glowing Staves)
  // =========================================================================
  if (mh) {
    const wCol = mh.color;
    const wHi = mixHex(wCol, '#ffffff', 0.56);
    const wShade = mixHex(wCol, '#140f28', 0.44);
    const wStroke = mixHex(wCol, '#0d091c', 0.78);
    const wTrim = mh.trim || '#facc15';
    const wTier = mh.tier || (mh.uniqueTier ? 10 : 1);
    const wx = handRX + 0.4;
    const wy = handY;

    if (eq.mainhand === 'soulreaper_scythe') {
      b.strokeStyle = '#1e1b4b';
      b.lineWidth = 2.1;
      b.beginPath();
      b.moveTo(wx - 0.6, wy + 7.8);
      b.lineTo(wx + 3.6, wy - 20.2);
      b.stroke();
      b.strokeStyle = '#6366f1';
      b.lineWidth = 0.85;
      b.beginPath();
      b.moveTo(wx - 0.6, wy + 7.5);
      b.lineTo(wx + 3.6, wy - 20.0);
      b.stroke();
      fillShadedShape(
        b,
        () => {
          b.moveTo(wx + 3.6, wy - 20.2);
          b.quadraticCurveTo(wx - 4.8, wy - 19.6, wx - 8.6, wy - 12.6);
          b.quadraticCurveTo(wx - 2.2, wy - 15.6, wx + 3.3, wy - 16.2);
          b.closePath();
        },
        wCol,
        wHi,
        wShade,
        wStroke,
        wx - 8.5,
        wy - 20.5,
        wx + 4,
        wy - 12.5,
        0.85,
      );
      b.strokeStyle = '#ffffff';
      b.lineWidth = 0.65;
      b.beginPath();
      b.moveTo(wx + 2.8, wy - 19.4);
      b.quadraticCurveTo(wx - 3.8, wy - 18.6, wx - 7.4, wy - 13.6);
      b.stroke();
      b.fillStyle = '#f43f5e';
      b.beginPath();
      b.arc(wx + 3.5, wy - 18.5, 1.35, 0, Math.PI * 2);
      b.fill();
    } else if (mh.shape === 'scimitar') {
      // Leather-wrapped grip, pommel gem, ornate curved guard & gleaming scimitar blade
      b.strokeStyle = '#4a2812';
      b.lineWidth = 1.8;
      b.beginPath();
      b.moveTo(wx - 0.5, wy + 2.5);
      b.lineTo(wx + 0.8, wy - 2.0);
      b.stroke();
      // Pommel
      b.fillStyle = wTrim;
      b.beginPath();
      b.arc(wx - 0.6, wy + 2.8, 1.15, 0, Math.PI * 2);
      b.fill();
      // Ornate curved crossguard
      b.strokeStyle = wTrim;
      b.lineWidth = 1.65;
      b.beginPath();
      b.moveTo(wx - 1.4, wy - 2.1);
      b.quadraticCurveTo(wx + 0.8, wy - 1.2, wx + 2.9, wy - 1.7);
      b.stroke();
      // Curved beveled blade
      fillShadedShape(
        b,
        () => {
          b.moveTo(wx + 0.3, wy - 2.2);
          b.quadraticCurveTo(wx + 5.8, wy - 8.6, wx + 2.8, wy - 17.2);
          b.quadraticCurveTo(wx + 2.3, wy - 9.4, wx + 1.9, wy - 2.2);
          b.closePath();
        },
        wCol,
        wHi,
        wShade,
        wStroke,
        wx,
        wy - 17,
        wx + 5.6,
        wy - 2,
        0.8,
      );
      // Razor specular highlight & tier rune
      b.strokeStyle = 'rgba(255,255,255,0.82)';
      b.lineWidth = 0.65;
      b.beginPath();
      b.moveTo(wx + 2.4, wy - 4.0);
      b.quadraticCurveTo(wx + 4.8, wy - 9.2, wx + 2.9, wy - 16.0);
      b.stroke();
      if (wTier >= 5) {
        b.fillStyle = wTrim;
        b.beginPath();
        b.arc(wx + 3.2, wy - 9.2, 0.75, 0, Math.PI * 2);
        b.fill();
      }
    } else if (mh.shape === 'greatsword') {
      // Wrapped two-hand grip & faceted pommel
      b.strokeStyle = '#4a2610';
      b.lineWidth = 1.95;
      b.beginPath();
      b.moveTo(wx, wy + 3.8);
      b.lineTo(wx, wy - 2.6);
      b.stroke();
      b.fillStyle = wTrim;
      b.beginPath();
      b.arc(wx, wy + 4.0, 1.3, 0, Math.PI * 2);
      b.fill();
      // Winged crossguard with center gem
      fillShadedShape(
        b,
        () => {
          b.moveTo(wx - 4.0, wy - 3.9);
          b.lineTo(wx, wy - 2.6);
          b.lineTo(wx + 4.0, wy - 3.9);
          b.lineTo(wx + 3.4, wy - 1.9);
          b.lineTo(wx - 3.4, wy - 1.9);
          b.closePath();
        },
        wTrim,
        '#fef08a',
        '#854d0e',
        '#291604',
        wx - 4,
        wy - 4,
        wx + 4,
        wy - 1.8,
        0.65,
      );
      b.fillStyle = wTier >= 5 ? '#38bdf8' : '#ef4444';
      b.beginPath();
      b.arc(wx, wy - 2.8, 0.85, 0, Math.PI * 2);
      b.fill();
      // Broad beveled blade with center fuller & specular edge
      fillShadedShape(
        b,
        () => {
          b.moveTo(wx - 1.85, wy - 3.4);
          b.lineTo(wx - 1.25, wy - 19.6);
          b.lineTo(wx, wy - 23.0);
          b.lineTo(wx + 1.25, wy - 19.6);
          b.lineTo(wx + 1.85, wy - 3.4);
          b.closePath();
        },
        wCol,
        wHi,
        wShade,
        wStroke,
        wx - 1.9,
        wy - 23,
        wx + 1.9,
        wy - 3.4,
        0.8,
      );
      b.strokeStyle = 'rgba(255,255,255,0.85)';
      b.lineWidth = 0.65;
      b.beginPath();
      b.moveTo(wx - 0.15, wy - 4.4);
      b.lineTo(wx - 0.15, wy - 21.0);
      b.stroke();
      if (wTier >= 4) {
        b.fillStyle = wTrim;
        [wy - 7.5, wy - 11.5, wy - 15.5].forEach((ry) => {
          b.beginPath();
          b.arc(wx, ry, 0.55, 0, Math.PI * 2);
          b.fill();
        });
      }
    } else if (mh.shape === 'bow') {
      // Recurve bow with metallic limb tips, wrapped grip, taut string & nocked feathered arrow
      b.strokeStyle = '#e2e8f0';
      b.lineWidth = 0.7;
      b.beginPath();
      b.moveTo(wx - 0.8, wy - 11.8);
      b.lineTo(wx - 0.8, wy + 9.6);
      b.stroke();
      b.strokeStyle = wStroke;
      b.lineWidth = 3.0;
      b.beginPath();
      b.moveTo(wx - 0.8, wy - 11.8);
      b.quadraticCurveTo(wx + 5.8, wy - 1.0, wx - 0.8, wy + 9.6);
      b.stroke();
      b.strokeStyle = wCol;
      b.lineWidth = 1.7;
      b.beginPath();
      b.moveTo(wx - 0.8, wy - 11.8);
      b.quadraticCurveTo(wx + 5.8, wy - 1.0, wx - 0.8, wy + 9.6);
      b.stroke();
      // Gold limb tips & grip wrap
      b.fillStyle = wTrim;
      b.beginPath();
      b.arc(wx - 0.8, wy - 11.8, 1.0, 0, Math.PI * 2);
      b.arc(wx - 0.8, wy + 9.6, 1.0, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = '#4a2812';
      b.fillRect(wx + 1.6, wy - 2.6, 1.7, 3.2);
      // Nocked arrow
      b.strokeStyle = '#c89258';
      b.lineWidth = 0.85;
      b.beginPath();
      b.moveTo(wx - 1.5, wy - 1.0);
      b.lineTo(wx + 6.4, wy - 1.0);
      b.stroke();
      b.fillStyle = wTrim;
      b.beginPath();
      b.moveTo(wx + 7.6, wy - 1.0);
      b.lineTo(wx + 5.5, wy - 2.1);
      b.lineTo(wx + 5.5, wy + 0.1);
      b.closePath();
      b.fill();
    } else if (mh.shape === 'staff') {
      // Carved hardwood staff with ferrule collars, ornate cradle prongs & faceted arcane crystal
      b.strokeStyle = '#3b1e0a';
      b.lineWidth = 2.15;
      b.beginPath();
      b.moveTo(wx - 0.6, wy + 8.8);
      b.lineTo(wx + 2.2, wy - 16.5);
      b.stroke();
      b.strokeStyle = '#9a5d2e';
      b.lineWidth = 0.85;
      b.beginPath();
      b.moveTo(wx - 0.8, wy + 8.4);
      b.lineTo(wx + 2.0, wy - 16.5);
      b.stroke();
      // Metallic ferrule rings
      b.strokeStyle = wTrim;
      b.lineWidth = 1.2;
      b.beginPath();
      b.moveTo(wx + 0.2, wy - 4.0);
      b.lineTo(wx + 2.0, wy - 3.6);
      b.moveTo(wx + 1.1, wy - 13.5);
      b.lineTo(wx + 3.0, wy - 13.1);
      b.stroke();
      // Ornate gold prongs cradling the orb
      const ox = wx + 2.4;
      const oy = wy - 18.6;
      b.strokeStyle = wTrim;
      b.lineWidth = 1.15;
      b.beginPath();
      b.moveTo(ox - 0.5, oy + 2.4);
      b.quadraticCurveTo(ox - 3.6, oy + 0.6, ox - 2.4, oy - 2.4);
      b.moveTo(ox + 0.5, oy + 2.4);
      b.quadraticCurveTo(ox + 3.6, oy + 0.6, ox + 2.4, oy - 2.4);
      b.stroke();
      // Luminous aura halo & faceted orb
      const glow = b.createRadialGradient(ox, oy, 0.4, ox, oy, 5.4);
      glow.addColorStop(0, mixHex(wCol, '#ffffff', 0.65));
      glow.addColorStop(0.5, wCol);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = glow;
      b.beginPath();
      b.arc(ox, oy, 5.4, 0, Math.PI * 2);
      b.fill();
      fillShadedShape(
        b,
        () => b.arc(ox, oy, 2.55, 0, Math.PI * 2),
        wCol,
        '#ffffff',
        wShade,
        wStroke,
        ox - 2.5,
        oy - 2.5,
        ox + 2.5,
        oy + 2.5,
        0.75,
      );
      b.fillStyle = '#ffffff';
      b.beginPath();
      b.arc(ox - 0.85, oy - 0.9, 0.7, 0, Math.PI * 2);
      b.fill();
    }
  }

  return { baseCanvas, faceCanvas, overlayCanvas };
}

/**
 * Composites all 3 high-resolution character layers onto a single 208x248 canvas
 * (used for Town NPCs in the WebGL2 NPC atlas for zero cache contention).
 */
export function renderCompositeCharacterCanvas(
  appearanceInput?: Partial<CharacterAppearance>,
  equipmentInput?: Partial<EquipmentMap>,
  expressionOverride?: FacialExpression,
): HTMLCanvasElement {
  const [c, g] = makeHiResCanvas(CHAR_TEX_W, CHAR_TEX_H);
  const layers = renderCharacterLayerSet(appearanceInput, equipmentInput, expressionOverride);
  g.drawImage(layers.baseCanvas, 0, 0, CHAR_TEX_W, CHAR_TEX_H);
  g.drawImage(
    layers.faceCanvas,
    FACE_BOX.x * CHAR_TEX_SCALE,
    FACE_BOX.y * CHAR_TEX_SCALE,
    FACE_BOX.w * CHAR_TEX_SCALE,
    FACE_BOX.h * CHAR_TEX_SCALE,
  );
  g.drawImage(layers.overlayCanvas, 0, 0, CHAR_TEX_W, CHAR_TEX_H);
  return c;
}

/**
 * Draws the 5x high-detail 3-layer character onto a 2D preview canvas (Makeover Mirror / NPC Portrait).
 * Grounded feet (no floating up/down bob!) with optional face-closeup zoom.
 */
export function drawCharacterPreview2D(
  tCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opts: {
    appearance?: Partial<CharacterAppearance>;
    equipment?: Partial<EquipmentMap>;
    timeSec?: number;
    walkPhase?: number;
    skipGroundAura?: boolean;
    portraitZoom?: boolean;
  },
) {
  const sc = scale || 1;
  const app = createDefaultAppearance(opts.appearance);
  const eq = opts.equipment || {};
  const timeSec = opts.timeSec || 0;
  const walkPhase = opts.walkPhase || 0;

  // Automatic periodic blink cycle (every ~3.8s, 0.14s blink) unless overridden
  const blinkCycle = (timeSec + walkPhase * 0.37) % 3.8;
  const isAutoBlink = blinkCycle > 3.66 && (!app.expression || app.expression === 'neutral');
  const activeExpr: FacialExpression = isAutoBlink ? 'blink' : app.expression || 'neutral';

  const layers = renderCharacterLayerSet(app, eq, activeExpr);

  tCtx.save();
  tCtx.imageSmoothingEnabled = true;

  // Grounded subtle breathing only (zero vertical floating!)
  const breatheScaleY = 1.0 + Math.sin(timeSec * 2.4) * 0.009;
  const dw = CHAR_W * sc;
  const dh = CHAR_H * sc * breatheScaleY;
  const anchorBottomY = opts.portraitZoom ? cy + dh * 0.62 : cy + dh * 0.38;
  const dx = cx - dw / 2;
  const dy = anchorBottomY - dh;

  // Soft ground shadow disc under feet (when full-body preview)
  if (!opts.portraitZoom && !opts.skipGroundAura) {
    tCtx.fillStyle = 'rgba(10, 8, 22, 0.42)';
    tCtx.beginPath();
    tCtx.ellipse(cx, anchorBottomY - 3 * sc, 11.5 * sc, 3.8 * sc, 0, 0, Math.PI * 2);
    tCtx.fill();
  }

  // Layer 0: Base
  tCtx.drawImage(layers.baseCanvas, dx, dy, dw, dh);

  // Layer 1: Dedicated 5x facial plane
  const faceSqueeze = activeExpr === 'blink' ? 0.92 : 1.0;
  const fx = dx + FACE_BOX.x * sc;
  const fw = FACE_BOX.w * sc;
  const fh = FACE_BOX.h * sc * breatheScaleY * faceSqueeze;
  const fy = dy + FACE_BOX.y * sc * breatheScaleY + (FACE_BOX.h * sc * breatheScaleY - fh) * 0.5;
  tCtx.drawImage(layers.faceCanvas, fx, fy, fw, fh);

  // Layer 2: Front Hair / Horns / Hats / Helms
  tCtx.drawImage(layers.overlayCanvas, dx, dy, dw, dh);
  tCtx.restore();
}
