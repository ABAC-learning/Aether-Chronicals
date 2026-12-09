import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { CharacterStore } from './characters.ts';
import { InventoryError, InventoryStore } from './inventory.ts';
import { TradeService } from './trades.ts';
import { LocalWorld, WorldSessionError } from './world.ts';
import { GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';

async function setup() {
  const db = new DatabaseSync(':memory:');
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const third = await accounts.signIn('third', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  let time = 0;
  const world = new LocalWorld(characters, () => time);
  const trades = new TradeService(accounts, inventory, world, () => time);
  const firstView = world.join(first.accountId, first.sessionToken);
  const secondView = world.join(second.accountId, second.sessionToken);
  world.join(third.accountId, third.sessionToken);
  return {
    db, accounts, first, second, third, characters, inventory, world, trades,
    firstId: firstView.self, secondId: secondView.self,
    advance: (ms: number) => { time += ms; },
  };
}

test('both players review the same version before an atomic exchange', async () => {
  const { db, first, second, third, inventory, world, trades, secondId } = await setup();
  try {
    assert.equal(trades.request(first.accountId, first.sessionToken, secondId).status, 'pending');
    assert.equal(trades.currentTrade(second.accountId)?.status, 'pending');
    assert.equal(trades.currentTrade(third.accountId), null);
    assert.throws(() => trades.accept(first.accountId, first.sessionToken), InventoryError);
    assert.throws(() => trades.offer(third.accountId, third.sessionToken, 0, []), InventoryError);
    trades.accept(second.accountId, second.sessionToken);
    trades.offer(first.accountId, first.sessionToken, 0, [{ slot: 1, qty: 1 }]);
    const offered = trades.offer(second.accountId, second.sessionToken, 0, [{ slot: 0, qty: 50 }]);
    assert.equal(offered.version, 2);
    assert.equal(offered.other.items[0].id, 'bronze_pick');
    trades.confirm(first.accountId, first.sessionToken, 2);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 120);
    const changed = trades.offer(second.accountId, second.sessionToken, 0, [{ slot: 0, qty: 70 }]);
    assert.equal(changed.other.confirmed, false);
    assert.throws(() => trades.confirm(first.accountId, first.sessionToken, 2), InventoryError);
    trades.confirm(first.accountId, first.sessionToken, 3);
    assert.equal(trades.confirm(second.accountId, second.sessionToken, 3).status, 'completed');
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 190);
    assert.equal(inventory.getOrCreate(second.accountId).inventory[0]?.qty, 50);
    assert.throws(() => trades.confirm(second.accountId, second.sessionToken, 3), InventoryError);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 190);
  } finally {
    world.close();
    db.close();
  }
});

test('changed inventory, revoked sessions and disconnected players prevent settlement', async () => {
  const { db, accounts, first, second, inventory, world, trades, secondId } = await setup();
  try {
    trades.request(first.accountId, first.sessionToken, secondId);
    trades.accept(second.accountId, second.sessionToken);
    trades.offer(first.accountId, first.sessionToken, 0, [{ slot: 1, qty: 1 }]);
    trades.offer(second.accountId, second.sessionToken, 0, [{ slot: 0, qty: 50 }]);
    trades.confirm(first.accountId, first.sessionToken, 2);
    inventory.transfer(first.accountId, 'deposit', 4, 1, 0);
    assert.throws(() => trades.confirm(second.accountId, second.sessionToken, 2), InventoryError);
    assert.equal(trades.currentTrade(first.accountId)?.you.confirmed, false);
    assert.equal(trades.currentTrade(second.accountId)?.you.confirmed, false);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 120);
    assert.equal(inventory.getOrCreate(second.accountId).inventory[0]?.qty, 120);
    trades.offer(first.accountId, first.sessionToken, 1, [{ slot: 1, qty: 1 }]);
    trades.confirm(first.accountId, first.sessionToken, 3);
    accounts.revokeSession(first.sessionToken);
    assert.throws(() => trades.confirm(second.accountId, second.sessionToken, 3), InventoryError);
    assert.equal(inventory.getOrCreate(second.accountId).inventory[0]?.qty, 120);
    world.leave(first.accountId, first.sessionToken);
    assert.throws(() => trades.confirm(second.accountId, second.sessionToken, 3), WorldSessionError);
  } finally {
    world.close();
    db.close();
  }
});

test('trade requests require proximity and expire without touching inventory', async () => {
  const { db, first, second, characters, inventory, world, trades, advance } = await setup();
  try {
    world.leave(second.accountId, second.sessionToken);
    db.prepare('UPDATE online_characters SET x = 70, y = 463 WHERE account_id = ?').run(second.accountId);
    const remote = world.join(second.accountId, second.sessionToken);
    assert.throws(() => trades.request(first.accountId, first.sessionToken, remote.self), WorldSessionError);
    world.leave(second.accountId, second.sessionToken);
    db.prepare('UPDATE online_characters SET x = 48, y = 463 WHERE account_id = ?').run(second.accountId);
    const nearby = world.join(second.accountId, second.sessionToken);
    trades.request(first.accountId, first.sessionToken, nearby.self);
    advance(10 * 60 * 1000);
    assert.equal(trades.currentTrade(first.accountId), null);
    assert.equal(trades.currentTrade(second.accountId), null);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 120);
    assert.equal(characters.getOrCreate(second.accountId).x, 48);
  } finally {
    world.close();
    db.close();
  }
});

test('authenticated HTTP trade flow requires both confirmations', async () => {
  const { db, accounts, first, second, characters, inventory, world, trades, secondId } = await setup();
  const skills = new GatheringStore(db, characters, inventory);
  const gathering = new GatheringService(accounts, world, skills);
  const server = createAccountApi(accounts, characters, world, inventory, trades, gathering, new CombatStore(db, skills, inventory, []));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const send = (token: string, path: string, method: string, body?: object) => fetch(url + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    assert.equal((await fetch(`${url}/trade`)).status, 401);
    assert.equal((await send(first.sessionToken, '/trade/request', 'POST', { targetId: secondId })).status, 200);
    assert.equal((await send(second.sessionToken, '/trade/accept', 'POST')).status, 200);
    assert.equal((await send(first.sessionToken, '/trade/offer', 'POST', {
      revision: 0, items: [{ slot: 1, qty: 1, itemId: 'coins' }],
    })).status, 400);
    assert.equal((await send(first.sessionToken, '/trade/offer', 'POST', {
      revision: 0, items: [{ slot: 1, qty: 1 }],
    })).status, 200);
    assert.equal((await send(second.sessionToken, '/trade/offer', 'POST', {
      revision: 0, items: [{ slot: 0, qty: 50 }],
    })).status, 200);
    assert.equal((await send(first.sessionToken, '/trade/confirm', 'POST', { version: 2 })).status, 200);
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 120);
    const complete = await (await send(second.sessionToken, '/trade/confirm', 'POST', { version: 2 })).json();
    assert.equal(complete.status, 'completed');
    assert.equal(inventory.getOrCreate(first.accountId).inventory[0]?.qty, 170);
    assert.equal((await (await send(first.sessionToken, '/trade', 'GET')).json()).trade.status, 'completed');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
