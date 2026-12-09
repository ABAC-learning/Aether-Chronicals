import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { CharacterStore } from './characters.ts';
import { InventoryStore } from './inventory.ts';
import { LocalWorld } from './world.ts';
import { TradeService } from './trades.ts';
import { GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';

test('bank API requires a nearby authenticated player and rejects stale or forged actions', async () => {
  const db = new DatabaseSync(':memory:');
  const accounts = new AccountStore(db, async token => token);
  const account = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
  const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
  const characters = new CharacterStore(db);
  const inventory = new InventoryStore(db, characters);
  let time = 0;
  const world = new LocalWorld(characters, () => time);
  const skills = new GatheringStore(db, characters, inventory);
  const gathering = new GatheringService(accounts, world, skills);
  const server = createAccountApi(accounts, characters, world, inventory, new TradeService(accounts, inventory, world), gathering, new CombatStore(db, skills, inventory, []));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const authorization = { Authorization: `Bearer ${account.sessionToken}` };
  const send = (path: string, method: string, body?: object) => fetch(url + path, {
    method,
    headers: { ...authorization, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    assert.equal((await fetch(`${url}/inventory`)).status, 401);
    const bag = await (await send('/inventory', 'GET')).json();
    assert.equal(bag.inventory[4].qty, 4);
    assert.equal('bank' in bag, false);
    assert.equal((await send('/bank', 'GET')).status, 409);
    await send('/world/join', 'POST');
    assert.equal((await send('/bank', 'GET')).status, 409);
    await send('/world/leave', 'POST');

    db.prepare('UPDATE online_characters SET x = 31, y = 445 WHERE account_id = ?').run(account.accountId);
    await send('/world/join', 'POST');
    assert.equal((await send('/bank', 'GET')).status, 200);
    assert.equal((await send('/bank/deposit', 'POST', { slot: 4, qty: 4, revision: 0, accountId: 'other' })).status, 400);
    assert.equal((await send('/bank/deposit', 'POST', { slot: 4, qty: -1, revision: 0 })).status, 400);
    const deposited = await (await send('/bank/deposit', 'POST', { slot: 4, qty: 4, revision: 0 })).json();
    assert.equal(deposited.moved, 4);
    assert.equal(deposited.state.bank[7].qty, 4);
    assert.equal((await send('/bank/deposit', 'POST', { slot: 4, qty: 4, revision: 0 })).status, 409);
    const withdrawn = await (await send('/bank/withdraw', 'POST', { slot: 7, qty: 2, revision: 1 })).json();
    assert.equal(withdrawn.moved, 2);
    assert.equal(withdrawn.state.inventory[4].qty, 2);
    assert.equal(withdrawn.state.bank[7].qty, 2);
    const secondBag = await (await fetch(`${url}/inventory`, {
      headers: { Authorization: `Bearer ${second.sessionToken}` },
    })).json();
    assert.equal(secondBag.inventory[4].qty, 4);
    assert.equal(secondBag.revision, 0);

    const seen = once(server, 'request');
    const slow = httpRequest(`${url}/bank/deposit`, {
      method: 'POST', headers: { ...authorization, 'Content-Type': 'application/json' },
    });
    const slowResponse = once(slow, 'response');
    slow.write('{"slot":4,');
    await seen;
    world.setInput(account.accountId, account.sessionToken, 0, 1);
    for (let i = 0; i < 6; i++) {
      time += 100;
      world.tick();
    }
    slow.end('"qty":1,"revision":2}');
    const [awayResponse] = await slowResponse;
    assert.equal(awayResponse.statusCode, 409);
    awayResponse.resume();
    assert.equal(inventory.getOrCreate(account.accountId).revision, 2);

    world.leave(account.accountId, account.sessionToken);
    db.prepare('UPDATE online_characters SET x = 31, y = 445 WHERE account_id = ?').run(account.accountId);
    world.join(account.accountId, account.sessionToken);
    const logoutSeen = once(server, 'request');
    const afterLogout = httpRequest(`${url}/bank/deposit`, {
      method: 'POST', headers: { ...authorization, 'Content-Type': 'application/json' },
    });
    const logoutResponse = once(afterLogout, 'response');
    afterLogout.write('{"slot":4,');
    await logoutSeen;
    assert.equal((await send('/session', 'DELETE')).status, 200);
    afterLogout.end('"qty":1,"revision":2}');
    const [revokedResponse] = await logoutResponse;
    assert.equal(revokedResponse.statusCode, 401);
    revokedResponse.resume();
    assert.equal(inventory.getOrCreate(account.accountId).revision, 2);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
