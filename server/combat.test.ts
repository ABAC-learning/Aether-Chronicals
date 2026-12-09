import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { computeCombatHitXp, computeCombatLevelFromSkills, DEFAULT_TICK_MS, getRaceBonuses } from '../src/game/rules';
import { MONSTERS_DEF } from '../src/game/data';
import { AccountStore } from './accounts.ts';
import { CharacterStore } from './characters.ts';
import { CombatError, CombatStore } from './combat.ts';
import { GatheringStore } from './gathering.ts';
import { InventoryStore } from './inventory.ts';
import { createAccountApi } from './accountApi.ts';
import { GatheringService } from './gatheringService.ts';
import { TradeService } from './trades.ts';
import { LocalWorld } from './world.ts';

const spawn = { typeId: 'pasture_cow', homeX: 50, homeY: 470 };
const enemyId = CombatStore.spawnId(spawn);

async function setup(db = new DatabaseSync(':memory:')) {
  const accounts = new AccountStore(db, async token => token);
  const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  const skills = new GatheringStore(db, characters, inventory);
  let time = 1000;
  const combat = new CombatStore(db, skills, inventory, [spawn], () => time, () => 0.5);
  return { db, accounts, first, second, characters, inventory, skills, combat, advance: (ms: number) => { time += ms; } };
}

test('one loot roll goes to the most damage, while both attackers earn their own hit XP', async () => {
  const { db, first, second, skills, combat } = await setup();
  try {
    const startingLevel = computeCombatLevelFromSkills(skills.getSkills(first.accountId));
    const expectedFirst = computeCombatHitXp({ dmg: 40, source: 'player', playerCombatLevel: startingLevel, mobLevel: 2 });
    const expectedSecond = computeCombatHitXp({ dmg: 24, source: 'player', playerCombatLevel: startingLevel, mobLevel: 2 });
    const firstHit = combat.recordHit(first.accountId, enemyId, 40, 'melee');
    const lastHit = combat.recordHit(second.accountId, enemyId, 100, 'ranged');
    assert.equal(firstHit.hp, 24);
    assert.equal(lastHit.damage, 24);
    assert.equal(lastHit.winner, first.accountId);
    assert.equal(skills.getSkills(first.accountId).melee.xp, Math.round(expectedFirst.primaryXp * getRaceBonuses('human').xpMult));
    assert.equal(skills.getSkills(second.accountId).ranged.xp, Math.round(expectedSecond.primaryXp * getRaceBonuses('human').xpMult));
    assert.equal(skills.getSkills(first.accountId).ranged.xp, 0);
    assert.equal(combat.rewards(first.accountId).length, 1);
    assert.equal(combat.rewards(second.accountId).length, 0);
    assert.ok(combat.rewards(first.accountId)[0].loot.items.some(item => item.id === 'bones'));
    assert.throws(() => combat.recordHit(second.accountId, enemyId, 1, 'melee'), /defeated/);
    assert.equal(combat.rewards(first.accountId).length, 1);
  } finally {
    db.close();
  }
});

test('authenticated players can see shared nearby enemy health but cannot submit hits', async () => {
  const { db, accounts, first, second, characters, inventory, skills, combat } = await setup();
  const world = new LocalWorld(characters);
  const gathering = new GatheringService(accounts, world, skills);
  const api = createAccountApi(accounts, characters, world, inventory, new TradeService(accounts, inventory, world), gathering, combat);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const address = api.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  try {
    assert.equal((await fetch(`${url}/enemies`)).status, 401);
    assert.equal((await fetch(`${url}/enemies`, { headers: auth(first.sessionToken) })).status, 409);
    world.join(first.accountId, first.sessionToken);
    world.join(second.accountId, second.sessionToken);
    combat.recordHit(first.accountId, enemyId, 20, 'melee');
    for (const account of [first, second]) {
      const result = await (await fetch(`${url}/enemies`, { headers: auth(account.sessionToken) })).json();
      assert.equal(result.enemies.find((enemy: { id: string }) => enemy.id === enemyId).hp, 44);
    }
    assert.equal((await fetch(`${url}/enemies`, { method: 'POST', headers: auth(first.sessionToken) })).status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => api.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});

test('equal damage goes to the earliest contributor and respawn starts a fresh contest', async () => {
  const { db, first, second, combat, advance } = await setup();
  try {
    combat.recordHit(first.accountId, enemyId, 32, 'melee');
    assert.equal(combat.recordHit(second.accountId, enemyId, 32, 'melee').winner, first.accountId);
    const respawn = MONSTERS_DEF.pasture_cow.respawnTicks * DEFAULT_TICK_MS;
    advance(respawn - 1);
    assert.equal(combat.state(enemyId).hp, 0);
    advance(1);
    assert.equal(combat.state(enemyId).hp, MONSTERS_DEF.pasture_cow.hp);
    assert.equal(combat.recordHit(second.accountId, enemyId, 64, 'melee').winner, second.accountId);
    assert.equal(combat.rewards(first.accountId).length, 1);
    assert.equal(combat.rewards(second.accountId).length, 1);
  } finally {
    db.close();
  }
});

test('failed reward writes roll back enemy health, contributions and hit XP', async () => {
  const { db, first, second, skills, combat } = await setup();
  try {
    combat.recordHit(first.accountId, enemyId, 40, 'melee');
    const before = skills.getSkills(second.accountId);
    db.exec(`CREATE TRIGGER fail_reward BEFORE INSERT ON online_enemy_rewards
      BEGIN SELECT RAISE(ABORT, 'reward write failed'); END`);
    assert.throws(() => combat.recordHit(second.accountId, enemyId, 24, 'melee'), /reward write failed/);
    assert.equal(combat.state(enemyId).hp, 24);
    assert.deepEqual(skills.getSkills(second.accountId), before);
    assert.equal(combat.rewards(first.accountId).length, 0);
    db.exec('DROP TRIGGER fail_reward');
    assert.equal(combat.recordHit(second.accountId, enemyId, 24, 'melee').winner, first.accountId);
  } finally {
    db.close();
  }
});

test('invalid hits do not change enemy state or progression', async () => {
  const { db, first, skills, combat } = await setup();
  try {
    for (const damage of [0, -1, 0.5, Infinity]) {
      assert.throws(() => combat.recordHit(first.accountId, enemyId, damage, 'melee'), CombatError);
    }
    assert.throws(() => combat.recordHit(first.accountId, 'missing', 1, 'melee'), CombatError);
    assert.equal(combat.state(enemyId).hp, MONSTERS_DEF.pasture_cow.hp);
    assert.equal(skills.getSkills(first.accountId).melee.xp, 0);
  } finally {
    db.close();
  }
});

test('enemy health, contribution and earned rewards persist after reopening', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-combat-'));
  const path = join(directory, 'accounts.sqlite');
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path);
    const { first, second, combat } = await setup(db);
    combat.recordHit(first.accountId, enemyId, 40, 'melee');
    db.close();
    db = new DatabaseSync(path);
    new AccountStore(db, async token => token);
    const characters = new CharacterStore(db);
    const inventory = new InventoryStore(db, characters);
    const skills = new GatheringStore(db, characters, inventory);
    const reopened = new CombatStore(db, skills, inventory, [spawn], () => 1000, () => 0.5);
    assert.equal(reopened.state(enemyId).hp, 24);
    assert.equal(reopened.recordHit(second.accountId, enemyId, 24, 'melee').winner, first.accountId);
    db.close();
    db = new DatabaseSync(path);
    new AccountStore(db, async token => token);
    const charsAgain = new CharacterStore(db);
    const inventoryAgain = new InventoryStore(db, charsAgain);
    const skillsAgain = new GatheringStore(db, charsAgain, inventoryAgain);
    const final = new CombatStore(db, skillsAgain, inventoryAgain, [spawn], () => 1000, () => 0.5);
    assert.equal(final.state(enemyId).hp, 0);
    assert.equal(final.rewards(first.accountId).length, 1);
  } finally {
    db?.close();
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});

test('only the winner can collect items, and stale claims cannot target a later reward', async () => {
  const { db, first, second, inventory, combat, advance } = await setup();
  try {
    combat.recordHit(first.accountId, enemyId, 64, 'melee');
    const reward = combat.rewards(first.accountId)[0];
    assert.throws(() => combat.collectItem(second.accountId, reward.claimKey, 0, 1, 0), /no longer available/);
    const item = reward.loot.items[0];
    const result = combat.collectItem(first.accountId, reward.claimKey, 0, item.qty, 0);
    assert.equal(result.moved, item.qty);
    assert.equal(result.inventory.find(slot => slot?.id === item.id)?.qty, item.qty);
    assert.throws(() => combat.collectItem(first.accountId, reward.claimKey, 0, 1, 0), /Inventory changed/);
    while (combat.rewards(first.accountId).length) {
      const current = combat.rewards(first.accountId)[0];
      combat.collectItem(first.accountId, current.claimKey, 0, current.loot.items[0].qty,
        inventory.getOrCreate(first.accountId).revision);
    }
    advance(MONSTERS_DEF.pasture_cow.respawnTicks * DEFAULT_TICK_MS);
    combat.recordHit(first.accountId, enemyId, 64, 'melee');
    assert.notEqual(combat.rewards(first.accountId)[0].claimKey, reward.claimKey);
    assert.throws(() => combat.collectItem(first.accountId, reward.claimKey, 0, 1,
      inventory.getOrCreate(first.accountId).revision), /no longer available/);
  } finally {
    db.close();
  }
});

test('full bags leave rewards intact and partially filled stacks collect only what fits', async () => {
  const { db, first, inventory, combat } = await setup();
  try {
    combat.recordHit(first.accountId, enemyId, 64, 'melee');
    const reward = combat.rewards(first.accountId)[0];
    db.prepare('UPDATE online_enemy_rewards SET loot = ? WHERE claim_key = ?')
      .run(JSON.stringify({ items: [{ id: 'coins', qty: 5 }], pet: null }), reward.claimKey);
    inventory.getOrCreate(first.accountId);
    const bag = Array.from({ length: 28 }, () => ({ id: 'bronze_pick', qty: 1 }));
    bag[0] = { id: 'coins', qty: Number.MAX_SAFE_INTEGER - 1 };
    db.prepare('UPDATE online_inventories SET inventory = ? WHERE account_id = ?')
      .run(JSON.stringify(bag), first.accountId);
    const result = combat.collectItem(first.accountId, reward.claimKey, 0, 5, 0);
    assert.equal(result.moved, 1);
    assert.equal(result.remaining, 4);
    assert.equal(combat.rewards(first.accountId)[0].loot.items[0].qty, 4);
    assert.throws(() => combat.collectItem(first.accountId, reward.claimKey, 0, 4, 1), /full/);
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
    assert.equal(combat.rewards(first.accountId)[0].loot.items[0].qty, 4);
  } finally {
    db.close();
  }
});

test('collection rollback preserves inventory and pet rewards stay reserved', async () => {
  const { db, first, inventory, combat } = await setup();
  try {
    combat.recordHit(first.accountId, enemyId, 64, 'melee');
    const reward = combat.rewards(first.accountId)[0];
    db.prepare('UPDATE online_enemy_rewards SET loot = ? WHERE claim_key = ?')
      .run(JSON.stringify({ items: [{ id: 'bones', qty: 1 }], pet: 'mini_sovereign' }), reward.claimKey);
    const before = inventory.getOrCreate(first.accountId);
    db.exec(`CREATE TRIGGER fail_collection BEFORE UPDATE ON online_enemy_rewards
      BEGIN SELECT RAISE(ABORT, 'reward update failed'); END`);
    assert.throws(() => combat.collectItem(first.accountId, reward.claimKey, 0, 1, before.revision), /reward update failed/);
    assert.deepEqual(inventory.getOrCreate(first.accountId), before);
    assert.equal(combat.rewards(first.accountId)[0].loot.items[0].qty, 1);
    db.exec('DROP TRIGGER fail_collection');
    combat.collectItem(first.accountId, reward.claimKey, 0, 1, before.revision);
    assert.deepEqual(combat.rewards(first.accountId)[0].loot, { items: [], pet: 'mini_sovereign' });
  } finally {
    db.close();
  }
});

test('legacy rewards are assigned stable claim keys without losing their contents', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const accounts = new AccountStore(db, async token => token);
    const player = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
    const characters = new CharacterStore(db);
    const inventory = new InventoryStore(db, characters);
    const skills = new GatheringStore(db, characters, inventory);
    characters.getOrCreate(player.accountId);
    db.exec(`CREATE TABLE online_enemy_rewards (
      id INTEGER PRIMARY KEY, account_id TEXT NOT NULL, enemy_id TEXT NOT NULL, loot TEXT NOT NULL
    ) STRICT`);
    db.prepare('INSERT INTO online_enemy_rewards (account_id, enemy_id, loot) VALUES (?, ?, ?)')
      .run(player.accountId, enemyId, JSON.stringify({ items: [{ id: 'bones', qty: 2 }], pet: null }));
    const migrated = new CombatStore(db, skills, inventory, [spawn]);
    const reward = migrated.rewards(player.accountId)[0];
    const reopened = new CombatStore(db, skills, inventory, [spawn]);
    assert.equal(reopened.rewards(player.accountId)[0].claimKey, reward.claimKey);
    assert.equal(reopened.collectItem(player.accountId, reward.claimKey, 0, 2, 0).moved, 2);
  } finally {
    db.close();
  }
});

test('reward API enforces ownership, proximity, session and inventory revision', async () => {
  const { db, accounts, first, second, characters, inventory, skills, combat } = await setup();
  let time = 0;
  const world = new LocalWorld(characters, () => time);
  const gathering = new GatheringService(accounts, world, skills);
  const api = createAccountApi(accounts, characters, world, inventory, new TradeService(accounts, inventory, world), gathering, combat);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const address = api.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const send = (token: string, path: string, method: string, body?: object) => fetch(url + path, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    combat.recordHit(first.accountId, enemyId, 64, 'melee');
    const reward = combat.rewards(first.accountId)[0];
    const body = { claimKey: reward.claimKey, index: 0, quantity: 1, revision: 0 };
    assert.equal((await fetch(`${url}/combat/rewards`)).status, 401);
    assert.deepEqual((await (await send(second.sessionToken, '/combat/rewards', 'GET')).json()).rewards, []);
    world.join(first.accountId, first.sessionToken);
    world.join(second.accountId, second.sessionToken);
    assert.equal((await send(first.sessionToken, '/combat/collect', 'POST', body)).status, 409);
    world.leave(first.accountId, first.sessionToken);
    world.leave(second.accountId, second.sessionToken);
    for (const account of [first, second]) {
      db.prepare('UPDATE online_characters SET x = 50, y = 469 WHERE account_id = ?').run(account.accountId);
      world.join(account.accountId, account.sessionToken);
    }
    assert.equal((await send(second.sessionToken, '/combat/collect', 'POST', body)).status, 409);
    assert.equal((await send(first.sessionToken, '/combat/collect', 'POST', { ...body, accountId: second.accountId })).status, 400);
    const collected = await send(first.sessionToken, '/combat/collect', 'POST', body);
    assert.equal(collected.status, 200);
    const collectedBody = await collected.json();
    assert.equal(collectedBody.revision, 1);
    assert.equal('bank' in collectedBody, false);
    assert.equal((await send(first.sessionToken, '/combat/collect', 'POST', body)).status, 409);

    const movingSeen = once(api, 'request');
    const moving = httpRequest(`${url}/combat/collect`, {
      method: 'POST', headers: { Authorization: `Bearer ${first.sessionToken}`, 'Content-Type': 'application/json' },
    });
    const movingResponse = once(moving, 'response');
    moving.write(`{"claimKey":"${reward.claimKey}",`);
    await movingSeen;
    world.setInput(first.accountId, first.sessionToken, 0, -1);
    for (let i = 0; i < 5; i++) { time += 100; world.tick(); }
    moving.end('"index":0,"quantity":1,"revision":1}');
    const [away] = await movingResponse;
    assert.equal(away.statusCode, 409);
    away.resume();

    const seen = once(api, 'request');
    const slow = httpRequest(`${url}/combat/collect`, {
      method: 'POST', headers: { Authorization: `Bearer ${first.sessionToken}`, 'Content-Type': 'application/json' },
    });
    const response = once(slow, 'response');
    slow.write(`{"claimKey":"${reward.claimKey}",`);
    await seen;
    assert.equal((await send(first.sessionToken, '/session', 'DELETE')).status, 200);
    slow.end('"index":0,"quantity":1,"revision":1}');
    const [revoked] = await response;
    assert.equal(revoked.statusCode, 401);
    revoked.resume();
    assert.equal(inventory.getOrCreate(first.accountId).revision, 1);
  } finally {
    await new Promise<void>((resolve, reject) => api.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
