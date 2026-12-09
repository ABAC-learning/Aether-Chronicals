import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { OAuth2Client } from 'google-auth-library';
import { CertificateFormat } from 'google-auth-library/build/src/auth/oauth2client.js';
import { AccountStore, googleIdentityVerifier, IdentityProviderUnavailableError, IdentityVerificationError, InviteRequiredError } from './accounts.ts';

function setup() {
  let time = 1_000_000;
  const db = new DatabaseSync(':memory:');
  const store = new AccountStore(db, async token => {
    if (token === 'invalid') throw new IdentityVerificationError();
    return token;
  }, () => time);
  return { db, store, setTime: (value: number) => { time = value; } };
}

test('a verified new account requires a valid one-time invite', async () => {
  const { db, store } = setup();
  const invite = store.createInvite(2_000_000);
  await assert.rejects(store.signIn('first'), InviteRequiredError);
  await assert.rejects(store.signIn('invalid', invite), IdentityVerificationError);
  const first = await store.signIn('first', invite);
  await assert.rejects(store.signIn('second', invite), InviteRequiredError);
  assert.equal((await store.signIn('first')).accountId, first.accountId);
  assert.equal(store.accountForSession(first.sessionToken), first.accountId);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM accounts').get()?.count, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM invites WHERE code_hash = ?').get(invite)?.count, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sessions WHERE token_hash = ?').get(first.sessionToken)?.count, 0);
  db.close();
});

test('expired invites are rejected without creating accounts', async () => {
  const { db, store, setTime } = setup();
  const invite = store.createInvite(1_000_001);
  setTime(1_000_001);
  await assert.rejects(store.signIn('first', invite), InviteRequiredError);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM accounts').get()?.count, 0);
  db.close();
});

test('sessions can be revoked and expire', async () => {
  const { db, store, setTime } = setup();
  const invite = store.createInvite(2_000_000);
  const first = await store.signIn('first', invite);
  store.revokeSession(first.sessionToken);
  assert.equal(store.accountForSession(first.sessionToken), null);
  const second = await store.signIn('first');
  setTime(1_000_000 + 30 * 24 * 60 * 60 * 1000);
  assert.equal(store.accountForSession(second.sessionToken), null);
  db.close();
});

test('only one new account can claim the same invite', async () => {
  const { db, store } = setup();
  const invite = store.createInvite(2_000_000);
  const results = await Promise.allSettled([
    store.signIn('first', invite),
    store.signIn('second', invite),
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter(result => result.status === 'rejected' && result.reason instanceof InviteRequiredError).length, 1);
  db.close();
});

test('a failed account transaction does not consume its invite', async () => {
  const { db, store } = setup();
  const invite = store.createInvite(2_000_000);
  db.exec(`CREATE TRIGGER reject_session BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT, 'session failure'); END`);
  await assert.rejects(store.signIn('first', invite), /session failure/);
  db.exec('DROP TRIGGER reject_session');
  await store.signIn('second', invite);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM accounts').get()?.count, 1);
  db.close();
});

test('accounts and sessions persist when the database is reopened', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-accounts-'));
  const path = join(directory, 'accounts.sqlite');
  try {
    const firstDb = new DatabaseSync(path);
    const firstStore = new AccountStore(firstDb, async token => token);
    const invite = firstStore.createInvite(Date.now() + 60_000);
    const first = await firstStore.signIn('first', invite);
    firstDb.close();

    const secondDb = new DatabaseSync(path);
    const secondStore = new AccountStore(secondDb, async token => token);
    assert.equal(secondStore.accountForSession(first.sessionToken), first.accountId);
    assert.equal((await secondStore.signIn('first')).accountId, first.accountId);
    await assert.rejects(secondStore.signIn('second', invite), InviteRequiredError);
    secondDb.close();
  } finally {
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});

test('Google verifier requires a client ID and rejects malformed tokens', async () => {
  assert.throws(() => googleIdentityVerifier(''), /client ID/);
  await assert.rejects(googleIdentityVerifier('test-client-id')('not-a-token'));
});

test('Google verifier checks signature, audience, issuer and strict expiry', async t => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  t.mock.method(OAuth2Client.prototype, 'getFederatedSignonCertsAsync', async () => ({
    certs: { test: publicKey.export({ type: 'spki', format: 'pem' }) },
    format: CertificateFormat.PEM,
  }));
  const verify = googleIdentityVerifier('client-id');
  const now = Math.floor(Date.now() / 1000);
  const token = (claims: Record<string, unknown> = {}) => {
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'test' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
      sub: 'google-subject', iss: 'https://accounts.google.com', aud: 'client-id',
      iat: now - 10, exp: now + 60, ...claims,
    })).toString('base64url');
    const contents = `${header}.${payload}`;
    return `${contents}.${sign('RSA-SHA256', Buffer.from(contents), privateKey).toString('base64url')}`;
  };
  assert.equal(await verify(token()), 'google-subject');
  await assert.rejects(verify(token({ aud: 'other-client' })), IdentityVerificationError);
  await assert.rejects(verify(token({ iss: 'https://example.com' })), IdentityVerificationError);
  await assert.rejects(verify(token({ exp: now - 1 })), IdentityVerificationError);
  const valid = token();
  await assert.rejects(verify(`${valid.slice(0, valid.lastIndexOf('.') + 1)}invalid`), IdentityVerificationError);
});

test('Google certificate retrieval failures are surfaced separately', async t => {
  t.mock.method(OAuth2Client.prototype, 'getFederatedSignonCertsAsync', async () => {
    throw new Error('network failed');
  });
  await assert.rejects(googleIdentityVerifier('client-id')('a.b.c'), IdentityProviderUnavailableError);
});
