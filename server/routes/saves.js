// routes/saves.js
const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");

const router = express.Router();

// list saves 
router.get("/", requireAuth, (req, res) => {
  try {
    const saves = db
      .prepare("SELECT * FROM saves WHERE user_id = ? ORDER BY last_played DESC")
      .all(req.user.id);
    res.json({ saves });
  } catch (err) {
    console.error("List saves error:", err);
    res.status(500).json({ error: "Couldn't load your saves." });
  }
});

// create save
router.post("/", requireAuth, (req, res) => {
  const { season } = req.body;
  try {
    const result = db
      .prepare("INSERT INTO saves (user_id, season, current_episode, current_beat) VALUES (?, ?, ?, ?)")
      .run(req.user.id, season || 1, "s1e1", 0);
    const save = db.prepare("SELECT * FROM saves WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).json({ save });
  } catch (err) {
    console.error("Create save error:", err);
    res.status(500).json({ error: "Couldn't create a new save." });
  }
});

// select save
router.get("/:id", requireAuth, (req, res) => {
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });
    db.prepare("UPDATE saves SET last_played = datetime('now') WHERE id = ?").run(save.id);
    res.json({ save });
  } catch (err) {
    console.error("Get save error:", err);
    res.status(500).json({ error: "Couldn't load that save." });
  }
});

// update save
router.patch("/:id", requireAuth, (req, res) => {
  const { current_episode, current_beat } = req.body;
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!save) return res.status(404).json({ error: "Save not found." });

    db.prepare(
      `UPDATE saves SET
         current_episode = COALESCE(?, current_episode),
         current_beat = COALESCE(?, current_beat),
         last_played = datetime('now')
       WHERE id = ?`
    ).run(current_episode ?? null, current_beat ?? null, save.id);

    const updated = db.prepare("SELECT * FROM saves WHERE id = ?").get(save.id);
    res.json({ save: updated });
  } catch (err) {
    console.error("Update save error:", err);
    res.status(500).json({ error: "Couldn't update your save." });
  }
});

// delete save
router.delete("/:id", requireAuth, (req, res) => {
  try {
    const save = db
      .prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);

    if (!save) {
      return res.status(404).json({ error: "Save not found." });
    }

    db.prepare("DELETE FROM saves WHERE id = ?").run(save.id);
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete save error:", err);
    res.status(500).json({ error: "Couldn't delete that save." });
  }
});

module.exports = router;