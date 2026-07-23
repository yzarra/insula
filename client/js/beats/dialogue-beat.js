function renderDialogueBeat(container, beat, ctx) {
  const hasPortrait = !!beat.name;

  container.innerHTML = `
    <div id="beat-content">
      ${hasPortrait ? `
        <div id="portrait-wrap">
          <img id="portrait-img" src="${beat.image}" alt="${beat.name}" />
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

  const groups = beat.lines;
  let groupIndex = 0;
  let lineIndex = 0;

  function appendLine(text) {
    const p = document.createElement("p");
    p.textContent = text;
    textEl.appendChild(p);
  }

  appendLine(groups[groupIndex][lineIndex]);

  box.addEventListener("click", function onClick() {
    const currentGroup = groups[groupIndex];

    if (lineIndex < currentGroup.length - 1) {
      lineIndex++;
      appendLine(currentGroup[lineIndex]);
    } else {
      groupIndex++;
      lineIndex = 0;

      if (groupIndex >= groups.length) {
        box.removeEventListener("click", onClick);
        ctx.advance();
      } else {
        textEl.innerHTML = "";
        appendLine(groups[groupIndex][lineIndex]);
      }
    }
  });
}

EpisodeEngine.registerBeat("dialogue", renderDialogueBeat);
EpisodeEngine.registerBeat("narrator", renderDialogueBeat);
EpisodeEngine.registerBeat("speaker", renderDialogueBeat);