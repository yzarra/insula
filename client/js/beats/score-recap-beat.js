// Score Recap Beat Renderer
// This beat type displays a recap of the user's score and compatibility with other characters.
async function renderScoreRecapBeat(container, beat, ctx) {
  await applyBackground(beat.background);

  container.innerHTML = `
    <div id="beat-content">
      <div class="dialogue-box">
        <div id="recap-text"><p>Here's where things stand so far.</p></div>
      </div>
    </div>
  `;

  // Render compatibility cards for each character in the user's state
  const box = container.querySelector(".dialogue-box");
  renderCompatCards(box, ctx.state.compatibility || {});

  // Add a "Back to Home" button below the recap
  const btn = document.createElement("button");
  btn.className = "text-btn";
  btn.textContent = "Back to Home";
  btn.style.marginTop = "16px";
  btn.addEventListener("click", () => {
    window.location.href = "home.html";
  });
  container.querySelector("#beat-content").appendChild(btn);
}

// Register the score-recap beat renderer with the EpisodeEngine
EpisodeEngine.registerBeat("score-recap", renderScoreRecapBeat);