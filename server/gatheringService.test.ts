import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { CharacterStore } from './characters.ts';
import { GatheringError, GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { InventoryStore } from './inventory.ts';
import { TradeService } from './trades.ts';
import { LocalWorld } from './world.ts';
import { isStationOrBlockedTile, WORLD_OBJECTS } from '../src/game/worldMap';
import { CombatStore } from './combat.ts';

async function setup() {
  const db = new DatabaseSync(':memory:');
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  let time = 0;
  const world = new LocalWorld(characters, () => time);
  const store = new GatheringStore(db, characters, inventory, () => 100_000 + time, () => 0);
  const gathering = new GatheringService(accounts, world, store, () => time);
  for (const player of [first, second]) {
    const state = inventory.getOrCreate(player.accountId);
    state.inventory[0] = { id: 'bronze_pick', qty: 1 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), player.accountId);
    db.prepare('UPDATE online_characters SET x = 40, y = 476 WHERE account_id = ?').run(player.accountId);
    world.join(player.accountId, player.sessionToken);
  }
  return {
    db, accounts, first, second, characters, inventory, world, store, gathering,
    advance: (ms: number) => { time += ms; gathering.tick(); },
  };
}

test('gathering uses server timing and shares depletion across players', async () => {
  const { db, first, second, world, inventory, gathering, advance } = await setup();
  try {
    const start = gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper');
    assert.equal(start.remainingMs, 2250);
    gathering.start(second.accountId, second.sessionToken, 'haven_starter_copper');
    advance(2249);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 0);
    advance(1);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
    assert.equal(inventory.getOrCreate(second.accountId).revision, 1);
    advance(2250);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 2);
    assert.equal(inventory.getOrCreate(second.accountId).revision, 1);
    assert.match(gathering.status(second.accountId, second.sessionToken)?.reason || '', /depleted/);
    assert.throws(() => gathering.start(second.accountId, second.sessionToken, 'haven_starter_copper'), /depleted/);
    advance(10_000);
    assert.equal(gathering.start(second.accountId, second.sessionToken, 'haven_starter_copper').status, 'gathering');
  } finally {
    world.close();
    db.close();
  }
});

test('movement, disconnect, session revocation and bag changes prevent pending rewards', async () => {
  const { db, accounts, first, second, inventory, world, gathering, advance } = await setup();
  try {
    gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper');
    world.setInput(first.accountId, first.sessionToken, 0, -1);
    advance(100);
    assert.match(gathering.status(first.accountId, first.sessionToken)?.reason || '', /moved/);
    advance(2250);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 0);
    world.leave(first.accountId, first.sessionToken);
    db.prepare('UPDATE online_characters SET x = 40, y = 476 WHERE account_id = ?').run(first.accountId);
    world.join(first.accountId, first.sessionToken);
    gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper');
    world.leave(first.accountId, first.sessionToken);
    world.join(first.accountId, first.sessionToken);
    advance(2250);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 0);
    assert.equal(gathering.status(first.accountId, first.sessionToken), null);

    gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper');
    const full = Array.from({ length: 28 }, () => ({ id: 'bronze_pick', qty: 1 }));
    db.prepare('UPDATE online_inventories SET inventory = ?, revision = revision + 1 WHERE account_id = ?')
      .run(JSON.stringify(full), first.accountId);
    advance(2250);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
    assert.match(gathering.status(first.accountId, first.sessionToken)?.reason || '', /full/);

    gathering.start(second.accountId, second.sessionToken, 'haven_starter_copper');
    accounts.revokeSession(second.sessionToken);
    advance(2250);
    assert.equal(inventory.getOrCreate(second.accountId).revision, 0);
  } finally {
    world.close();
    db.close();
  }
});

test('gathering enforces node, tool, skill and distance requirements at start', async () => {
  const { db, first, inventory, world, gathering } = await setup();
  try {
    assert.throws(() => gathering.start(first.accountId, first.sessionToken, 'missing'), GatheringError);
    assert.throws(() => gathering.start(first.accountId, first.sessionToken, 'haven_starter_fish'), /near/);
    const state = inventory.getOrCreate(first.accountId);
    state.inventory = state.inventory.map(() => null);
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    assert.throws(() => gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper'), /tool/);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 0);
    const high = WORLD_OBJECTS.find(node => node.type === 'rock' && node.reqLvl && node.reqLvl > 1 &&
      !isStationOrBlockedTile(node.x + 1, node.y));
    assert.ok(high);
    world.leave(first.accountId, first.sessionToken);
    db.prepare('UPDATE online_characters SET x = ?, y = ? WHERE account_id = ?')
      .run(high.x + 1, high.y, first.accountId);
    world.join(first.accountId, first.sessionToken);
    assert.throws(() => gathering.start(first.accountId, first.sessionToken, high.id), /Requires mining level/);
  } finally {
    world.close();
    db.close();
  }
});

test('changing to a slower tool during a cycle cannot preserve the faster timing', async () => {
  const { db, first, inventory, world, gathering, advance } = await setup();
  try {
    const state = inventory.getOrCreate(first.accountId);
    state.inventory[1] = { id: 'rune_pick', qty: 1 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    const started = gathering.start(first.accountId, first.sessionToken, 'haven_starter_copper');
    assert.ok(started.remainingMs < 2250);
    state.inventory[1] = null;
    db.prepare('UPDATE online_inventories SET inventory = ?, revision = revision + 1 WHERE account_id = ?')
      .run(JSON.stringify(state.inventory), first.accountId);
    advance(started.remainingMs);
    assert.match(gathering.status(first.accountId, first.sessionToken)?.reason || '', /tool changed/);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
  } finally {
    world.close();
    db.close();
  }
});

test('local HTTP API rejects forged gathering requests and exposes server progress', async () => {
  const { db, accounts, first, characters, inventory, world, store, gathering, advance } = await setup();
  const server = createAccountApi(accounts, characters, world, inventory, new TradeService(accounts, inventory, world), gathering, new CombatStore(db, store, inventory, []));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const send = (path: string, method: string, body?: object) => fetch(url + path, {
    method,
    headers: { Authorization: `Bearer ${first.sessionToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    assert.equal((await fetch(`${url}/skills`)).status, 401);
    assert.equal((await send('/gather/start', 'POST', { nodeId: 'haven_starter_copper', durationMs: 0 })).status, 400);
    assert.equal((await send('/gather/start', 'POST', { nodeId: 'haven_starter_copper' })).status, 200);
    advance(2250);
    const status = await (await send('/gather', 'GET')).json();
    assert.equal(status.gathering.completedCycles, 1);
    assert.equal((await (await send('/skills', 'GET')).json()).skills.mining.xp, status.gathering.lastReward.xp);
    const resources = (await (await send('/resources', 'GET')).json()).resources;
    assert.equal(resources.find((r: { id: string }) => r.id === 'haven_starter_copper').remaining, 2);
    assert.equal((await send('/gather/stop', 'POST')).status, 200);
    advance(2250);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
    const seen = once(server, 'request');
    const slow = httpRequest(`${url}/gather/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${first.sessionToken}`, 'Content-Type': 'application/json' },
    });
    const slowResponse = once(slow, 'response');
    slow.write('{"nodeId":');
    await seen;
    world.setInput(first.accountId, first.sessionToken, 0, -1);
    for (let i = 0; i < 5; i++) advance(100);
    slow.end('"haven_starter_copper"}');
    const [awayResponse] = await slowResponse;
    assert.equal(awayResponse.statusCode, 409);
    awayResponse.resume();
    assert.equal((await send('/session', 'DELETE')).status, 200);
    assert.equal((await send('/gather', 'GET')).status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
