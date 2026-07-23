// database.js
// Sets up the SQLite database and makes sure all tables exist.
// better-sqlite3 is synchronous — no callbacks, no promises, just
// db.prepare(sql).run(...) — much easier to read as a beginner.

const Database = require("better-sqlite3");
const path = require("path");

const dbPath = path.join(__dirname, "..", "database.sqlite");
const db = new Database(dbPath);

// Enforce foreign key constraints (off by default in sqlite)
db.pragma("foreign_keys = ON");

// ── USERS ──
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// ── SAVES ──
// One user can have multiple save files. Each save tracks story progress.
db.exec(`
  CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    season INTEGER DEFAULT 1,
    current_episode TEXT DEFAULT 's1e1',
    current_beat INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    last_played TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// ── CHARACTER ──
// Face/hair/skin — set once at character creation, not touched again.
db.exec(`
  CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    save_id INTEGER NOT NULL UNIQUE,
    skin_idx INTEGER DEFAULT 0,
    hair_style INTEGER DEFAULT 0,
    hair_color INTEGER DEFAULT 0,
    nose_idx INTEGER DEFAULT 0,
    lip_shape INTEGER DEFAULT 0,
    lip_color INTEGER DEFAULT 0,
    eye_shape INTEGER DEFAULT 0,
    eye_color INTEGER DEFAULT 0,
    brow_style INTEGER DEFAULT 0,
    tattoo_idx INTEGER DEFAULT 0,
    FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE
  );
`);

// ── OUTFITS ──
// One row per category per save, so swimwear/everyday/formal/sleepwear
// each remember their own last choice independently.
db.exec(`
  CREATE TABLE IF NOT EXISTS outfits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    save_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    outfit_idx INTEGER DEFAULT 0,
    FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE,
    UNIQUE(save_id, category)
  );
`);

// mc profile 
db.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    save_id INTEGER NOT NULL UNIQUE,
    name TEXT,
    age INTEGER,
    zodiac TEXT,
    job TEXT,
    hobby TEXT,
    type_pref TEXT,
    looking_for TEXT,
    points_a INTEGER DEFAULT 0,
    points_c INTEGER DEFAULT 0,
    points_m INTEGER DEFAULT 0,
    points_z INTEGER DEFAULT 0,
    points_f INTEGER DEFAULT 0,
    points_r INTEGER DEFAULT 0,
    final_type TEXT,
    FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE
  );
`);

const saveColumns = db.prepare("PRAGMA table_info(saves)").all();
if (!saveColumns.some(col => col.name === "state")) {
  db.exec("ALTER TABLE saves ADD COLUMN state TEXT DEFAULT '{}'");
}

module.exports = db;
