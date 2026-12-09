// Define the fields for the profiles table
const PROFILE_FIELDS = [
  "name", "age", "zodiac", "job", "hobby", "type_pref", "looking_for",
  "points_a", "points_c", "points_m", "points_z", "points_f", "points_r",
  "final_type"
];

// helper class for managing profiles in the database
class ProfileRepository {
  constructor(db) {
    this.db = db;
  }

  // find a profile by save ID
  findBySave(saveId) {
    return this.db.prepare("SELECT * FROM profiles WHERE save_id = ?").get(saveId) || null;
  }

  // save a profile for a save ID
  save(saveId, profile) {
    const fields = PROFILE_FIELDS.map(field => profile[field]);
    this.db.prepare(`
      INSERT INTO profiles
        (save_id, ${PROFILE_FIELDS.join(", ")})
      VALUES (${PROFILE_FIELDS.map(() => "?").join(", ")}, ?)
      ON CONFLICT(save_id) DO UPDATE SET
        ${PROFILE_FIELDS.map(field => `${field} = excluded.${field}`).join(",\n        ")}
    `).run(saveId, ...fields);

    // return the updated profile
    return this.findBySave(saveId);
  }
}

// Export a singleton instance of ProfileRepository for use in the server
module.exports = ProfileRepository;