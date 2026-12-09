import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MAX_BANK_COIN_STACK_QTY, MAX_BANK_SLOTS, MAX_BANK_STACK_QTY } from '../src/game/rules';
import type { InventorySlot } from '../src/game/types';
import { AccountStore } from './accounts.ts';
import { CharacterStore } from './characters.ts';
import { InventoryError, InventoryStore } from './inventory.ts';

async function setup(db = new DatabaseSync(':memory:')) {
  const accounts = new AccountStore(db, async token => token);
  const account = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  inventory.getOrCreate(account.accountId);
  return { db, account, inventory };
}

function seed(db: DatabaseSync, accountId: string, bag: (InventorySlot | null)[], bank: (InventorySlot | null)[]) {
  db.prepare('UPDATE online_inventories SET inventory = ?, bank = ?, revision = 0 WHERE account_id = ?')
    .run(JSON.stringify(bag), JSON.stringify(bank), accountId);
}

test('full banks accept existing stacks up to their limits, including Crystal Coins', async () => {
  const { db, account, inventory } = await setup();
  try {
    const bag: (InventorySlot | null)[] = Array(28).fill(null);
    const bank: (InventorySlot | null)[] = Array.from({ length: MAX_BANK_SLOTS }, () => ({
      id: 'feather', qty: MAX_BANK_STACK_QTY,
    }));
    bag[0] = { id: 'shrimp', qty: 4 };
    bank[0] = { id: 'shrimp', qty: MAX_BANK_STACK_QTY - 1 };
    seed(db, account.accountId, bag, bank);
    const first = inventory.transfer(account.accountId, 'deposit', 0, 4, 0);
    assert.equal(first.moved, 1);
    assert.equal(first.state.bank[0]?.qty, 100_000);
    assert.equal(first.state.inventory[0]?.qty, 3);
    assert.throws(() => inventory.transfer(account.accountId, 'deposit', 0, 3, 1), InventoryError);

    bag[0] = { id: 'coins', qty: 2 };
    bank[0] = { id: 'coins', qty: MAX_BANK_COIN_STACK_QTY - 1 };
    seed(db, account.accountId, bag, bank);
    const coins = inventory.transfer(account.accountId, 'deposit', 0, 2, 0);
    assert.equal(coins.moved, 1);
    assert.equal(coins.state.bank[0]?.qty, 2_000_000_000);
    assert.equal(coins.state.inventory[0]?.qty, 1);
  } finally {
    db.close();
  }
});

test('banking keeps handcrafted gear separate and reuses its placeholder', async () => {
  const { db, account, inventory } = await setup();
  try {
    const bag: (InventorySlot | null)[] = Array(28).fill(null);
    const bank: (InventorySlot | null)[] = Array(MAX_BANK_SLOTS).fill(null);
    bag[0] = { id: 'bronze_pick', qty: 1, handcrafted: true };
    bank[0] = { id: 'bronze_pick', qty: 1 };
    seed(db, account.accountId, bag, bank);
    const deposited = inventory.transfer(account.accountId, 'deposit', 0, 1, 0);
    assert.equal(deposited.state.bank[0]?.qty, 1);
    assert.deepEqual(deposited.state.bank[1], { id: 'bronze_pick', qty: 1, handcrafted: true });
    const withdrawn = inventory.transfer(account.accountId, 'withdraw', 1, 1, 1);
    assert.deepEqual(withdrawn.state.inventory[0], { id: 'bronze_pick', qty: 1, handcrafted: true });
    assert.equal(withdrawn.state.bank[1]?.qty, 0);
    const redeposited = inventory.transfer(account.accountId, 'deposit', 0, 1, 2);
    assert.equal(redeposited.state.bank[1]?.qty, 1);
  } finally {
    db.close();
  }
});

test('withdrawals respect bag capacity and preserve the remainder', async () => {
  const { db, account, inventory } = await setup();
  try {
    const bag: (InventorySlot | null)[] = Array.from({ length: 28 }, () => ({ id: 'bronze_pick', qty: 1 }));
    const bank: (InventorySlot | null)[] = Array(MAX_BANK_SLOTS).fill(null);
    bank[0] = { id: 'bronze_pick', qty: 3 };
    seed(db, account.accountId, bag, bank);
    assert.throws(() => inventory.transfer(account.accountId, 'withdraw', 0, 3, 0), InventoryError);
    assert.equal(inventory.getOrCreate(account.accountId).bank[0]?.qty, 3);
    bag[5] = null;
    seed(db, account.accountId, bag, bank);
    const result = inventory.transfer(account.accountId, 'withdraw', 0, 3, 0);
    assert.equal(result.moved, 1);
    assert.equal(result.state.bank[0]?.qty, 2);
    assert.equal(result.state.inventory[5]?.id, 'bronze_pick');
  } finally {
    db.close();
  }
});

test('stale requests and failed writes cannot duplicate or lose items', async () => {
  const { db, account, inventory } = await setup();
  try {
    const initial = inventory.getOrCreate(account.accountId);
    db.exec(`CREATE TRIGGER fail_inventory BEFORE UPDATE ON online_inventories
      BEGIN SELECT RAISE(ABORT, 'write failed'); END`);
    assert.throws(() => inventory.transfer(account.accountId, 'deposit', 4, 4, initial.revision), /write failed/);
    assert.deepEqual(inventory.getOrCreate(account.accountId), initial);
    db.exec('DROP TRIGGER fail_inventory');
    const result = inventory.transfer(account.accountId, 'deposit', 4, 4, initial.revision);
    assert.equal(result.moved, 4);
    assert.throws(() => inventory.transfer(account.accountId, 'deposit', 4, 4, initial.revision), InventoryError);
    assert.deepEqual(inventory.getOrCreate(account.accountId), result.state);
    assert.throws(() => inventory.transfer(account.accountId, 'withdraw', 0, -1, 1), InventoryError);
  } finally {
    db.close();
  }
});

test('corrupt persisted inventories are surfaced instead of silently reset', async () => {
  const { db, account, inventory } = await setup();
  try {
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?').run('[]', account.accountId);
    assert.throws(() => inventory.getOrCreate(account.accountId), /invalid/);
  } finally {
    db.close();
  }
});

test('online inventory and bank persist independently of offline saves', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-inventory-'));
  const path = join(directory, 'accounts.sqlite');
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path);
    const { account, inventory } = await setup(db);
    const deposited = inventory.transfer(account.accountId, 'deposit', 4, 4, 0);
    db.close();
    db = undefined;
    db = new DatabaseSync(path);
    new AccountStore(db, async token => token);
    const reopened = new InventoryStore(db, new CharacterStore(db));
    assert.deepEqual(reopened.getOrCreate(account.accountId), deposited.state);
  } finally {
    db?.close();
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});
