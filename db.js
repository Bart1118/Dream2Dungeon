import sqlite3 from 'sqlite3';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';

const DB_PATH = path.join(process.cwd(), 'data', 'dream2dungeon.sqlite');

export function ensureDataDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function openDb() {
  ensureDataDir();
  const db = new sqlite3.Database(DB_PATH);
  db.run('PRAGMA journal_mode = WAL');
  return db;
}

export async function initDb(db) {
  const run = promisify(db.run.bind(db));
  await run(`
    CREATE TABLE IF NOT EXISTS adventures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      input_text TEXT NOT NULL,
      image_path TEXT,
      cover_path TEXT,
      skeleton_json TEXT NOT NULL,
      pixel_cover_enabled INTEGER DEFAULT 0,
      share_id TEXT UNIQUE NOT NULL,
      room_code TEXT UNIQUE,
      created_at TEXT NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      adventure_id INTEGER NOT NULL,
      node_index INTEGER NOT NULL,
      choice TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(adventure_id, node_index, choice),
      FOREIGN KEY(adventure_id) REFERENCES adventures(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS room_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      adventure_id INTEGER NOT NULL,
      nickname TEXT NOT NULL,
      joined_at TEXT NOT NULL,
      UNIQUE(adventure_id, nickname),
      FOREIGN KEY(adventure_id) REFERENCES adventures(id)
    )
  `);

  // lightweight migration for existing DBs
  try {
    await run('ALTER TABLE adventures ADD COLUMN room_code TEXT');
  } catch {}
  try {
    await run('CREATE UNIQUE INDEX IF NOT EXISTS idx_adventures_room_code ON adventures(room_code)');
  } catch {}
}

export function toDb(db) {
  return {
    run(sql, params = []) {
      return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
          if (err) return reject(err);
          resolve({ lastID: this.lastID, changes: this.changes });
        });
      });
    },
    get: promisify(db.get.bind(db)),
    all: promisify(db.all.bind(db))
  };
}

