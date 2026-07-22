const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");

const router = express.Router();

function getOwnedSave(saveId, userId) {
  return db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
}

router.get("/:saveId/:category", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const outfit = db
    .prepare("SELECT * FROM outfits WHERE save_id = ? AND category = ?")
    .get(save.id, req.params.category);

  res.json({ outfit: outfit || null });
});

router.put("/:saveId/:category", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const { outfit_idx } = req.body;
  if (outfit_idx === undefined) {
    return res.status(400).json({ error: "outfit_idx is required." });
  }

  try {
    db.prepare(`
      INSERT INTO outfits (save_id, category, outfit_idx)
      VALUES (?, ?, ?)
      ON CONFLICT(save_id, category) DO UPDATE SET outfit_idx = excluded.outfit_idx
    `).run(save.id, req.params.category, outfit_idx);

    const outfit = db
      .prepare("SELECT * FROM outfits WHERE save_id = ? AND category = ?")
      .get(save.id, req.params.category);

    res.json({ outfit });
  } catch (err) {
    console.error("Save outfit error:", err);
    res.status(500).json({ error: "Couldn't save that outfit." });
  }
});

module.exports = router;