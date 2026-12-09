import { AccountStore, googleIdentityVerifier } from './accounts.ts';
import { createAccountApi } from './accountApi.ts';
import { openAccountDatabase } from './database.ts';
import { CharacterStore } from './characters.ts';
import { LocalWorld } from './world.ts';
import { InventoryStore } from './inventory.ts';
import { TradeService } from './trades.ts';
import { GatheringStore } from './gathering.ts';
import { GatheringService } from './gatheringService.ts';
import { CombatStore } from './combat.ts';
import { createInitialEnemies } from '../src/game/worldMap';

const clientId = process.env.GOOGLE_CLIENT_ID;
if (!clientId?.trim()) throw new Error('Set GOOGLE_CLIENT_ID before starting the local account service.');
const rawPort = process.env.AETHER_ACCOUNT_PORT || '8787';
if (!/^\d+$/.test(rawPort) || Number(rawPort) < 1 || Number(rawPort) > 65535) {
  throw new Error('AETHER_ACCOUNT_PORT must be a port number from 1 to 65535.');
}

const verifyIdentity = googleIdentityVerifier(clientId);
const db = openAccountDatabase();
const store = new AccountStore(db, verifyIdentity);
const characters = new CharacterStore(db);
const world = new LocalWorld(characters);
const inventory = new InventoryStore(db, characters);
const skills = new GatheringStore(db, characters, inventory);
const gathering = new GatheringService(store, world, skills);
const combat = new CombatStore(db, skills, inventory, createInitialEnemies().filter((enemy) => !enemy.typeId.startsWith('infected_')));
const server = createAccountApi(store, characters, world, inventory, new TradeService(store, inventory, world), gathering, combat);
let timer: ReturnType<typeof setInterval> | undefined;
server.listen(Number(rawPort), '127.0.0.1', () => {
  timer = setInterval(() => gathering.tick(), 50);
  console.log(`Local prototype listening on 127.0.0.1:${rawPort}. Browser and internet access are disabled.`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    if (timer) clearInterval(timer);
    server.close(() => {
      try {
        world.close();
      } catch {
        console.error('Failed to save the local world during shutdown.');
        process.exitCode = 1;
      } finally {
        db.close();
      }
    });
  });
}
