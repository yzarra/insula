// Loads and updates the player's story save files

// variables
const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");

const router = express.Router();

// Convert the stored state JSON string into an object
function withParsedState(save) {
  if (!save) return save;
  return { ...save, state: JSON.parse(save.state || "{}") };
}

// List all saves belonging to the logged-in user
router.get("/", requireAuth, (req, res) => {
  try {
    const saves = db
      .prepare("SELECT * FROM saves WHERE user_id = ? ORDER BY last_played DESC")
      .all(req.user.id);
    res.json({ saves: saves.map(withParsedState) });
  } catch (err) {
    console.error("List saves error:", err);
    res.status(500).json({ error: "Couldn't load your saves." });
  }
});

// Create a new save for the logged-in user
router.post("/", requireAuth, (req, res) => {
  const { season } = req.body;
  try {
    const result = db
      .prepare("INSERT INTO saves (user_id, season, current_episode, current_beat, current_beat_id) VALUES (?, ?, ?, ?, ?)")
      .run(req.user.id, season || 1, "s1e1", null, "1");
    const save = db.prepare("SELECT * FROM saves WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).json({ save: withParsedState(save) });
  } catch (err) {
    console.error("Create save error:", err);
    res.status(500).json({ error: "Couldn't create a new save." });
  }
});

// Load one save if it belongs to the logged-in user
router.get("/:id", requireAuth, (req, res) => {
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    db.prepare("UPDATE saves SET last_played = datetime('now') WHERE id = ?").run(save.id);
    res.json({ save: withParsedState(save) });
  } catch (err) {
    console.error("Get save error:", err);
    res.status(500).json({ error: "Couldn't load that save." });
  }
});

// Update story position or saved story state
router.patch("/:id", requireAuth, (req, res) => {
  const { current_episode, current_beat_id, state, compatibilityDelta } = req.body;
  const hasBeatId = Object.prototype.hasOwnProperty.call(req.body, "current_beat_id");
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });

    let stateObj = JSON.parse(save.state || "{}");

    if (state && typeof state === "object") {
      stateObj = { ...stateObj, ...state };
    }

    // Add compatibility changes to the existing totals
    if (compatibilityDelta && typeof compatibilityDelta === "object") {
      const compat = { ...(stateObj.compatibility || {}) };
      Object.keys(compatibilityDelta).forEach(name => {
        compat[name] = (compat[name] || 0) + compatibilityDelta[name];
      });
      stateObj.compatibility = compat;
    }

    db.prepare(
      `UPDATE saves SET
         current_episode = COALESCE(?, current_episode),
         current_beat_id = CASE WHEN ? THEN ? ELSE current_beat_id END,
         current_beat = CASE WHEN ? THEN NULL ELSE current_beat END,
         state = ?,
         last_played = datetime('now')
       WHERE id = ?`
    ).run(current_episode ?? null, hasBeatId ? 1 : 0, current_beat_id ?? null, hasBeatId ? 1 : 0, JSON.stringify(stateObj), save.id);

    const updated = db.prepare("SELECT * FROM saves WHERE id = ?").get(save.id);
    res.json({ save: withParsedState(updated) });
  } catch (err) {
    console.error("Update save error:", err);
    res.status(500).json({ error: "Couldn't update your save." });
  }
});

// Delete one save if it belongs to the logged-in user
router.delete("/:id", requireAuth, (req, res) => {
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    db.prepare("DELETE FROM saves WHERE id = ?").run(save.id);
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete save error:", err);
    res.status(500).json({ error: "Couldn't delete that save." });
  }
});

// Export these routes for use in server.js
module.exports = router;