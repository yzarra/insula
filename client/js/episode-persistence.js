// helper for persisting episode state to the server
const EpisodePersistence = (() => {
  const previousOptionIds = {
    choice_01: { hug: "1", greeting: "2", chill: "3" },
    choice_02: { agree: "1", boys: "2", pool: "3", skeptical: "4" },
    choice_03: { greeting: "1", fist_bump: "2", agree: "3" },
    choice_04: { enough: "1", laugh: "2", use_it: "3" },
    choice_05: { handshake: "1", hug: "2", greeting: "3" }
  };

    // Load the active save for the current session
  async function loadActiveSave(session) {
    const saveId = localStorage.getItem("insula_active_save");
    if (!saveId) return null;
    const path = `/api/saves/${saveId}`;
    const response = await apiGet(path, session.token);
    const choices = response.save.state?.choices;
    const firstEpisode = choices?.s1e1;
    if (!firstEpisode) return response.save;

    const migrated = { ...firstEpisode };
    let changed = false;
    for (const [choiceId, optionId] of Object.entries(firstEpisode)) {
      const options = previousOptionIds[choiceId];
      if (options && Object.prototype.hasOwnProperty.call(options, optionId)) {
        migrated[choiceId] = options[optionId];
        changed = true;
      }
    }
    if (!changed) return response.save;
    const updated = await apiPatch(path, {
      state: { choices: { ...choices, s1e1: migrated } }
    }, session.token);
    return updated.save;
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
      // Record a choice made by the player, updating the episode state and compatibility delta
      recordChoice(episodeId, choiceId, option) {
        const choices = currentSave.state?.choices || {};
        return patch({
          state: {
            ...option.state,
            choices: {
              ...choices,
              [episodeId]: { ...choices[episodeId], [choiceId]: option.id }
            }
          },
          compatibilityDelta: option.compat
        });
      },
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