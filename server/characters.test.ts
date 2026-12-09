import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createDefaultSave } from '../src/game/rules';
import { AccountStore } from './accounts.ts';
import { CharacterStore } from './characters.ts';

test('online characters are fresh, account-specific and persistent', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-characters-'));
  const path = join(directory, 'accounts.sqlite');
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path);
    const accounts = new AccountStore(db, async token => token);
    const first = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
    const second = await accounts.signIn('second', accounts.createInvite(Date.now() + 60_000));
    const characters = new CharacterStore(db);

    const offline = createDefaultSave();
    offline.playerName = 'Offline hero';
    offline.player.x = 100;
    assert.deepEqual(characters.getOrCreate(first.accountId), { name: 'Alden', x: 48, y: 463 });
    assert.deepEqual(characters.getOrCreate(second.accountId), { name: 'Alden', x: 48, y: 463 });
    assert.throws(() => characters.getOrCreate('unknown-account'), /FOREIGN KEY/);
    db.prepare('UPDATE online_characters SET name = ?, x = ? WHERE account_id = ?').run('First', 50, first.accountId);
    db.close();
    db = undefined;
    db = new DatabaseSync(path);
    new AccountStore(db, async token => token);
    const reopened = new CharacterStore(db);
    assert.deepEqual(reopened.getOrCreate(first.accountId), { name: 'First', x: 50, y: 463 });
    assert.deepEqual(reopened.getOrCreate(second.accountId), { name: 'Alden', x: 48, y: 463 });
    assert.equal(offline.playerName, 'Offline hero');
    assert.equal(offline.player.x, 100);
  } finally {
    db?.close();
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});

test('existing character records gain a revision without losing their data', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const accounts = new AccountStore(db, async token => token);
    const account = await accounts.signIn('first', accounts.createInvite(Date.now() + 60_000));
    db.exec(`CREATE TABLE online_characters (
      account_id TEXT PRIMARY KEY REFERENCES accounts(id),
      name TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL
    ) STRICT`);
    db.prepare('INSERT INTO online_characters VALUES (?, ?, ?, ?)').run(account.accountId, 'Existing', 60, 460);
    const characters = new CharacterStore(db);
    assert.deepEqual(characters.getOrCreateVersioned(account.accountId), {
      character: { name: 'Existing', x: 60, y: 460 }, revision: 0,
    });
    assert.equal(characters.savePosition(account.accountId, 0, 61, 460), 1);
    assert.deepEqual(characters.getOrCreateVersioned(account.accountId), {
      character: { name: 'Existing', x: 61, y: 460 }, revision: 1,
    });
  } finally {
    db.close();
  }
});
