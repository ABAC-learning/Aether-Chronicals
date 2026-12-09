import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { InventorySlot } from '../src/game/types';
import { AccountStore } from './accounts.ts';
import { InventoryError, InventoryStore, type TradeOfferLine } from './inventory.ts';
import { LocalWorld } from './world.ts';

const TRADE_IDLE_MS = 10 * 60 * 1000;

interface Side {
  accountId: string;
  publicId: string;
  sessionHash: string;
  offer: TradeOfferLine[];
  items: InventorySlot[];
  inventoryRevision: number | null;
  confirmed: boolean;
}

interface Trade {
  id: string;
  status: 'pending' | 'open' | 'completed' | 'cancelled';
  version: number;
  first: Side;
  second: Side;
  updatedAt: number;
}

export interface TradeView {
  id: string;
  status: Trade['status'];
  version: number;
  you: { id: string; items: InventorySlot[]; confirmed: boolean; offerSet: boolean };
  other: { id: string; items: InventorySlot[]; confirmed: boolean; offerSet: boolean };
}

export class TradeService {
  private readonly trades = new Map<string, Trade>();
  private readonly current = new Map<string, string>();

  constructor(
    private readonly accounts: AccountStore,
    private readonly inventory: InventoryStore,
    private readonly world: LocalWorld,
    private readonly now: () => number = () => performance.now(),
  ) {}

  request(accountId: string, token: string, targetId: string): TradeView {
    this.prune();
    const pair = this.world.nearbyTradePartner(accountId, token, targetId);
    if (this.isActive(pair.self.accountId) || this.isActive(pair.other.accountId)) {
      throw new InventoryError(409, 'One player already has an active trade.');
    }
    if (this.accounts.accountForSessionHash(pair.other.sessionHash) !== pair.other.accountId) {
      throw new InventoryError(409, 'The other player is no longer signed in.');
    }
    const side = (player: typeof pair.self): Side => ({
      ...player, offer: [], items: [], inventoryRevision: null, confirmed: false,
    });
    const trade: Trade = {
      id: randomUUID(), status: 'pending', version: 0,
      first: side(pair.self), second: side(pair.other), updatedAt: this.now(),
    };
    this.trades.set(trade.id, trade);
    this.current.set(trade.first.accountId, trade.id);
    this.current.set(trade.second.accountId, trade.id);
    return this.view(trade, accountId);
  }

  currentTrade(accountId: string): TradeView | null {
    this.prune();
    const id = this.current.get(accountId);
    const trade = id && this.trades.get(id);
    return trade ? this.view(trade, accountId) : null;
  }

  accept(accountId: string, token: string): TradeView {
    const trade = this.requireCurrent(accountId);
    if (trade.status !== 'pending' || trade.second.accountId !== accountId) {
      throw new InventoryError(409, 'Only the invited player can accept a pending trade.');
    }
    this.requirePair(trade, accountId, token);
    trade.status = 'open';
    trade.updatedAt = this.now();
    return this.view(trade, accountId);
  }

  offer(accountId: string, token: string, revision: number, lines: TradeOfferLine[]): TradeView {
    const trade = this.requireOpen(accountId);
    this.requirePair(trade, accountId, token);
    if (!Number.isSafeInteger(revision) || revision < 0 || !Number.isSafeInteger(revision + 1)) {
      throw new InventoryError(400, 'Invalid inventory revision.');
    }
    const state = this.inventory.getOrCreate(accountId);
    if (state.revision !== revision) throw new InventoryError(409, 'Inventory changed; refresh the trade.');
    const items = this.inventory.validateTradeOffer(state, lines);
    if (!Number.isSafeInteger(trade.version + 1)) throw new Error('Trade version exhausted.');
    const side = trade.first.accountId === accountId ? trade.first : trade.second;
    side.offer = lines.map(line => ({ slot: line.slot, qty: line.qty }));
    side.items = items;
    side.inventoryRevision = revision;
    trade.first.confirmed = false;
    trade.second.confirmed = false;
    trade.version++;
    trade.updatedAt = this.now();
    return this.view(trade, accountId);
  }

  confirm(accountId: string, token: string, version: number): TradeView {
    const trade = this.requireOpen(accountId);
    this.requirePair(trade, accountId, token);
    if (!Number.isSafeInteger(version) || version !== trade.version) {
      throw new InventoryError(409, 'The trade offer changed; review it again.');
    }
    if (trade.first.inventoryRevision === null || trade.second.inventoryRevision === null) {
      throw new InventoryError(409, 'Both players must set their offers first.');
    }
    if (trade.first.offer.length === 0 && trade.second.offer.length === 0) {
      throw new InventoryError(400, 'At least one item must be offered.');
    }
    const side = trade.first.accountId === accountId ? trade.first : trade.second;
    side.confirmed = true;
    if (trade.first.confirmed && trade.second.confirmed) {
      try {
        this.inventory.exchange(
          trade.first.accountId, trade.first.inventoryRevision, trade.first.offer,
          trade.second.accountId, trade.second.inventoryRevision, trade.second.offer,
        );
      } catch (error) {
        trade.first.confirmed = false;
        trade.second.confirmed = false;
        throw error;
      }
      trade.status = 'completed';
    }
    trade.updatedAt = this.now();
    return this.view(trade, accountId);
  }

  cancel(accountId: string): TradeView {
    const trade = this.requireCurrent(accountId);
    if (trade.status !== 'pending' && trade.status !== 'open') {
      throw new InventoryError(409, 'This trade is no longer active.');
    }
    trade.status = 'cancelled';
    trade.first.confirmed = false;
    trade.second.confirmed = false;
    trade.updatedAt = this.now();
    return this.view(trade, accountId);
  }

  private requirePair(trade: Trade, accountId: string, token: string): void {
    const self = trade.first.accountId === accountId ? trade.first : trade.second;
    const other = self === trade.first ? trade.second : trade.first;
    this.world.requireTradePair(accountId, token, self.publicId, other.accountId, other.publicId);
    if (this.accounts.accountForSessionHash(self.sessionHash) !== self.accountId ||
        this.accounts.accountForSessionHash(other.sessionHash) !== other.accountId) {
      throw new InventoryError(409, 'A trade participant is no longer signed in.');
    }
  }

  private requireCurrent(accountId: string): Trade {
    this.prune();
    const id = this.current.get(accountId);
    const trade = id && this.trades.get(id);
    if (!trade) throw new InventoryError(409, 'You have no current trade.');
    return trade;
  }

  private requireOpen(accountId: string): Trade {
    const trade = this.requireCurrent(accountId);
    if (trade.status !== 'open') throw new InventoryError(409, 'The trade is not open.');
    return trade;
  }

  private isActive(accountId: string): boolean {
    const id = this.current.get(accountId);
    const trade = id && this.trades.get(id);
    return !!trade && (trade.status === 'pending' || trade.status === 'open');
  }

  private view(trade: Trade, accountId: string): TradeView {
    const self = trade.first.accountId === accountId ? trade.first : trade.second;
    const other = self === trade.first ? trade.second : trade.first;
    const visible = (side: Side) => ({
      id: side.publicId,
      items: side.items.map(item => ({ ...item })),
      confirmed: side.confirmed,
      offerSet: side.inventoryRevision !== null,
    });
    return { id: trade.id, status: trade.status, version: trade.version, you: visible(self), other: visible(other) };
  }

  private prune(): void {
    const time = this.now();
    for (const [id, trade] of this.trades) {
      if (time - trade.updatedAt < TRADE_IDLE_MS) continue;
      this.trades.delete(id);
      if (this.current.get(trade.first.accountId) === id) this.current.delete(trade.first.accountId);
      if (this.current.get(trade.second.accountId) === id) this.current.delete(trade.second.accountId);
    }
  }
}
