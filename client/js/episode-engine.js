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

    const saveId = localStorage.getItem("insula_active_save");
    container = document.getElementById("episode-container");

    if (!saveId) {
      container.innerHTML = "<p>No active save selected — <a href='home.html'>go back to Home</a>.</p>";
      return;
    }

    try {
      const res = await apiGet(`/api/saves/${saveId}`, session.token);
      save = res.save;
    } catch (err) {
      container.innerHTML = "<p>Error loading save: " + err.message + "</p>";
      return;
    }

    const episodeRes = await fetch(`data/episodes/${episodeId}.json`);
    if (!episodeRes.ok) {
      container.innerHTML = `<p>Couldn't load episode "${episodeId}".</p>`;
      return;
    }
    episode = await episodeRes.json();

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
      advance: () => moveTo(save.current_beat + 1),
      jumpTo: (index) => moveTo(index),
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
  async function moveTo(beatIndex) {
    const res = await apiPatch(`/api/saves/${save.id}`, { current_beat: beatIndex }, session.token);
    save = res.save;
    renderCurrentBeat();
  }

  // Render the save's current beat or show episode completion
  function renderCurrentBeat() {
    const beat = episode.beats[save.current_beat];

    if (!beat) {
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

    const renderFn = renderers[beat.type];
    if (!renderFn) {
      container.innerHTML = `<p>Unknown beat type: "${beat.type}"</p>`;
      return;
    }

    container.innerHTML = "";
    renderFn(container, beat, makeCtx());
  }

  return { registerBeat, init };
})();