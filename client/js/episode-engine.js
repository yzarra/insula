// Coordinates episode loading, save progress, and beat rendering

const EpisodeEngine = (() => {
  const renderers = {};
  let episode = null;
  let container = null;
  let persistence = null;
  let state = null;
  let navigation = null;
  let currentSceneId = null;

  // Register a renderer for one beat type
  function registerBeat(type, renderFn) {
    renderers[type] = renderFn;
  }

  // Load the active save and episode, then render the current beat
  async function init(episodeId) {
    const session = requireSession();
    if (!session) return;

    container = document.getElementById("episode-container");

    // If no save is selected, show a message and link back to Home
    let save;
    try {
      save = await EpisodePersistence.loadActiveSave(session);
    } catch (err) {
      container.innerHTML = "<p>Error loading save: " + err.message + "</p>";
      return;
    }
    if (!save) {
      container.innerHTML = "<p>No active save selected — <a href='home.html'>go back to Home</a>.</p>";
      return;
    }

    // Load the episode data for the given episode ID
    try {
      episode = await EpisodeLoader.load(episodeId);
    } catch (error) {
      const message = document.createElement("p");
      message.textContent = error.message;
      container.replaceChildren(message);
      return;
    }

    // Initialize persistence, state, and navigation for the episode
    persistence = EpisodePersistence.create(save, session);
    state = EpisodeState.create(persistence);
    const savedBeatId = save.current_beat_id;
    const initialBeatId = episode.resumeAliases?.[savedBeatId] ?? savedBeatId ?? episode.beats[0]?.id ?? null;
    currentSceneId = null;
    navigation = EpisodeNavigation.create(episode.beats, initialBeatId, persistence, renderCurrentBeat);
    if (initialBeatId != null && initialBeatId !== savedBeatId) {
      try {
        await persistence.saveBeatPosition(initialBeatId);
      } catch (error) {
        container.textContent = `Error saving progress: ${error.message}`;
        return;
      }
    }
    renderCurrentBeat();
  }

  // Give presenters rendering data and domain actions, not API credentials.
  function makeCtx() {
    return {
      get state() {
        return state.data;
      },
      loadChoice: (choiceId) => EpisodeLoader.loadChoice(episode.episode, choiceId),
      loadBranch: (branchId) => EpisodeLoader.loadBranch(episode.episode, branchId),
      loadCharacter: () => persistence.loadCharacter(),
      saveCharacter: (appearance) => persistence.saveCharacter(appearance),
      loadOutfit: (category) => persistence.loadOutfit(category),
      saveOutfit: (category, outfitId) => persistence.saveOutfit(category, outfitId),
      saveProfile: (profile) => persistence.saveProfile(profile),
      advance: () => navigate(() => navigation.advance()),
      jumpTo: (beatId) => navigate(() => navigation.jumpTo(beatId)),
      mergeState: (partial) => state.merge(partial),
      addCompatibility: (delta) => state.addCompatibility(delta),
      recordChoice: (choiceId, option) => state.recordChoice(episode.episode, choiceId, option),
      getRecordedChoice: (choiceId) => state.data.choices?.[episode.episode]?.[choiceId],
      getProfile: () => state.getProfile()
    };
  }

  function navigate(action) {
    return action().catch(error => {
      container.innerHTML = `<p>${error.message}</p>`;
    });
  }

  // Render the save's current beat or show episode completion
  function renderCurrentBeat() {
    // If there is no current beat, show episode completion message
    if (navigation.currentBeatId == null) {
      container.innerHTML = `
        <div class="dialogue-box">
          <div id="dialogue-text"><p>Episode complete. More coming soon.</p></div>
        </div>
        <button class="text-btn" id="back-home-btn" style="margin-top: 16px;">Back to Home</button>
      `;
      container.querySelector("#back-home-btn").addEventListener("click", () => {
        window.location.href = "home.html";
      });
      return;
    }

    // Find the beat object for the current beat ID and render it
    const beat = episode.beats.find(item => item.id === navigation.currentBeatId);
    // If the beat ID is invalid, show an error message
    if (!beat) {
      container.innerHTML = `<p>Unknown beat ID: "${navigation.currentBeatId}"</p>`;
      return;
    }

    if ((beat.sceneId ?? null) !== currentSceneId) {
      if (beat.sceneId != null && beat.type !== "choice") resetDialogueScene(container);
      currentSceneId = beat.sceneId ?? null;
    }

    // Find the renderer for this beat type and call it
    const renderFn = renderers[beat.type];
    if (!renderFn) {
      container.innerHTML = `<p>Unknown beat type: "${beat.type}"</p>`;
      return;
    }
    // Render the beat with the renderer function and a context object
    try {
      Promise.resolve(renderFn(container, beat, makeCtx())).catch(error => {
        container.textContent = `Error rendering beat "${beat.id}": ${error.message}`;
      });
    } catch (error) {
      container.textContent = `Error rendering beat "${beat.id}": ${error.message}`;
    }
  }

  return { registerBeat, init };
})();