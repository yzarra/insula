// helper for persisting episode state to the server
const EpisodePersistence = (() => {
    // Load the active save for the current session
  async function loadActiveSave(session) {
    const saveId = localStorage.getItem("insula_active_save");
    if (!saveId) return null;
    const response = await apiGet(`/api/saves/${saveId}`, session.token);
    return response.save;
  }

  // Create an EpisodePersistence instance
  function create(save, session) {
    let currentSave = save;

    // Update the current save with a PATCH request
    async function patch(payload) {
      const response = await apiPatch(`/api/saves/${currentSave.id}`, payload, session.token);
      currentSave = response.save;
      return currentSave;
    }

    // make GET requests with the session token
    function apiGetFor(path) {
      return apiGet(path, session.token);
    }
    // make PUT requests with the session token
    function apiPutFor(path, payload) {
      return apiPut(path, payload, session.token);
    }

    // return the public API of the EpisodePersistence instance
    return {
      getSave: () => currentSave,
      saveBeatPosition: (beatId) => patch({ current_beat_id: beatId }),
      mergeState: (partial) => patch({ state: partial }),
      addCompatibility: (delta) => patch({ compatibilityDelta: delta }),
      loadCharacter: async () => (await apiGetFor(`/api/characters/${currentSave.id}`)).character,
      saveCharacter: (appearance) => apiPutFor(`/api/characters/${currentSave.id}`, { appearance }),
      loadOutfit: async (category) => (await apiGetFor(`/api/outfits/${currentSave.id}/${category}`)).outfit,
      saveOutfit: (category, outfitId) => apiPutFor(`/api/outfits/${currentSave.id}/${category}`, { outfit_id: outfitId }),
      loadProfile: async () => (await apiGetFor(`/api/profile/${currentSave.id}`)).profile,
      saveProfile: (profile) => apiPutFor(`/api/profile/${currentSave.id}`, profile)
    };
  }

  // return the public API of the EpisodePersistence module
  return { loadActiveSave, create };
})();