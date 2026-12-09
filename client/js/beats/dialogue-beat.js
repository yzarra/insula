// Render dialogue, narrator, and speaker beats
async function renderDialogueBeat(container, beat, ctx) {
  applyBackground(beat.background);

  const hasPortrait = !!beat.name;
  const definition = CharacterDefinitions.get(beat.characterId || beat.name);
  const hasIllustratedCharacter = definition?.renderer === "illustrated";
  const sizeClass = beat.portraitSize === "large" ? "large" : "";
  let renderedCharacter = null;

  container.innerHTML = `
    <div id="beat-content" class="${hasIllustratedCharacter ? "has-illustrated-character" : ""}">
      ${hasPortrait ? `
        <div id="portrait-wrap" class="${sizeClass}${hasIllustratedCharacter ? " illustrated" : ""}">
          ${hasIllustratedCharacter ? "" : `<img id="portrait-img" src="${resolveAsset(beat.image)}" alt="${beat.name}" />
          <div id="portrait-name">${beat.name}</div>`}
        </div>
      ` : ""}
      <div class="dialogue-box" id="dialogue-box">
        ${hasIllustratedCharacter ? `<div id="portrait-name">${beat.name}</div>` : ""}
        <div id="dialogue-text"></div>
        <span class="dialogue-continue">click to continue ▸</span>
      </div>
    </div>
  `;

  if (hasIllustratedCharacter) {
    const portrait = container.querySelector("#portrait-wrap");
    renderedCharacter = CharacterRenderer.createActor({
      id: beat.characterId || definition.id,
      characterId: definition.id,
      name: beat.name,
      side: "center",
      expression: beat.expression,
      outfitCategory: beat.outfitCategory || definition.defaultOutfit
    });
    renderedCharacter.element.classList.add("speaker-character");
    portrait.appendChild(renderedCharacter.element);
    await renderedCharacter.render(ctx);
  }

  const box = container.querySelector("#dialogue-box");
  const textEl = container.querySelector("#dialogue-text");
  const setGroupExpression = groupIndex => {
    if (!renderedCharacter) return;
    const expression = Array.isArray(beat.expressions)
      ? beat.expressions[groupIndex]
      : beat.expression;
    if (expression) renderedCharacter.setExpression(expression);
  };

  // Play through the dialogue lines, then advance to the next beat
  playClickThroughGroups(textEl, box, beat.lines, () => ctx.advance(), setGroupExpression);
}

// Register the dialogue, narrator, and speaker beat renderers with the EpisodeEngine
EpisodeEngine.registerBeat("dialogue", renderDialogueBeat);
EpisodeEngine.registerBeat("narrator", renderDialogueBeat);
EpisodeEngine.registerBeat("speaker", renderDialogueBeat);