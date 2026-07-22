const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");

const router = express.Router();

function getOwnedSave(saveId, userId) {
  return db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
}

router.get("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const character = db.prepare("SELECT * FROM characters WHERE save_id = ?").get(save.id);
  res.json({ character: character || null });
});

router.put("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const {
    skin_idx, hair_style, hair_color, nose_idx,
    lip_shape, lip_color, eye_shape, eye_color,
    brow_style, tattoo_idx
  } = req.body;

  try {
    db.prepare(`
      INSERT INTO characters
        (save_id, skin_idx, hair_style, hair_color, nose_idx, lip_shape, lip_color, eye_shape, eye_color, brow_style, tattoo_idx)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(save_id) DO UPDATE SET
        skin_idx = excluded.skin_idx,
        hair_style = excluded.hair_style,
        hair_color = excluded.hair_color,
        nose_idx = excluded.nose_idx,
        lip_shape = excluded.lip_shape,
        lip_color = excluded.lip_color,
        eye_shape = excluded.eye_shape,
        eye_color = excluded.eye_color,
        brow_style = excluded.brow_style,
        tattoo_idx = excluded.tattoo_idx
    `).run(save.id, skin_idx, hair_style, hair_color, nose_idx, lip_shape, lip_color, eye_shape, eye_color, brow_style, tattoo_idx);

    const character = db.prepare("SELECT * FROM characters WHERE save_id = ?").get(save.id);
    res.json({ character });
  } catch (err) {
    console.error("Save character error:", err);
    res.status(500).json({ error: "Couldn't save your character." });
  }
});

module.exports = router;