// Loads and saves the profile quiz results for a player's save

// variables
const express = require("express");
const repositories = require("../repositories");
const requireAuth = require("./require-auth");

const router = express.Router();

// Load the profile for a save
router.get("/:saveId", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const profile = repositories.profiles.findBySave(save.id);
  res.json({ profile });
});

// Create or update the profile for a save
router.put("/:saveId", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  try {
    const profile = repositories.profiles.save(save.id, req.body);
    res.json({ profile });
  } catch (err) {
    console.error("Save profile error:", err);
    res.status(500).json({ error: "Couldn't save your profile." });
  }
});

// Export this route for use in server.js
module.exports = router;