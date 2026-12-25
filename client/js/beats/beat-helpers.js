// Apply a beat background to the page
function applyBackground(imagePath) {
  if (imagePath) {
    document.body.style.backgroundImage = `url(${resolveAsset(imagePath)})`;
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundAttachment = "fixed";
  } else {
    document.body.style.backgroundImage = "";
  }
}

// Resolve reaction groups based on the current state
function resolveReactionGroups(reaction, state, profile) {
  if (!reaction) return [];
  const groups = [];
  reaction.forEach(item => {
    if (Array.isArray(item)) {
      groups.push(item);
    } else if (item && item.if) {
      const condition = item.if;
      const matches = typeof condition === "string" ? !!state?.[condition] :
        (condition.job == null || profile?.job === condition.job) &&
        (condition.choice == null ||
          state?.choices?.[condition.choice.episode]?.[condition.choice.id] === condition.choice.option);
      groups.push(...resolveReactionGroups(matches ? item.then : item.else, state, profile));
    }
  });
  return groups;
}

// Use the saved player name for MC labels while preserving actor IDs for lookups.
function resolveDialogueSpeakerName(speaker, playerName, fallback = "") {
  const definition = CharacterDefinitions.get(speaker);
  if (definition?.id === "mc") return playerName || fallback || definition.name;
  return fallback || definition?.name || speaker || "";
}

// Play click-through groups for the text element
function playClickThroughGroups(textEl, clickTarget, groups, onComplete, onGroupChange) {
  let groupIndex = 0;
  let lineIndex = 0;

  function appendLine(text) {
    const p = document.createElement("p");
    p.textContent = text;
    textEl.appendChild(p);
  }

  function showCurrentLine() {
    onGroupChange?.(groupIndex);
    appendLine(groups[groupIndex][lineIndex]);
  }

  showCurrentLine();

  clickTarget.onclick = () => {
    const currentGroup = groups[groupIndex];

    if (lineIndex < currentGroup.length - 1) {
      lineIndex++;
      appendLine(currentGroup[lineIndex]);
    } else {
      groupIndex++;
      lineIndex = 0;

      if (groupIndex >= groups.length) {
        clickTarget.onclick = null;
        onComplete();
      } else {
        textEl.innerHTML = "";
        showCurrentLine();
      }
    }
  };
}

// Reset the cached stage and its rendered actors when a new scene starts
function resetDialogueScene(container) {
  const cached = container.dialogueScene;
  if (!cached) return;
  resetStage(cached.stage);
  cached.root.querySelector(".scene-stage").replaceChildren();
  cached.entries.fill(null);
  cached.scene.actors.clear();
}

// Create or reuse a scene presentation for dialogue, choices, or branches
async function createDialogueScene(container, presentation, ctx, newScene = false) {
  applyBackground(presentation.background);
  const previous = container.dialogueScene;
  if (!previous || previous.root.parentElement !== container) {
    container.innerHTML = `
    <div class="scene">
      <div class="scene-stage" aria-label="Scene characters"></div>
      <div class="dialogue-box scene-dialogue-box" id="scene-dialogue-box" role="button" tabindex="0">
        <div id="scene-speaker"></div>
        <div id="scene-text"></div>
        <div id="scene-extra"></div>
        <span class="dialogue-continue">click to continue ▸</span>
      </div>
    </div>
  `;
  
    // Initialize the dialogue scene cache with the root element and empty entries
    container.dialogueScene = {
      root: container.querySelector(".scene"),
      stage: createStage(),
      entries: Array(3).fill(null),
      scene: {
        box: container.querySelector("#scene-dialogue-box"),
        speaker: container.querySelector("#scene-speaker"),
        text: container.querySelector("#scene-text"),
        extra: container.querySelector("#scene-extra"),
        actors: new Map()
      }
    };
  }

  // Prepare the scene and stage, clearing previous actors only for a new scene
  const cached = container.dialogueScene;
  const scene = cached.scene;
  const stageElement = cached.root.querySelector(".scene-stage");
  if (newScene) resetDialogueScene(container);
  scene.box.onclick = null;
  scene.box.onkeydown = null;
  scene.speaker.textContent = "";
  scene.text.textContent = "";
  scene.extra.replaceChildren();
  // Add new speakers to the stage while preserving the positions of existing actors
  scene.showSpeaker = async speaker => {
    const definition = speaker == null || speaker === "" ? null : CharacterDefinitions.get(speaker);
    if (speaker && !definition) throw new Error(`Unknown scene speaker "${speaker}".`);
    const speakerId = definition?.id ?? null;
    updateStage(cached.stage, speakerId);
    if (speakerId == null) return;
    const index = cached.stage.slots.indexOf(speakerId);
    const previousActor = cached.entries[index];
    if (previousActor?.id === speakerId) return;

    // Render the new actor before fading out the actor being replaced
    const actor = CharacterRenderer.createActor({
      id: speakerId, characterId: speakerId, side: ["left", "center", "right"][index]
    });
    await actor.render(ctx);
    if (previousActor) {
      scene.actors.delete(previousActor.id);
      previousActor.element.classList.add("scene-actor-exit");
      previousActor.element.addEventListener("animationend", () => previousActor.element.remove(), { once: true });
    }
    cached.entries[index] = actor;
    scene.actors.set(speakerId, actor);
    actor.element.classList.add("scene-actor-enter");
    stageElement.appendChild(actor.element);
  };
  return scene;
}

// Play grouped dialogue while updating the stage and speaker expression for each line
async function playStageDialogueGroups(scene, beat, ctx, displayName) {
  let groupIndex = 0;
  let lineIndex = 0;
  let busy = false;
  const speaker = beat.type === "narrator" ? null : (beat.characterId || beat.name || null);

  async function showLine() {
    busy = true;
    try {
      await scene.showSpeaker(speaker);
      scene.speaker.textContent = speaker == null ? "" : displayName;
      const expressions = beat.expressions ?? beat.expression;
      const expression = Array.isArray(expressions) ? expressions[groupIndex] : expressions;
      const actor = scene.actors.get(CharacterDefinitions.get(speaker)?.id);
      await actor?.setOutfit(beat.outfitCategory);
      actor?.setExpression(expression);
      const p = document.createElement("p");
      p.textContent = beat.lines[groupIndex][lineIndex];
      scene.text.appendChild(p);
    } catch (error) {
      scene.text.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  scene.box.onclick = () => {
    if (busy) return;
    if (lineIndex < beat.lines[groupIndex].length - 1) {
      lineIndex++;
    } else {
      groupIndex++;
      lineIndex = 0;
      if (groupIndex >= beat.lines.length) {
        scene.box.onclick = null;
        ctx.advance();
        return;
      }
      scene.text.replaceChildren();
    }
    showLine();
  };
  await showLine();
}

// Check whether dialogue or conditional reaction groups contain a character speaker
function hasSceneSpeakers(value) {
  if (Array.isArray(value)) return value.some(hasSceneSpeakers);
  if (typeof value === "string") {
    const match = /^([^:]+):\s*/.exec(value);
    return !!(match && CharacterDefinitions.get(match[1].trim()));
  }
  if (!value || typeof value !== "object") return false;
  return !!value.speaker || (value.then != null && hasSceneSpeakers(value.then)) ||
    (value.else != null && hasSceneSpeakers(value.else));
}

// Normalize and play text or object dialogue lines in a scene
function playSceneDialogueGroups(scene, groups, onComplete, playerName = "") {
  let groupIndex = 0;
  let lineIndex = 0;

  let busy = false;
  const showLine = async () => {
    scene.extra.innerHTML = "";
    const group = groups[groupIndex] || [];
    const line = group[lineIndex];
    if (line == null) {
      onComplete();
      return;
    }

    let speaker = "";
    let text = "";
    let expression = null;
    let expressions = null;
    let outfitCategory = null;
    let outfits = null;

    if (typeof line === "string") {
      const match = /^([^:]+):\s*(.*)$/.exec(line);
      if (match && CharacterDefinitions.get(match[1].trim())) {
        speaker = match[1].trim();
        text = match[2];
      } else {
        text = line;
      }
    } else if (line && typeof line === "object") {
      speaker = line.speaker || "";
      text = line.text || "";
      expression = line.expression || null;
      expressions = line.expressions || null;
      outfitCategory = line.outfitCategory || null;
      outfits = line.outfits || null;
    }

    await scene.showSpeaker(speaker || null);
    scene.speaker.textContent = resolveDialogueSpeakerName(speaker, playerName);
    scene.text.textContent = text.replaceAll("{name}", playerName || "you");

    if (speaker) {
      const actor = scene.actors.get(CharacterDefinitions.get(speaker)?.id);
      if (expression) actor?.setExpression(expression);
      if (outfitCategory) await actor?.setOutfit(outfitCategory);
    }

    if (expressions) {
      Object.entries(expressions).forEach(([actorId, actorExpression]) => {
        scene.actors.get(CharacterDefinitions.get(actorId)?.id)?.setExpression(actorExpression);
      });
    }
    if (outfits) {
      await Promise.all(Object.entries(outfits).map(([actorId, actorOutfit]) =>
        scene.actors.get(CharacterDefinitions.get(actorId)?.id)?.setOutfit(actorOutfit)
      ));
    }
  };

  scene.text.textContent = "";
  scene.speaker.textContent = "";
  async function renderLine() {
    busy = true;
    try {
      await showLine();
    } finally {
      busy = false;
    }
  }
  renderLine().catch(error => { scene.text.textContent = error.message; });

  function advance() {
    if (busy) return;
    const group = groups[groupIndex] || [];
    if (lineIndex < group.length - 1) {
      lineIndex++;
      renderLine().catch(error => { scene.text.textContent = error.message; });
      return;
    }
    groupIndex++;
    lineIndex = 0;
    if (groupIndex >= groups.length) {
      scene.box.onclick = null;
      onComplete();
      return;
    }
    scene.text.textContent = "";
    scene.speaker.textContent = "";
    renderLine().catch(error => { scene.text.textContent = error.message; });
  }

  scene.box.onclick = advance;
}