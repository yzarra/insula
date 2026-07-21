async function startEpisodePlayer({ container, session, save }) {
  const episodeRes = await fetch(`data/episodes/${save.current_episode}.json`);
  if (!episodeRes.ok) {
    container.innerHTML = `<p>Couldn't load episode "${save.current_episode}".</p>`;
    return;
  }
  const episode = await episodeRes.json();
  let beatIndex = save.current_beat || 0;

  async function persistProgress() {
    await apiPatch(`/api/saves/${save.id}`, { current_beat: beatIndex }, session.token);
  }

  function renderCurrentBeat() {
    if (beatIndex >= episode.beats.length) {
      container.innerHTML = `<p>Episode complete. More coming soon.</p>`;
      return;
    }
    const beat = episode.beats[beatIndex];

    if (beat.type === "dialogue") {
      renderDialogue(container, beat, async () => {
        beatIndex++;
        await persistProgress();
        renderCurrentBeat();
      });
    } else if (beat.type === "customizer") {
      localStorage.setItem("insula_active_save", save.id);
      window.location.href = "customize.html";
    } else {
      container.innerHTML = `<p>Unknown beat type: "${beat.type}"</p>`;
    }
  }

  renderCurrentBeat();
}