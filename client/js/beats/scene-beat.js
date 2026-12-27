// Render a scene beat with background, actors, and dialogue
async function renderSceneBeat(container, beat, ctx) {
  const scene = await createDialogueScene(container, beat, ctx, true);
  const lines = Array.isArray(beat.lines) ? beat.lines : [];
  const playerName = (await ctx.getProfile())?.name || "";
  const sceneActors = scene.actors;
  const speaker = scene.speaker;
  const text = scene.text;
  const dialogueBox = scene.box;
  let lineIndex = 0;
  let busy = false;

  // Show the current line in the dialogue box, updating the speaker and text, and setting expressions for actors
  async function showLine() {
    const line = lines[lineIndex];
    if (!line) {
      ctx.advance();
      return;
    }

    busy = true;
    try {
      await withSceneLoading(async () => {
        await scene.showSpeaker(line.speaker ?? null);
        // Apply each expression only when the corresponding character declares support for it.
        const expressions = { ...(line.expressions || {}) };
        if (line.speaker && line.expression) expressions[line.speaker] = line.expression;
        Object.entries(expressions).forEach(([actorId, expression]) => {
          sceneActors.get(CharacterDefinitions.get(actorId)?.id)?.setExpression(expression);
        });
        await waitForSceneImages(container);

        // Update the speaker and text content for the current line
        speaker.textContent = resolveDialogueSpeakerName(line.speaker, playerName);
        text.textContent = (line.text || "").replaceAll("{name}", playerName || "you");
      });
    } catch (error) {
      text.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  // Advance to the next line in the dialogue, or advance the beat if there are no more lines
  function advanceLine() {
    if (busy) return;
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

  await showLine();
}

// Register the scene beat with the episode engine
EpisodeEngine.registerBeat("scene", renderSceneBeat);