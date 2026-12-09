import { ITEMS_DEF } from './data';
import { isPlayerTradable } from './itemTrade';
import type {
  MarketItemState,
  MarketOrder,
  MarketplaceState,
  MarketTransaction,
} from './types';

export type MarketCategory = 'all' | 'materials' | 'food' | 'equip' | 'rare';

export const MARKET_UNLOCK_LEVEL = 50;

export function isMarketplaceUnlocked(combatLevel: number): boolean {
  return combatLevel >= MARKET_UNLOCK_LEVEL;
}

export const MARKET_CATEGORIES: { id: MarketCategory; label: string }[] = [
  { id: 'all', label: 'All Items' },
  { id: 'materials', label: 'Ores, Logs & Mats' },
  { id: 'food', label: 'Food & Potions' },
  { id: 'equip', label: 'Gear & Weapons' },
  { id: 'rare', label: 'Rare & Cosmetics' },
];

export const MARKET_CATALOG_IDS: string[] = [
  // Ores & Bars
  'copper_ore', 'iron_ore', 'coal_ore', 'gold_ore', 'mithril_ore', 'adamant_ore', 'runite_ore', 'orichalcum_ore', 'dragonstone_ore', 'celestial_ore', 'aetherium_ore',
  'bronze_bar', 'iron_bar', 'steel_bar', 'gold_bar', 'mithril_bar', 'adamant_bar', 'rune_bar', 'orichalcum_bar', 'dragonstone_bar', 'celestial_bar', 'aetherium_bar',
  // Logs, Hides & Crafting Materials
  'oak_logs', 'willow_logs', 'ash_logs', 'yew_logs', 'ironwood_logs', 'elder_logs', 'bloodwood_logs', 'celestial_logs', 'aether_logs',
  'raw_cowhide', 'reptile_hide', 'wyrm_hide', 'draconic_scales', 'drake_scales', 'treant_bark', 'astral_wyrm_hide', 'soft_leather', 'hard_leather', 'green_wyrmhide', 'dragonhide',
  'aether_shard', 'feather', 'bones', 'big_bones', 'dragon_bones',
  'uncut_sapphire', 'uncut_emerald', 'uncut_ruby', 'uncut_diamond', 'sapphire', 'emerald', 'ruby', 'diamond',
  // Food, Potions & Utility
  'raw_shrimp', 'raw_beef', 'raw_trout', 'raw_lobster', 'raw_swordfish', 'raw_astral_koi',
  'shrimp', 'cooked_beef', 'trout', 'lobster', 'swordfish', 'astral_koi',
  'spirit_potion', 'teleport_crystal',
  // Equipment & Rares
  'iron_scimitar', 'steel_scimitar', 'mithril_scimitar', 'adamant_scimitar', 'rune_scimitar',
  'oak_shortbow', 'willow_shortbow', 'yew_shortbow', 'water_staff', 'earth_staff', 'fire_staff',
  'sapphire_ring', 'emerald_amulet', 'ring_of_wealth', 'amulet_of_fury', 'ranger_boots', 'granite_shield', 'tome_of_sparks', 'obsidian_cape',
  'vanguard_sunblade', 'galehunter_longbow', 'embercore_staff', 'aegis_of_dawn',
  'boss_core', 'astral_core',
  // Rare Cosmetic Tokens
  'cosmetic_token_royal', 'cosmetic_token_starlight', 'cosmetic_token_verdant', 'cosmetic_token_crimson',
];

export function getMarketCategoryForItem(itemId: string): Exclude<MarketCategory, 'all'> {
  const def = ITEMS_DEF[itemId];
  if (!def) return 'materials';
  if (def.cat === 'cosmetic' || def.rare) return 'rare';
  if (def.cat === 'food' || def.cat === 'rawfood' || def.cat === 'potion' || def.cat === 'teleport') return 'food';
  if (def.cat === 'equip' || def.cat === 'tool') return 'equip';
  return 'materials';
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function computeSpread(price: number): { bidPrice: number; askPrice: number } {
  const safe = Math.max(2, Math.round(price));
  const spread = Math.max(1, Math.round(safe * 0.04));
  return {
    bidPrice: Math.max(1, safe - spread),
    askPrice: safe + spread,
  };
}

function buildInitialItemState(itemId: string, idx: number): MarketItemState {
  const def = ITEMS_DEF[itemId];
  const basePrice = Math.max(5, Math.round((def?.value || 25) * 1.15));
  const rng = seededRand(104729 + idx * 7919);
  const history: number[] = [];
  let p = Math.max(2, Math.round(basePrice * (0.9 + rng() * 0.2)));
  for (let i = 0; i < 12; i++) {
    const pull = (basePrice - p) * 0.16;
    const delta = (rng() - 0.5) * basePrice * 0.09 + pull;
    p = Math.max(Math.max(2, Math.round(basePrice * 0.65)), Math.min(Math.round(basePrice * 1.55), Math.round(p + delta)));
    history.push(p);
  }
  const latest = history[history.length - 1];
  const prev = history[history.length - 2] ?? latest;
  const { bidPrice, askPrice } = computeSpread(latest);
  const volume24h = Math.max(18, Math.round((def?.rare ? 24 : 260) * (0.6 + rng() * 1.2)));
  return {
    itemId,
    basePrice,
    price: latest,
    prevPrice: prev,
    history,
    volume24h,
    bidPrice,
    askPrice,
  };
}

export function createInitialMarketplace(nowMs = Date.now()): MarketplaceState {
  const items: Record<string, MarketItemState> = {};
  let idx = 0;
  for (const id of MARKET_CATALOG_IDS) {
    if (!isPlayerTradable(id)) continue;
    items[id] = buildInitialItemState(id, idx++);
  }
  return {
    items,
    orders: [],
    history: [],
    lastTickAt: nowMs,
    nextOrderSeq: 1,
  };
}

export function migrateMarketplaceState(raw: Partial<MarketplaceState> | undefined | null, nowMs = Date.now()): MarketplaceState {
  const fresh = createInitialMarketplace(nowMs);
  if (!raw || typeof raw !== 'object') return fresh;
  const mergedItems: Record<string, MarketItemState> = { ...fresh.items };
  if (raw.items && typeof raw.items === 'object') {
    for (const [id, st] of Object.entries(raw.items)) {
      if (isPlayerTradable(id) && st && typeof st.price === 'number' && Array.isArray(st.history) && st.history.length > 0) {
        mergedItems[id] = st;
      }
    }
  }
  return {
    items: mergedItems,
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    history: Array.isArray(raw.history) ? raw.history.slice(0, 40) : [],
    lastTickAt: typeof raw.lastTickAt === 'number' ? raw.lastTickAt : nowMs,
    nextOrderSeq: typeof raw.nextOrderSeq === 'number' && raw.nextOrderSeq >= 1 ? raw.nextOrderSeq : 1,
  };
}

export function ensureMarketItem(mkt: MarketplaceState, itemId: string): MarketItemState | null {
  if (!isPlayerTradable(itemId)) return null;
  if (!mkt.items[itemId]) {
    mkt.items[itemId] = buildInitialItemState(itemId, Object.keys(mkt.items).length + 1);
  }
  return mkt.items[itemId];
}

export function getMarketPriceChangePct(item: MarketItemState): number {
  const start = item.history[0] || item.basePrice || 1;
  return Number((((item.price - start) / Math.max(1, start)) * 100).toFixed(1));
}

export function buildSparklineSvg(history: number[], width = 82, height = 24): string {
  const pts = history.length >= 2 ? history : [10, 10];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(1, max - min);
  const up = pts[pts.length - 1] >= pts[0];
  const stroke = up ? '#34d399' : '#f87171';
  const fill = up ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.16)';

  const coords = pts.map((v, i) => {
    const x = ((i / (pts.length - 1)) * (width - 4) + 2).toFixed(1);
    const y = (height - 3 - ((v - min) / span) * (height - 6)).toFixed(1);
    return `${x},${y}`;
  });
  const area = `2,${height - 2} ${coords.join(' ')} ${(width - 2).toFixed(1)},${height - 2}`;
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polygon points="${area}" fill="${fill}"/><polyline points="${coords.join(' ')}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export interface PlaceOrderResult {
  ok: boolean;
  error?: string;
  order?: MarketOrder;
  goldSpent?: number;
  itemsEscrowed?: number;
  immediateFilled: number;
  immediateGold?: number;
}

/**
 * Places a Buy Order (or executes an Instant Buy if unitPrice >= current askPrice).
 * Escrows total gold up front; if matched at a better askPrice, refunds surplus into claimGold.
 */
export function postBuyOrder(
  mkt: MarketplaceState,
  itemId: string,
  qty: number,
  unitPrice: number,
  playerGold: number,
  nowMs = Date.now(),
): PlaceOrderResult {
  const cleanQty = Math.floor(qty);
  const cleanPrice = Math.floor(unitPrice);
  if (cleanQty <= 0 || cleanPrice <= 0) {
    return { ok: false, error: 'Quantity and unit price must be at least 1.', immediateFilled: 0 };
  }
  const item = ensureMarketItem(mkt, itemId);
  if (!item) {
    return { ok: false, error: 'Item cannot be traded on the Marketplace.', immediateFilled: 0 };
  }
  const activeCount = mkt.orders.filter((o) => o.status === 'open' || o.status === 'partial').length;
  if (activeCount >= 8) {
    return { ok: false, error: 'You can hold up to 8 active Marketplace orders at once.', immediateFilled: 0 };
  }
  const totalCost = cleanQty * cleanPrice;
  if (playerGold < totalCost) {
    return { ok: false, error: `Insufficient Crystal Coins (need ${totalCost.toLocaleString()} CC).`, immediateFilled: 0 };
  }

  const orderId = `ord_${mkt.nextOrderSeq++}`;
  const order: MarketOrder = {
    id: orderId,
    side: 'buy',
    itemId,
    qty: cleanQty,
    filledQty: 0,
    unitPrice: cleanPrice,
    escrowGold: totalCost,
    claimGold: 0,
    claimItems: 0,
    status: 'open',
    createdAt: nowMs,
  };

  let immediateFilled = 0;
  if (cleanPrice >= item.askPrice) {
    const execPrice = item.askPrice;
    const spent = execPrice * cleanQty;
    const refund = Math.max(0, totalCost - spent);
    order.filledQty = cleanQty;
    order.escrowGold = 0;
    order.claimItems = cleanQty;
    order.claimGold = refund;
    order.status = 'filled';
    immediateFilled = cleanQty;
    item.volume24h += cleanQty;
    mkt.history.unshift({
      id: `tx_${nowMs}_${orderId}`,
      side: 'buy',
      itemId,
      qty: cleanQty,
      unitPrice: execPrice,
      totalGold: spent,
      timestamp: nowMs,
      note: 'Instant Buy',
    });
    if (mkt.history.length > 40) mkt.history.length = 40;
  }

  mkt.orders.unshift(order);
  return {
    ok: true,
    order,
    goldSpent: totalCost,
    immediateFilled,
  };
}

/**
 * Places a Sell Order (or executes an Instant Sell if unitPrice <= current bidPrice).
 * Escrows items from player inventory up front.
 */
export function postSellOrder(
  mkt: MarketplaceState,
  itemId: string,
  qty: number,
  unitPrice: number,
  ownedQty: number,
  nowMs = Date.now(),
): PlaceOrderResult {
  const cleanQty = Math.floor(qty);
  const cleanPrice = Math.floor(unitPrice);
  if (cleanQty <= 0 || cleanPrice <= 0) {
    return { ok: false, error: 'Quantity and unit price must be at least 1.', immediateFilled: 0 };
  }
  if (itemId === 'coins') {
    return { ok: false, error: 'Crystal Coins cannot be listed on the Marketplace.', immediateFilled: 0 };
  }
  const item = ensureMarketItem(mkt, itemId);
  if (!item) {
    return { ok: false, error: 'Item cannot be traded on the Marketplace.', immediateFilled: 0 };
  }
  const activeCount = mkt.orders.filter((o) => o.status === 'open' || o.status === 'partial').length;
  if (activeCount >= 8) {
    return { ok: false, error: 'You can hold up to 8 active Marketplace orders at once.', immediateFilled: 0 };
  }
  if (ownedQty < cleanQty) {
    return { ok: false, error: `You only have ${ownedQty} available to sell.`, immediateFilled: 0 };
  }

  const orderId = `ord_${mkt.nextOrderSeq++}`;
  const order: MarketOrder = {
    id: orderId,
    side: 'sell',
    itemId,
    qty: cleanQty,
    filledQty: 0,
    unitPrice: cleanPrice,
    escrowGold: 0,
    claimGold: 0,
    claimItems: 0,
    status: 'open',
    createdAt: nowMs,
  };

  let immediateFilled = 0;
  let immediateGold = 0;
  if (cleanPrice <= item.bidPrice) {
    const execPrice = item.bidPrice;
    const payout = execPrice * cleanQty;
    order.filledQty = cleanQty;
    order.claimGold = payout;
    order.status = 'filled';
    immediateFilled = cleanQty;
    immediateGold = payout;
    item.volume24h += cleanQty;
    mkt.history.unshift({
      id: `tx_${nowMs}_${orderId}`,
      side: 'sell',
      itemId,
      qty: cleanQty,
      unitPrice: execPrice,
      totalGold: payout,
      timestamp: nowMs,
      note: 'Instant Sell',
    });
    if (mkt.history.length > 40) mkt.history.length = 40;
  }

  mkt.orders.unshift(order);
  return {
    ok: true,
    order,
    itemsEscrowed: cleanQty,
    immediateFilled,
    immediateGold,
  };
}

/**
 * Advances market guide prices with bounded mean-reverting dynamics and matches
 * eligible player limit Buy/Sell orders cleanly.
 */
export function tickMarketplacePrices(
  mkt: MarketplaceState,
  rng: () => number = Math.random,
  nowMs = Date.now(),
): { filledOrders: MarketOrder[] } {
  for (const item of Object.values(mkt.items)) {
    if (!isPlayerTradable(item.itemId)) continue;
    const pull = (item.basePrice - item.price) * 0.14;
    const shock = (rng() - 0.5) * item.basePrice * 0.085;
    const lo = Math.max(2, Math.round(item.basePrice * 0.55));
    const hi = Math.max(lo + 2, Math.round(item.basePrice * 1.75));
    const nextPrice = Math.max(lo, Math.min(hi, Math.round(item.price + pull + shock)));
    item.prevPrice = item.price;
    item.price = nextPrice;
    item.history.push(nextPrice);
    if (item.history.length > 16) item.history.shift();
    const { bidPrice, askPrice } = computeSpread(nextPrice);
    item.bidPrice = bidPrice;
    item.askPrice = askPrice;
    item.volume24h = Math.max(10, Math.round(item.volume24h * 0.96 + rng() * 14));
  }

  const filledOrders: MarketOrder[] = [];
  for (const ord of mkt.orders) {
    if (ord.status !== 'open' && ord.status !== 'partial') continue;
    if (!isPlayerTradable(ord.itemId)) continue;
    const item = mkt.items[ord.itemId];
    if (!item) continue;
    const remaining = ord.qty - ord.filledQty;
    if (remaining <= 0) {
      ord.status = 'filled';
      continue;
    }

    if (ord.side === 'buy') {
      // Matches when player's bid meets or comes within 5% of current ask
      const canFill = ord.unitPrice >= Math.round(item.askPrice * 0.95);
      if (canFill) {
        const fillQty = Math.min(remaining, Math.max(1, Math.ceil(remaining * (0.45 + rng() * 0.55))));
        const execPrice = Math.min(ord.unitPrice, item.askPrice);
        const spent = execPrice * fillQty;
        const reserved = ord.unitPrice * fillQty;
        ord.filledQty += fillQty;
        ord.escrowGold = Math.max(0, ord.escrowGold - reserved);
        ord.claimItems += fillQty;
        ord.claimGold += Math.max(0, reserved - spent);
        ord.status = ord.filledQty >= ord.qty ? 'filled' : 'partial';
        item.volume24h += fillQty;
        mkt.history.unshift({
          id: `tx_${nowMs}_${ord.id}_${ord.filledQty}`,
          side: 'buy',
          itemId: ord.itemId,
          qty: fillQty,
          unitPrice: execPrice,
          totalGold: spent,
          timestamp: nowMs,
          note: ord.status === 'filled' ? 'Buy Order Filled' : 'Buy Order Partial',
        });
        if (ord.status === 'filled') filledOrders.push(ord);
      }
    } else {
      // Sell order matches when player's ask is at or within 5% above current bid
      const canFill = ord.unitPrice <= Math.round(item.bidPrice * 1.05);
      if (canFill) {
        const fillQty = Math.min(remaining, Math.max(1, Math.ceil(remaining * (0.45 + rng() * 0.55))));
        const execPrice = Math.max(ord.unitPrice, item.bidPrice);
        const payout = execPrice * fillQty;
        ord.filledQty += fillQty;
        ord.claimGold += payout;
        ord.status = ord.filledQty >= ord.qty ? 'filled' : 'partial';
        item.volume24h += fillQty;
        mkt.history.unshift({
          id: `tx_${nowMs}_${ord.id}_${ord.filledQty}`,
          side: 'sell',
          itemId: ord.itemId,
          qty: fillQty,
          unitPrice: execPrice,
          totalGold: payout,
          timestamp: nowMs,
          note: ord.status === 'filled' ? 'Sell Order Filled' : 'Sell Order Partial',
        });
        if (ord.status === 'filled') filledOrders.push(ord);
      }
    }
  }

  if (mkt.history.length > 40) mkt.history.length = 40;
  mkt.lastTickAt = nowMs;
  return { filledOrders };
}

export function collectMarketOrder(
  mkt: MarketplaceState,
  orderId: string,
): { goldCollected: number; itemsCollected: number; itemId: string | null; removed: boolean } {
  const idx = mkt.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) return { goldCollected: 0, itemsCollected: 0, itemId: null, removed: false };
  const ord = mkt.orders[idx];
  const goldCollected = ord.claimGold;
  const itemsCollected = ord.claimItems;
  ord.claimGold = 0;
  ord.claimItems = 0;
  let removed = false;
  if (ord.status === 'filled' || ord.status === 'cancelled') {
    mkt.orders.splice(idx, 1);
    removed = true;
  }
  return { goldCollected, itemsCollected, itemId: ord.itemId, removed };
}

export function cancelMarketOrder(
  mkt: MarketplaceState,
  orderId: string,
): { refundGold: number; refundItems: number; itemId: string | null } {
  const idx = mkt.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) return { refundGold: 0, refundItems: 0, itemId: null };
  const ord = mkt.orders[idx];
  const remaining = Math.max(0, ord.qty - ord.filledQty);
  const refundGold = ord.claimGold + (ord.side === 'buy' ? ord.escrowGold : 0);
  const refundItems = ord.claimItems + (ord.side === 'sell' ? remaining : 0);
  ord.escrowGold = 0;
  ord.claimGold = 0;
  ord.claimItems = 0;
  ord.status = 'cancelled';
  mkt.orders.splice(idx, 1);
  return { refundGold, refundItems, itemId: ord.itemId };
}
