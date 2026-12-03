import { createApp } from '../src/app.js';

const { app } = createApp({
  dbPath: process.env.DB_PATH || '/tmp/db.json',
  startPriceLoop: false,
});

export default app;