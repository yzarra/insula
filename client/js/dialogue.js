function renderDialogue(container, beat, onComplete) {
  const groups = beat.lines;
  let groupIndex = 0;
  let lineIndex = 0;

  container.innerHTML = `
    <div class="dialogue-box">
      <div id="dialogue-text"></div>
      <span class="dialogue-continue">click to continue ▸</span>
    </div>
  `;

  const textEl = container.querySelector("#dialogue-text");
  const box = container.querySelector(".dialogue-box");

  function appendLine(text) {
    const p = document.createElement("p");
    p.textContent = text;
    textEl.appendChild(p);
  }

  appendLine(groups[groupIndex][lineIndex]);

  box.addEventListener("click", () => {
    const currentGroup = groups[groupIndex];
    if (lineIndex < currentGroup.length - 1) {
      lineIndex++;
      appendLine(currentGroup[lineIndex]);
    } else {
      groupIndex++;
      lineIndex = 0;
      if (groupIndex >= groups.length) {
        onComplete();
      } else {
        textEl.innerHTML = "";
        appendLine(groups[groupIndex][lineIndex]);
      }
    }
  });
}