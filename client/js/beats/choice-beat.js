// Render a choice prompt and handle the selected reaction
async function renderChoiceBeat(container, beat, ctx) {
  try {
    beat = await ctx.loadChoice(beat.choiceId);
  } catch (error) {
    container.innerHTML = `<p>${error.message}</p>`;
    return;
  }

  // Load the player's profile and determine the main character's name for placeholder substitution
  const profile = await ctx.getProfile();
  const mcName = profile ? profile.name : "you";
  const sub = (text) => text.replace(/\{name\}/g, mcName);
  const subLine = (line) => {
    if (typeof line === "string") return sub(line);
    if (line && typeof line === "object") return { ...line, text: sub(line.text || "") };
    return line;
  };

  let textEl;
  let optionsEl;
  let scene = null;

  // Determine if any of the choice options contain dialogue that requires a scene
  const hasSceneDialogue = beat.options.some(option => hasSceneSpeakers(option.reaction));
  const portrait = container.dialoguePortrait;
  const portraitCharacterId = portrait?.root.parentElement === container ? portrait.characterId : null;
  if (container.dialogueScene?.root.parentElement === container || portraitCharacterId || hasSceneDialogue) {
    scene = await createDialogueScene(container, beat, ctx);
    if (portraitCharacterId) await scene.showSpeaker(portraitCharacterId);
    textEl = scene.text;
    scene.extra.innerHTML = beat.prompt ? `<p>${sub(beat.prompt)}</p><div id="choice-options" class="quiz-options"></div>`
      : `<div id="choice-options" class="quiz-options"></div>`;
    optionsEl = scene.extra.querySelector("#choice-options");
  } else {
    applyBackground(beat.background);
    container.innerHTML = `
      <div id="beat-content">
        <div class="dialogue-box" id="choice-box">
          <div id="choice-text"></div>
        </div>
        <div id="choice-options" class="quiz-options"></div>
      </div>
    `;
    textEl = container.querySelector("#choice-text");
    optionsEl = container.querySelector("#choice-options");

    if (beat.prompt) {
      const p = document.createElement("p");
      p.textContent = sub(beat.prompt);
      textEl.appendChild(p);
    }
  }

  // Render the choice options as buttons and handle selection
  beat.options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = sub(opt.label);
    btn.addEventListener("click", event => {
      event.stopPropagation();
      selectOption(opt);
    });
    optionsEl.appendChild(btn);
  });

  // Check if a choice has already been recorded and show its reaction if so
  const recordedId = ctx.getRecordedChoice(beat.id);
  if (recordedId != null) {
    const recordedOption = beat.options.find(option => option.id === recordedId);
    if (!recordedOption) {
      optionsEl.textContent = `Saved option "${recordedId}" no longer exists for choice "${beat.id}".`;
      return;
    }
    showReaction(recordedOption);
  }

  // Apply the choice, show reactions, then advance or jump to the next beat
  async function selectOption(opt) {
    const buttons = optionsEl.querySelectorAll("button");
    buttons.forEach(button => { button.disabled = true; });
    try {
      await ctx.recordChoice(beat.id, opt);
    } catch (error) {
      buttons.forEach(button => { button.disabled = false; });
      alert("Couldn't save choice: " + error.message);
      return;
    }
    showReaction(opt);
  }

  // Show the reaction for the selected choice option
  function showReaction(opt) {
    if (scene) scene.extra.innerHTML = "";
    else optionsEl.innerHTML = "";

    const proceed = () => {
      if (typeof opt.next === "string") ctx.jumpTo(opt.next);
      else ctx.advance();
    };

    // Resolve and prepare the reaction dialogue groups for display
    const rawGroups = resolveReactionGroups(opt.reaction, ctx.state, profile);
    const groups = rawGroups.map(group => group.map(subLine));

    if (groups.length === 0) {
      proceed();
      return;
    }

    // If there are no dialogue groups to display, proceed immediately
    if (scene) {
      scene.speaker.textContent = "";
      scene.text.textContent = "";
      playSceneDialogueGroups(scene, groups, proceed, profile?.name);
    } else {
      textEl.innerHTML = "";
      const plainGroups = groups.map(group => group.map(line =>
        typeof line === "string" ? line : String(line.text || "")
      ));
      playClickThroughGroups(textEl, container.querySelector("#choice-box"), plainGroups, proceed);
    }
  }
}

EpisodeEngine.registerBeat("choice", renderChoiceBeat);