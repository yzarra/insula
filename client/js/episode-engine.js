// Coordinates episode loading, save progress, and beat rendering

const EpisodeEngine = (() => {
  const renderers = {};
  let episode = null;
  let container = null;
  let persistence = null;
  let state = null;
  let navigation = null;
  let currentSceneId = null;
  let prefetchedActorBeatId = null;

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
    prefetchedActorBeatId = null;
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
    return withSceneLoading(action).catch(error => {
      container.innerHTML = `<p>${error.message}</p>`;
    });
  }

  // Warm the next predictable speaker's image layers while the current beat is displayed.
  function prefetchNextActor(index, ctx) {
    for (const next of episode.beats.slice(index + 1)) {
      if (["choice", "type-branch", "conditional-dialogue", "customizer", "outfit"].includes(next.type)) return;
      if (!["scene", "dialogue", "speaker"].includes(next.type)) continue;
      const line = next.type === "scene" ? next.lines?.find(item => item?.speaker) : null;
      const definition = CharacterDefinitions.get(line?.speaker || next.characterId || next.name);
      if (!definition) continue;
      if (prefetchedActorBeatId === next.id) return;
      prefetchedActorBeatId = next.id;
      const expressions = next.expressions ?? next.expression;
      Promise.resolve().then(async () => {
        const actor = CharacterRenderer.createActor({
          id: definition.id,
          characterId: definition.id,
          outfitCategory: next.outfitCategory,
          expression: line?.expression || (Array.isArray(expressions) ? expressions[0] : expressions)
        });
        await actor.render(ctx);
        await waitForSceneImages(actor.element);
      }).catch(error => {
        console.error(`Couldn't preload ${definition.name}'s artwork:`, error);
      });
      return;
    }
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

    // Find the renderer for this beat type and call it
    const renderFn = renderers[beat.type];
    if (!renderFn) {
      container.innerHTML = `<p>Unknown beat type: "${beat.type}"</p>`;
      return;
    }
    // Render the beat with the renderer function and a context object
    const ctx = makeCtx();
    withSceneLoading(async () => {
      if ((beat.sceneId ?? null) !== currentSceneId) {
        if (beat.sceneId != null && beat.type !== "choice") resetDialogueScene(container);
        currentSceneId = beat.sceneId ?? null;
      }
      await renderFn(container, beat, ctx);
      if (["scene", "dialogue", "narrator", "speaker", "conditional-dialogue", "choice", "type-branch"].includes(beat.type)) {
        await waitForSceneImages(container);
      }
    }).then(() => {
      if (navigation.currentBeatId !== beat.id) return;
      const index = episode.beats.indexOf(beat);
      const next = episode.beats.slice(index + 1).find(item => item.background && item.background !== beat.background);
      if (next) preloadSceneImage(next.background).catch(error => console.error("Couldn't preload the next background:", error));
      if (["scene", "dialogue", "narrator", "speaker"].includes(beat.type)) prefetchNextActor(index, ctx);
    }).catch(error => {
      container.textContent = `Error rendering beat "${beat.id}": ${error.message}`;
    });
  }

  return { registerBeat, init };
})();