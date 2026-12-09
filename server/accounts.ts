import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { OAuth2Client } from 'google-auth-library';

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class InviteRequiredError extends Error {
  constructor() {
    super('A valid, unused invite is required for a new account.');
    this.name = 'InviteRequiredError';
  }
}

export class IdentityVerificationError extends Error {
  constructor() {
    super('Google identity verification failed.');
    this.name = 'IdentityVerificationError';
  }
}

export class IdentityProviderUnavailableError extends Error {
  constructor() {
    super('Google identity verification is temporarily unavailable.');
    this.name = 'IdentityProviderUnavailableError';
  }
}

export type IdentityVerifier = (idToken: string) => Promise<string>;

export function googleIdentityVerifier(clientId: string): IdentityVerifier {
  if (!clientId.trim()) throw new Error('A Google OAuth client ID is required.');
  const client = new OAuth2Client(clientId);
  return async (idToken) => {
    if (!idToken || idToken.length > 8192 || idToken.split('.').length !== 3) {
      throw new IdentityVerificationError();
    }
    let certs: Awaited<ReturnType<OAuth2Client['getFederatedSignonCertsAsync']>>;
    try {
      certs = await client.getFederatedSignonCertsAsync();
    } catch {
      throw new IdentityProviderUnavailableError();
    }
    let ticket: Awaited<ReturnType<OAuth2Client['verifySignedJwtWithCertsAsync']>>;
    try {
      ticket = await client.verifySignedJwtWithCertsAsync(idToken, certs.certs, clientId, client.issuers);
    } catch {
      throw new IdentityVerificationError();
    }
    const payload = ticket.getPayload();
    const subject = payload?.sub;
    if (typeof subject !== 'string' || !subject ||
        typeof payload?.exp !== 'number' || !Number.isFinite(payload.exp) ||
        payload.exp <= Date.now() / 1000) {
      throw new IdentityVerificationError();
    }
    return subject;
  };
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export class AccountStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly verifyIdentity: IdentityVerifier,
    private readonly now: () => number = Date.now,
  ) {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        google_subject TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS invites (
        code_hash TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL,
        consumed_by TEXT REFERENCES accounts(id),
        consumed_at INTEGER
      ) STRICT;
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES accounts(id),
        expires_at INTEGER NOT NULL
      ) STRICT;
    `);
  }

  createInvite(expiresAt: number): string {
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= this.now()) {
      throw new Error('Invite expiry must be a future timestamp.');
    }
    const code = newToken();
    this.db.prepare('INSERT INTO invites (code_hash, expires_at) VALUES (?, ?)')
      .run(digest(code), expiresAt);
    return code;
  }

  async signIn(idToken: string, inviteCode?: string): Promise<{ accountId: string; sessionToken: string }> {
    const subject = await this.verifyIdentity(idToken);
    if (!subject || subject.length > 255) throw new IdentityVerificationError();

    const now = this.now();
    const sessionToken = newToken();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db.prepare('SELECT id FROM accounts WHERE google_subject = ?').get(subject);
      let accountId: string;
      if (existing && typeof existing.id === 'string') {
        accountId = existing.id;
      } else {
        if (!inviteCode || !TOKEN_PATTERN.test(inviteCode)) throw new InviteRequiredError();
        const invite = this.db.prepare(
          'SELECT code_hash FROM invites WHERE code_hash = ? AND consumed_by IS NULL AND expires_at > ?',
        ).get(digest(inviteCode), now);
        if (!invite) throw new InviteRequiredError();
        accountId = randomUUID();
        this.db.prepare('INSERT INTO accounts (id, google_subject, created_at) VALUES (?, ?, ?)')
          .run(accountId, subject, now);
        this.db.prepare('UPDATE invites SET consumed_by = ?, consumed_at = ? WHERE code_hash = ?')
          .run(accountId, now, digest(inviteCode));
      }
      this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
      this.db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
        .run(digest(sessionToken), accountId, now + SESSION_LIFETIME_MS);
      this.db.exec('COMMIT');
      return { accountId, sessionToken };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  accountForSession(sessionToken: string): string | null {
    if (!TOKEN_PATTERN.test(sessionToken)) return null;
    return this.accountForSessionHash(digest(sessionToken));
  }

  accountForSessionHash(sessionHash: string): string | null {
    if (!/^[a-f0-9]{64}$/.test(sessionHash)) return null;
    const session = this.db.prepare(
      'SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
    ).get(sessionHash, this.now());
    return session && typeof session.account_id === 'string' ? session.account_id : null;
  }

  revokeSession(sessionToken: string): void {
    if (!TOKEN_PATTERN.test(sessionToken)) throw new Error('Invalid session token.');
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(sessionToken));
  }
}
