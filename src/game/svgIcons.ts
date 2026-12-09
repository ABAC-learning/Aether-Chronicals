import { ITEMS_DEF, PETS_DEF } from './data';

let svgIdSeq = 0;

function nextId(prefix: string): string {
  svgIdSeq = (svgIdSeq + 1) % 1000000;
  return `${prefix}_${svgIdSeq}`;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex: string): [number, number, number] {
  const clean = (hex || '#94a3b8').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [148, 163, 184];
}

function mixColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const r = clampByte(ar + (br - ar) * t);
  const g = clampByte(ag + (bg - ag) * t);
  const bl = clampByte(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function getItemSvg(id: string, size?: number): string {
  const it = ITEMS_DEF[id];
  if (!it) return '';

  const base = it.color || '#94a3b8';
  const hi = mixColor(base, '#ffffff', 0.48);
  const mid = base;
  const shade = mixColor(base, '#120d24', 0.44);
  const deep = mixColor(base, '#090612', 0.72);
  const trim = it.trim || '#facc15';
  const trimHi = mixColor(trim, '#ffffff', 0.48);
  const trimShade = mixColor(trim, '#241406', 0.45);
  const tier = it.tier || (it.uniqueTier ? Math.ceil(it.uniqueTier / 10) : 1);
  const isOrnate = tier >= 4 || !!it.rare || !!it.uniqueTier;
  const isMythic = tier >= 7 || !!it.uniqueTier;
  const auraCol = it.aura || (isMythic ? trim : '');
  const lowerId = id.toLowerCase();
  const lowerName = (it.name || '').toLowerCase();

  const gMain = nextId('gm');
  const gBlade = nextId('gb');
  const gTrim = nextId('gt');
  const gAura = nextId('ga');
  const gGem = nextId('gg');

  const defs = `
    <defs>
      <linearGradient id="${gMain}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${hi}"/>
        <stop offset="45%" stop-color="${mid}"/>
        <stop offset="100%" stop-color="${shade}"/>
      </linearGradient>
      <linearGradient id="${gBlade}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${hi}"/>
        <stop offset="50%" stop-color="${mid}"/>
        <stop offset="100%" stop-color="${shade}"/>
      </linearGradient>
      <linearGradient id="${gTrim}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${trimHi}"/>
        <stop offset="52%" stop-color="${trim}"/>
        <stop offset="100%" stop-color="${trimShade}"/>
      </linearGradient>
      <radialGradient id="${gGem}" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="38%" stop-color="${hi}"/>
        <stop offset="78%" stop-color="${mid}"/>
        <stop offset="100%" stop-color="${deep}"/>
      </radialGradient>
      ${
        auraCol
          ? `<radialGradient id="${gAura}" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="${auraCol}" stop-opacity="0.46"/>
              <stop offset="65%" stop-color="${auraCol}" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="${auraCol}" stop-opacity="0"/>
            </radialGradient>`
          : ''
      }
    </defs>
  `;

  const auraLayer = auraCol
    ? `<circle cx="16" cy="16" r="14.5" fill="url(#${gAura})"/>
       <path d="M5 7l1.1 2.2L8.3 10l-2.2.8L5 13l-.8-2.2L2 10l2.2-.8zM26 20l.8 1.6 1.6.6-1.6.6-.8 1.6-.6-1.6-1.6-.6 1.6-.6z" fill="${trimHi}" opacity="0.82"/>`
    : '';

  const s = it.shape;
  let body = '';

  if (id === 'soulreaper_scythe') {
    body = `
      <path d="M7 29L21 5" stroke="#1e1b4b" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M7 29L21 5" stroke="#6366f1" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M11 22l2 1.2M15 15l2 1.2M18 9.5l2 1.2" stroke="${trim}" stroke-width="1"/>
      <path d="M21 5C12 4 5.5 8.5 3.5 16.5C7.5 12.2 13 10.6 19.2 10.8Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M19.8 6.4C13 6 7.8 9.2 5.4 14.3" fill="none" stroke="#ffffff" stroke-width="0.9" opacity="0.75"/>
      <circle cx="21" cy="6.2" r="2.5" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>
      <circle cx="21" cy="6.2" r="1.1" fill="#f43f5e"/>
    `;
  } else if (s === 'scimitar') {
    body = `
      <!-- Ornate curved scimitar with beveled edge, fuller, handguard & pommel -->
      <path d="M25.5 4.2C27.4 10.5 23.6 17.8 14.6 22.8L11.8 19.6C18.4 15.8 21.8 10.6 22.2 5.2Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M24.6 5.6C25.8 10.6 22.6 16.6 15.1 21.2" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.78" stroke-linecap="round"/>
      <path d="M22.8 7.5C22.4 11.4 19.4 15.6 14.2 19.2" fill="none" stroke="${shade}" stroke-width="0.9" stroke-linecap="round"/>
      ${isOrnate ? `<path d="M21.2 11.2l1.4-1.2M18.6 14.4l1.5-1.1" stroke="${trimHi}" stroke-width="0.9" opacity="0.9"/>` : ''}
      <!-- Guard -->
      <path d="M9.2 16.8L16.4 24.4L14.8 25.8L7.8 18.2Z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1"/>
      <!-- Wrapped Grip -->
      <path d="M11.6 21.2L6.8 26.2" stroke="#3b1d0b" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M11.2 21.6L7.2 25.8" stroke="#8c542b" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1.4 1.2"/>
      <!-- Pommel -->
      <circle cx="6" cy="27" r="2.2" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>
      ${isOrnate ? `<circle cx="6" cy="27" r="0.9" fill="${hi}"/>` : ''}
    `;
  } else if (s === 'greatsword') {
    body = `
      <!-- Heroic broad greatsword with beveled center ridge, winged crossguard & gemmed pommel -->
      <polygon points="27,4 23.8,11.6 14.6,20.8 11.2,17.4 20.4,8.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="27,4 20.4,8.2 11.2,17.4 12.9,19.1" fill="${hi}" opacity="0.45"/>
      <path d="M25.2 5.8L13.2 17.8" stroke="#ffffff" stroke-width="0.95" opacity="0.82"/>
      <path d="M22.2 10.6L15.4 17.4" stroke="${shade}" stroke-width="0.9" opacity="0.7"/>
      ${isOrnate ? `<circle cx="19.5" cy="11.5" r="0.9" fill="${trimHi}"/><circle cx="16.8" cy="14.2" r="0.9" fill="${trimHi}"/>` : ''}
      <!-- Winged Crossguard -->
      <path d="M7.6 14.8L17.6 24.6L15.4 26.4L12.6 22.8L9.6 19.8L6.2 16.8Z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1.05" stroke-linejoin="round"/>
      <circle cx="12.5" cy="19.5" r="1.4" fill="url(#${gGem})" stroke="${deep}" stroke-width="0.7"/>
      <!-- Hilt & Pommel -->
      <path d="M10.8 21.2L6.2 25.8" stroke="#361a0a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M10.4 21.6L6.6 25.4" stroke="#925830" stroke-width="1.4" stroke-dasharray="1.3 1.1"/>
      <polygon points="4.4,27.6 6.2,24.8 7.8,26.4 5.8,28.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>
    `;
  } else if (s === 'bow') {
    body = `
      <!-- Taut Bowstring -->
      <path d="M8.5 5.5L8.5 26.5" stroke="#e2e8f0" stroke-width="0.9" opacity="0.9"/>
      <!-- Recurve Limbs -->
      <path d="M8.5 5.2C17.5 6.8 22.5 11.2 22.5 16C22.5 20.8 17.5 25.2 8.5 26.8" fill="none" stroke="${deep}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M8.5 5.2C17.5 6.8 22.5 11.2 22.5 16C22.5 20.8 17.5 25.2 8.5 26.8" fill="none" stroke="url(#${gMain})" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M10 6.4C17.2 8 21.2 11.8 21.2 16" fill="none" stroke="${hi}" stroke-width="0.8" opacity="0.7" stroke-linecap="round"/>
      <!-- Limb Tips & Leather Grip -->
      <circle cx="8.5" cy="5.4" r="1.6" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.7"/>
      <circle cx="8.5" cy="26.6" r="1.6" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.7"/>
      <rect x="20.4" y="13.4" width="3.8" height="5.2" rx="1.2" fill="#4a2812" stroke="${deep}" stroke-width="0.8"/>
      <path d="M20.8 14.8h3M20.8 17.2h3" stroke="${trim}" stroke-width="0.75"/>
      <!-- Nocked Arrow -->
      <path d="M7.5 16H27.2" stroke="#b47a43" stroke-width="1.35" stroke-linecap="round"/>
      <polygon points="29,16 24.8,13.8 25.6,16 24.8,18.2" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.7"/>
      <path d="M7.2 16l2.8-2.2M7.2 16l2.8 2.2M9.4 16l2.2-1.8M9.4 16l2.2 1.8" stroke="#f8fafc" stroke-width="0.95" stroke-linecap="round"/>
    `;
  } else if (s === 'staff') {
    body = `
      <!-- Carved Staff Shaft -->
      <path d="M7 28.5L21 10.5" stroke="#2c1608" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M7 28.5L21 10.5" stroke="#8c542b" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M8.5 26.6L19.5 12.4" stroke="#c88d59" stroke-width="0.65" opacity="0.7"/>
      <!-- Metal Ferrule & Decorative Wraps -->
      <path d="M10.5 23.2l2.4 1.8M15.4 16.8l2.4 1.8" stroke="url(#${gTrim})" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Ornate Pronged Crown Cradle -->
      <path d="M18.2 12.6C16.2 9.4 17.2 5.4 20.4 4.2M22.8 13.8C26.4 13.4 28.2 9.8 26.6 6.2" fill="none" stroke="url(#${gTrim})" stroke-width="2" stroke-linecap="round"/>
      <path d="M19.5 11.6l3.2 2.4" stroke="${deep}" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Multi-faceted Arcane Focus Orb -->
      <circle cx="22.4" cy="8.2" r="5.6" fill="${mid}" opacity="0.24"/>
      <circle cx="22.4" cy="8.2" r="4.1" fill="url(#${gGem})" stroke="${deep}" stroke-width="1"/>
      <polygon points="22.4,4.8 24.8,8.2 22.4,11.4 20,8.2" fill="#ffffff" opacity="0.34"/>
      <circle cx="20.9" cy="6.6" r="1.15" fill="#ffffff" opacity="0.9"/>
      ${isOrnate ? `<circle cx="16.2" cy="6.2" r="0.9" fill="${trimHi}"/><circle cx="27.8" cy="11.6" r="0.85" fill="${hi}"/>` : ''}
    `;
  } else if (s === 'helm') {
    const isCrown = lowerName.includes('crown') || lowerId.includes('crown');
    const isHat = lowerName.includes('hat') || lowerId.includes('hat');
    const isCowl = lowerName.includes('cowl') || lowerId.includes('cowl');
    if (isCrown) {
      body = `
        <path d="M5 23L4 11L10.5 16L16 6.5L21.5 16L28 11L27 23Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M6.5 21.5h19v2.2h-19z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>
        <circle cx="16" cy="16.2" r="2.2" fill="url(#${gGem})" stroke="${deep}" stroke-width="0.8"/>
        <circle cx="10.2" cy="18.6" r="1.25" fill="${trimHi}" stroke="${deep}" stroke-width="0.65"/>
        <circle cx="21.8" cy="18.6" r="1.25" fill="${trimHi}" stroke="${deep}" stroke-width="0.65"/>
        <circle cx="16" cy="6.5" r="1.5" fill="#ffffff" stroke="${trim}" stroke-width="0.8"/>
      `;
    } else if (isHat) {
      body = `
        <!-- Pointed Arcane Wizard Hat with wide shaded brim, ribbon & star sigil -->
        <ellipse cx="16" cy="23.2" rx="13.2" ry="4.1" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2"/>
        <ellipse cx="16" cy="22.8" rx="10.5" ry="2.2" fill="${shade}" opacity="0.55"/>
        <path d="M7.6 22.4C9.2 14.8 12.6 8.2 19.6 4.2C20.2 8.2 21.8 14.8 24.4 22.4C20 24.2 12 24.2 7.6 22.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M11.6 19.8C13 13.8 15.2 9.4 18.8 6" fill="none" stroke="${hi}" stroke-width="1" opacity="0.6"/>
        <!-- Ribbon & Gold Buckle -->
        <path d="M8.4 20.6C12.8 22.4 19.2 22.4 23.6 20.6" fill="none" stroke="url(#${gTrim})" stroke-width="2.5"/>
        <rect x="13.8" y="19.8" width="4.4" height="3.2" rx="0.6" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.8"/>
        <rect x="15" y="20.6" width="2" height="1.6" fill="${deep}"/>
        ${isOrnate ? `<path d="M16.5 11.4l.7 1.6 1.6.5-1.6.6-.7 1.5-.6-1.5-1.6-.6 1.6-.5z" fill="${trimHi}"/>` : ''}
      `;
    } else if (isCowl) {
      body = `
        <!-- Draped Ranger Hooded Cowl with stitched brim & clasp -->
        <path d="M6.5 24.5C5.6 14 9.2 6.2 16 5.2C22.8 6.2 26.4 14 25.5 24.5L22.5 26.8H9.5Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M10.4 24C9.8 15.8 12.2 10.6 16 10.2C19.8 10.6 22.2 15.8 21.6 24Z" fill="#140f20" stroke="${deep}" stroke-width="1"/>
        <path d="M8.6 22.8C8.2 14.5 11 8.6 16 8C21 8.6 23.8 14.5 23.4 22.8" fill="none" stroke="${trim}" stroke-width="1.1" stroke-dasharray="2 1.4"/>
        <circle cx="16" cy="25.2" r="1.9" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.8"/>
      `;
    } else {
      body = `
        <!-- Forged Knight Greathelm with crest plume, brow bevel & riveted visor -->
        ${isOrnate ? `<path d="M16 2.8C20.5 3.6 22.8 6.4 21.8 9.2C19.2 7.6 16.5 7.4 13.8 8.2C13.6 5.2 14.4 3.4 16 2.8Z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>` : ''}
        <path d="M6.8 16.5C6.8 9.2 10.6 5.6 16 5.6C21.4 5.6 25.2 9.2 25.2 16.5L24.2 25.4L16 28.2L7.8 25.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <!-- Specular dome bevel -->
        <path d="M9.6 11.4C10.8 8.4 13.2 7.4 15.4 7.4" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.65" stroke-linecap="round"/>
        <!-- Central crest ridge -->
        <path d="M16 5.6V27.6" stroke="url(#${gTrim})" stroke-width="2" stroke-linecap="round"/>
        <!-- T-Visor slit & breathing vents -->
        <path d="M9.4 15.4H22.6L21.6 18H17.4V24.6H14.6V18H10.4Z" fill="#100c1c" stroke="${deep}" stroke-width="0.8"/>
        <path d="M9.4 14.6H22.6" stroke="${trimHi}" stroke-width="1"/>
        <circle cx="10.2" cy="21.4" r="0.8" fill="${trim}"/><circle cx="21.8" cy="21.4" r="0.8" fill="${trim}"/>
      `;
    }
  } else if (s === 'chest') {
    const isRobe = lowerName.includes('robe') || lowerName.includes('regalia') || lowerId.includes('robe');
    const isTunic = lowerName.includes('tunic') || lowerName.includes('body') && !lowerName.includes('plate');
    if (isRobe) {
      body = `
        <!-- Layered Arcane Robe Top with embroidered stole, sash & chest rune gem -->
        <path d="M6.5 7.5L11.5 5.2H20.5L25.5 7.5L28 17.5L23.5 18.8L22.5 13.8V27.5H9.5V13.8L8.5 18.8L4 17.5Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
        <!-- Embroidered Stole & Collar -->
        <path d="M12.2 5.4L16 12.2L19.8 5.4" fill="#1e1532" stroke="url(#${gTrim})" stroke-width="1.4"/>
        <path d="M12.4 12.4V27.2M19.6 12.4V27.2" stroke="url(#${gTrim})" stroke-width="1.6"/>
        <rect x="9.4" y="19.6" width="13.2" height="3" rx="0.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
        <circle cx="16" cy="14.6" r="2.1" fill="url(#${gGem})" stroke="${trimHi}" stroke-width="0.85"/>
        <path d="M11 25.4h10" stroke="${trimHi}" stroke-width="0.9" opacity="0.8"/>
      `;
    } else if (isTunic) {
      body = `
        <!-- Ranger Hide/Wyrmhide Tunic with shoulder guards, leather baldric & stitching -->
        <path d="M6.4 7.6L11.4 5.4H20.6L25.6 7.6L27.5 16L23 17.2L22 13V27H10V13L9 17.2L4.5 16Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
        <!-- Cream under-collar & lacing -->
        <polygon points="12.5,5.6 19.5,5.6 16,11.6" fill="#ebe3cf" stroke="${deep}" stroke-width="0.8"/>
        <path d="M14.2 7.5l3.6 1.4M14.6 9.4l2.8 1.1" stroke="#4a2812" stroke-width="0.8"/>
        <!-- Cross-chest baldric strap & brass buckle -->
        <path d="M9.6 6.8L22.2 21.8" stroke="#3b1d0b" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M9.8 6.8L22 21.6" stroke="#854d27" stroke-width="1.1"/>
        <rect x="14.2" y="13.2" width="3.6" height="3" rx="0.5" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.7"/>
        <!-- Belt -->
        <rect x="9.6" y="21.4" width="12.8" height="2.8" rx="0.6" fill="#3b1d0b" stroke="${deep}" stroke-width="0.8"/>
        <rect x="14.2" y="21" width="3.6" height="3.6" rx="0.5" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.75"/>
      `;
    } else {
      body = `
        <!-- Forged Plate Cuirass with layered pauldrons, gorget, center ridge & waist tassets -->
        <path d="M10.2 6.4H21.8L24 12.2L22.2 26.8L16 28.4L9.8 26.8L8 12.2Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <!-- Layered Pauldrons -->
        <path d="M3.8 13.8C3.8 8.4 7.2 6.2 11.4 6.6L10.4 14.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15" stroke-linejoin="round"/>
        <path d="M28.2 13.8C28.2 8.4 24.8 6.2 20.6 6.6L21.6 14.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15" stroke-linejoin="round"/>
        <path d="M5.2 11.2h4.8M22 11.2h4.8" stroke="url(#${gTrim})" stroke-width="1.1"/>
        <!-- Gorget & Breastplate Bevel -->
        <path d="M11.6 6.6Q16 10.6 20.4 6.6" fill="none" stroke="url(#${gTrim})" stroke-width="1.8"/>
        <path d="M16 9.8V26.8" stroke="#ffffff" stroke-width="1" opacity="0.65"/>
        <path d="M10.8 16.4L16 19.2L21.2 16.4M10.6 21.4L16 23.6L21.4 21.4" fill="none" stroke="url(#${gTrim})" stroke-width="1.2"/>
        <circle cx="16" cy="13.8" r="1.8" fill="url(#${gGem})" stroke="${trimHi}" stroke-width="0.75"/>
      `;
    }
  } else if (s === 'legs') {
    const isSkirt = lowerName.includes('skirt') || lowerId.includes('skirt');
    if (isSkirt) {
      body = `
        <path d="M9.5 6H22.5L26 27.2Q16 29 6 27.2Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <rect x="9" y="5.6" width="14" height="3.2" rx="0.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
        <path d="M13 9.2L11.2 27.2M19 9.2L20.8 27.2" stroke="url(#${gTrim})" stroke-width="1.35"/>
        <path d="M7.5 24.8Q16 26.4 24.5 24.8" fill="none" stroke="${trimHi}" stroke-width="1.2"/>
      `;
    } else {
      body = `
        <!-- Articulated Platelegs / Chaps with waist belt, thigh tassets & knee cops -->
        <path d="M8.4 6.2H23.6L25 27.6H18.4L16 16.8L13.6 27.6H7Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
        <rect x="8" y="5.6" width="16" height="3.2" rx="0.7" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.9"/>
        <rect x="14.2" y="5.2" width="3.6" height="4" rx="0.5" fill="${trimHi}" stroke="${deep}" stroke-width="0.7"/>
        <!-- Knee Cops & Greave Highlights -->
        <ellipse cx="10.8" cy="18.2" rx="2.7" ry="2.2" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
        <ellipse cx="21.2" cy="18.2" rx="2.7" ry="2.2" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
        <path d="M10 10.5L9.4 15.2M20.6 10.5L21 15.2" stroke="#ffffff" stroke-width="0.9" opacity="0.55" stroke-linecap="round"/>
      `;
    }
  } else if (s === 'shield') {
    body = `
      <!-- Layered Heraldic Kiteshield with riveted steel rim, divided field & center boss -->
      <path d="M6.4 5.2L16 3.6L25.6 5.2L24.8 18.2C24.4 23.4 20.6 26.8 16 28.8C11.4 26.8 7.6 23.4 7.2 18.2Z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M8.4 7L16 5.7L23.6 7L22.9 17.6C22.6 21.8 19.6 24.6 16 26.4C12.4 24.6 9.4 21.8 9.1 17.6Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.95"/>
      <!-- Heraldic Cross & Rivets -->
      <path d="M16 6V26M9.4 13.8H22.6" stroke="url(#${gTrim})" stroke-width="2.1"/>
      <path d="M10.4 8.2l3.8 0M10.4 9.8l2.5 0" stroke="#ffffff" stroke-width="0.8" opacity="0.55"/>
      <circle cx="16" cy="13.8" r="2.7" fill="url(#${gGem})" stroke="${trimHi}" stroke-width="0.9"/>
      <circle cx="10.2" cy="8.2" r="0.65" fill="${trimHi}"/><circle cx="21.8" cy="8.2" r="0.65" fill="${trimHi}"/>
    `;
  } else if (s === 'boots') {
    body = `
      <!-- Pair of Cuffed Sabatons / Leather Boots with soles, buckles & sheen -->
      <path d="M6.5 7.5H13.5V19.6L16.4 21.6V25.2H5.6V19.6L6.5 18.2Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="M18.2 9.5H25.2V21.6L28.2 23.6V27.2H17.4V21.6L18.2 20.2Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15" stroke-linejoin="round"/>
      <!-- Folded Cuffs & Buckles -->
      <rect x="5.8" y="7" width="8.4" height="3.4" rx="0.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
      <rect x="17.5" y="9" width="8.4" height="3.4" rx="0.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
      <path d="M5.8 23.6H16.2M17.6 25.6H28" stroke="#1c1108" stroke-width="1.8"/>
      <rect x="9.6" y="16.4" width="2.4" height="2" rx="0.4" fill="${trimHi}"/>
      <rect x="21.4" y="18.4" width="2.4" height="2" rx="0.4" fill="${trimHi}"/>
    `;
  } else if (s === 'gloves') {
    body = `
      <!-- Articulated Armored Gauntlets / Vambraces with knuckle plates & cuff trim -->
      <path d="M9.4 12.2V6.8C9.4 5.6 11.4 5.6 11.4 6.8V11.2M12.4 11V5.6C12.4 4.4 14.6 4.4 14.6 5.6V11M15.6 11V5.8C15.6 4.6 17.8 4.6 17.8 5.8V11.4M18.8 11.8V7.6C18.8 6.4 21 6.4 21 7.6V14.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.1"/>
      <path d="M8.6 12.2H21.6L22.8 18.8L21.2 26.8H10.4L8.6 20.4L5.6 17.2C4.8 16.2 5.6 14.2 7.2 14.8L8.8 15.8Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <rect x="9.2" y="12.2" width="12.4" height="2.6" rx="0.8" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.8"/>
      <path d="M9.6 22.8H22" stroke="url(#${gTrim})" stroke-width="2.4"/>
      <circle cx="15.8" cy="18.4" r="1.5" fill="url(#${gGem})" stroke="${deep}" stroke-width="0.65"/>
    `;
  } else if (s === 'cloak') {
    body = `
      <!-- Flowing Mantle Cloak with fur/brocade mantle, gold clasp chain & folds -->
      <path d="M10.2 6.2H21.8L26.8 25.8C22 28.4 10 28.4 5.2 25.8Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
      <path d="M12.4 8.2L9.6 25.8M19.6 8.2L22.4 25.8" stroke="${shade}" stroke-width="1.15" opacity="0.65"/>
      <path d="M16 8.4V26.4" stroke="${hi}" stroke-width="0.95" opacity="0.45"/>
      <!-- Mantle Collar & Golden Chain Clasp -->
      <path d="M8.6 6.6C12.2 4 19.8 4 23.4 6.6L21.6 10.6C18.2 9.2 13.8 9.2 10.4 10.6Z" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1"/>
      <path d="M11.6 8.4Q16 11.4 20.4 8.4" fill="none" stroke="${trimHi}" stroke-width="1.25"/>
      <circle cx="11.4" cy="8.2" r="1.4" fill="${trimHi}" stroke="${deep}" stroke-width="0.7"/>
      <circle cx="20.6" cy="8.2" r="1.4" fill="${trimHi}" stroke="${deep}" stroke-width="0.7"/>
      <path d="M6.8 24.4Q16 26.8 25.2 24.4" fill="none" stroke="url(#${gTrim})" stroke-width="1.4"/>
    `;
  } else if (s === 'ring') {
    body = `
      <!-- Filigreed Signet Band with Prong-Set Faceted Gemstone -->
      <ellipse cx="16" cy="18.6" rx="8.6" ry="7.4" fill="none" stroke="${deep}" stroke-width="5.2"/>
      <ellipse cx="16" cy="18.6" rx="8.6" ry="7.4" fill="none" stroke="url(#${gTrim})" stroke-width="3.2"/>
      <path d="M9.6 15.2C10.8 13.4 13 12.4 16 12.4" fill="none" stroke="#ffffff" stroke-width="0.9" opacity="0.7"/>
      <!-- Setting & Faceted Gem -->
      <polygon points="16,5.2 21.2,9.8 18.8,14.2 13.2,14.2 10.8,9.8" fill="url(#${gGem})" stroke="${deep}" stroke-width="1.1" stroke-linejoin="round"/>
      <polygon points="16,6.4 18.8,9.8 16,12.8 13.2,9.8" fill="#ffffff" opacity="0.38"/>
      <circle cx="14.5" cy="8.5" r="1" fill="#ffffff"/>
    `;
  } else if (s === 'amulet') {
    body = `
      <!-- Braided Golden Chain & Filigree Pendant Medallion -->
      <path d="M7.5 4.8C9.2 11.8 12.2 14.8 16 15.2C19.8 14.8 22.8 11.8 24.5 4.8" fill="none" stroke="${deep}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M7.5 4.8C9.2 11.8 12.2 14.8 16 15.2C19.8 14.8 22.8 11.8 24.5 4.8" fill="none" stroke="url(#${gTrim})" stroke-width="1.5" stroke-dasharray="1.6 0.9" stroke-linecap="round"/>
      <!-- Pendant Bezel -->
      <polygon points="16,12.4 23.2,19.4 16,28.4 8.8,19.4" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="16,14.8 20.6,19.6 16,25.6 11.4,19.6" fill="url(#${gGem})" stroke="${deep}" stroke-width="0.9"/>
      <polygon points="16,16.2 18.4,19.6 16,22.8 13.6,19.6" fill="#ffffff" opacity="0.34"/>
      <circle cx="14.8" cy="18.2" r="1" fill="#ffffff"/>
    `;
  } else if (s === 'tome') {
    body = `
      <!-- Leather-bound Arcane Grimoire with parchment pages, metal corners & rune seal -->
      <path d="M7.6 5.4H23.6C25 5.4 25.8 6.2 25.8 7.6V24.6C25.8 25.8 25 26.6 23.6 26.6H7.6C6.4 26.6 5.6 25.8 5.6 24.6V7.6C5.6 6.2 6.4 5.4 7.6 5.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25"/>
      <!-- Spine & Gilded Pages -->
      <rect x="6" y="6" width="3.4" height="20" fill="${shade}" opacity="0.75"/>
      <path d="M23.8 7.4V24.8" stroke="#f5ecd7" stroke-width="2.2"/>
      <path d="M23.8 7.4V24.8" stroke="#b89f6d" stroke-width="0.7" stroke-dasharray="1.4 1.4"/>
      <!-- Corner Clasps & Arcane Sigil -->
      <path d="M10.2 6.6h3.2M10.2 6.6v3.2M22.2 6.6h-3.2M22.2 6.6v3.2M10.2 25.4h3.2M10.2 25.4v-3.2M22.2 25.4h-3.2M22.2 25.4v-3.2" stroke="url(#${gTrim})" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="16.2" cy="16" r="4.2" fill="none" stroke="url(#${gTrim})" stroke-width="1.2"/>
      <polygon points="16.2,12.4 17.4,15 20,16 17.4,17 16.2,19.6 15,17 12.4,16 15,15" fill="${trimHi}"/>
    `;
  } else if (s === 'pick') {
    body = `
      <path d="M6.8 26.4L20.8 11.4" stroke="#361c0a" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M6.8 26.4L20.8 11.4" stroke="#9a5d2e" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M10.8 6.2C16.2 5.4 22.8 8.8 26.6 15.8L23.4 17.4C20.2 12.8 15.6 10.6 10.2 10Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M12.4 7.6C16.8 7.4 21.4 9.8 24.4 14.8" fill="none" stroke="#ffffff" stroke-width="0.95" opacity="0.7"/>
      <rect x="17.2" y="9.2" width="4.4" height="4.4" rx="0.8" transform="rotate(42 19.4 11.4)" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
    `;
  } else if (s === 'axe') {
    body = `
      <path d="M7 26.8L22.2 7.4" stroke="#361c0a" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M7 26.8L22.2 7.4" stroke="#9a5d2e" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M17.2 7.6C21.6 6.8 26 9.8 26.8 15.4C23.8 17.6 19.6 17.8 16.4 14.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M23.8 9.6C25.2 11.4 25.6 13.4 25.2 15.2" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.8" stroke-linecap="round"/>
      <path d="M16.2 11.4l2.8 2.2" stroke="url(#${gTrim})" stroke-width="1.6"/>
    `;
  } else if (s === 'rod') {
    body = `
      <path d="M6.4 26.4C11.4 21 17.8 12.4 25.4 6.4" fill="none" stroke="#361c0a" stroke-width="3" stroke-linecap="round"/>
      <path d="M6.4 26.4C11.4 21 17.8 12.4 25.4 6.4" fill="none" stroke="#a1622e" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="11.2" cy="21.8" r="2.3" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.8"/>
      <path d="M25.4 6.4V20.6C25.4 23 23.2 24.4 21.8 23.2" fill="none" stroke="#e2e8f0" stroke-width="1.05" stroke-linecap="round"/>
      <circle cx="25.4" cy="14.5" r="2.1" fill="#ef4444" stroke="#ffffff" stroke-width="0.8"/>
      <path d="M25.4 14.5a2.1 2.1 0 0 1 0 2.1" fill="#ffffff"/>
    `;
  } else if (s === 'coin') {
    body = `
      <ellipse cx="14.2" cy="21.4" rx="7.6" ry="3.8" fill="#a16207" stroke="#422006" stroke-width="1"/>
      <ellipse cx="14.2" cy="19.2" rx="7.6" ry="3.8" fill="url(#${gMain})" stroke="#422006" stroke-width="1"/>
      <ellipse cx="18.2" cy="16.4" rx="7.6" ry="3.8" fill="#b45309" stroke="#422006" stroke-width="1"/>
      <ellipse cx="18.2" cy="14.2" rx="7.6" ry="3.8" fill="url(#${gMain})" stroke="#422006" stroke-width="1"/>
      <ellipse cx="15.2" cy="11.6" rx="7.4" ry="3.6" fill="url(#${gMain})" stroke="#422006" stroke-width="1"/>
      <ellipse cx="15.2" cy="11.6" rx="4.6" ry="1.8" fill="none" stroke="#fef9c3" stroke-width="0.8" opacity="0.85"/>
    `;
  } else if (s === 'shard') {
    body = `
      <polygon points="16,3.4 24.4,12.2 20.6,27.6 11.4,27.6 7.6,12.2" fill="url(#${gGem})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="16,3.4 20.2,13.2 16,26.8 11.8,13.2" fill="#ffffff" opacity="0.28"/>
      <path d="M16 4.2V27M8.8 12.6H23.2" stroke="#ffffff" stroke-width="0.7" opacity="0.55"/>
    `;
  } else if (s === 'crystal') {
    body = `
      <polygon points="16,3 24.6,11.6 21.8,26.8 16,29 10.2,26.8 7.4,11.6" fill="url(#${gGem})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="16,3 20.4,12 16,28 11.6,12" fill="#ffffff" opacity="0.32"/>
      <polygon points="16,9.2 19.6,15.6 16,22.2 12.4,15.6" fill="none" stroke="${trimHi}" stroke-width="1"/>
      <circle cx="13.6" cy="10.4" r="1.15" fill="#ffffff"/>
    `;
  } else if (s === 'ore') {
    body = `
      <polygon points="5.6,22.8 8.4,10.8 16.4,6.4 24.6,10.2 26.8,21.6 19.6,26.6 10.6,26.2" fill="#475569" stroke="#1e293b" stroke-width="1.25" stroke-linejoin="round"/>
      <polygon points="8.4,10.8 16.4,6.4 21,12.4 13.4,16.4" fill="#64748b" opacity="0.65"/>
      <!-- Rich metallic ore veins -->
      <polygon points="11.2,13.2 15.8,10.4 17.6,14.8 12.6,17.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.8"/>
      <polygon points="18.6,15.6 23.6,14.4 23.8,19.4 19.4,20.8" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.8"/>
      <polygon points="10.2,20.2 15.4,19.4 16.8,23.6 11.4,24" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.8"/>
      <circle cx="13.6" cy="12.6" r="0.9" fill="#ffffff" opacity="0.85"/>
    `;
  } else if (s === 'bar') {
    body = `
      <!-- Cast Smelted Metal Ingot with 3D beveled faces & specular sheen -->
      <polygon points="4.4,21.6 9.6,11.4 22.8,11.4 27.6,21.6" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <polygon points="9.6,11.4 22.8,11.4 20.6,15.6 11.4,15.6" fill="${hi}" stroke="${shade}" stroke-width="0.7"/>
      <polygon points="4.4,21.6 27.6,21.6 25.8,24.8 6.2,24.8" fill="${shade}" stroke="${deep}" stroke-width="1"/>
      <path d="M12.4 13.4H19.6" stroke="#ffffff" stroke-width="1.1" opacity="0.75" stroke-linecap="round"/>
    `;
  } else if (s === 'logs') {
    body = `
      <!-- Stacked Timber Logs with bark ridges & wood-grain end rings -->
      <rect x="6.5" y="16.4" width="17.8" height="7.6" rx="3.4" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15"/>
      <rect x="8.8" y="9.2" width="16.6" height="7.4" rx="3.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.15"/>
      <ellipse cx="9.2" cy="20.2" rx="2.8" ry="3.8" fill="#e6cfa4" stroke="${deep}" stroke-width="1"/>
      <ellipse cx="9.2" cy="20.2" rx="1.3" ry="1.8" fill="none" stroke="#92602f" stroke-width="0.7"/>
      <ellipse cx="11.4" cy="12.8" rx="2.6" ry="3.6" fill="#e6cfa4" stroke="${deep}" stroke-width="1"/>
      <ellipse cx="11.4" cy="12.8" rx="1.2" ry="1.6" fill="none" stroke="#92602f" stroke-width="0.7"/>
      <path d="M14.4 19.6h7.2M16 12.2h6.6" stroke="${shade}" stroke-width="0.9" stroke-linecap="round"/>
    `;
  } else if (s === 'fish') {
    body = `
      <path d="M5 16C8.8 9.2 18.8 8.4 24.4 15.6L28.6 10.6L27.4 16L28.6 21.4L24.4 16.4C18.8 23.6 8.8 22.8 5 16Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M12.8 11.4Q14.8 16 12.8 20.6" fill="none" stroke="${shade}" stroke-width="1.1"/>
      <path d="M15.8 12.4c1.2 1.2 1.2 2.4 0 3.6M18.8 12.8c1.2 1.2 1.2 2.4 0 3.6M15.8 16.8c1.2 1 1.2 2.2 0 3.2" fill="none" stroke="${hi}" stroke-width="0.85" opacity="0.75"/>
      <circle cx="9.8" cy="14.6" r="1.4" fill="#0f172a"/><circle cx="9.4" cy="14.2" r="0.45" fill="#ffffff"/>
    `;
  } else if (s === 'lobster') {
    body = `
      <ellipse cx="16" cy="17.8" rx="6.2" ry="8.4" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2"/>
      <path d="M11.6 15.6h8.8M11.2 19.2h9.6M12.2 22.8h7.6" stroke="${shade}" stroke-width="1"/>
      <!-- Pincer Claws -->
      <path d="M11.6 11.8C7.6 10.2 6 7 8.4 4.8C9.8 6.4 11.6 6.8 12.4 5.4C13.4 7.8 13.4 10.2 12.4 11.8Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
      <path d="M20.4 11.8C24.4 10.2 26 7 23.6 4.8C22.2 6.4 20.4 6.8 19.6 5.4C18.6 7.8 18.6 10.2 19.6 11.8Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
      <path d="M11.6 25.8L16 28.6L20.4 25.8" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
      <circle cx="14" cy="11.6" r="0.9" fill="#0f172a"/><circle cx="18" cy="11.6" r="0.9" fill="#0f172a"/>
    `;
  } else if (s === 'meat') {
    body = `
      <path d="M6.4 17.6C5.6 11.6 11.6 7.4 18.4 8.2C24.2 8.8 26.8 13.8 24.4 19.4C22.2 24.2 14.6 25.8 9.6 23.2C7.4 22 6.8 19.8 6.4 17.6Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2"/>
      <path d="M10.4 13.2L15.4 19.6M14.4 11.4L19.4 17.8M18.6 11.2L22.2 15.8" stroke="#3b1608" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
      <circle cx="12.2" cy="16.4" r="2.2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.9"/>
    `;
  } else if (s === 'potion') {
    body = `
      <!-- Stopper & Glass Neck -->
      <rect x="13" y="4.2" width="6" height="3.6" rx="1" fill="#a1622e" stroke="#3b1d0b" stroke-width="0.9"/>
      <rect x="12.4" y="7.6" width="7.2" height="3.2" rx="0.8" fill="#cbd5e1" stroke="#334155" stroke-width="0.9"/>
      <!-- Glass Flask Body -->
      <path d="M12.8 10.6L6.6 19.2C5.2 21.6 6.4 26.8 11.2 27.6H20.8C25.6 26.8 26.8 21.6 25.4 19.2L19.2 10.6Z" fill="#1e293b" stroke="#94a3b8" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Glowing Elixir Liquid -->
      <path d="M9.2 17.6H22.8L24.4 20.4C25 22.6 23.6 25.8 20.2 26.2H11.8C8.4 25.8 7 22.6 7.6 20.4Z" fill="url(#${gGem})"/>
      <ellipse cx="16" cy="17.6" rx="6.6" ry="1.35" fill="${hi}" opacity="0.85"/>
      <!-- Glass Specular Highlight & Bubbles -->
      <path d="M10.4 14.4L8.6 19.8" stroke="#ffffff" stroke-width="1.4" opacity="0.65" stroke-linecap="round"/>
      <circle cx="14.2" cy="22.4" r="1.1" fill="#ffffff" opacity="0.65"/>
      <circle cx="18.6" cy="20.8" r="0.85" fill="#ffffff" opacity="0.55"/>
    `;
  } else if (s === 'bones') {
    body = `
      <path d="M8.8 21.6L21.6 8.8" stroke="#f8fafc" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M8.8 21.6L21.6 8.8" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="7.4" cy="20.4" r="3" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
      <circle cx="10.2" cy="23.2" r="3" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
      <circle cx="20.4" cy="7.4" r="3" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
      <circle cx="23.2" cy="10.2" r="3" fill="#f1f5f9" stroke="#64748b" stroke-width="1"/>
    `;
  } else if (s === 'hide' || s === 'leather') {
    body = `
      <path d="M8.2 5.6L16 8.4L23.8 5.6L26.2 12.6L23.4 16.4L26.4 25.4L19 26.8L16 23.6L13 26.8L5.6 25.4L8.6 16.4L5.8 12.6Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M11 11.4L16 13.4L21 11.4M10.8 19.8L16 18.2L21.2 19.8" fill="none" stroke="${s === 'leather' ? trim : shade}" stroke-width="1" stroke-dasharray="2 1.4" opacity="0.8"/>
    `;
  } else if (s === 'gem' || s === 'uncutgem') {
    body =
      s === 'gem'
        ? `
          <polygon points="16,3.6 26.2,12 21.6,26.8 10.4,26.8 5.8,12" fill="url(#${gGem})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="16,7.6 21.8,13 18.8,22.4 13.2,22.4 10.2,13" fill="#ffffff" opacity="0.28"/>
          <path d="M16 3.8V7.6M26 12L21.8 13M5.8 12L10.2 13M10.4 26.6L13.2 22.4M21.6 26.6L18.8 22.4" stroke="#ffffff" stroke-width="0.8" opacity="0.6"/>
          <circle cx="13.4" cy="11.2" r="1.2" fill="#ffffff"/>
        `
        : `
          <polygon points="8.6,10.2 17.6,5.8 25.2,12.8 22.4,24.8 11.2,26.2 6.4,18.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/>
          <polygon points="12.6,11.6 18.2,9.2 21.2,15.2 14.8,18.4" fill="${hi}" opacity="0.45"/>
          <path d="M12.6 11.6L14.8 18.4L21.2 15.2" fill="none" stroke="${shade}" stroke-width="0.9"/>
        `;
  } else if (s === 'arrows') {
    body = `
      <g stroke-linecap="round">
        <path d="M6.5 24.5L22.5 8.5M10 26L25 11" stroke="#925830" stroke-width="1.6"/>
        <polygon points="24.5,6.5 21,7.5 23.5,10" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.7"/>
        <polygon points="27,9 23.5,10 26,12.5" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.7"/>
        <path d="M6.5 24.5l-1-3.2M6.5 24.5l3.2 1M10 26l-1-3.2M10 26l3.2 1" stroke="#f8fafc" stroke-width="1.2"/>
      </g>
    `;
  } else if (s === 'shafts') {
    body = `
      <path d="M6 25L23 8M9.5 26.5L26.5 9.5M7.8 20L19 8.8" stroke="#4a2812" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M6 25L23 8M9.5 26.5L26.5 9.5M7.8 20L19 8.8" stroke="#c89258" stroke-width="1.2" stroke-linecap="round"/>
    `;
  } else if (s === 'arrowheads') {
    body = `
      <polygon points="15.5,5.5 21,15 15.5,13 10,15" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
      <polygon points="10.2,16.2 15.2,26 10.2,24 5.2,26" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
      <polygon points="21.4,16.2 26.4,26 21.4,24 16.4,26" fill="url(#${gMain})" stroke="${deep}" stroke-width="1"/>
    `;
  } else if (s === 'feather') {
    body = `
      <path d="M6.8 26.4C8.4 16.8 14.6 9.4 25.4 5.4C24.2 14.4 18.8 20.8 9.8 23.8Z" fill="#f8fafc" stroke="#64748b" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="M6.8 26.4C11.4 20.6 17.6 13.4 25.4 5.4" fill="none" stroke="#94a3b8" stroke-width="1.15"/>
      <path d="M13 18.2l3.8-1M16.4 14.4l3.8-1M19.8 10.6l3.2-.8" stroke="#cbd5e1" stroke-width="0.8"/>
    `;
  } else if (s === 'charm') {
    body = `
      <circle cx="16" cy="16" r="10.5" fill="url(#${gGem})" stroke="${trimHi}" stroke-width="1.6"/>
      <circle cx="16" cy="16" r="7.2" fill="none" stroke="#ffffff" stroke-width="0.9" stroke-dasharray="2.4 1.6" opacity="0.75"/>
      <polygon points="16,9.4 18.2,14 23,16 18.2,18 16,22.6 13.8,18 9,16 13.8,14" fill="#ffffff" opacity="0.9"/>
    `;
  } else if (s === 'pouch') {
    body = `
      <path d="M10.4 7.6H21.6L19.4 11.4C24.2 13.8 26 19.6 24.4 24.4C22.8 27.6 9.2 27.6 7.6 24.4C6 19.6 7.8 13.8 12.6 11.4Z" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M11.6 11.4H20.4" stroke="url(#${gTrim})" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="16" cy="19.2" r="3.4" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.85"/>
    `;
  } else if (s === 'snare' || s === 'boxtrap') {
    body =
      s === 'snare'
        ? `
          <path d="M8 26.8V8.4M24 26.8V8.4M6 10.4H26" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M12 10.4Q16 20.6 20 10.4" fill="none" stroke="#fde047" stroke-width="1.4"/>
          <circle cx="16" cy="16.4" r="2.2" fill="none" stroke="#fef08a" stroke-width="1.1"/>
        `
        : `
          <rect x="6.5" y="9" width="19" height="16.5" rx="1.8" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.25"/>
          <path d="M6.5 14.5H25.5M6.5 20H25.5M12.8 9V25.5M19.2 9V25.5" stroke="${deep}" stroke-width="1.1"/>
          <rect x="14" y="6.2" width="4" height="2.8" rx="0.6" fill="url(#${gTrim})" stroke="${deep}" stroke-width="0.8"/>
        `;
  } else if (s === 'chisel' || s === 'knife' || s === 'needle') {
    body =
      s === 'needle'
        ? `
          <path d="M7 25.5L25 7.5" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="23.2" cy="9.2" rx="1.1" ry="2.2" transform="rotate(45 23.2 9.2)" fill="#1e293b"/>
          <path d="M16 16C20 18 24 14 26 20C27.4 24 20 27 14 24.5" fill="none" stroke="#ef4444" stroke-width="1.4" stroke-linecap="round"/>
        `
        : `
          <path d="M7.2 25.2L14.2 18.2" stroke="#4a2812" stroke-width="4" stroke-linecap="round"/>
          <path d="M7.2 25.2L14.2 18.2" stroke="#9a5d2e" stroke-width="1.8" stroke-linecap="round"/>
          <polygon points="13.8,17.2 25.4,5.8 26.8,7.6 16.4,19.8" fill="url(#${gMain})" stroke="${deep}" stroke-width="1.1" stroke-linejoin="round"/>
          <path d="M15.4 16.8L24.8 7.4" stroke="#ffffff" stroke-width="0.9" opacity="0.75"/>
        `;
  } else if (s === 'token') {
    body = `
      <!-- Ornate filigree cosmetic medallion with faceted gem crest -->
      <circle cx="16" cy="16" r="11.5" fill="url(#${gTrim})" stroke="${deep}" stroke-width="1.35"/>
      <circle cx="16" cy="16" r="9.2" fill="url(#${gMain})" stroke="${deep}" stroke-width="0.95"/>
      <circle cx="16" cy="16" r="7.2" fill="none" stroke="${trimHi}" stroke-width="0.85" stroke-dasharray="2.1 1.6"/>
      <polygon points="16,9.2 18.2,13.6 22.8,14.2 19.4,17.4 20.4,22 16,19.6 11.6,22 12.6,17.4 9.2,14.2 13.8,13.6" fill="url(#${gGem})" stroke="${deep}" stroke-width="0.9" stroke-linejoin="round"/>
      <circle cx="16" cy="15.8" r="1.7" fill="#ffffff" opacity="0.85"/>
    `;
  } else {
    body = `
      <circle cx="16" cy="16" r="9.5" fill="url(#${gGem})" stroke="${deep}" stroke-width="1.2"/>
      <circle cx="13" cy="13" r="2.2" fill="#ffffff" opacity="0.5"/>
    `;
  }

  const sizeAttrs = size ? ` width="${size}" height="${size}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}${auraLayer}${body}</svg>`;
}

export function getPetSvg(petId: string, size?: number): string {
  const p = PETS_DEF[petId];
  if (!p) return '';
  const c = p.color;
  const hi = mixColor(c, '#ffffff', 0.42);
  const shade = mixColor(c, '#120d24', 0.44);
  const deep = mixColor(c, '#0a0714', 0.72);
  const a = p.accent;
  const gBody = nextId('pb');
  const gAura = nextId('pa');
  const sizeAttrs = size ? ` width="${size}" height="${size}"` : '';

  const defs = `
    <defs>
      <radialGradient id="${gBody}" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stop-color="${hi}"/>
        <stop offset="55%" stop-color="${c}"/>
        <stop offset="100%" stop-color="${shade}"/>
      </radialGradient>
      <radialGradient id="${gAura}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${a}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${a}" stop-opacity="0"/>
      </radialGradient>
    </defs>
  `;

  if (petId === 'scarlet_swift') {
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><path d="M4.5 15.5C9.5 9.8 14.2 12.2 16 14.5C18.5 9.2 24.5 8.6 27.8 12.6C24.4 17.8 20.6 21.8 14.2 21.6C9.8 21.4 7 18.8 4.5 15.5Z" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><path d="M13 15.4C15.8 12.6 20.4 11.8 24.2 13.2" fill="none" stroke="${a}" stroke-width="1.5" stroke-linecap="round"/><polygon points="24,13.6 29.2,14.8 24.2,16.8" fill="${a}" stroke="${deep}" stroke-width="0.9"/><circle cx="21.4" cy="13.4" r="1.4" fill="#0f172a"/><circle cx="21" cy="13" r="0.45" fill="#fff"/></svg>`;
  }
  if (petId === 'bog_salamander') {
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><path d="M6.2 20.6C8.8 13.6 15.6 11.4 23 13.4C26.2 14.2 27.6 17.6 25.4 20.2C22.4 23.4 12.4 24.2 6.2 20.6Z" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><circle cx="14.5" cy="16.4" r="1.6" fill="${a}"/><circle cx="19" cy="17.8" r="1.3" fill="${a}"/><circle cx="22.8" cy="15.2" r="1.5" fill="#0f172a"/><circle cx="22.4" cy="14.8" r="0.5" fill="#fff"/><path d="M7.6 19.6L4.2 16.4M7.2 21.4L4.2 22.8" stroke="${a}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (petId === 'ruin_stalker') {
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><polygon points="9.2,12.2 6.8,4.6 14.2,9.2" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.1"/><polygon points="22.8,12.2 25.2,4.6 17.8,9.2" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.1"/><ellipse cx="16" cy="17.8" rx="8.8" ry="7.6" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><circle cx="12.6" cy="16.4" r="1.7" fill="${a}"/><circle cx="19.4" cy="16.4" r="1.7" fill="${a}"/><circle cx="12.6" cy="16.4" r="0.75" fill="#0f172a"/><circle cx="19.4" cy="16.4" r="0.75" fill="#0f172a"/><polygon points="16,20.8 14.6,19.4 17.4,19.4" fill="#0f172a"/></svg>`;
  }
  if (petId === 'basalt_hound') {
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><path d="M6.4 14.4L8.6 6.4L13.8 10.6H18.2L23.4 6.4L25.6 14.4L23.8 24.4L16 27.2L8.2 24.4Z" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/><path d="M12.4 11.4L16 14.4L19.6 11.4" fill="none" stroke="${a}" stroke-width="1.5"/><circle cx="12.2" cy="16.6" r="1.8" fill="${a}"/><circle cx="19.8" cy="16.6" r="1.8" fill="${a}"/><path d="M12.8 22.2H19.2" stroke="${a}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (petId === 'crystal_drake' || petId === 'astral_wyrm') {
    const star = petId === 'astral_wyrm' ? `<circle cx="13" cy="21" r="0.9" fill="#fff"/><circle cx="19.4" cy="23" r="0.9" fill="#fff"/><circle cx="16" cy="9.6" r="0.9" fill="#fff"/>` : '';
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><path d="M3.5 12L11 15L11.5 22L5 19ZM28.5 12L21 15L20.5 22L27 19Z" fill="${shade}" stroke="${deep}" stroke-width="1.1" stroke-linejoin="round"/><path d="M10 12L7.6 5.4L13 9H19L24.4 5.4L22 12L22.6 23.6L16 28L9.4 23.6Z" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/><polygon points="16,13 18,22 16,25 14,22" fill="${a}" fill-opacity="0.7"/><circle cx="12.6" cy="14.4" r="1.7" fill="${a}"/><circle cx="19.4" cy="14.4" r="1.7" fill="${a}"/><circle cx="12.6" cy="14.4" r="0.7" fill="#0f172a"/><circle cx="19.4" cy="14.4" r="0.7" fill="#0f172a"/>${star}</svg>`;
  }
  if (petId === 'ancient_treant') {
    return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14" fill="url(#${gAura})"/><path d="M10 26L11.4 16H20.6L22 26Z" fill="#92400e" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="10.4" cy="12.4" r="5.4" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><circle cx="21.6" cy="12.4" r="5.4" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><circle cx="16" cy="8.6" r="5.8" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.2"/><circle cx="13.4" cy="19" r="1.3" fill="${a}"/><circle cx="18.6" cy="19" r="1.3" fill="${a}"/><path d="M13.6 22.6Q16 24 18.4 22.6" fill="none" stroke="#451a03" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}<circle cx="16" cy="16" r="14.5" fill="url(#${gAura})"/><path d="M6.4 14.6L4.2 6.8L12.2 10.6L16 5.2L19.8 10.6L27.8 6.8L25.6 14.6L23 24.8L16 28.2L9 24.8Z" fill="url(#${gBody})" stroke="${deep}" stroke-width="1.25" stroke-linejoin="round"/><polygon points="16,6.8 17.6,11.2 14.4,11.2" fill="${a}"/><circle cx="12.2" cy="16.4" r="1.9" fill="${a}"/><circle cx="19.8" cy="16.4" r="1.9" fill="${a}"/><circle cx="12.2" cy="16.4" r="0.8" fill="#0f172a"/><circle cx="19.8" cy="16.4" r="0.8" fill="#0f172a"/></svg>`;
}

/**
 * Renders a crisp, multi-layered 32x32 SVG skill crest icon.
 */
export function getSkillSvg(skillId: string, size?: number): string {
  const sizeAttrs = size ? ` width="${size}" height="${size}"` : '';
  const g1 = nextId('sk1');
  const g2 = nextId('sk2');
  const ink = '#140f1f';
  let defs = '';
  let body = '';

  switch (skillId) {
    case 'health':
      defs = `<defs><radialGradient id="${g1}" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#fda4af"/><stop offset="45%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/></radialGradient></defs>`;
      body = `
        <path d="M16 27.6C16 27.6 4.4 20.6 4.4 12.2C4.4 7.8 7.8 4.8 11.6 4.8C13.9 4.8 15.4 6 16 7.4C16.6 6 18.1 4.8 20.4 4.8C24.2 4.8 27.6 7.8 27.6 12.2C27.6 20.6 16 27.6 16 27.6Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M8.4 10.6C8.8 8.4 10.6 7.4 12.4 7.8" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.72" stroke-linecap="round"/>
        <path d="M9.6 16.2H12.6L14.2 12.8L16.6 19.2L18.4 15.2H22.2" fill="none" stroke="#fef2f2" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
      `;
      break;
    case 'melee':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></linearGradient>
        <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#eab308"/><stop offset="100%" stop-color="#92400e"/></linearGradient>
      </defs>`;
      body = `
        <!-- Left-to-right crossed blade -->
        <polygon points="5.2,5.2 10.6,6.8 22.8,19 20,21.8 7.8,9.6" fill="url(#${g1})" stroke="${ink}" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M18.2 23.6L24.4 17.4L25.6 18.8L19.6 24.8Z" fill="url(#${g2})" stroke="${ink}" stroke-width="1"/>
        <path d="M22.4 21.6L26.2 25.4" stroke="#5c2d10" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="26.8" cy="26" r="1.9" fill="url(#${g2})" stroke="${ink}" stroke-width="0.9"/>
        <!-- Right-to-left crossed blade -->
        <polygon points="26.8,5.2 24.2,9.6 12,21.8 9.2,19 21.4,6.8" fill="url(#${g1})" stroke="${ink}" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M25.2 6.8L11.2 20.4" stroke="#ffffff" stroke-width="0.9" opacity="0.75"/>
        <path d="M6.4 18.8L7.8 17.4L13.8 23.6L12.4 24.8Z" fill="url(#${g2})" stroke="${ink}" stroke-width="1"/>
        <path d="M9.6 21.6L5.8 25.4" stroke="#5c2d10" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="5.2" cy="26" r="1.9" fill="url(#${g2})" stroke="${ink}" stroke-width="0.9"/>
      `;
      break;
    case 'ranged':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#86efac"/><stop offset="50%" stop-color="#22c55e"/><stop offset="100%" stop-color="#14532d"/></linearGradient>
      </defs>`;
      body = `
        <path d="M8.5 5.4V26.6" stroke="#e2e8f0" stroke-width="1.1"/>
        <path d="M8.5 5.2C18 6.8 22.8 11.2 22.8 16C22.8 20.8 18 25.2 8.5 26.8" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
        <path d="M8.5 5.2C18 6.8 22.8 11.2 22.8 16C22.8 20.8 18 25.2 8.5 26.8" fill="none" stroke="url(#${g1})" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M6.8 16H26.8" stroke="#d97706" stroke-width="1.6" stroke-linecap="round"/>
        <polygon points="29,16 24.2,13.4 25.2,16 24.2,18.6" fill="#fef08a" stroke="${ink}" stroke-width="0.9"/>
        <path d="M6.5 16l3.2-2.6M6.5 16l3.2 2.6" stroke="#f8fafc" stroke-width="1.3" stroke-linecap="round"/>
      `;
      break;
    case 'sorcery':
      defs = `<defs>
        <radialGradient id="${g1}" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="40%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1d4ed8"/></radialGradient>
      </defs>`;
      body = `
        <circle cx="16" cy="16" r="12.5" fill="url(#${g1})" opacity="0.22"/>
        <path d="M16 4.4L19 12.2L27.2 13L21 18.2L22.8 26.4L16 22L9.2 26.4L11 18.2L4.8 13L13 12.2Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="16" cy="15.8" r="3.6" fill="#ffffff" opacity="0.72"/>
        <circle cx="16" cy="15.8" r="1.8" fill="#60a5fa"/>
      `;
      break;
    case 'defence':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient>
        <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#eab308"/><stop offset="100%" stop-color="#854d0e"/></linearGradient>
      </defs>`;
      body = `
        <path d="M6.2 5.4L16 3.6L25.8 5.4L25 18C24.5 23.4 20.6 26.8 16 28.8C11.4 26.8 7.5 23.4 7 18Z" fill="url(#${g2})" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M8.4 7.2L16 5.8L23.6 7.2L22.8 17.5C22.4 21.8 19.4 24.4 16 26.2C12.6 24.4 9.6 21.8 9.2 17.5Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1"/>
        <path d="M16 6V26M9.4 14H22.6" stroke="url(#${g2})" stroke-width="2.1"/>
        <circle cx="16" cy="14" r="2.4" fill="#fef08a" stroke="${ink}" stroke-width="0.9"/>
      `;
      break;
    case 'devotion':
      defs = `<defs>
        <radialGradient id="${g1}" cx="50%" cy="38%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#0284c7"/></radialGradient>
      </defs>`;
      body = `
        <ellipse cx="16" cy="8.4" rx="8.6" ry="3.2" fill="none" stroke="#fde047" stroke-width="2.2"/>
        <path d="M16 11.4L19.4 17.6L26 19.2L19.4 21L16 28L12.6 21L6 19.2L12.6 17.6Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.35" stroke-linejoin="round"/>
        <circle cx="16" cy="19.2" r="2.6" fill="#ffffff"/>
      `;
      break;
    case 'woodcutting':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="50%" stop-color="#65a30d"/><stop offset="100%" stop-color="#365314"/></linearGradient>
        <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f8fafc"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient>
      </defs>`;
      body = `
        <!-- Tree Canopy Silhouette Behind -->
        <circle cx="11.5" cy="12" r="6.8" fill="url(#${g1})" stroke="${ink}" stroke-width="1.2"/>
        <rect x="9.8" y="17.8" width="3.6" height="9.4" rx="0.8" fill="#78350f" stroke="${ink}" stroke-width="1.1"/>
        <!-- Hatchet Handle & Beveled Blade -->
        <path d="M11.6 26.8L24.4 7.6" stroke="#3b1d0b" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M11.6 26.8L24.4 7.6" stroke="#b46c38" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M18.8 8C23.4 7.4 27.2 10.6 27.6 15.6C24.8 17.6 20.6 17.4 18 14Z" fill="url(#${g2})" stroke="${ink}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M24.8 10C26 11.6 26.4 13.4 26 15" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round"/>
      `;
      break;
    case 'mining':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient>
      </defs>`;
      body = `
        <!-- Ore Rock Cluster -->
        <polygon points="5,26.8 7.5,18.2 14.5,16 20.4,19.4 21.8,26.8" fill="#57534e" stroke="${ink}" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="9.6,20.2 13.4,18.8 14.6,22.4 10.6,23.6" fill="#38bdf8" stroke="${ink}" stroke-width="0.8"/>
        <polygon points="15.2,22 18.6,21 19,24.4 15.8,25" fill="#facc15" stroke="${ink}" stroke-width="0.8"/>
        <!-- Pickaxe -->
        <path d="M10.5 23.6L23 8.8" stroke="#3b1d0b" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M10.5 23.6L23 8.8" stroke="#a1622e" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M12.6 5.6C18.2 4.8 24.4 8 27.8 14.6L24.8 16.2C21.8 11.8 17.4 9.8 12.2 9.2Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M14.4 7C18.4 7 22.8 9.2 25.4 13.6" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.75"/>
      `;
      break;
    case 'smithing':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="55%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
        <radialGradient id="${g2}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#f97316" stop-opacity="0"/></radialGradient>
      </defs>`;
      body = `
        <circle cx="17" cy="11.5" r="8.5" fill="url(#${g2})" opacity="0.65"/>
        <!-- Forged Anvil -->
        <path d="M4.5 17.2H24.6C27.2 17.2 28.4 18.8 26.8 20.2L22.2 22.2V25.2H25.2V27.6H7.4V25.2H10.4V22.2L6.8 20.2Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M7.4 18.8H24.4" stroke="#ffffff" stroke-width="0.9" opacity="0.55"/>
        <!-- Blacksmith Hammer -->
        <path d="M12.2 14.6L21.8 6.8" stroke="#4a2812" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="17.2" y="4.8" width="9.2" height="5.4" rx="1.2" transform="rotate(35 21.8 7.5)" fill="#fb923c" stroke="${ink}" stroke-width="1.2"/>
        <!-- Forge Sparks -->
        <circle cx="11.2" cy="12.2" r="1.2" fill="#fef08a"/><circle cx="14.8" cy="10.2" r="1" fill="#f97316"/>
      `;
      break;
    case 'fishing':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#a5f3fc"/><stop offset="50%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#0e7490"/></linearGradient>
      </defs>`;
      body = `
        <!-- Water Ripples -->
        <path d="M4.5 24.8Q10.5 22.4 16 24.8Q21.5 27.2 27.5 24.8" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round"/>
        <!-- Leaping Trout -->
        <path d="M6.2 17.8C9.8 9.8 18.4 8.2 24.2 13.6L28.2 9.6L26.8 14.8L28.4 19.6L23.8 15.8C18.2 22.2 10.6 22.4 6.2 17.8Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M13 12.6Q15.2 16.4 13.4 19.6" fill="none" stroke="#164e63" stroke-width="1.1"/>
        <circle cx="10.6" cy="15.4" r="1.4" fill="#0f172a"/><circle cx="10.2" cy="15" r="0.5" fill="#ffffff"/>
        <!-- Curved Fishing Hook -->
        <path d="M14.5 4.2V8.8C14.5 10.6 12.2 11.4 11.2 9.8" fill="none" stroke="#e2e8f0" stroke-width="1.4" stroke-linecap="round"/>
      `;
      break;
    case 'cooking':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#fde047"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#dc2626"/></linearGradient>
      </defs>`;
      body = `
        <!-- Hearth Flames -->
        <path d="M8.8 27.6C7.8 23.4 10.2 21.4 12.4 23C13.2 20.2 16 19.4 16.8 22.4C19.2 20.4 23.6 22.8 22.6 27.6Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.1"/>
        <!-- Cast Iron Pot -->
        <path d="M6.8 12.2H25.2L24 21.2C23.6 23.6 20.6 24.8 16 24.8C11.4 24.8 8.4 23.6 8 21.2Z" fill="#334155" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
        <ellipse cx="16" cy="12.2" rx="9.4" ry="2.6" fill="#f59e0b" stroke="${ink}" stroke-width="1.2"/>
        <!-- Rising Aroma Steam -->
        <path d="M11.6 9.2C10.8 7.2 12.6 6 11.8 4.2M16 8.6C15.2 6.6 17 5.2 16.2 3.4M20.4 9.2C19.6 7.2 21.4 6 20.6 4.2" fill="none" stroke="#fef3c7" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>
      `;
      break;
    case 'crafting':
      defs = `<defs>
        <radialGradient id="${g1}" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/></radialGradient>
      </defs>`;
      body = `
        <!-- Cut Faceted Artisan Gem -->
        <polygon points="16,4.2 25.4,12 21.4,26.6 10.6,26.6 6.6,12" fill="url(#${g1})" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
        <polygon points="16,8.2 21.2,13 18.8,22.4 13.2,22.4 10.8,13" fill="#ffffff" opacity="0.32"/>
        <path d="M16 4.4V8.2M25.2 12L21.2 13M6.8 12L10.8 13M10.6 26.4L13.2 22.4M21.4 26.4L18.8 22.4" stroke="#ffffff" stroke-width="0.9" opacity="0.72"/>
        <circle cx="13.4" cy="11.2" r="1.4" fill="#ffffff"/>
      `;
      break;
    case 'trapping':
      defs = `<defs>
        <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#bef264"/><stop offset="55%" stop-color="#84cc16"/><stop offset="100%" stop-color="#3f6212"/></linearGradient>
      </defs>`;
      body = `
        <!-- Cage trap: dome of bars over a wooden base with a paw-print bait -->
        <ellipse cx="16" cy="27" rx="12.5" ry="3" fill="rgba(0,0,0,0.3)"/>
        <rect x="3.5" y="22.5" width="25" height="5" rx="1.8" fill="#a1622e" stroke="${ink}" stroke-width="1.4"/>
        <path d="M5.5 22.5V15C5.5 6.5 26.5 6.5 26.5 15V22.5" fill="url(#${g1})" fill-opacity="0.35" stroke="${ink}" stroke-width="3.8" stroke-linecap="round"/>
        <path d="M5.5 22.5V15C5.5 6.5 26.5 6.5 26.5 15V22.5" fill="none" stroke="#d9f99d" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M11 22.5V9.6M16 22.5V7.6M21 22.5V9.6" stroke="#bef264" stroke-width="1.5" stroke-linecap="round"/>
        <ellipse cx="16" cy="18.2" rx="3" ry="2.3" fill="#fde047" stroke="${ink}" stroke-width="0.9"/>
        <circle cx="12.4" cy="14.8" r="1.1" fill="#fde047" stroke="${ink}" stroke-width="0.6"/>
        <circle cx="16" cy="13.4" r="1.1" fill="#fde047" stroke="${ink}" stroke-width="0.6"/>
        <circle cx="19.6" cy="14.8" r="1.1" fill="#fde047" stroke="${ink}" stroke-width="0.6"/>
        <path d="M25 3.5l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z" fill="#fef08a" stroke="${ink}" stroke-width="0.7"/>
      `;
      break;
    case 'inquisition':
      defs = `<defs><linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#ddd6fe"/><stop offset="55%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#3b0764"/></linearGradient></defs>`;
      body = `<path d="M16 3L26 7V15C26 22 21 26 16 29C11 26 6 22 6 15V7Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.5"/><path d="M16 7V22M11 16H21M13 25L16 22L19 25" fill="none" stroke="#f5f3ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'taming':
    default:
      defs = `<defs>
        <radialGradient id="${g1}" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="#f0abfc"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#581c87"/></radialGradient>
      </defs>`;
      body = `
        <circle cx="16" cy="16" r="13" fill="url(#${g1})" opacity="0.22"/>
        <!-- Familiar Paw Crest -->
        <ellipse cx="9.6" cy="13.2" rx="2.7" ry="3.4" transform="rotate(-18 9.6 13.2)" fill="url(#${g1})" stroke="${ink}" stroke-width="1.3"/>
        <ellipse cx="14.2" cy="9.4" rx="2.6" ry="3.5" transform="rotate(-6 14.2 9.4)" fill="url(#${g1})" stroke="${ink}" stroke-width="1.3"/>
        <ellipse cx="19.6" cy="10.2" rx="2.6" ry="3.5" transform="rotate(10 19.6 10.2)" fill="url(#${g1})" stroke="${ink}" stroke-width="1.3"/>
        <ellipse cx="23.4" cy="14.6" rx="2.5" ry="3.2" transform="rotate(24 23.4 14.6)" fill="url(#${g1})" stroke="${ink}" stroke-width="1.3"/>
        <path d="M10.4 20.4C10.4 16.6 13.2 14.6 16 14.6C18.8 14.6 21.6 16.6 21.6 20.4C21.6 23.8 19 25.6 16 24.8C13 25.6 10.4 23.8 10.4 20.4Z" fill="url(#${g1})" stroke="${ink}" stroke-width="1.4"/>
        <circle cx="14.6" cy="18.2" r="1.2" fill="#ffffff" opacity="0.65"/>
      `;
      break;
  }

  return `<svg viewBox="0 0 32 32"${sizeAttrs} aria-hidden="true">${defs}${body}</svg>`;
}

