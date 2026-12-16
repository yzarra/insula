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
    username TEXT COLLATE NOCASE UNIQUE NOT NULL,
    email TEXT COLLATE NOCASE UNIQUE NOT NULL,
    client_salt TEXT NOT NULL,
    server_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

const userColumns = db.prepare("PRAGMA table_info(users)").all();
if (!userColumns.some(column => column.name === "client_salt")) db.exec("ALTER TABLE users ADD COLUMN client_salt TEXT");
if (!userColumns.some(column => column.name === "server_hash")) db.exec("ALTER TABLE users ADD COLUMN server_hash TEXT");

// -- SAVES --
// Create the saves table
 db.exec(`
  CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    season INTEGER DEFAULT 1,
    current_episode TEXT DEFAULT 's1e1',
    current_beat_id TEXT,
    state TEXT DEFAULT '{}',
    created_at TEXT DEFAULT (datetime('now')),
    last_played TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Add the name column to the saves table if it doesn't exist
const saveColumns = db.prepare("PRAGMA table_info(saves)").all();
if (!saveColumns.some(column => column.name === "name")) {
  db.exec("ALTER TABLE saves ADD COLUMN name TEXT");
  const saves = db.prepare("SELECT id, user_id, season FROM saves ORDER BY user_id, season, id").all();
  const updateSaveName = db.prepare("UPDATE saves SET name = ? WHERE id = ?");
  const saveCounts = new Map();
  saves.forEach(save => {
    const key = `${save.user_id}:${save.season}`;
    const number = (saveCounts.get(key) || 0) + 1;
    saveCounts.set(key, number);
    updateSaveName.run(`Save ${number}`, save.id);
  });
}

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

// Export the database connection
module.exports = db;
