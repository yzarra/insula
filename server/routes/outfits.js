// Loads and saves outfits for a player's save

// variables
const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");
const router = express.Router();

// Return a save only if it belongs to the logged-in user
function getOwnedSave(saveId, userId) {
  return db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
}

// Load the saved outfit for one category
router.get("/:saveId/:category", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const outfit = db
    .prepare("SELECT * FROM outfits WHERE save_id = ? AND category = ?")
    .get(save.id, req.params.category);

  res.json({ outfit: outfit || null });
});

// Create or update the outfit for one category
router.put("/:saveId/:category", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  // Require the stable outfit ID
  const { outfit_id } = req.body;
  if (typeof outfit_id !== "string") {
    return res.status(400).json({ error: "outfit_id is required." });
  }

  // Save the outfit for this category
  try {
    db.prepare(`
      INSERT INTO outfits (save_id, category, outfit_id)
      VALUES (?, ?, ?)
      ON CONFLICT(save_id, category) DO UPDATE SET
        outfit_id = excluded.outfit_id
    `).run(save.id, req.params.category, outfit_id);

    const outfit = db
      .prepare("SELECT * FROM outfits WHERE save_id = ? AND category = ?")
      .get(save.id, req.params.category);

    res.json({ outfit });
  } catch (err) {
    console.error("Save outfit error:", err);
    res.status(500).json({ error: "Couldn't save that outfit." });
  }
});

// Export this route for use in server.js
module.exports = router;