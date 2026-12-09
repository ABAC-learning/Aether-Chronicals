import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { populateWorldObjects } from '../src/game/worldMap';
import { AccountStore } from './accounts.ts';
import { CharacterStore } from './characters.ts';
import { GatheringError, GatheringStore } from './gathering.ts';
import { InventoryStore } from './inventory.ts';

async function setup(db = new DatabaseSync(':memory:')) {
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  let time = 1_000;
  populateWorldObjects();
  const gathering = new GatheringStore(db, characters, inventory, () => time, () => 0);
  for (const account of [first, second]) {
    const state = inventory.getOrCreate(account.accountId);
    state.inventory[0] = { id: 'bronze_pick', qty: 1 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), account.accountId);
  }
  return { db, first, second, inventory, gathering, advance: (ms: number) => { time += ms; } };
}

test('resource depletion is shared and XP and inventories belong to each player', async () => {
  const { db, first, second, inventory, gathering, advance } = await setup();
  try {
    const id = 'haven_starter_copper';
    const a = gathering.completeCycle(first.accountId, id);
    const b = gathering.completeCycle(second.accountId, id);
    const c = gathering.completeCycle(first.accountId, id);
    assert.deepEqual([a.remaining, b.remaining, c.remaining], [2, 1, 0]);
    assert.equal(gathering.getSkills(first.accountId).mining.xp, a.xp + c.xp);
    assert.equal(gathering.getSkills(second.accountId).mining.xp, b.xp);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 2);
    assert.throws(() => gathering.completeCycle(second.accountId, id), GatheringError);
    advance(10_000);
    assert.equal(gathering.completeCycle(second.accountId, id).remaining, 2);
  } finally {
    db.close();
  }
});

test('failed writes roll back the reward, XP and shared node together', async () => {
  const { db, first, inventory, gathering } = await setup();
  try {
    const original = inventory.getOrCreate(first.accountId);
    db.exec(`CREATE TRIGGER fail_resource BEFORE INSERT ON online_resource_nodes
      BEGIN SELECT RAISE(ABORT, 'node write failed'); END`);
    assert.throws(() => gathering.completeCycle(first.accountId, 'haven_starter_copper'), /node write failed/);
    assert.deepEqual(inventory.getOrCreate(first.accountId), original);
    assert.equal(gathering.nodeState('haven_starter_copper'), null);
    assert.equal(gathering.getSkills(first.accountId).mining.xp, 0);
  } finally {
    db.close();
  }
});

test('missing tools, full inventory and invalid nodes cannot award resources', async () => {
  const { db, first, inventory, gathering } = await setup();
  try {
    const state = inventory.getOrCreate(first.accountId);
    state.inventory = Array.from({ length: 28 }, () => ({ id: 'bronze_pick', qty: 1 }));
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    assert.throws(() => gathering.completeCycle(first.accountId, 'haven_starter_copper'), /full/);
    state.inventory = state.inventory.map(() => null);
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    assert.throws(() => gathering.completeCycle(first.accountId, 'haven_starter_copper'), /tool/);
    assert.throws(() => gathering.completeCycle(first.accountId, 'not-a-node'), /Unknown/);
    assert.equal(gathering.nodeState('haven_starter_copper'), null);
    assert.equal(gathering.getSkills(first.accountId).mining.xp, 0);
  } finally {
    db.close();
  }
});

test('fishing and trapping grant bonus drops and matching XP through the same transaction', async () => {
  const { db, first, inventory, gathering } = await setup();
  try {
    const state = inventory.getOrCreate(first.accountId);
    state.inventory[1] = { id: 'fishing_rod', qty: 1 };
    state.inventory[2] = { id: 'bird_snare', qty: 1 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    const fish = gathering.completeCycle(first.accountId, 'haven_starter_fish');
    const trap = gathering.completeCycle(first.accountId, 'trap_swift_0');
    assert.equal(fish.quantity, 2);
    assert.equal(trap.extraItemId, 'feather');
    const bag = inventory.getOrCreate(first.accountId).inventory;
    assert.equal(bag.find(slot => slot?.id === fish.itemId)?.qty, 2);
    assert.equal(bag.find(slot => slot?.id === 'feather')?.qty, 4);
    assert.equal(gathering.getSkills(first.accountId).fishing.xp, fish.xp);
    assert.equal(gathering.getSkills(first.accountId).trapping.xp, trap.xp);
  } finally {
    db.close();
  }
});

test('skill XP and depleted resource state survive reopening the database', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-gather-'));
  const path = join(directory, 'accounts.sqlite');
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path);
    const { first, gathering } = await setup(db);
    const result = gathering.completeCycle(first.accountId, 'haven_starter_copper');
    const node = gathering.nodeState('haven_starter_copper');
    db.close();
    db = new DatabaseSync(path);
    new AccountStore(db, async token => token);
    const characters = new CharacterStore(db);
    const reopened = new GatheringStore(db, characters, new InventoryStore(db, characters));
    assert.equal(reopened.getSkills(first.accountId).mining.xp, result.xp);
    assert.deepEqual(reopened.nodeState('haven_starter_copper'), node);
  } finally {
    db?.close();
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});
