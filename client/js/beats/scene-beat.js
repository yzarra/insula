// Render a scene beat with background, actors, and dialogue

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

  // Resolve each actor's presentation and expression support from its definition.
  const stage = container.querySelector(".scene-stage");
  const sceneActors = new Map();
  for (const [index, actor] of actors.entries()) {
    const renderedActor = CharacterRenderer.createActor(actor, index, actors.length);
    stage.appendChild(renderedActor.element);
    await renderedActor.render(ctx);
    if (renderedActor.id) sceneActors.set(String(renderedActor.id).toLowerCase(), renderedActor);
    if (renderedActor.characterId) sceneActors.set(String(renderedActor.characterId).toLowerCase(), renderedActor);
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

    // Apply each expression only when the corresponding character declares support for it.
    const expressions = { ...(line.expressions || {}) };
    if (line.speaker && line.expression) expressions[line.speaker] = line.expression;
    Object.entries(expressions).forEach(([actorId, expression]) => {
      sceneActors.get(String(actorId).toLowerCase())?.setExpression(expression);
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