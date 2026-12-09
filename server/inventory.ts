import { DatabaseSync } from 'node:sqlite';
import { ITEMS_DEF } from '../src/game/data';
import { isPlayerTradable } from '../src/game/itemTrade';
import { addToBankSlots, createDefaultSave, getBankStackLimit, MAX_BANK_SLOTS } from '../src/game/rules';
import type { InventorySlot } from '../src/game/types';
import { CharacterStore } from './characters.ts';

const BAG_SLOTS = 28;

export class InventoryError extends Error {
  constructor(readonly status: 400 | 409, message: string) {
    super(message);
    this.name = 'InventoryError';
  }
}

export interface InventorySnapshot {
  inventory: (InventorySlot | null)[];
  bank: (InventorySlot | null)[];
  revision: number;
}

export interface TradeOfferLine {
  slot: number;
  qty: number;
}

function isValidSlots(value: unknown, bank: boolean): value is (InventorySlot | null)[] {
  if (!Array.isArray(value) || value.length !== (bank ? MAX_BANK_SLOTS : BAG_SLOTS)) return false;
  return value.every(slot => {
    if (slot === null) return true;
    if (!slot || typeof slot !== 'object' || Array.isArray(slot) ||
        typeof slot.id !== 'string' || !Object.prototype.hasOwnProperty.call(ITEMS_DEF, slot.id) ||
        !Number.isSafeInteger(slot.qty) || slot.qty < (bank ? 0 : 1) ||
        (slot.handcrafted !== undefined && typeof slot.handcrafted !== 'boolean') ||
        Object.keys(slot).some(key => key !== 'id' && key !== 'qty' && key !== 'handcrafted')) return false;
    if (bank) return slot.qty <= getBankStackLimit(slot.id);
    return ITEMS_DEF[slot.id].stack || slot.qty === 1;
  });
}

export class InventoryStore {
  constructor(private readonly db: DatabaseSync, private readonly characters: CharacterStore) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS online_inventories (
        account_id TEXT PRIMARY KEY REFERENCES online_characters(account_id),
        inventory TEXT NOT NULL,
        bank TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0
      ) STRICT;
    `);
  }

  getOrCreate(accountId: string): InventorySnapshot {
    this.characters.getOrCreate(accountId);
    let row = this.db.prepare(
      'SELECT inventory, bank, revision FROM online_inventories WHERE account_id = ?',
    ).get(accountId);
    if (!row) {
      const initial = createDefaultSave();
      this.db.prepare(`
        INSERT INTO online_inventories (account_id, inventory, bank) VALUES (?, ?, ?)
        ON CONFLICT (account_id) DO NOTHING
      `).run(accountId, JSON.stringify(initial.inventory), JSON.stringify(initial.bank));
      row = this.db.prepare(
        'SELECT inventory, bank, revision FROM online_inventories WHERE account_id = ?',
      ).get(accountId);
    }
    if (!row || typeof row.inventory !== 'string' || typeof row.bank !== 'string' ||
        typeof row.revision !== 'number' || !Number.isSafeInteger(row.revision) || row.revision < 0) {
      throw new Error('Stored online inventory is invalid.');
    }
    const inventory: unknown = JSON.parse(row.inventory);
    const bank: unknown = JSON.parse(row.bank);
    if (!isValidSlots(inventory, false) || !isValidSlots(bank, true)) {
      throw new Error('Stored online inventory or bank slots are invalid.');
    }
    return { inventory, bank, revision: row.revision };
  }

  transfer(accountId: string, direction: 'deposit' | 'withdraw', slotIndex: number, qty: number, revision: number):
    { moved: number; state: InventorySnapshot } {
    if (!Number.isSafeInteger(slotIndex) || slotIndex < 0 ||
        slotIndex >= (direction === 'deposit' ? BAG_SLOTS : MAX_BANK_SLOTS) ||
        !Number.isSafeInteger(qty) || qty <= 0 ||
        !Number.isSafeInteger(revision) || revision < 0 || !Number.isSafeInteger(revision + 1)) {
      throw new InventoryError(400, 'Invalid slot, quantity or inventory revision.');
    }
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const state = this.getOrCreate(accountId);
      if (state.revision !== revision) throw new InventoryError(409, 'Inventory changed; refresh and try again.');
      const source = direction === 'deposit' ? state.inventory : state.bank;
      const slot = source[slotIndex];
      if (!slot || slot.qty <= 0) throw new InventoryError(400, 'The selected slot is empty.');
      const amount = Math.min(qty, slot.qty);
      let moved: number;
      if (direction === 'deposit') {
        moved = addToBankSlots(state.bank, slot.id, amount, Boolean(slot.handcrafted));
      } else {
        moved = this.addToBag(state.inventory, slot, amount);
      }
      if (moved === 0) throw new InventoryError(409, direction === 'deposit' ? 'Bank is full.' : 'Inventory is full.');
      slot.qty -= moved;
      if (slot.qty === 0 && direction === 'deposit') source[slotIndex] = null;
      const result = this.db.prepare(`
        UPDATE online_inventories SET inventory = ?, bank = ?, revision = revision + 1
        WHERE account_id = ? AND revision = ?
      `).run(JSON.stringify(state.inventory), JSON.stringify(state.bank), accountId, revision);
      if (result.changes !== 1) throw new InventoryError(409, 'Inventory changed; refresh and try again.');
      const saved = this.getOrCreate(accountId);
      this.db.exec('COMMIT');
      return { moved, state: saved };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  validateTradeOffer(state: InventorySnapshot, offer: TradeOfferLine[]): InventorySlot[] {
    if (!Array.isArray(offer) || offer.length > BAG_SLOTS) {
      throw new InventoryError(400, 'Invalid trade offer.');
    }
    const seen = new Set<number>();
    return offer.map(line => {
      if (!line || typeof line !== 'object' ||
          !Number.isSafeInteger(line.slot) || line.slot < 0 || line.slot >= BAG_SLOTS ||
          !Number.isSafeInteger(line.qty) || line.qty <= 0 ||
          Object.keys(line).some(key => key !== 'slot' && key !== 'qty') || seen.has(line.slot)) {
        throw new InventoryError(400, 'Invalid or duplicate trade slot.');
      }
      seen.add(line.slot);
      const item = state.inventory[line.slot];
      if (!item || item.qty < line.qty) throw new InventoryError(409, 'Offered items are no longer available.');
      if (!isPlayerTradable(item.id)) throw new InventoryError(400, 'This item cannot be traded.');
      return { id: item.id, qty: line.qty, ...(item.handcrafted ? { handcrafted: true } : {}) };
    });
  }

  // Only call after both players confirm the same offers; all items are rechecked in the transaction.
  exchange(
    firstAccount: string, firstRevision: number, firstOffer: TradeOfferLine[],
    secondAccount: string, secondRevision: number, secondOffer: TradeOfferLine[],
  ): void {
    if (firstAccount === secondAccount || !Number.isSafeInteger(firstRevision) || firstRevision < 0 ||
        !Number.isSafeInteger(firstRevision + 1) || !Number.isSafeInteger(secondRevision) ||
        secondRevision < 0 || !Number.isSafeInteger(secondRevision + 1)) {
      throw new InventoryError(400, 'Invalid trade participants or revisions.');
    }
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const first = this.getOrCreate(firstAccount);
      const second = this.getOrCreate(secondAccount);
      if (first.revision !== firstRevision || second.revision !== secondRevision) {
        throw new InventoryError(409, 'Inventory changed; refresh the trade.');
      }
      const firstItems = this.validateTradeOffer(first, firstOffer);
      const secondItems = this.validateTradeOffer(second, secondOffer);
      if (firstItems.length === 0 && secondItems.length === 0) {
        throw new InventoryError(400, 'At least one item must be offered.');
      }
      for (const line of firstOffer) {
        const item = first.inventory[line.slot];
        if (!item) throw new Error('Validated trade item disappeared.');
        item.qty -= line.qty;
        if (item.qty === 0) first.inventory[line.slot] = null;
      }
      for (const line of secondOffer) {
        const item = second.inventory[line.slot];
        if (!item) throw new Error('Validated trade item disappeared.');
        item.qty -= line.qty;
        if (item.qty === 0) second.inventory[line.slot] = null;
      }
      for (const item of firstItems) {
        if (this.addToBag(second.inventory, item, item.qty) !== item.qty) {
          throw new InventoryError(409, 'The other player does not have enough inventory space.');
        }
      }
      for (const item of secondItems) {
        if (this.addToBag(first.inventory, item, item.qty) !== item.qty) {
          throw new InventoryError(409, 'You do not have enough inventory space.');
        }
      }
      const update = this.db.prepare(`
        UPDATE online_inventories SET inventory = ?, revision = revision + 1
        WHERE account_id = ? AND revision = ?
      `);
      if (update.run(JSON.stringify(first.inventory), firstAccount, firstRevision).changes !== 1 ||
          update.run(JSON.stringify(second.inventory), secondAccount, secondRevision).changes !== 1) {
        throw new InventoryError(409, 'Inventory changed; refresh the trade.');
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  addToBag(inventory: (InventorySlot | null)[], slot: InventorySlot, amount: number): number {
    const definition = ITEMS_DEF[slot.id];
    if (definition.stack) {
      const existing = inventory.find(item => item && item.id === slot.id &&
        Boolean(item.handcrafted) === Boolean(slot.handcrafted));
      if (existing) {
        const moved = Math.min(amount, Number.MAX_SAFE_INTEGER - existing.qty);
        existing.qty += moved;
        return moved;
      }
      const empty = inventory.indexOf(null);
      if (empty < 0) return 0;
      inventory[empty] = { id: slot.id, qty: amount, ...(slot.handcrafted ? { handcrafted: true } : {}) };
      return amount;
    }
    let moved = 0;
    for (let i = 0; i < inventory.length && moved < amount; i++) {
      if (inventory[i] === null) {
        inventory[i] = { id: slot.id, qty: 1, ...(slot.handcrafted ? { handcrafted: true } : {}) };
        moved++;
      }
    }
    return moved;
  }
}
