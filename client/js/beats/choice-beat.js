// Render a choice prompt and handle the selected reaction
async function renderChoiceBeat(container, beat, ctx) {
  try {
    beat = await ctx.loadChoice(beat.choiceId);
  } catch (error) {
    container.innerHTML = `<p>${error.message}</p>`;
    return;
  }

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

  if (Array.isArray(beat.actors) && beat.actors.length) {
    scene = await createDialogueScene(container, beat, ctx);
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

  beat.options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = sub(opt.label);
    btn.addEventListener("click", () => selectOption(opt));
    optionsEl.appendChild(btn);
  });

  const recordedId = ctx.getRecordedChoice(beat.id);
  if (recordedId != null) {
    const recordedOption = beat.options.find(option => option.id === recordedId);
    if (!recordedOption) {
      optionsEl.textContent = `Saved option "${recordedId}" no longer exists for choice "${beat.id}".`;
      return;
    }
    showReaction(recordedOption);
  }

  // Apply the choice, show reactions, then advance or jump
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

  function showReaction(opt) {
    if (scene) scene.extra.innerHTML = "";
    else optionsEl.innerHTML = "";

    const proceed = () => {
      if (typeof opt.next === "string") ctx.jumpTo(opt.next);
      else ctx.advance();
    };

    const rawGroups = resolveReactionGroups(opt.reaction, ctx.state);
    const groups = rawGroups.map(group => group.map(subLine));

    if (groups.length === 0) {
      proceed();
      return;
    }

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