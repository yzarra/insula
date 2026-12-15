// Render dialogue, narrator, and speaker beats
async function renderDialogueBeat(container, beat, ctx) {
  applyBackground(beat.background);

  // variables
  const hasPortrait = !!beat.name;
  const definition = CharacterDefinitions.get(beat.characterId || beat.name);
  const playerName = definition?.id === "mc" ? (await ctx.getProfile())?.name : "";
  const displayName = resolveDialogueSpeakerName(beat.characterId || beat.name, playerName, beat.name || definition?.name);
  const hasIllustratedCharacter = ["layered", "illustrated"].includes(definition?.renderer);
  const hasSceneCast = Array.isArray(beat.actors) && beat.actors.length > 0;
  const sizeClass = beat.portraitSize === "large" ? "large" : "";
  let renderedCharacter = null;

  // If there is a scene cast, create and render the dialogue scene with actors and expressions
  if (hasSceneCast) {
    const scene = await createDialogueScene(container, beat, ctx);
    scene.speaker.textContent = displayName;
    const speakerId = beat.characterId || definition?.id || beat.name;
    playClickThroughGroups(
      scene.text,
      scene.box,
      beat.lines,
      () => ctx.advance(),
      groupIndex => {
        const expressions = beat.expressions ?? beat.expression;
        const expression = Array.isArray(expressions) ? expressions[groupIndex] : expressions;
        (scene.actors.get(speakerId) || scene.actors.get(String(speakerId).toLowerCase()))?.setExpression(expression);
      }
    );
    return;
  }

  // If there is no scene cast, render the dialogue portrait and box for a single character
  const portraitKey = JSON.stringify([beat.name, beat.characterId, beat.image, sizeClass]);
  const previous = container.dialoguePortrait;
  const reusePortrait = previous && previous.key === portraitKey && previous.root.parentElement === container;
  if (reusePortrait) {
    renderedCharacter = previous.character;
    renderedCharacter?.setOutfit(beat.outfitCategory || definition?.defaultOutfit);
    container.querySelector("#dialogue-text").replaceChildren();
  } else {
    container.innerHTML = `
    <div id="beat-content" class="${hasIllustratedCharacter ? "has-illustrated-character" : ""}">
      ${hasPortrait ? `
        <div id="portrait-wrap" class="${sizeClass}${hasIllustratedCharacter ? " illustrated" : ""}">
          ${hasIllustratedCharacter ? "" : `<img id="portrait-img" src="${resolveAsset(beat.image)}" alt="" />
          <div id="portrait-name"></div>`}
        </div>
      ` : ""}
      <div class="dialogue-box" id="dialogue-box">
        ${hasIllustratedCharacter ? `<div id="portrait-name"></div>` : ""}
        <div id="dialogue-text"></div>
        <span class="dialogue-continue">click to continue ▸</span>
      </div>
    </div>
    `;

    // If the character has an illustrated portrait, create and render the character element within the portrait wrap
    if (hasIllustratedCharacter && hasPortrait) {
      const portrait = container.querySelector("#portrait-wrap");
      renderedCharacter = CharacterRenderer.createActor({
        id: beat.characterId || definition.id,
        characterId: definition.id,
        name: displayName,
        side: "center",
        expression: beat.expression,
        outfitCategory: beat.outfitCategory || definition.defaultOutfit
      });
      renderedCharacter.element.classList.add("speaker-character");
      portrait.appendChild(renderedCharacter.element);
      await renderedCharacter.render(ctx);
    }
    container.dialoguePortrait = { key: portraitKey, root: container.querySelector("#beat-content"), character: renderedCharacter };
  }

  const portraitName = container.querySelector("#portrait-name");
  if (portraitName) portraitName.textContent = displayName;
  const portraitImage = container.querySelector("#portrait-img");
  if (portraitImage) portraitImage.alt = displayName;

  // set one person's expression in a group scene
  const setSpeakerExpression = (character, groupIndex) => {
  const expressions = beat.expressions ?? beat.expression;
  const expression = Array.isArray(expressions)
    ? expressions[groupIndex]
    : expressions;

  character?.setExpression(expression);
};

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