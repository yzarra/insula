// Loads and saves the main character for a player's save

// variables
const express = require("express");
const repositories = require("../repositories");
const requireAuth = require("./require-auth");
const router = express.Router();

// Load the character for a save
router.get("/:saveId", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." }); 
  res.json({ character: repositories.characters.findBySave(save.id) });
});

// Create or update the character for a save
router.put("/:saveId", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  // Require an appearance object, then insert or update the saved JSON
  if (!req.body.appearance || typeof req.body.appearance !== "object" || Array.isArray(req.body.appearance)) {
    return res.status(400).json({ error: "appearance is required." });
  }
  try {
    const character = repositories.characters.saveAppearance(save.id, req.body.appearance);
    return res.json({ character: withAppearance(character) });
  } catch (err) { // Catch and log if error and return a 500 response
    console.error("Save character appearance error:", err);
    return res.status(500).json({ error: "Couldn't save your character." });
  }
});

// Export this route for use in server.js
module.exports = router;