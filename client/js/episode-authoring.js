const EpisodeAuthoring = (() => {
  const authoredEpisodes = new Map();

  function makeBeat(type, id, fields) {
    return { ...fields, id: String(id), type };
  }

  function dialogue(id, lines, options = {}) {
    return makeBeat("dialogue", id, { ...options, lines });
  }

  function narrator(id, lines, options = {}) {
    return makeBeat("narrator", id, { ...options, lines });
  }

  function speaker(id, lines, options = {}) {
    return makeBeat("speaker", id, { ...options, lines });
  }

  function scene(id, options = {}) {
    return makeBeat("scene", id, options);
  }

  function beat(id, type, fields = {}) {
    return makeBeat(type, id, fields);
  }

  function choose(id, choiceId, options = {}) {
    return makeBeat("choice", id, { ...options, choiceId });
  }

  function register(episodeId, beats) {
    if (!Array.isArray(beats)) throw new TypeError("Authored beats must be an array.");
    const ids = beats.map(beat => beat.id);
    if (beats.some(item => !item.id || !item.type) || new Set(ids).size !== ids.length) {
      throw new Error(`Episode "${episodeId}" has missing or duplicate beat IDs.`);
    }
    authoredEpisodes.set(episodeId, beats.slice());
  }

  function getBeats(episodeId) {
    return authoredEpisodes.has(episodeId) ? authoredEpisodes.get(episodeId) : null;
  }

  return { dialogue, narrator, speaker, scene, choose, beat, register, getBeats };
})();

Object.assign(globalThis, {
  EpisodeAuthoring,
  beat: EpisodeAuthoring.beat,
  dialogue: EpisodeAuthoring.dialogue,
  narrator: EpisodeAuthoring.narrator,
  speaker: EpisodeAuthoring.speaker,
  scene: EpisodeAuthoring.scene,
  choose: EpisodeAuthoring.choose
});