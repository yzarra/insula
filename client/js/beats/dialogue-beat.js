// Render dialogue, narrator, and speaker beats
function renderDialogueBeat(container, beat, ctx) {
  applyBackground(beat.background);

  const hasPortrait = !!beat.name;
  const sizeClass = beat.portraitSize === "large" ? "large" : "";

  container.innerHTML = `
    <div id="beat-content">
      ${hasPortrait ? `
        <div id="portrait-wrap" class="${sizeClass}">
          <img id="portrait-img" src="${resolveAsset(beat.image)}" alt="${beat.name}" />
          <div id="portrait-name">${beat.name}</div>
        </div>
      ` : ""}
      <div class="dialogue-box" id="dialogue-box">
        <div id="dialogue-text"></div>
        <span class="dialogue-continue">click to continue ▸</span>
      </div>
    </div>
  `;

  const box = container.querySelector("#dialogue-box");
  const textEl = container.querySelector("#dialogue-text");

  // Play through the dialogue lines, then advance to the next beat
  playClickThroughGroups(textEl, box, beat.lines, () => ctx.advance());
}

// Register the dialogue, narrator, and speaker beat renderers with the EpisodeEngine
EpisodeEngine.registerBeat("dialogue", renderDialogueBeat);
EpisodeEngine.registerBeat("narrator", renderDialogueBeat);
EpisodeEngine.registerBeat("speaker", renderDialogueBeat);