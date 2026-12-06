// Coordinates episode loading, save progress, and beat rendering

const EpisodeEngine = (() => {
  const renderers = {};
  let episode = null;
  let save = null;
  let session = null;
  let container = null;
  let profileCache = undefined;

  // Register a renderer for one beat type
  function registerBeat(type, renderFn) {
    renderers[type] = renderFn;
  }

  // Load the active save and episode, then render the current beat
  async function init(episodeId) {
    session = requireSession();
    if (!session) return;

    // Get the active save ID from localStorage and load the save data
    const saveId = localStorage.getItem("insula_active_save");
    container = document.getElementById("episode-container");

    // If no save is selected, show a message and link back to Home
    if (!saveId) {
      container.innerHTML = "<p>No active save selected — <a href='home.html'>go back to Home</a>.</p>";
      return;
    }

    // Load the save data from the server
    try {
      const res = await apiGet(`/api/saves/${saveId}`, session.token);
      save = res.save;
    } catch (err) {
      container.innerHTML = "<p>Error loading save: " + err.message + "</p>";
      return;
    }

    // Load the episode data from the server
    const episodeRes = await fetch(`data/episodes/${episodeId}.json`);
    if (!episodeRes.ok) {
      container.innerHTML = `<p>Couldn't load episode "${episodeId}".</p>`;
      return;
    }
    episode = await episodeRes.json();

    // Validate the episode's beat IDs and update the save if it uses legacy beat indexing
    const beatIds = new Set(episode.beats.map(beat => beat.id));
    if (beatIds.size !== episode.beats.length || episode.beats.some(beat => !beat.id)) {
      container.innerHTML = "<p>This episode has missing or duplicate beat IDs.</p>";
      return;
    }

    // If the save uses legacy beat indexing, convert it to the new system
    if (save.current_beat_id == null && save.current_beat != null) {
      const legacyIndex = Number(save.current_beat);
      const legacyBeat = Number.isInteger(legacyIndex) ? episode.beats[legacyIndex] : null;
      const res = await apiPatch(`/api/saves/${save.id}`, {
        current_beat_id: legacyBeat ? legacyBeat.id : null
      }, session.token);
      save = res.save;
    }

    renderCurrentBeat();
  }

  // Create the functions and data each beat renderer receives
  function makeCtx() {
    return {
      session,
      saveId: save.id,
      loadChoice: async (choiceId) => {
        const response = await fetch(`data/episodes/${episode.episode}/choices/${choiceId}.json`);
        if (!response.ok) throw new Error(`Couldn't load choice "${choiceId}".`);
        return response.json();
      },
      state: save.state || {},
      advance: () => {
        const index = episode.beats.findIndex(beat => beat.id === save.current_beat_id);
        return moveTo(episode.beats[index + 1]?.id ?? null);
      },
      jumpTo: (beatId) => moveTo(beatId),
      mergeState: async (partial) => {
        const res = await apiPatch(`/api/saves/${save.id}`, { state: partial }, session.token);
        save = res.save;
      },
      addCompatibility: async (deltaObj) => {
        const res = await apiPatch(`/api/saves/${save.id}`, { compatibilityDelta: deltaObj }, session.token);
        save = res.save;
      },
      getProfile: async () => {
        if (profileCache === undefined) {
          try {
            const res = await apiGet(`/api/profile/${save.id}`, session.token);
            profileCache = res.profile;
          } catch (err) {
            console.error("Couldn't load profile:", err);
            profileCache = null;
          }
        }
        return profileCache;
      }
    };
  }

  // Save a beat position, then render that beat
  async function moveTo(beatId) {
    if (beatId !== null && !episode.beats.some(beat => beat.id === beatId)) {
      container.innerHTML = `<p>Unknown beat ID: "${beatId}"</p>`;
      return;
    }

    const res = await apiPatch(`/api/saves/${save.id}`, { current_beat_id: beatId }, session.token);
    save = res.save;
    renderCurrentBeat();
  }

  // Render the save's current beat or show episode completion
  function renderCurrentBeat() {
    if (save.current_beat_id == null) {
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
    const beat = episode.beats.find(item => item.id === save.current_beat_id);
    // If the beat ID is invalid, show an error message
    if (!beat) {
      container.innerHTML = `<p>Unknown beat ID: "${save.current_beat_id}"</p>`;
      return;
    }

    // Find the renderer for this beat type and call it
    const renderFn = renderers[beat.type];
    if (!renderFn) {
      container.innerHTML = `<p>Unknown beat type: "${beat.type}"</p>`;
      return;
    }
    // Render the beat with the renderer function and a context object
    container.innerHTML = "";
    renderFn(container, beat, makeCtx());
  }

  return { registerBeat, init };
})();