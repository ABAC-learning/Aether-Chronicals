import { AccountStore } from './accounts.ts';
import { openAccountDatabase } from './database.ts';

const hours = Number(process.argv[2]);
if (!Number.isSafeInteger(hours) || hours <= 0 ||
    !Number.isSafeInteger(Date.now() + hours * 60 * 60 * 1000)) {
  throw new Error('Provide a positive number of hours until the invite expires, e.g. npm run server:invite -- 24.');
}

const db = openAccountDatabase();
try {
  const store = new AccountStore(db, async () => {
    throw new Error('Identity verification is not available in the invite command.');
  });
  console.log(store.createInvite(Date.now() + hours * 60 * 60 * 1000));
} finally {
  db.close();
}
