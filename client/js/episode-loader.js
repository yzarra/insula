// helper for loading episode date and choices
const EpisodeLoader = (() => {
  // Load an episode's data from the server or authored beats
  async function load(episodeId) {
    const authoredBeats = window.EpisodeAuthoring?.getBeats(episodeId);
    if (authoredBeats) return { episode: episodeId, beats: authoredBeats };

    // Load the episode data from the server
    const response = await fetch(`data/episodes/${episodeId}.json`);
    if (!response.ok) throw new Error(`Couldn't load episode "${episodeId}".`);
    return response.json();
  }

  // Load a choice's data from the server
  async function loadChoice(episodeId, choiceId) {
    const response = await fetch(`data/episodes/${episodeId}/choices/${choiceId}.json`);
    if (!response.ok) throw new Error(`Couldn't load choice "${choiceId}".`);
    return response.json();
  }

  // Expose the public API of the EpisodeLoader module
  return { load, loadChoice };
})();