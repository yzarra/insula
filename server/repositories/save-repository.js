// helper for managing saves in the database
class SaveRepository {
    // constructor takes a database instance
    constructor(db) {
    this.db = db;
  }

  // helper to parse the state JSON for a save
  withParsedState(save) {
    if (!save) return save;
    return { ...save, state: JSON.parse(save.state || "{}") };
  }

  // List all saves belonging to a user
  listByUser(userId) {
    return this.db
      .prepare("SELECT * FROM saves WHERE user_id = ? ORDER BY last_played DESC")
      .all(userId)
      .map(save => this.withParsedState(save));
  }

  // Create a new save for a user with an optional season
  create(userId, season, name) {
    const saveSeason = season || 1;
    const saveName = typeof name === "string" && name.trim() ? name.trim() : "Save";
    const result = this.db
      .prepare("INSERT INTO saves (user_id, season, name, current_episode, current_beat_id) VALUES (?, ?, ?, ?, ?)")
      .run(userId, saveSeason, saveName, "s1e1", "1");
    const save = this.db.prepare("SELECT * FROM saves WHERE id = ?").get(result.lastInsertRowid);
    return this.withParsedState(save);
  }

  // Find a save by ID if it belongs to a user
  findOwnedByUser(saveId, userId) {
    return this.db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
  }

  // Update the last_played timestamp for a save
  touchLastPlayed(saveId) {
    this.db.prepare("UPDATE saves SET last_played = datetime('now') WHERE id = ?").run(saveId);
  }

  // Find a save by ID if it belongs to a user, and update its last_played timestamp
  findAndTouchOwnedByUser(saveId, userId) {
    const save = this.findOwnedByUser(saveId, userId);
    if (!save) return save;
    this.touchLastPlayed(save.id);
    return this.withParsedState(save);
  }

  // Update a save's current episode, beat ID, state, and compatibility delta
  update(save, { current_episode, current_beat_id, state, compatibilityDelta, hasBeatId }) {
    let stateObj = JSON.parse(save.state || "{}");

    // Merge the provided state object into the existing state, if it's valid
    if (state && typeof state === "object") {
      stateObj = { ...stateObj, ...state };
    }

    // 
    if (compatibilityDelta && typeof compatibilityDelta === "object") {
      const compat = { ...(stateObj.compatibility || {}) };
      Object.keys(compatibilityDelta).forEach(name => {
        compat[name] = (compat[name] || 0) + compatibilityDelta[name];
      });
      stateObj.compatibility = compat;
    }

    // Update the save in the database with the new values
    this.db.prepare(
      `UPDATE saves SET
         current_episode = COALESCE(?, current_episode),
         current_beat_id = CASE WHEN ? THEN ? ELSE current_beat_id END,
         state = ?,
         last_played = datetime('now')
       WHERE id = ?`
    ).run(current_episode ?? null, hasBeatId ? 1 : 0, current_beat_id ?? null, JSON.stringify(stateObj), save.id);

    // Return the updated save with parsed state
    return this.withParsedState(this.db.prepare("SELECT * FROM saves WHERE id = ?").get(save.id));
  }

  // Delete a save by ID
  delete(saveId) {
    this.db.prepare("DELETE FROM saves WHERE id = ?").run(saveId);
  }
}

// Export the SaveRepository class for use in other modules
module.exports = SaveRepository;