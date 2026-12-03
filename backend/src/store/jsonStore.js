import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildSeedData } from './seedData.js';

export class JsonStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this._queue = Promise.resolve();
    this._ensureInitialized();
  }

  _ensureInitialized() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      const initial = buildSeedData();
      this._writeSync(initial);
    }
  }

  _readSync() {
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw);
  }

  _writeSync(data) {
    const dir = path.dirname(this.filePath);
    const tmpPath = path.join(dir, `.db.${process.pid}.${crypto.randomUUID()}.tmp`);
    const serialized = JSON.stringify(data, null, 2);
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  async read() {
    return this._queue.then(() => this._readSync());
  }

  async transact(mutator) {
    const run = this._queue.then(async () => {
      const db = this._readSync();
      const result = await mutator(db);
      this._writeSync(db);
      return result;
    });
    // Keep queue alive even if a transaction throws
    this._queue = run.catch(() => {});
    return run;
  }

  async reset() {
    return this.transact((db) => {
      const fresh = buildSeedData();
      Object.keys(db).forEach((k) => delete db[k]);
      Object.assign(db, fresh);
      return fresh;
    });
  }
}
