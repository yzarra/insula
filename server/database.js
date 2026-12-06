// Creates the SQLite database and tables

// variables
const Database = require("better-sqlite3");
const path = require("path");

const dbPath = path.join(__dirname, "..", "database.sqlite");
const db = new Database(dbPath);

// Turn on foreign key checks
db.pragma("foreign_keys = ON");

// Create the users table
 db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// -- SAVES --
// Create the saves table
 db.exec(`
  CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    season INTEGER DEFAULT 1,
    current_episode TEXT DEFAULT 's1e1',
    current_beat INTEGER DEFAULT 0,
    current_beat_id TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    last_played TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// -- CHARACTERS --
// Create the character table
 db.exec(`
  CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    save_id INTEGER NOT NULL UNIQUE,
    appearance TEXT,
    FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE
  );
`);

// -- OUTFITS --
// Create the outfits table
 db.exec(`
  CREATE TABLE IF NOT EXISTS outfits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    save_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    outfit_id TEXT,
    FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE,
    UNIQUE(save_id, category)
  );
`);

// -- PROFILES --
// Create the profile table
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

// Add new columns to existing databases
const saveColumns = db.prepare("PRAGMA table_info(saves)").all();
if (!saveColumns.some(col => col.name === "state")) {
  db.exec("ALTER TABLE saves ADD COLUMN state TEXT DEFAULT '{}'");
}
if (!saveColumns.some(col => col.name === "current_beat_id")) {
  db.exec("ALTER TABLE saves ADD COLUMN current_beat_id TEXT");
}

const characterColumns = db.prepare("PRAGMA table_info(characters)").all();
if (!characterColumns.some(col => col.name === "appearance")) {
  db.exec("ALTER TABLE characters ADD COLUMN appearance TEXT");
}

const outfitColumns = db.prepare("PRAGMA table_info(outfits)").all();
if (!outfitColumns.some(col => col.name === "outfit_id")) {
  db.exec("ALTER TABLE outfits ADD COLUMN outfit_id TEXT");
}

// Export the database connection
module.exports = db;
