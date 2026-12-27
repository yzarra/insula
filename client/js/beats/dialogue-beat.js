// Render dialogue, narrator, and speaker beats
async function renderDialogueBeat(container, beat, ctx) {
  await applyBackground(beat.background);

  // variables
  const hasPortrait = !!beat.name;
  const definition = CharacterDefinitions.get(beat.characterId || beat.name);
  const hasIllustratedCharacter = ["layered", "illustrated"].includes(definition?.renderer);
  const sizeClass = beat.portraitSize === "large" ? "large" : "";
  let renderedCharacter = null;

  // Load the player's name when the MC speaks or dialogue contains a name placeholder
  const needsPlayerName = definition?.id === "mc" ||
    beat.lines?.some(group => group.some(line => typeof line === "string" && line.includes("{name}")));
  const playerName = needsPlayerName ? (await ctx.getProfile())?.name : "";
  const displayName = resolveDialogueSpeakerName(beat.characterId || beat.name, playerName, beat.name || definition?.name);

  // Replace name placeholders in the dialogue with the player's saved name
  if (needsPlayerName) {
    beat = {
      ...beat,
      lines: beat.lines.map(group => group.map(line => line.replaceAll("{name}", playerName || "you")))
    };
  }

  // Create or reuse the dialogue scene for speakers and narration in an active scene
  const activeScene = container.dialogueScene?.root.parentElement === container;
  const hasSpeaker = beat.type !== "narrator" && !!(beat.characterId || beat.name);
  if ((activeScene && !hasSpeaker) || (!sizeClass && (hasSpeaker || activeScene || beat.type === "speaker"))) {
    const scene = await createDialogueScene(container, beat, ctx);
    await playStageDialogueGroups(scene, beat, ctx, displayName);
    return;
  }

  // Otherwise, render the dialogue portrait and box for a single character
  const portraitKey = JSON.stringify([beat.name, beat.characterId, beat.image, sizeClass]);
  const previous = container.dialoguePortrait;
  const reusePortrait = previous && previous.key === portraitKey && previous.root.parentElement === container;
  if (reusePortrait) {
    renderedCharacter = previous.character;
    await renderedCharacter?.setOutfit(beat.outfitCategory || definition?.defaultOutfit);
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
    // Store the current dialogue portrait information for potential reuse
    container.dialoguePortrait = {
      key: portraitKey,
      root: container.querySelector("#beat-content"),
      character: renderedCharacter,
      characterId: hasPortrait ? definition?.id : null
    };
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
  await playClickThroughGroups(textEl, box, beat.lines, () => ctx.advance(), groupIndex => {
    return withSceneLoading(async () => {
      setSpeakerExpression(renderedCharacter, groupIndex);
      await waitForSceneImages(container);
    });
  });
}

// Register the dialogue, narrator, and speaker beat renderers with the EpisodeEngine
EpisodeEngine.registerBeat("dialogue", renderDialogueBeat);
EpisodeEngine.registerBeat("narrator", renderDialogueBeat);
EpisodeEngine.registerBeat("speaker", renderDialogueBeat);

// Render dialogue that depends on the player's profile or earlier choices.
async function renderConditionalDialogueBeat(container, beat, ctx) {
  const profile = await ctx.getProfile();
  const groups = resolveReactionGroups(beat.reaction, ctx.state, profile);
  if (!groups.length) {
    ctx.advance();
    return;
  }
  const scene = await createDialogueScene(container, beat, ctx);
  playSceneDialogueGroups(scene, groups, () => ctx.advance(), profile?.name);
}

EpisodeEngine.registerBeat("conditional-dialogue", renderConditionalDialogueBeat);