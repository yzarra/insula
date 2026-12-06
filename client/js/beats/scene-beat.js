// Render a scene beat with background, actors, and dialogue

// Create a DOM element for an actor in the scene
function createSceneActor(actor) {
  const side = ["left", "center", "right"].includes(actor.side) ? actor.side : "center";
  const wrapper = document.createElement("div");
  wrapper.className = `scene-actor scene-actor-${side}`;
  wrapper.dataset.actor = actor.id;

  // If the actor is the main character, create a character preview with layers
  if (actor.type === "mc" || actor.id === "MC") {
    wrapper.classList.add("scene-actor-mc");
    const character = document.createElement("div");
    character.id = "character";
    character.innerHTML = CHARACTER_LAYER_MARKUP;
    wrapper.appendChild(character);
  } else { // For other actors, create a portrait image TEMPORARY! Will replace once full cast assets are uploaded
    const portrait = document.createElement("img");
    portrait.className = "scene-portrait";
    portrait.src = resolveAsset(actor.image);
    portrait.alt = actor.name || actor.id;
    wrapper.appendChild(portrait);
  }

  // If the actor has a name, create a label below the portrait
  if (actor.name) {
    const label = document.createElement("div");
    label.className = "scene-actor-name";
    label.textContent = actor.name;
    wrapper.appendChild(label);
  }

  return wrapper;
}

// Render a scene beat with background, actors, and dialogue
async function renderSceneBeat(container, beat, ctx) {
  applyBackground(beat.background);

  // Get the actors and lines from the beat, defaulting to empty arrays if not provided
  const actors = Array.isArray(beat.actors) ? beat.actors : [];
  const lines = Array.isArray(beat.lines) ? beat.lines : [];
  container.innerHTML = `
    <div class="scene">
      <div class="scene-stage" aria-label="Scene characters"></div>
      <div class="dialogue-box scene-dialogue-box" id="scene-dialogue-box" role="button" tabindex="0">
        <div id="scene-speaker"></div>
        <div id="scene-text"></div>
        <span class="dialogue-continue">click to continue &#9656;</span>
      </div>
    </div>
  `;

  // Add the actors to the scene stage
  const stage = container.querySelector(".scene-stage");
  actors.forEach(actor => stage.appendChild(createSceneActor(actor)));

  // If the main character is present, load their appearance and set their expression
  const mcActor = actors.find(actor => actor.id === "MC" || actor.type === "mc");
    let characterState = defaultAppearance();
  if (mcActor) {
    try {
      const { character } = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
      if (character) characterState = normalizeAppearance(character);
    } catch (error) {
      console.error("Couldn't load the MC appearance for this scene:", error);
    }

    // Render the main character's appearance in the scene
    const characterElement = stage.querySelector("#character");
    const layers = getLayerElements(characterElement);
    reloadLayers({ ...characterState, outfitCategory: "Swimwear", outfitId: outfitOptions("Swimwear")[0].id }, layers);
    MC.attach(characterState, layers);
    MC.setExpression(mcActor.expression || "neutral");
  }

  // Set up the dialogue box to show lines and advance through them on click or key press
  const speaker = container.querySelector("#scene-speaker");
  const text = container.querySelector("#scene-text");
  const dialogueBox = container.querySelector("#scene-dialogue-box");
  let lineIndex = 0;

  // Show the current line in the dialogue box, updating the speaker and text, and setting expressions for actors
  function showLine() {
    const line = lines[lineIndex];
    if (!line) {
      ctx.advance();
      return;
    }

    // Set expressions for actors based on the line's expressions, defaulting to the main character's expression if specified
    const expressions = { ...(line.expressions || {}) };
    if (line.speaker === "MC" && line.expression) expressions.MC = line.expression;
    Object.entries(expressions).forEach(([actorId, expression]) => {
      if (actorId === "MC") MC.setExpression(expression);
    });

    speaker.textContent = line.speaker || "";
    text.textContent = line.text || "";
  }

  // Advance to the next line in the dialogue, or advance the beat if there are no more lines
  function advanceLine() {
    lineIndex++;
    if (lineIndex >= lines.length) {
      ctx.advance();
      return;
    }
    showLine();
  }

  // Add event listeners to the dialogue box to advance lines on click or key press
  dialogueBox.addEventListener("click", advanceLine);
  dialogueBox.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      advanceLine();
    }
  });

  showLine();
}

// Register the scene beat with the episode engine
EpisodeEngine.registerBeat("scene", renderSceneBeat);