// helper for managing episode state and profile data
const EpisodeState = (() => {
  // Create an EpisodeState instance 
  function create(persistence) {
    let profile;
    let profileLoaded = false;

    // Expose the public API of the EpisodeState instance
    return {
      get data() {
        return persistence.getSave().state || {}; // Return the current state from the save, or an empty object if no state is present
      },
      merge: (partial) => persistence.mergeState(partial), // Merge partial state into the current state
      addCompatibility: (delta) => persistence.addCompatibility(delta), // Add compatibility data   
      recordChoice: (episodeId, choiceId, option) => persistence.recordChoice(episodeId, choiceId, option),
      // Load the profile data if it hasn't been loaded yet, and return it
      async getProfile() {
        if (!profileLoaded) {
          try {
            profile = await persistence.loadProfile();
          } catch (error) {
            console.error("Couldn't load profile:", error);
            profile = null;
          }
          profileLoaded = true;
        }
        return profile;
      }
    };
  }

  // Expose the public API of the EpisodeState module
  return { create };
})();