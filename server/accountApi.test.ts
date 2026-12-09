import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore, IdentityProviderUnavailableError, IdentityVerificationError } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { CharacterStore } from './characters.ts';
import { LocalWorld } from './world.ts';
import { InventoryStore } from './inventory.ts';
import { TradeService } from './trades.ts';
import { GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';

test('local account API enforces invites, sessions and request boundaries', async () => {
  const db = new DatabaseSync(':memory:');
  const store = new AccountStore(db, async token => {
    if (token === 'invalid') throw new IdentityVerificationError();
    if (token === 'outage') throw new IdentityProviderUnavailableError();
    if (token === 'failure') throw new Error('internal error with sensitive details');
    return token;
  });
  const invite = store.createInvite(Date.now() + 60_000);
  const errors: string[] = [];
  const characters = new CharacterStore(db);
  const world = new LocalWorld(characters);
  const inventory = new InventoryStore(db, characters);
  const skills = new GatheringStore(db, characters, inventory);
  const gathering = new GatheringService(store, world, skills);
  const server = createAccountApi(store, characters, world, inventory, new TradeService(store, inventory, world), gathering, new CombatStore(db, skills, inventory, []), message => errors.push(message));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const post = (body: unknown, headers: Record<string, string> = {}) => fetch(`${url}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await fetch(`${url}/health`)).status, 200);
    assert.equal((await post({ idToken: 'first', inviteCode: invite }, { Origin: 'https://example.com' })).status, 403);
    assert.equal((await post({ idToken: 'first' })).status, 403);
    assert.equal((await post({ idToken: 'invalid', inviteCode: invite })).status, 401);
    assert.equal((await post({ idToken: 'outage', inviteCode: invite })).status, 503);
    assert.equal((await post({ idToken: 'failure', inviteCode: invite })).status, 500);
    assert.equal(errors.length, 2);
    assert.equal(errors.some(message => message.includes('sensitive details')), false);
    assert.equal((await post({ idToken: 1 })).status, 400);
    assert.equal((await post({ idToken: 'x'.repeat(20_000) })).status, 413);
    assert.equal((await fetch(`${url}/session`, { method: 'POST', body: 'idToken=first' })).status, 415);

    const login = await post({ idToken: 'first', inviteCode: invite });
    assert.equal(login.status, 200);
    assert.equal(login.headers.get('cache-control'), 'no-store');
    const { accountId, sessionToken } = await login.json();
    assert.equal(typeof accountId, 'string');
    assert.equal(typeof sessionToken, 'string');
    assert.equal((await post({ idToken: 'second', inviteCode: invite })).status, 403);
    assert.equal((await fetch(`${url}/session?token=${sessionToken}`)).status, 404);
    assert.equal((await fetch(`${url}/session`)).status, 401);
    assert.equal((await fetch(`${url}/character`)).status, 401);

    const authorization = { Authorization: `Bearer ${sessionToken}` };
    const current = await fetch(`${url}/session`, { headers: authorization });
    assert.deepEqual(await current.json(), { accountId });
    const character = await fetch(`${url}/character`, { headers: authorization });
    assert.equal(character.status, 200);
    assert.deepEqual(await character.json(), { character: { name: 'Alden', x: 48, y: 463 } });
    const secondInvite = store.createInvite(Date.now() + 60_000);
    const secondLogin = await post({ idToken: 'second', inviteCode: secondInvite });
    const secondSession = await secondLogin.json();
    const secondAuthorization = { Authorization: `Bearer ${secondSession.sessionToken}` };
    db.prepare('UPDATE online_characters SET name = ? WHERE account_id = ?').run('First', accountId);
    assert.deepEqual(await (await fetch(`${url}/character`, { headers: authorization })).json(),
      { character: { name: 'First', x: 48, y: 463 } });
    assert.deepEqual(await (await fetch(`${url}/character`, { headers: secondAuthorization })).json(),
      { character: { name: 'Alden', x: 48, y: 463 } });
    assert.equal((await fetch(`${url}/character`, { method: 'POST', headers: authorization })).status, 404);
    assert.equal((await fetch(`${url}/character?accountId=other`, { headers: authorization })).status, 404);
    assert.equal((await fetch(`${url}/session`, { method: 'DELETE', headers: authorization })).status, 200);
    assert.equal((await fetch(`${url}/session`, { headers: authorization })).status, 401);
    assert.equal((await fetch(`${url}/character`, { headers: authorization })).status, 401);
    assert.equal((await post({ idToken: 'first' })).status, 200);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    world.close();
    db.close();
  }
});
