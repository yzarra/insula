// helper class for managing outfits in the database
class OutfitRepository {
    // Initialize the repository with a database connection
    constructor(db) {
    this.db = db;
  }

  // find an outfit by save ID and category
  findBySaveAndCategory(saveId, category) {
    return this.db
      .prepare("SELECT * FROM outfits WHERE save_id = ? AND category = ?")
      .get(saveId, category) || null;
  }

  // save an outfit for a save and category
  save(saveId, category, outfitId) {
    this.db.prepare(`
      INSERT INTO outfits (save_id, category, outfit_id)
      VALUES (?, ?, ?)
      ON CONFLICT(save_id, category) DO UPDATE SET
        outfit_id = excluded.outfit_id
    `).run(saveId, category, outfitId);

    // Return the updated outfit
    return this.findBySaveAndCategory(saveId, category);
  }
}

// 
module.exports = OutfitRepository;