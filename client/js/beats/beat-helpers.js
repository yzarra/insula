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
function resolveReactionGroups(reaction, state) {
  if (!reaction) return [];
  const groups = [];
  reaction.forEach(item => {
    if (Array.isArray(item)) {
      groups.push(item);
    } else if (item && item.if) {
      if (state[item.if]) groups.push(...item.then);
    }
  });
  return groups;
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

// Create a scene presentation for dialogue embedded in choices or branches
async function createDialogueScene(container, presentation, ctx) {
  applyBackground(presentation.background);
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

  // Create and render each actor in the scene stage
  const stage = container.querySelector(".scene-stage");
  const actors = new Map();
  const actorList = Array.isArray(presentation.actors) ? presentation.actors : [];
  const createdActors = [];
  actorList.forEach((actor, index) => {
    const renderedActor = CharacterRenderer.createActor(actor, index, actorList.length);
    renderedActor.element.dataset.actorIndex = String(index);
    stage.appendChild(renderedActor.element);
    createdActors.push(renderedActor);

    if (renderedActor.id) {
      actors.set(String(renderedActor.id).toLowerCase(), renderedActor);
      actors.set(renderedActor.id, renderedActor);
    }
    if (renderedActor.characterId) {
      actors.set(String(renderedActor.characterId).toLowerCase(), renderedActor);
      actors.set(renderedActor.characterId, renderedActor);
    }
  });
  stage.dataset.actorCount = String(actorList.length);
  for (const renderedActor of createdActors) {
    await renderedActor.render(ctx);
  }

  return {
    box: container.querySelector("#scene-dialogue-box"),
    speaker: container.querySelector("#scene-speaker"),
    text: container.querySelector("#scene-text"),
    extra: container.querySelector("#scene-extra"),
    actors
  };
}

// Normalize and play text or object dialogue lines in a scene
function playSceneDialogueGroups(scene, groups, onComplete) {
  let groupIndex = 0;
  let lineIndex = 0;

  const showLine = () => {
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
      if (match) {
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

    scene.speaker.textContent = speaker;
    scene.text.textContent = text;

    if (speaker) {
      const actor = scene.actors.get(speaker) || scene.actors.get(String(speaker).toLowerCase());
      if (expression) actor?.setExpression(expression);
      if (outfitCategory) actor?.setOutfit(outfitCategory);
    }

    if (expressions) {
      Object.entries(expressions).forEach(([actorId, actorExpression]) => {
        (scene.actors.get(actorId) || scene.actors.get(String(actorId).toLowerCase()))?.setExpression(actorExpression);
      });
    }
    if (outfits) {
      Object.entries(outfits).forEach(([actorId, actorOutfit]) => {
        (scene.actors.get(actorId) || scene.actors.get(String(actorId).toLowerCase()))?.setOutfit(actorOutfit);
      });
    }
  };

  scene.text.textContent = "";
  scene.speaker.textContent = "";
  showLine();

  function advance() {
    const group = groups[groupIndex] || [];
    if (lineIndex < group.length - 1) {
      lineIndex++;
      showLine();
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
    showLine();
  }

  scene.box.onclick = advance;
}