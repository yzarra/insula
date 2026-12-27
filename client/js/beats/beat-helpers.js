// Helper functions for managing scene loading, image preloading, and rendering transitions in the episode engine.
const sceneImageCache = new Map();
const decodedSceneImages = new WeakMap();
let sceneLoadingCount = 0;
let sceneLoadingOverlay = null;
let sceneLoadingTimer = null;
let sceneLoadingKeyHandler = null;
let sceneSnapshotStyles = null;

// Keep the previous presentation visible until all overlapping scene updates are ready.
async function withSceneLoading(action) {
  // if scene loading is not already in progress, set up the overlay and transition elements
  if (sceneLoadingCount === 0) {
    const container = document.getElementById("episode-container");
    sceneLoadingOverlay = document.createElement("div");
    if (!container?.firstElementChild || container.querySelector(".scene-loading")) {
      sceneLoadingOverlay.className = "scene-loading";
      sceneLoadingOverlay.setAttribute("role", "status");
      sceneLoadingOverlay.innerHTML = '<span class="scene-loading-spinner" aria-hidden="true"></span><span>Loading scene…</span>';
    } else {
      sceneLoadingOverlay.className = "scene-transition";
      const bodyStyle = getComputedStyle(document.body);
      sceneLoadingOverlay.style.background = bodyStyle.background;
      const shadow = sceneLoadingOverlay.attachShadow({ mode: "open" });
      if (sceneSnapshotStyles === null) {
        sceneSnapshotStyles = Array.from(document.styleSheets, sheet => {
          const base = sheet.href || document.baseURI;
          return Array.from(sheet.cssRules, rule => rule.cssText).join("\n").replace(
            /url\(\s*(['"]?)([^'")]+)\1\s*\)/g,
            (match, quote, url) => `url("${new URL(url, base).href}")`
          );
        }).join("\n");
      }
      // Apply cached scene snapshot styles to the shadow DOM of the overlay.
      const styles = document.createElement("style");
      styles.textContent = sceneSnapshotStyles;
      const snapshot = container.cloneNode(true);
      snapshot.setAttribute("aria-hidden", "true");
      snapshot.inert = true;
      const indicator = document.createElement("div");
      indicator.className = "scene-wait-indicator";
      indicator.setAttribute("role", "status");
      indicator.hidden = true;
      shadow.append(styles, snapshot, indicator);
      sceneLoadingTimer = setTimeout(() => {
        indicator.textContent = "Loading…";
        indicator.hidden = false;
      }, 400);
      sceneLoadingKeyHandler = event => {
        if (container.contains(event.target) && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      document.addEventListener("keydown", sceneLoadingKeyHandler, true);
    }
    document.body.appendChild(sceneLoadingOverlay);
  }
  // Increment the scene loading count to track active scene transitions.
  sceneLoadingCount++;
  try {
    return await action();
  } finally {
    if (--sceneLoadingCount === 0) {
      clearTimeout(sceneLoadingTimer);
      sceneLoadingTimer = null;
      if (sceneLoadingKeyHandler) document.removeEventListener("keydown", sceneLoadingKeyHandler, true);
      sceneLoadingKeyHandler = null;
      sceneLoadingOverlay.remove();
      sceneLoadingOverlay = null;
    }
  }
}

// Wait for a single scene image to be fully loaded and decoded.
function waitForSceneImage(image) {
  const source = image.src;
  const cached = decodedSceneImages.get(image);
  if (cached?.source === source) return cached.loading;
  const loading = decodeSceneImage(image).catch(error => {
    if (decodedSceneImages.get(image)?.loading === loading) decodedSceneImages.delete(image);
    throw error;
  });
  decodedSceneImages.set(image, { source, loading });
  return loading;
}

// Decode and cache scene images to ensure they are ready for display.
async function decodeSceneImage(image) {
  if (typeof image.decode === "function") {
    try {
      await image.decode();
    } catch (error) {
      throw new Error(`Couldn't load image "${image.currentSrc || image.src}".`, { cause: error });
    }
    return;
  }
  if (image.complete) {
    if (!image.naturalWidth) throw new Error(`Couldn't load image "${image.src}".`);
    return;
  }
  await new Promise((resolve, reject) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", () => reject(new Error(`Couldn't load image "${image.src}".`)), { once: true });
  });
}

// Preload a scene image and cache it to ensure it's ready for display.
function preloadSceneImage(imagePath) {
  const source = resolveAsset(imagePath);
  if (!source) return Promise.resolve();
  if (!sceneImageCache.has(source)) {
    const image = new Image();
    image.src = source;
    const loading = waitForSceneImage(image).catch(error => {
      sceneImageCache.delete(source);
      throw error;
    });
    sceneImageCache.set(source, loading);
  }
  return sceneImageCache.get(source);
}

// Wait for all scene images within a root element to be fully loaded and decoded.
function waitForSceneImages(root) {
  return Promise.all(Array.from(root.querySelectorAll("img[src]"), waitForSceneImage));
}

// Apply a beat background to the page after the image is ready
async function applyBackground(imagePath) {
  if (imagePath) {
    await preloadSceneImage(imagePath);
    document.body.style.backgroundImage = `url(${resolveAsset(imagePath)})`;
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundAttachment = "fixed";
  } else {
    document.body.style.backgroundImage = "";
  }
}

// Use the saved player name for MC labels while preserving actor IDs for lookups.
function resolveDialogueSpeakerName(speaker, playerName, fallback = "") {
  const definition = CharacterDefinitions.get(speaker);
  if (definition?.id === "mc") return playerName || fallback || definition.name;
  return fallback || definition?.name || speaker || "";
}

// Play click-through groups for the text element
async function playClickThroughGroups(textEl, clickTarget, groups, onComplete, onGroupChange) {
  let groupIndex = 0;
  let lineIndex = 0;
  let busy = false;

  // Initialize the text element with the first line of the first group.
  function appendLine(text) {
    const p = document.createElement("p");
    p.textContent = text;
    textEl.appendChild(p);
  }

  // Display the current line of the current group, optionally clearing the text element first.
  async function showCurrentLine(clearText = false) {
    busy = true;
    try {
      if (onGroupChange) await onGroupChange(groupIndex);
      if (clearText) textEl.innerHTML = "";
      appendLine(groups[groupIndex][lineIndex]);
    } catch (error) {
      textEl.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  // Handle click events to advance through lines and groups of dialogue.
  clickTarget.onclick = () => {
    if (busy) return;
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
        showCurrentLine(true);
      }
    }
  };
  await showCurrentLine();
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
  await applyBackground(presentation.background);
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

  // Show the current line of dialogue, updating the speaker and expression as needed.
  async function showLine(clearText = false) {
    busy = true;
    try {
      await withSceneLoading(async () => {
        await scene.showSpeaker(speaker);
        const expressions = beat.expressions ?? beat.expression;
        const expression = Array.isArray(expressions) ? expressions[groupIndex] : expressions;
        const actor = scene.actors.get(CharacterDefinitions.get(speaker)?.id);
        await actor?.setOutfit(beat.outfitCategory);
        actor?.setExpression(expression);
        await waitForSceneImages(scene.box.closest(".scene"));
        scene.speaker.textContent = speaker == null ? "" : displayName;
        if (clearText) scene.text.replaceChildren();
        const p = document.createElement("p");
        p.textContent = beat.lines[groupIndex][lineIndex];
        scene.text.appendChild(p);
      });
    } catch (error) {
      scene.text.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  scene.box.onclick = () => {
    if (busy) return;
    let clearText = false;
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
      clearText = true;
    }
    showLine(clearText);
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

    // Parse the line to extract speaker, text, expression, and outfit information.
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

    // Render the line in the scene, updating the speaker, expressions, and outfits as needed.
    await withSceneLoading(async () => {
      scene.extra.innerHTML = "";
      await scene.showSpeaker(speaker || null);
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
      await waitForSceneImages(scene.box.closest(".scene"));
      scene.speaker.textContent = resolveDialogueSpeakerName(speaker, playerName);
      scene.text.textContent = text.replaceAll("{name}", playerName || "you");
    });
  };

  async function renderLine() {
    busy = true;
    try {
      await showLine();
    } finally {
      busy = false;
    }
  }
  renderLine().catch(error => { scene.text.textContent = error.message; });

  // Advance to the next line or group of dialogue when the scene box is clicked.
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
    renderLine().catch(error => { scene.text.textContent = error.message; });
  }

  scene.box.onclick = advance;
}