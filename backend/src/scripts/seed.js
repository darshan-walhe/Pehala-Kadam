import 'dotenv/config';
import { CONFIG } from '../config/constants.js';
import { JsonStore } from '../store/jsonStore.js';

const dbPath = process.env.DB_PATH || './data/db.json';
const store = new JsonStore(dbPath);
await store.reset();
console.log(`Seeded Pehla Kadam demo database at ${store.filePath} (PORT=${CONFIG.PORT})`);
