// helper for navigating through an episode's beats
const EpisodeNavigation = (() => {
  // Create an episode navigation instance
  function create(beats, initialBeatId, persistence, onChange) {
    let currentBeatId = initialBeatId;

    // Move to a specific beat
    async function moveTo(beatId) {
      if (beatId !== null && !beats.some(beat => beat.id === beatId)) {
        throw new Error(`Unknown beat ID: "${beatId}"`);
      }
      // TEMPORARY: skip saving the score recap so new scenes added before it still play for existing saves. Remove when episode 1 is done.
      const beat = beats.find(item => item.id === beatId);
      if (beat?.type !== "score-recap") {
        await persistence.saveBeatPosition(beatId);
      }
      currentBeatId = beatId;
      onChange();
    }

    // Expose the public API of the EpisodeNavigation instance
    return {
      // Get the current beat ID
      get currentBeatId() {
        return currentBeatId;
      },
      // Advance to the next beat
      advance() {
        const index = beats.findIndex(beat => beat.id === currentBeatId);
        return moveTo(beats[index + 1]?.id ?? null);
      },
      // Jump to a specific beat
      jumpTo: moveTo
    };
  }

  // Expose the public API of the EpisodeNavigation module
  return { create };
})();