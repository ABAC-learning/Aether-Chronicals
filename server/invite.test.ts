import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { AccountStore, InviteRequiredError } from './accounts.ts';

test('invite command creates a usable one-time invite in the configured database', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aether-invite-'));
  const path = join(directory, 'accounts.sqlite');
  try {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'server/invite.ts', '24'], {
      cwd: process.cwd(),
      env: { ...process.env, AETHER_ACCOUNT_DB: path },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    const invite = result.stdout.trim();
    assert.match(invite, /^[A-Za-z0-9_-]{43}$/);
    const db = new DatabaseSync(path);
    try {
      const store = new AccountStore(db, async token => token);
      await store.signIn('first', invite);
      await assert.rejects(store.signIn('second', invite), InviteRequiredError);
    } finally {
      db.close();
    }
  } finally {
    rmSync(path, { force: true });
    rmdirSync(directory);
  }
});
