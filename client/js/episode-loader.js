// helper for loading episode date and choices
const EpisodeLoader = (() => {
  const choiceCache = new Map();

  // Load and validate an authored episode
  async function load(episodeId) {
    const authoredBeats = window.EpisodeAuthoring?.getBeats(episodeId);
    if (!authoredBeats) throw new Error(`Episode "${episodeId}" is not registered.`);
    const episode = { episode: episodeId, beats: authoredBeats };

    return EpisodeValidator.validate(episode, { episodeId, loadChoice: choiceId => loadChoice(episodeId, choiceId) });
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

  // Expose the public API of the EpisodeLoader module
  return { load, loadChoice };
})();