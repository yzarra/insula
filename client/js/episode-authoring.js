// Module for 
const EpisodeAuthoring = (() => {
  const authoredEpisodes = new Map();

  // Create a beat object
  function makeBeat(type, id, fields) {
    return { ...fields, id: String(id), type };
  }

  // Create a dialogue beat 
  function dialogue(id, lines, options = {}) {
    return makeBeat("dialogue", id, { ...options, lines });
  }

  // Create a narrator beat
  function narrator(id, lines, options = {}) {
    return makeBeat("narrator", id, { ...options, lines });
  }

  // Create a speaker beat
  function speaker(id, lines, options = {}) {
    return makeBeat("speaker", id, { ...options, lines });
  }

  // Create a scene beat
  function scene(id, options = {}) {
    if (arguments.length === 1) return makeBeat("scene-file", id, {});
    return makeBeat("scene", id, options);
  }

  // Create an intro beat
  function intro(id, introId) {
    return makeBeat("intro-file", id, { introId });
  }

  // Create a generic beat with a given type
  function beat(id, type, fields = {}) {
    return makeBeat(type, id, fields);
  }

  // Create a choice beat
  function choose(id, choiceId, options = {}) {
    return makeBeat("choice", id, { ...options, choiceId });
  }

  // Create a type-branch beat
  function branch(id, branchId, options = {}) {
    return makeBeat("type-branch", id, { ...options, branchId });
  }

  // Register an episode's authored beats, ensuring they have unique IDs
  function register(episodeId, beats, { resumeAliases = {} } = {}) {
    if (!Array.isArray(beats)) throw new TypeError("Authored beats must be an array.");
    const ids = beats.map(beat => beat.id);
    if (beats.some(item => !item.id || !item.type) || new Set(ids).size !== ids.length) {
      throw new Error(`Episode "${episodeId}" has missing or duplicate beat IDs.`);
    }
    authoredEpisodes.set(episodeId, { beats: beats.slice(), resumeAliases: { ...resumeAliases } });
  }

  // Get the authored beats for a given episode ID, or null if none exist
  function getBeats(episodeId) {
    return authoredEpisodes.get(episodeId)?.beats || null;
  }

  // Get the resume aliases for a given episode ID, or an empty object if none exist
  function getResumeAliases(episodeId) {
    return authoredEpisodes.get(episodeId)?.resumeAliases || {};
  }

  // Expose the public API of the EpisodeAuthoring module
  return { dialogue, narrator, speaker, scene, intro, choose, branch, beat, register, getBeats, getResumeAliases };
})();

// Expose the EpisodeAuthoring module and its functions to the global scope for use in authored episodes
Object.assign(globalThis, {
  EpisodeAuthoring,
  beat: EpisodeAuthoring.beat,
  dialogue: EpisodeAuthoring.dialogue,
  narrator: EpisodeAuthoring.narrator,
  speaker: EpisodeAuthoring.speaker,
  scene: EpisodeAuthoring.scene,
  intro: EpisodeAuthoring.intro,
  choose: EpisodeAuthoring.choose,
  branch: EpisodeAuthoring.branch
});