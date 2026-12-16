CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT COLLATE NOCASE UNIQUE NOT NULL,
  email TEXT COLLATE NOCASE UNIQUE NOT NULL,
  client_salt TEXT NOT NULL,
  server_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  season INTEGER DEFAULT 1,
  current_episode TEXT DEFAULT 's1e1',
  current_beat_id TEXT,
  state TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now')),
  last_played TEXT DEFAULT (datetime('now')),
  name TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  save_id INTEGER NOT NULL UNIQUE,
  appearance TEXT,
  FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS outfits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  save_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  outfit_id TEXT,
  FOREIGN KEY (save_id) REFERENCES saves(id) ON DELETE CASCADE,
  UNIQUE(save_id, category)
);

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