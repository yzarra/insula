// helper for loading episode date and choices
const EpisodeLoader = (() => {
  const choiceCache = new Map();
  const branchCache = new Map();

  // Load and validate an authored episode
  async function load(episodeId) {
    const authoredBeats = window.EpisodeAuthoring?.getBeats(episodeId);
    if (!authoredBeats) throw new Error(`Episode "${episodeId}" is not registered.`);
    const episode = { episode: episodeId, beats: authoredBeats };

    return EpisodeValidator.validate(episode, {
      episodeId,
      loadChoice: choiceId => loadChoice(episodeId, choiceId),
      loadBranch: branchId => loadBranch(episodeId, branchId)
    });
  }

  // Load a choice's data from the server
  async function loadChoice(episodeId, choiceId) {
    const key = `${episodeId}/${choiceId}`;
    if (!choiceCache.has(key)) {
      choiceCache.set(key, (async () => {
        const response = await fetch(`data/episodes/${episodeId}/choices/${choiceId}.json`);
        if (!response.ok) throw new Error(`Couldn't load choice "${choiceId}".`);
        return response.json();
      })());
    }
    return choiceCache.get(key);
  }

  // Load a type-branch definition from the episode's branches folder
  async function loadBranch(episodeId, branchId) {
    const key = `${episodeId}/${branchId}`;
    if (!branchCache.has(key)) {
      branchCache.set(key, (async () => {
        const response = await fetch(`data/episodes/${episodeId}/branches/${branchId}.json`);
        if (!response.ok) throw new Error(`Couldn't load type branch "${branchId}".`);
        return response.json();
      })());
    }
    return branchCache.get(key);
  }

  // Expose the public API of the EpisodeLoader module
  return { load, loadChoice, loadBranch };
})();