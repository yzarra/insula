function renderScoreRecapBeat(container, beat, ctx) {
  applyBackground(beat.background);

  container.innerHTML = `
    <div id="beat-content">
      <div class="dialogue-box">
        <div id="recap-text"><p>Here's where things stand so far.</p></div>
      </div>
    </div>
  `;

  const box = container.querySelector(".dialogue-box");
  renderCompatCards(box, ctx.state.compatibility || {});

  const btn = document.createElement("button");
  btn.className = "text-btn";
  btn.textContent = "Back to Home";
  btn.style.marginTop = "16px";
  btn.addEventListener("click", () => {
    window.location.href = "home.html";
  });
  container.querySelector("#beat-content").appendChild(btn);
}

EpisodeEngine.registerBeat("score-recap", renderScoreRecapBeat);