// helper for loading episode date and choices
const EpisodeLoader = (() => {
  const choiceCache = new Map();

  // Load an episode's data from the server or authored beats
  async function load(episodeId) {
    const authoredBeats = window.EpisodeAuthoring?.getBeats(episodeId);
    let episode;
    if (authoredBeats) {
      episode = { episode: episodeId, beats: authoredBeats };
    } else {
      const response = await fetch(`data/episodes/${episodeId}.json`);
      if (!response.ok) throw new Error(`Couldn't load episode "${episodeId}".`);
      episode = await response.json();
    }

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