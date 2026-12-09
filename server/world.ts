import { createHash, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { resolveSmoothStep } from '../src/game/rules';
import { isStationOrBlockedTile, MAP_H, MAP_W, populateWorldObjects, WORLD_OBJECTS } from '../src/game/worldMap';
import { CharacterStore, type OnlineCharacter } from './characters.ts';

const WALK_SPEED = 5.6;
const MAX_STEP_MS = 100;
const INPUT_TIMEOUT_MS = 800;
const PLAYER_TIMEOUT_MS = 30_000;
const SAVE_INTERVAL_MS = 1_000;
const VIEW_RADIUS = 32;
const TRADE_RADIUS = 2.5;

export class WorldSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorldSessionError';
  }
}

interface Player {
  accountId: string;
  sessionHash: string;
  publicId: string;
  character: OnlineCharacter;
  revision: number;
  directionX: number;
  directionY: number;
  inputUntil: number;
  lastTick: number;
  lastSeen: number;
  lastSaved: number;
  dirty: boolean;
  movementRevision: number;
}

export interface WorldPlayerState {
  x: number;
  y: number;
  publicId: string;
  sessionHash: string;
  movementRevision: number;
}

export interface WorldSnapshot {
  self: string;
  players: Array<{ id: string; name: string; x: number; y: number }>;
}

function hashSession(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export class LocalWorld {
  private readonly players = new Map<string, Player>();

  constructor(
    private readonly characters: CharacterStore,
    private readonly now: () => number = () => performance.now(),
  ) {
    populateWorldObjects();
  }

  join(accountId: string, token: string): WorldSnapshot {
    this.tick();
    const time = this.now();
    const existing = this.players.get(accountId);
    if (existing) {
      if (existing.sessionHash !== hashSession(token)) {
        throw new WorldSessionError('This account is already in the world on another session.');
      }
      existing.lastSeen = time;
      return this.snapshot(accountId, token);
    }
    const { character, revision } = this.characters.getOrCreateVersioned(accountId);
    if (isStationOrBlockedTile(Math.round(character.x), Math.round(character.y))) {
      throw new Error('Stored character position is blocked.');
    }
    this.players.set(accountId, {
      accountId, sessionHash: hashSession(token), publicId: randomUUID(), character, revision,
      directionX: 0, directionY: 0, inputUntil: time, lastTick: time, lastSeen: time, lastSaved: time, dirty: false,
      movementRevision: 0,
    });
    return this.snapshot(accountId, token);
  }

  setInput(accountId: string, token: string, x: number, y: number): void {
    if (![-1, 0, 1].includes(x) || ![-1, 0, 1].includes(y)) {
      throw new Error('Invalid movement direction.');
    }
    this.tick();
    const player = this.requirePlayer(accountId, token);
    const time = this.now();
    player.directionX = x;
    player.directionY = y;
    player.inputUntil = time + INPUT_TIMEOUT_MS;
    player.lastSeen = time;
  }

  snapshot(accountId: string, token: string): WorldSnapshot {
    this.tick();
    const viewer = this.requirePlayer(accountId, token);
    viewer.lastSeen = this.now();
    const players = [...this.players.values()]
      .filter(player => Math.hypot(player.character.x - viewer.character.x, player.character.y - viewer.character.y) <= VIEW_RADIUS)
      .map(player => ({ id: player.publicId, ...player.character }));
    return { self: viewer.publicId, players };
  }

  requireNearbyBank(accountId: string, token: string): void {
    this.tick();
    const player = this.requirePlayer(accountId, token);
    player.lastSeen = this.now();
    const nearby = WORLD_OBJECTS.some(object =>
      object.type === 'station' && object.station === 'bank' &&
      Math.hypot(player.character.x - object.x, player.character.y - object.y) <= 1.75,
    );
    if (!nearby) throw new WorldSessionError('You must be near a bank to use it.');
  }

  playerState(accountId: string, token: string): WorldPlayerState {
    this.tick();
    const player = this.requirePlayer(accountId, token);
    player.lastSeen = this.now();
    return this.stateOf(player);
  }

  currentPlayerState(accountId: string): WorldPlayerState | null {
    const player = this.players.get(accountId);
    return player ? this.stateOf(player) : null;
  }

  private stateOf(player: Player): WorldPlayerState {
    return {
      x: player.character.x, y: player.character.y, publicId: player.publicId,
      sessionHash: player.sessionHash, movementRevision: player.movementRevision,
    };
  }

  nearbyTradePartner(accountId: string, token: string, publicId: string): {
    self: { accountId: string; publicId: string; sessionHash: string };
    other: { accountId: string; publicId: string; sessionHash: string };
  } {
    this.tick();
    const self = this.requirePlayer(accountId, token);
    const other = [...this.players.values()].find(player => player.publicId === publicId);
    if (!other || other === self ||
        Math.hypot(self.character.x - other.character.x, self.character.y - other.character.y) > TRADE_RADIUS) {
      throw new WorldSessionError('That player is not nearby.');
    }
    self.lastSeen = this.now();
    return {
      self: { accountId: self.accountId, publicId: self.publicId, sessionHash: self.sessionHash },
      other: { accountId: other.accountId, publicId: other.publicId, sessionHash: other.sessionHash },
    };
  }

  requireTradePair(accountId: string, token: string, publicId: string, otherId: string, otherPublicId: string): void {
    const pair = this.nearbyTradePartner(accountId, token, otherPublicId);
    if (pair.self.publicId !== publicId || pair.other.accountId !== otherId) {
      throw new WorldSessionError('The trade participants are no longer in the same world session.');
    }
  }

  leave(accountId: string, token: string): void {
    this.tick();
    const player = this.requirePlayer(accountId, token);
    this.save(player);
    this.players.delete(accountId);
  }

  leaveIfPresent(accountId: string, token: string): void {
    const player = this.players.get(accountId);
    if (player && player.sessionHash === hashSession(token)) this.leave(accountId, token);
  }

  tick(): void {
    const time = this.now();
    for (const player of this.players.values()) {
      if (time < player.lastTick) throw new Error('World clock moved backwards.');
      const start = Math.max(player.lastTick, time - MAX_STEP_MS);
      const movementMs = Math.max(0, Math.min(time, player.inputUntil) - start);
      player.lastTick = time;
      if (movementMs > 0) {
        const step = resolveSmoothStep(
          player.character.x, player.character.y, player.directionX, player.directionY,
          movementMs / 1000, WALK_SPEED, isStationOrBlockedTile, MAP_W, MAP_H,
        );
        if (step.moved) {
          if (!Number.isSafeInteger(player.movementRevision + 1)) throw new Error('Movement revision exhausted.');
          player.movementRevision++;
          player.character.x = step.x;
          player.character.y = step.y;
          player.dirty = true;
        }
      }
      if (time - player.lastSaved >= SAVE_INTERVAL_MS) this.save(player);
      if (time - player.lastSeen >= PLAYER_TIMEOUT_MS) {
        this.save(player);
        this.players.delete(player.accountId);
      }
    }
  }

  close(): void {
    this.tick();
    for (const player of this.players.values()) this.save(player);
    this.players.clear();
  }

  private requirePlayer(accountId: string, token: string): Player {
    const player = this.players.get(accountId);
    if (!player || player.sessionHash !== hashSession(token)) {
      throw new WorldSessionError('Join the world with this session first.');
    }
    return player;
  }

  private save(player: Player): void {
    if (player.dirty) {
      player.revision = this.characters.savePosition(
        player.accountId, player.revision, player.character.x, player.character.y,
      );
      player.dirty = false;
    }
    player.lastSaved = this.now();
  }
}
