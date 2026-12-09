import { DatabaseSync } from 'node:sqlite';
import { createDefaultSave } from '../src/game/rules';

export interface OnlineCharacter {
  name: string;
  x: number;
  y: number;
}

export class CharacterConflictError extends Error {
  constructor() {
    super('Online character changed elsewhere; refusing to overwrite it.');
    this.name = 'CharacterConflictError';
  }
}

export class CharacterStore {
  constructor(private readonly db: DatabaseSync) {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS online_characters (
          account_id TEXT PRIMARY KEY REFERENCES accounts(id),
          name TEXT NOT NULL,
          x REAL NOT NULL,
          y REAL NOT NULL,
          revision INTEGER NOT NULL DEFAULT 0
        ) STRICT;
      `);
      const columns = db.prepare('PRAGMA table_info(online_characters)').all();
      if (!columns.some(column => column.name === 'revision')) {
        db.exec('ALTER TABLE online_characters ADD COLUMN revision INTEGER NOT NULL DEFAULT 0');
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  getOrCreate(accountId: string): OnlineCharacter {
    return this.getOrCreateVersioned(accountId).character;
  }

  getOrCreateVersioned(accountId: string): { character: OnlineCharacter; revision: number } {
    let row = this.db.prepare(
      'SELECT name, x, y, revision FROM online_characters WHERE account_id = ?',
    ).get(accountId);
    if (!row) {
      const initial = createDefaultSave();
      this.db.prepare(`
        INSERT INTO online_characters (account_id, name, x, y) VALUES (?, ?, ?, ?)
        ON CONFLICT (account_id) DO NOTHING
      `).run(accountId, initial.playerName, initial.player.x, initial.player.y);
      row = this.db.prepare(
        'SELECT name, x, y, revision FROM online_characters WHERE account_id = ?',
      ).get(accountId);
    }
    if (!row || typeof row.name !== 'string' || typeof row.x !== 'number' ||
        typeof row.y !== 'number' || !Number.isFinite(row.x) || !Number.isFinite(row.y) ||
        typeof row.revision !== 'number' || !Number.isSafeInteger(row.revision) || row.revision < 0) {
      throw new Error('Stored online character is invalid.');
    }
    return { character: { name: row.name, x: row.x, y: row.y }, revision: row.revision };
  }

  savePosition(accountId: string, revision: number, x: number, y: number): number {
    if (!Number.isSafeInteger(revision) || revision < 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error('Invalid character position or revision.');
    }
    const result = this.db.prepare(`
      UPDATE online_characters SET x = ?, y = ?, revision = revision + 1
      WHERE account_id = ? AND revision = ?
    `).run(x, y, accountId, revision);
    if (result.changes !== 1) throw new CharacterConflictError();
    return revision + 1;
  }
}
