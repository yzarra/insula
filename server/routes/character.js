// Loads and saves the main character for a player's save

// variables
const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");
const router = express.Router();

// Convert the stored JSON appearance string into an object for the browser
function withAppearance(character) {
  if (!character) return null;
  return { ...character, appearance: character.appearance ? JSON.parse(character.appearance) : null };
}

// Return a save only if it belongs to the logged-in user
function getOwnedSave(saveId, userId) {
  return db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
}

// Load the character for a save
router.get("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." }); 
  const character = db.prepare("SELECT * FROM characters WHERE save_id = ?").get(save.id);
  res.json({ character: withAppearance(character) });
});

// Create or update the character for a save
router.put("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  // Require an appearance object, then insert or update the saved JSON
  if (!req.body.appearance || typeof req.body.appearance !== "object" || Array.isArray(req.body.appearance)) {
    return res.status(400).json({ error: "appearance is required." });
  }
  // Save the appearance as a JSON string in the database
  try {
    db.prepare(`
      INSERT INTO characters (save_id, appearance)
      VALUES (?, ?)
      ON CONFLICT(save_id) DO UPDATE SET appearance = excluded.appearance
    `).run(save.id, JSON.stringify(req.body.appearance));
    const character = db.prepare("SELECT * FROM characters WHERE save_id = ?").get(save.id);
    return res.json({ character: withAppearance(character) });
  } catch (err) { // Catch and log if error and return a 500 response
    console.error("Save character appearance error:", err);
    return res.status(500).json({ error: "Couldn't save your character." });
  }
});

// Export this route for use in server.js
module.exports = router;