// Render dialogue, narrator, and speaker beats
async function renderDialogueBeat(container, beat, ctx) {
  applyBackground(beat.background);

  // variables
  const hasPortrait = !!beat.name;
  const definition = CharacterDefinitions.get(beat.characterId || beat.name);
  const hasIllustratedCharacter = ["layered", "illustrated"].includes(definition?.renderer);
  const hasSceneCast = Array.isArray(beat.actors) && beat.actors.length > 0;
  const sizeClass = beat.portraitSize === "large" ? "large" : "";
  let renderedCharacter = null;

  // create beat's html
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

  // If the beat has a portrait and an illustrated character, render the character in the portrait area
  if (hasIllustratedCharacter && !hasSceneCast) {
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

  // set one person's expression in a group scene
  const setSpeakerExpression = (character, groupIndex) => {
  const expressions = beat.expressions ?? beat.expression;
  const expression = Array.isArray(expressions)
    ? expressions[groupIndex]
    : expressions;

  character?.setExpression(expression);
};

  // click through the dialogue lines, then advance to the next beat
  if (hasSceneCast) {
    const scene = await createDialogueScene(container, beat, ctx);
    scene.speaker.textContent = beat.name || definition?.name || "";
    const speakerId = beat.characterId || definition?.id || beat.name;
    playClickThroughGroups(
      scene.text,
      scene.box,
      beat.lines,
      () => ctx.advance(),
      groupIndex => setSpeakerExpression(scene.actors.get(speakerId) || scene.actors.get(String(speakerId).toLowerCase()), groupIndex)
    );
    return;
  }

  const box = container.querySelector("#dialogue-box");
  const textEl = container.querySelector("#dialogue-text");
  // Play through the dialogue lines, then advance to the next beat
  playClickThroughGroups(textEl, box, beat.lines, () => ctx.advance(), groupIndex => {
    setSpeakerExpression(renderedCharacter, groupIndex);
  });
}

// Register the dialogue, narrator, and speaker beat renderers with the EpisodeEngine
EpisodeEngine.registerBeat("dialogue", renderDialogueBeat);
EpisodeEngine.registerBeat("narrator", renderDialogueBeat);
EpisodeEngine.registerBeat("speaker", renderDialogueBeat);