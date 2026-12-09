// helper for managing character data in the database
class CharacterRepository {
  constructor(db) {
    this.db = db;
  }

  // Return a character object with the appearance field parsed from JSON
  withAppearance(character) {
    if (!character) return null;
    return { ...character, appearance: character.appearance ? JSON.parse(character.appearance) : null };
  }

  // Find a character by the save ID, returning null if not found
  findBySave(saveId) {
    const character = this.db.prepare("SELECT * FROM characters WHERE save_id = ?").get(saveId);
    return this.withAppearance(character);
  }

  // Insert or update the character appearance for a save, returning the updated character object
  saveAppearance(saveId, appearance) {
    this.db.prepare(`
      INSERT INTO characters (save_id, appearance)
      VALUES (?, ?)
      ON CONFLICT(save_id) DO UPDATE SET appearance = excluded.appearance
    `).run(saveId, JSON.stringify(appearance));
    return this.findBySave(saveId);
  }
}

// Export a singleton instance of CharacterRepository for use in the server
module.exports = CharacterRepository;