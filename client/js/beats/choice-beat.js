// Render a choice prompt and handle the selected reaction
async function renderChoiceBeat(container, beat, ctx) {
  if (beat.choiceId) {
    try {
      beat = await ctx.loadChoice(beat.choiceId);
    } catch (error) {
      container.innerHTML = `<p>${error.message}</p>`;
      return;
    }
  }

  applyBackground(beat.background);

  const profile = await ctx.getProfile();
  const mcName = profile ? profile.name : "you";
  const sub = (text) => text.replace(/\{name\}/g, mcName);

  container.innerHTML = `
    <div id="beat-content">
      <div class="dialogue-box" id="choice-box">
        <div id="choice-text"></div>
      </div>
      <div id="choice-options" class="quiz-options"></div>
    </div>
  `;

  const textEl = container.querySelector("#choice-text");
  const optionsEl = container.querySelector("#choice-options");

  if (beat.prompt) {
    const p = document.createElement("p");
    p.textContent = sub(beat.prompt);
    textEl.appendChild(p);
  }

  beat.options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = sub(opt.label);
    btn.addEventListener("click", () => selectOption(opt));
    optionsEl.appendChild(btn);
  });

  // Apply the choice, show reactions, then advance or jump
  async function selectOption(opt) {
    optionsEl.innerHTML = "";

    if (opt.state) await ctx.mergeState(opt.state);
    if (opt.compat) await ctx.addCompatibility(opt.compat);

    const proceed = () => {
      if (typeof opt.next === "number") ctx.jumpTo(opt.next);
      else ctx.advance();
    };

    const rawGroups = resolveReactionGroups(opt.reaction, ctx.state);
    const groups = rawGroups.map(group => group.map(sub));

    if (groups.length === 0) {
      proceed();
      return;
    }

    textEl.innerHTML = "";
    playClickThroughGroups(textEl, container.querySelector("#choice-box"), groups, proceed);
  }
}

EpisodeEngine.registerBeat("choice", renderChoiceBeat);