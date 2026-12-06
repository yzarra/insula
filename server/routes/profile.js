// Loads and saves the profile quiz results for a player's save

// variables
const express = require("express");
const db = require("../database");
const requireAuth = require("./require-auth");

const router = express.Router();

// Return a save only if it belongs to the logged-in user
function getOwnedSave(saveId, userId) {
  return db.prepare("SELECT * FROM saves WHERE id = ? AND user_id = ?").get(saveId, userId);
}

// Load the profile for a save
router.get("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  const profile = db.prepare("SELECT * FROM profiles WHERE save_id = ?").get(save.id);
  res.json({ profile: profile || null });
});

// Create or update the profile for a save
router.put("/:saveId", requireAuth, (req, res) => {
  const save = getOwnedSave(req.params.saveId, req.user.id);
  if (!save) return res.status(404).json({ error: "Save not found." });

  // Copy profile fields from the request
  const {
    name, age, zodiac, job, hobby, type_pref, looking_for,
    points_a, points_c, points_m, points_z, points_f, points_r,
    final_type
  } = req.body;

  // Save the profile fields in the database, either creating a new row or updating an existing one
  try {
    db.prepare(`
      INSERT INTO profiles
        (save_id, name, age, zodiac, job, hobby, type_pref, looking_for,
         points_a, points_c, points_m, points_z, points_f, points_r, final_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(save_id) DO UPDATE SET
        name = excluded.name,
        age = excluded.age,
        zodiac = excluded.zodiac,
        job = excluded.job,
        hobby = excluded.hobby,
        type_pref = excluded.type_pref,
        looking_for = excluded.looking_for,
        points_a = excluded.points_a,
        points_c = excluded.points_c,
        points_m = excluded.points_m,
        points_z = excluded.points_z,
        points_f = excluded.points_f,
        points_r = excluded.points_r,
        final_type = excluded.final_type
    `).run(save.id, name, age, zodiac, job, hobby, type_pref, looking_for,
           points_a, points_c, points_m, points_z, points_f, points_r, final_type);

    const profile = db.prepare("SELECT * FROM profiles WHERE save_id = ?").get(save.id);
    res.json({ profile });
  } catch (err) {
    console.error("Save profile error:", err);
    res.status(500).json({ error: "Couldn't save your profile." });
  }
});

// Export this route for use in server.js
module.exports = router;