import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { ITEMS_DEF } from '../src/game/data';
import { isPlayerTradable } from '../src/game/itemTrade';
import type { InventorySlot } from '../src/game/types';
import { AccountStore } from './accounts.ts';
import { CharacterStore } from './characters.ts';
import { InventoryError, InventoryStore } from './inventory.ts';

async function setup() {
  const db = new DatabaseSync(':memory:');
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const inventory = new InventoryStore(db, new CharacterStore(db));
  inventory.getOrCreate(first.accountId);
  inventory.getOrCreate(second.accountId);
  return { db, first, second, inventory };
}

test('exchange atomically transfers Crystal Coins and gear between two accounts', async () => {
  const { db, first, second, inventory } = await setup();
  try {
    inventory.exchange(first.accountId, 0, [{ slot: 1, qty: 1 }],
      second.accountId, 0, [{ slot: 0, qty: 50 }]);
    const a = inventory.getOrCreate(first.accountId);
    const b = inventory.getOrCreate(second.accountId);
    assert.equal(a.inventory[0]?.qty, 170);
    assert.equal(a.inventory[1], null);
    assert.equal(b.inventory[0]?.qty, 70);
    assert.equal(b.inventory.filter(item => item?.id === 'bronze_pick').length, 2);
    assert.equal(a.revision, 1);
    assert.equal(b.revision, 1);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 1, qty: 1 }],
      second.accountId, 0, [{ slot: 0, qty: 50 }]), InventoryError);
  } finally {
    db.close();
  }
});

test('exchange refuses untradable or invalid items while keeping coins transferable', async () => {
  const { db, first, second, inventory } = await setup();
  const lockedId = 'test_untradable_contract_item';
  ITEMS_DEF[lockedId] = { ...ITEMS_DEF.shrimp, tradable: false };
  try {
    const state = inventory.getOrCreate(first.accountId);
    state.inventory[4] = { id: lockedId, qty: 4 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    assert.equal(isPlayerTradable(lockedId), false);
    assert.equal(isPlayerTradable('coins'), true);
    assert.equal(isPlayerTradable('missing_item'), false);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 4, qty: 1 }],
      second.accountId, 0, []), InventoryError);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 0, qty: 1 }, { slot: 0, qty: 1 }],
      second.accountId, 0, []), InventoryError);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 0, qty: 121 }],
      second.accountId, 0, []), InventoryError);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[4]?.qty, 4);
    assert.equal(inventory.getOrCreate(second.accountId).revision, 0);
  } finally {
    delete ITEMS_DEF[lockedId];
    db.close();
  }
});

test('exchange cannot transfer Inquisition materials', async () => {
  const { db, first, second, inventory } = await setup();
  try {
    const state = inventory.getOrCreate(first.accountId);
    const ids = ['broker_marks', 'black_tar', 'black_titanium'];
    ids.forEach((id, index) => { state.inventory[index + 10] = { id, qty: 3 }; });
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    for (let index = 0; index < ids.length; index++) {
      assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: index + 10, qty: 1 }],
        second.accountId, 0, []), InventoryError);
      assert.equal(inventory.getOrCreate(first.accountId).inventory[index + 10]?.qty, 3);
    }
    assert.equal(inventory.getOrCreate(second.accountId).revision, 0);
  } finally {
    db.close();
  }
});

test('capacity failures leave both inventories unchanged, including partial transfers', async () => {
  const { db, first, second, inventory } = await setup();
  try {
    const full: (InventorySlot | null)[] = Array.from({ length: 28 }, () => ({ id: 'bronze_pick', qty: 1 }));
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(full), second.accountId);
    const beforeA = inventory.getOrCreate(first.accountId);
    const beforeB = inventory.getOrCreate(second.accountId);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 4, qty: 4 }],
      second.accountId, 0, []), InventoryError);
    assert.deepEqual(inventory.getOrCreate(first.accountId), beforeA);
    assert.deepEqual(inventory.getOrCreate(second.accountId), beforeB);
    inventory.exchange(first.accountId, 0, [{ slot: 4, qty: 4 }],
      second.accountId, 0, [{ slot: 0, qty: 1 }]);
    assert.equal(inventory.getOrCreate(second.accountId).inventory[0]?.id, 'shrimp');
  } finally {
    db.close();
  }
});

test('a failed second inventory write rolls back the entire exchange', async () => {
  const { db, first, second, inventory } = await setup();
  try {
    const beforeA = inventory.getOrCreate(first.accountId);
    const beforeB = inventory.getOrCreate(second.accountId);
    db.exec(`CREATE TRIGGER fail_second_trade BEFORE UPDATE ON online_inventories
      WHEN OLD.account_id = (SELECT id FROM accounts WHERE google_subject = 'second')
      BEGIN SELECT RAISE(ABORT, 'second write failed'); END`);
    assert.throws(() => inventory.exchange(first.accountId, 0, [{ slot: 1, qty: 1 }],
      second.accountId, 0, [{ slot: 0, qty: 50 }]), /second write failed/);
    assert.deepEqual(inventory.getOrCreate(first.accountId), beforeA);
    assert.deepEqual(inventory.getOrCreate(second.accountId), beforeB);
  } finally {
    db.close();
  }
});
