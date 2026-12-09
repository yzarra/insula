// Loads and saves outfits for a player's save

// variables
const express = require("express");
const repositories = require("../repositories");
const requireAuth = require("./require-auth");
const router = express.Router();

// Load the saved outfit for one category
router.get("/:saveId/:category", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });
  const outfit = repositories.outfits.findBySaveAndCategory(save.id, req.params.category);
  res.json({ outfit: outfit || null });
});

// Create or update the outfit for one category
router.put("/:saveId/:category", requireAuth, (req, res) => {
  const save = repositories.saves.findOwnedByUser(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  // Require the stable outfit ID
  const { outfit_id } = req.body;
  if (typeof outfit_id !== "string") {
    return res.status(400).json({ error: "outfit_id is required." });
  }

  // Save the outfit for this category
  try {
    const outfit = repositories.outfits.save(save.id, req.params.category, outfit_id);
    res.json({ outfit });
  } catch (err) {
    console.error("Save outfit error:", err);
    res.status(500).json({ error: "Couldn't save that outfit." });
  }
});

// Export this route for use in server.js
module.exports = router;