import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { CharacterConflictError, CharacterStore } from './characters.ts';
import { LocalWorld, WorldSessionError } from './world.ts';
import { InventoryStore } from './inventory.ts';
import { TradeService } from './trades.ts';
import { GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';

async function setup() {
  const db = new DatabaseSync(':memory:');
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  let time = 0;
  const world = new LocalWorld(characters, () => time);
  return { db, accounts, first, second, characters, world, advance: (ms: number) => { time += ms; world.tick(); } };
}

test('server controls movement, nearby visibility, disconnect and reconnect', async () => {
  const { db, first, second, characters, world, advance } = await setup();
  try {
    const firstView = world.join(first.accountId, first.sessionToken);
    const secondView = world.join(second.accountId, second.sessionToken);
    assert.notEqual(firstView.self, secondView.self);
    assert.equal(world.snapshot(first.accountId, first.sessionToken).players.length, 2);
    assert.throws(() => world.setInput(first.accountId, second.sessionToken, 1, 0), WorldSessionError);
    assert.throws(() => world.join(first.accountId, second.sessionToken), WorldSessionError);

    for (let i = 0; i < 20; i++) world.setInput(first.accountId, first.sessionToken, 1, 0);
    assert.equal(world.snapshot(first.accountId, first.sessionToken).players.find(p => p.id === firstView.self)?.x, 48);
    advance(100);
    const moved = world.snapshot(second.accountId, second.sessionToken).players.find(p => p.id === firstView.self);
    assert.ok(moved && Math.abs(moved.x - 48.56) < 1e-8);
    assert.equal(moved.y, 463);

    world.leave(first.accountId, first.sessionToken);
    assert.equal(characters.getOrCreate(first.accountId).x, moved.x);
    assert.equal(world.snapshot(second.accountId, second.sessionToken).players.length, 1);
    const reconnected = world.join(first.accountId, first.sessionToken);
    assert.notEqual(reconnected.self, firstView.self);
    assert.equal(reconnected.players.find(p => p.id === reconnected.self)?.x, moved.x);
  } finally {
    world.close();
    db.close();
  }
});

test('movement stops after stale input and cannot cross blocked world objects', async () => {
  const { db, first, world, advance } = await setup();
  try {
    world.join(first.accountId, first.sessionToken);
    world.setInput(first.accountId, first.sessionToken, 1, 0);
    for (let i = 0; i < 16; i++) advance(50);
    const expired = world.snapshot(first.accountId, first.sessionToken).players[0].x;
    for (let i = 0; i < 10; i++) advance(50);
    assert.equal(world.snapshot(first.accountId, first.sessionToken).players[0].x, expired);
    world.leave(first.accountId, first.sessionToken);

    db.prepare('UPDATE online_characters SET x = 52, y = 460 WHERE account_id = ?').run(first.accountId);
    world.join(first.accountId, first.sessionToken);
    for (let i = 0; i < 40; i++) {
      if (i % 10 === 0) world.setInput(first.accountId, first.sessionToken, 1, 0);
      advance(50);
    }
    const player = world.snapshot(first.accountId, first.sessionToken).players[0];
    assert.ok(player.x <= 52.26, `crossed a blocked tile: ${player.x}`);
    assert.equal(player.y, 460);
  } finally {
    world.close();
    db.close();
  }
});

test('conflicting position writes are rejected rather than overwritten', async () => {
  const { db, first, characters, world, advance } = await setup();
  world.join(first.accountId, first.sessionToken);
  world.setInput(first.accountId, first.sessionToken, 1, 0);
  advance(100);
  const other = characters.getOrCreateVersioned(first.accountId);
  characters.savePosition(first.accountId, other.revision, 51, 463);
  assert.throws(() => advance(1000), CharacterConflictError);
  assert.equal(characters.getOrCreate(first.accountId).x, 51);
  db.close();
});

test('server caps delayed movement, saves periodically and removes inactive players', async () => {
  const { db, first, characters, world, advance } = await setup();
  try {
    const joined = world.join(first.accountId, first.sessionToken);
    world.setInput(first.accountId, first.sessionToken, 1, 0);
    advance(500);
    const position = world.snapshot(first.accountId, first.sessionToken).players.find(p => p.id === joined.self)?.x;
    assert.ok(position && Math.abs(position - 48.56) < 1e-8);
    advance(500);
    assert.equal(characters.getOrCreate(first.accountId).x, position);
    advance(30_000);
    assert.throws(() => world.snapshot(first.accountId, first.sessionToken), WorldSessionError);
    assert.equal(world.join(first.accountId, first.sessionToken).players[0].x, position);
  } finally {
    world.close();
    db.close();
  }
});

test('authenticated HTTP clients share movement but cannot submit coordinates or time', async () => {
  const { db, accounts, first, second, characters, world, advance } = await setup();
  const inventory = new InventoryStore(db, characters);
  const skills = new GatheringStore(db, characters, inventory);
  const gathering = new GatheringService(accounts, world, skills);
  const server = createAccountApi(accounts, characters, world, inventory, new TradeService(accounts, inventory, world), gathering, new CombatStore(db, skills, inventory, []));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const request = (path: string, token: string, method: string, body?: object) => fetch(url + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    assert.equal((await fetch(`${url}/world`)).status, 401);
    assert.equal((await request('/world', first.sessionToken, 'GET')).status, 409);
    const firstJoin = await (await request('/world/join', first.sessionToken, 'POST')).json();
    await request('/world/join', second.sessionToken, 'POST');
    assert.equal((await request('/world/input', first.sessionToken, 'POST', { x: 1, y: 0, dt: 100 })).status, 400);
    assert.equal((await request('/world/input', first.sessionToken, 'POST', { x: 1000, y: 0 })).status, 400);
    assert.equal((await request('/world/input', first.sessionToken, 'POST', { x: 1, y: 0 })).status, 200);
    advance(100);
    const secondView = await (await request('/world', second.sessionToken, 'GET')).json();
    const moved = secondView.players.find((p: { id: string }) => p.id === firstJoin.self);
    assert.ok(moved && Math.abs(moved.x - 48.56) < 1e-8);
    assert.equal((await request('/session', first.sessionToken, 'DELETE')).status, 200);
    assert.equal((await request('/world', first.sessionToken, 'GET')).status, 401);
    assert.equal((await (await request('/world', second.sessionToken, 'GET')).json()).players.length, 1);
    assert.equal(characters.getOrCreate(first.accountId).x, moved.x);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
