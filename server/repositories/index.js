// exports a set of repository instances for use in the server application.
const db = require("../database");
const SaveRepository = require("./save-repository");
const CharacterRepository = require("./character-repository");
const OutfitRepository = require("./outfit-repository");
const ProfileRepository = require("./profile-repository");

const saves = new SaveRepository(db);

module.exports = {
  saves,
  characters: new CharacterRepository(db),
  outfits: new OutfitRepository(db),
  profiles: new ProfileRepository(db)
};