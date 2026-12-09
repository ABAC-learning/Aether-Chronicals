import { performance } from 'node:perf_hooks';
import { WORLD_OBJECTS } from '../src/game/worldMap';
import { AccountStore } from './accounts.ts';
import { GatheringError, GatheringStore, isGatherNode } from './gathering.ts';
import { InventoryError } from './inventory.ts';
import { LocalWorld, type WorldPlayerState } from './world.ts';

const START_RADIUS = 1.75;
const VIEW_RADIUS = 32;

type Reward = ReturnType<GatheringStore['completeCycle']>;
interface Task {
  nodeId: string;
  publicId: string;
  sessionHash: string;
  movementRevision: number;
  toolTier: number;
  readyAt: number;
  completedCycles: number;
  status: 'gathering' | 'stopped';
  reason?: string;
  lastReward?: Reward;
}

export class GatheringService {
  private readonly tasks = new Map<string, Task>();

  constructor(
    private readonly accounts: AccountStore,
    private readonly world: LocalWorld,
    private readonly store: GatheringStore,
    private readonly now: () => number = () => performance.now(),
  ) {}

  start(accountId: string, token: string, nodeId: string) {
    const player = this.world.playerState(accountId, token);
    const node = WORLD_OBJECTS.find(object => object.id === nodeId);
    if (!node || !isGatherNode(node)) throw new GatheringError('Unknown gathering node.');
    if (Math.hypot(player.x - node.x, player.y - node.y) > START_RADIUS) {
      throw new GatheringError('You must be near the resource to gather it.');
    }
    const { durationMs, toolTier } = this.store.prepareCycle(accountId, nodeId);
    const task: Task = {
      nodeId, publicId: player.publicId, sessionHash: player.sessionHash,
      movementRevision: player.movementRevision, toolTier, readyAt: this.now() + durationMs,
      completedCycles: 0, status: 'gathering',
    };
    this.tasks.set(accountId, task);
    return this.view(task);
  }

  status(accountId: string, token: string) {
    this.tick();
    const player = this.world.playerState(accountId, token);
    const task = this.tasks.get(accountId);
    return task && this.sameSession(task, player) ? this.view(task) : null;
  }

  stop(accountId: string, token: string): void {
    const player = this.world.playerState(accountId, token);
    const task = this.tasks.get(accountId);
    if (task && this.sameSession(task, player)) this.tasks.delete(accountId);
  }

  resources(accountId: string, token: string) {
    const player = this.world.playerState(accountId, token);
    return WORLD_OBJECTS.filter(node => isGatherNode(node) &&
      Math.hypot(player.x - node.x, player.y - node.y) <= VIEW_RADIUS)
      .map(node => ({ id: node.id, ...this.store.resourceStatus(node.id) }));
  }

  skills(accountId: string) {
    return this.store.getSkills(accountId);
  }

  tick(): void {
    this.world.tick();
    const time = this.now();
    for (const [accountId, task] of this.tasks) {
      const player = this.world.currentPlayerState(accountId);
      if (!player || !this.sameSession(task, player) ||
          this.accounts.accountForSessionHash(task.sessionHash) !== accountId) {
        this.tasks.delete(accountId);
        continue;
      }
      if (task.status !== 'gathering') continue;
      if (player.movementRevision !== task.movementRevision) {
        task.status = 'stopped';
        task.reason = 'Gathering stopped because you moved.';
        continue;
      }
      if (time < task.readyAt) continue;
      try {
        const current = this.store.prepareCycle(accountId, task.nodeId);
        if (current.toolTier !== task.toolTier) throw new GatheringError('Gathering stopped because your tool changed.');
        task.lastReward = this.store.completeCycle(accountId, task.nodeId);
        task.completedCycles++;
        if (task.lastReward.remaining === 0) {
          task.status = 'stopped';
          task.reason = 'The resource node is depleted.';
        } else {
          const next = this.store.prepareCycle(accountId, task.nodeId);
          task.toolTier = next.toolTier;
          task.readyAt = time + next.durationMs;
        }
      } catch (error) {
        if (!(error instanceof GatheringError) && !(error instanceof InventoryError)) throw error;
        task.status = 'stopped';
        task.reason = error.message;
      }
    }
  }

  private sameSession(task: Task, player: WorldPlayerState): boolean {
    return task.publicId === player.publicId && task.sessionHash === player.sessionHash;
  }

  private view(task: Task) {
    return {
      nodeId: task.nodeId, status: task.status, completedCycles: task.completedCycles,
      remainingMs: task.status === 'gathering' ? Math.max(0, task.readyAt - this.now()) : 0,
      ...(task.reason ? { reason: task.reason } : {}),
      ...(task.lastReward ? { lastReward: task.lastReward } : {}),
    };
  }
}
