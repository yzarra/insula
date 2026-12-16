// Loads and updates the player's story save files

// variables
const express = require("express");
const repositories = require("../repositories");
const requireAuth = require("./require-auth");

const router = express.Router();

// List all saves belonging to the logged-in user
router.get("/", requireAuth, (req, res) => {
  try {
    res.json({ saves: repositories.saves.listByUser(req.user.id) });
  } catch (err) {
    console.error("List saves error:", err);
    res.status(500).json({ error: "Couldn't load your saves." });
  }
});

// Create a new save for the logged-in user
router.post("/", requireAuth, (req, res) => {
  // Validate the input for creating a new save
  const { season, name } = req.body;
  if (name != null && typeof name !== "string") {
    return res.status(400).json({ error: "Save name must be text." });
  }
  if (typeof name === "string" && name.trim().length > 40) {
    return res.status(400).json({ error: "Save names must be 40 characters or fewer." });
  }
  try {
    const save = repositories.saves.create(req.user.id, season, name);
    res.status(201).json({ save });
  } catch (err) {
    console.error("Create save error:", err);
    res.status(500).json({ error: "Couldn't create a new save." });
  }
});

// Load one save if it belongs to the logged-in user
router.get("/:id", requireAuth, (req, res) => {
  try {
    const save = repositories.saves.findAndTouchOwnedByUser(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    res.json({ save });
  } catch (err) {
    console.error("Get save error:", err);
    res.status(500).json({ error: "Couldn't load that save." });
  }
});

// Update story position or saved story state
router.patch("/:id", requireAuth, (req, res) => {
  try {
    const save = repositories.saves.findOwnedByUser(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    const updated = repositories.saves.update(save, {
      ...req.body,
      hasBeatId: Object.prototype.hasOwnProperty.call(req.body, "current_beat_id")
    });
    res.json({ save: updated });
  } catch (err) {
    console.error("Update save error:", err);
    res.status(500).json({ error: "Couldn't update your save." });
  }
});

// Delete one save if it belongs to the logged-in user
router.delete("/:id", requireAuth, (req, res) => {
  try {
    const save = repositories.saves.findOwnedByUser(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    repositories.saves.delete(save.id);
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete save error:", err);
    res.status(500).json({ error: "Couldn't delete that save." });
  }
});

// Export these routes for use in server.js
module.exports = router;