import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { AccountStore, IdentityProviderUnavailableError, IdentityVerificationError, InviteRequiredError } from './accounts.ts';
import { CharacterStore } from './characters.ts';
import { LocalWorld, WorldSessionError } from './world.ts';
import { InventoryError, InventoryStore, type TradeOfferLine } from './inventory.ts';
import { TradeService } from './trades.ts';
import { GatheringError } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';

const BODY_LIMIT = 16 * 1024;

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function respond(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

function readJson(request: IncomingMessage): Promise<unknown> {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
    return Promise.reject(new RequestError(415, 'Content-Type must be application/json.'));
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    request.on('data', (chunk: Buffer) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > BODY_LIMIT) {
        tooLarge = true;
        reject(new RequestError(413, 'Request body is too large.'));
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new RequestError(400, 'Request body must be valid JSON.'));
      }
    });
    request.on('aborted', () => reject(new RequestError(400, 'Request was aborted.')));
    request.on('error', reject);
  });
}

function sessionToken(request: IncomingMessage): string | null {
  return /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.authorization || '')?.[1] || null;
}

function isOffer(value: unknown): value is TradeOfferLine[] {
  return Array.isArray(value) && value.every(line => line && typeof line === 'object' &&
    !Array.isArray(line) && typeof line.slot === 'number' && typeof line.qty === 'number');
}

export function createAccountApi(
  store: AccountStore,
  characters: CharacterStore,
  world: LocalWorld,
  inventory: InventoryStore,
  trades: TradeService,
  gathering: GatheringService,
  combat: CombatStore,
  logError: (message: string) => void = console.error,
) {
  return createServer((request, response) => {
    void (async () => {
      if (request.headers.origin) throw new RequestError(403, 'Browser access is not enabled.');
      if (request.url === '/health' && request.method === 'GET') {
        respond(response, 200, { status: 'ok' });
        return;
      }
      if (request.url === '/session' && request.method === 'POST') {
        const body = await readJson(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new RequestError(400, 'Expected an ID token and optional invite code.');
        }
        const idToken = 'idToken' in body ? body.idToken : undefined;
        const inviteCode = 'inviteCode' in body ? body.inviteCode : undefined;
        if (typeof idToken !== 'string' || (inviteCode !== undefined && typeof inviteCode !== 'string')) {
          throw new RequestError(400, 'Expected an ID token and optional invite code.');
        }
        const session = await store.signIn(idToken, inviteCode);
        respond(response, 200, session);
        return;
      }
      if (request.url === '/session' && (request.method === 'GET' || request.method === 'DELETE')) {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.method === 'DELETE') {
          world.leaveIfPresent(accountId, token);
          store.revokeSession(token);
          respond(response, 200, { signedOut: true });
        } else {
          respond(response, 200, { accountId });
        }
        return;
      }
      if (request.url === '/character' && request.method === 'GET') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!accountId) throw new RequestError(401, 'A valid session is required.');
        respond(response, 200, { character: characters.getOrCreate(accountId) });
        return;
      }
      if (request.url === '/enemies' && request.method === 'GET') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        const player = world.playerState(accountId, token);
        respond(response, 200, { enemies: combat.nearby(player.x, player.y, 32) });
        return;
      }
      if (request.url === '/combat/rewards' || request.url === '/combat/collect') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.url === '/combat/rewards' && request.method === 'GET') {
          respond(response, 200, { rewards: combat.rewards(accountId) });
          return;
        }
        if (request.url === '/combat/collect' && request.method === 'POST') {
          const body = await readJson(request);
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              !('claimKey' in body) || typeof body.claimKey !== 'string' ||
              !('index' in body) || typeof body.index !== 'number' ||
              !('quantity' in body) || typeof body.quantity !== 'number' ||
              !('revision' in body) || typeof body.revision !== 'number' ||
              Object.keys(body).some(key => !['claimKey', 'index', 'quantity', 'revision'].includes(key))) {
            throw new RequestError(400, 'Expected a reward key, item index, quantity and inventory revision.');
          }
          if (store.accountForSession(token) !== accountId) {
            throw new RequestError(401, 'A valid session is required.');
          }
          const position = world.playerState(accountId, token);
          const location = combat.rewardLocation(accountId, body.claimKey);
          if (Math.hypot(position.x - location.x, position.y - location.y) > 1.75) {
            throw new WorldSessionError('You must be near the drop to collect it.');
          }
          respond(response, 200, combat.collectItem(accountId, body.claimKey, body.index, body.quantity, body.revision));
          return;
        }
      }
      if (request.url === '/skills' || request.url === '/resources' || request.url === '/gather' ||
          request.url === '/gather/start' || request.url === '/gather/stop') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.url === '/skills' && request.method === 'GET') {
          respond(response, 200, { skills: gathering.skills(accountId) });
          return;
        }
        if (request.url === '/resources' && request.method === 'GET') {
          respond(response, 200, { resources: gathering.resources(accountId, token) });
          return;
        }
        if (request.url === '/gather' && request.method === 'GET') {
          respond(response, 200, { gathering: gathering.status(accountId, token) });
          return;
        }
        if (request.url === '/gather/stop' && request.method === 'POST') {
          gathering.stop(accountId, token);
          respond(response, 200, { stopped: true });
          return;
        }
        if (request.url === '/gather/start' && request.method === 'POST') {
          const body = await readJson(request);
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              !('nodeId' in body) || typeof body.nodeId !== 'string' || body.nodeId.length > 128 ||
              Object.keys(body).some(key => key !== 'nodeId')) {
            throw new RequestError(400, 'Expected a resource node ID.');
          }
          if (store.accountForSession(token) !== accountId) {
            throw new RequestError(401, 'A valid session is required.');
          }
          respond(response, 200, { gathering: gathering.start(accountId, token, body.nodeId) });
          return;
        }
      }
      if (request.url === '/inventory' || request.url === '/bank' ||
          request.url === '/bank/deposit' || request.url === '/bank/withdraw') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.url === '/inventory' && request.method === 'GET') {
          const state = inventory.getOrCreate(accountId);
          respond(response, 200, { inventory: state.inventory, revision: state.revision });
          return;
        }
        if (request.url === '/bank' && request.method === 'GET') {
          world.requireNearbyBank(accountId, token);
          respond(response, 200, inventory.getOrCreate(accountId));
          return;
        }
        if ((request.url === '/bank/deposit' || request.url === '/bank/withdraw') && request.method === 'POST') {
          const body = await readJson(request);
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              !('slot' in body) || !('qty' in body) || !('revision' in body) ||
              Object.keys(body).some(key => key !== 'slot' && key !== 'qty' && key !== 'revision') ||
              typeof body.slot !== 'number' || typeof body.qty !== 'number' || typeof body.revision !== 'number') {
            throw new RequestError(400, 'Expected a slot, quantity and inventory revision.');
          }
          if (store.accountForSession(token) !== accountId) {
            throw new RequestError(401, 'A valid session is required.');
          }
          world.requireNearbyBank(accountId, token);
          const direction = request.url === '/bank/deposit' ? 'deposit' : 'withdraw';
          respond(response, 200, inventory.transfer(accountId, direction, body.slot, body.qty, body.revision));
          return;
        }
      }
      if (request.url === '/trade' || request.url === '/trade/request' || request.url === '/trade/accept' ||
          request.url === '/trade/offer' || request.url === '/trade/confirm' || request.url === '/trade/cancel') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.url === '/trade' && request.method === 'GET') {
          respond(response, 200, { trade: trades.currentTrade(accountId) });
          return;
        }
        if (request.method === 'POST' && request.url === '/trade/accept') {
          respond(response, 200, trades.accept(accountId, token));
          return;
        }
        if (request.method === 'POST' && request.url === '/trade/cancel') {
          respond(response, 200, trades.cancel(accountId));
          return;
        }
        if (request.method === 'POST' && (
          request.url === '/trade/request' || request.url === '/trade/offer' || request.url === '/trade/confirm'
        )) {
          const body = await readJson(request);
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new RequestError(400, 'Invalid trade request.');
          }
          if (store.accountForSession(token) !== accountId) {
            throw new RequestError(401, 'A valid session is required.');
          }
          if (request.url === '/trade/request' && 'targetId' in body && typeof body.targetId === 'string' &&
              Object.keys(body).every(key => key === 'targetId')) {
            respond(response, 200, trades.request(accountId, token, body.targetId));
            return;
          }
          if (request.url === '/trade/offer' && 'revision' in body && 'items' in body &&
              typeof body.revision === 'number' && isOffer(body.items) &&
              Object.keys(body).every(key => key === 'revision' || key === 'items')) {
            respond(response, 200, trades.offer(accountId, token, body.revision, body.items));
            return;
          }
          if (request.url === '/trade/confirm' && 'version' in body && typeof body.version === 'number' &&
              Object.keys(body).every(key => key === 'version')) {
            respond(response, 200, trades.confirm(accountId, token, body.version));
            return;
          }
          throw new RequestError(400, 'Invalid trade request.');
        }
      }
      if (request.url === '/world' || request.url === '/world/join' ||
          request.url === '/world/input' || request.url === '/world/leave') {
        const token = sessionToken(request);
        const accountId = token && store.accountForSession(token);
        if (!token || !accountId) throw new RequestError(401, 'A valid session is required.');
        if (request.url === '/world/join' && request.method === 'POST') {
          respond(response, 200, world.join(accountId, token));
          return;
        }
        if (request.url === '/world' && request.method === 'GET') {
          respond(response, 200, world.snapshot(accountId, token));
          return;
        }
        if (request.url === '/world/input' && request.method === 'POST') {
          const body = await readJson(request);
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              !('x' in body) || !('y' in body) || Object.keys(body).some(key => key !== 'x' && key !== 'y') ||
              typeof body.x !== 'number' || typeof body.y !== 'number' ||
              ![-1, 0, 1].includes(body.x) || ![-1, 0, 1].includes(body.y)) {
            throw new RequestError(400, 'Expected movement directions x and y between -1 and 1.');
          }
          if (store.accountForSession(token) !== accountId) {
            throw new RequestError(401, 'A valid session is required.');
          }
          world.setInput(accountId, token, body.x, body.y);
          respond(response, 200, { accepted: true });
          return;
        }
        if (request.url === '/world/leave' && request.method === 'POST') {
          world.leave(accountId, token);
          respond(response, 200, { left: true });
          return;
        }
      }
      throw new RequestError(404, 'Not found.');
    })().catch(error => {
      if (error instanceof RequestError) {
        if (error.status === 413 || error.status === 415) response.setHeader('Connection', 'close');
        respond(response, error.status, { error: error.message });
      } else if (error instanceof InviteRequiredError) {
        respond(response, 403, { error: error.message });
      } else if (error instanceof IdentityProviderUnavailableError) {
        logError(error.message);
        respond(response, 503, { error: error.message });
      } else if (error instanceof IdentityVerificationError) {
        respond(response, 401, { error: 'Google sign-in could not be verified.' });
      } else if (error instanceof WorldSessionError) {
        respond(response, 409, { error: error.message });
      } else if (error instanceof InventoryError) {
        respond(response, error.status, { error: error.message });
      } else if (error instanceof GatheringError) {
        respond(response, 409, { error: error.message });
      } else {
        logError('Account service failed while processing a request.');
        respond(response, 500, { error: 'Account service error.' });
      }
    });
  });
}
