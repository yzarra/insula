// Render a scene beat with background, actors, and dialogue

// Render a scene beat with background, actors, and dialogue
async function renderSceneBeat(container, beat, ctx) {
  const scene = await createDialogueScene(container, beat, ctx);
  const lines = Array.isArray(beat.lines) ? beat.lines : [];
  const playerName = (await ctx.getProfile())?.name || "";
  const sceneActors = scene.actors;
  const speaker = scene.speaker;
  const text = scene.text;
  const dialogueBox = scene.box;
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

    speaker.textContent = resolveDialogueSpeakerName(line.speaker, playerName);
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
  dialogueBox.onclick = advanceLine;
  dialogueBox.onkeydown = event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      advanceLine();
    }
  };

  showLine();
}

// Register the scene beat with the episode engine
EpisodeEngine.registerBeat("scene", renderSceneBeat);