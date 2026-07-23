function renderChoiceBeat(container, beat, ctx) {
  container.innerHTML = `
    <div class="dialogue-box">
      <div id="choice-prompt" class="prompt"></div>
    </div>
    <div id="choice-options" class="quiz-options"></div>
  `;

  container.querySelector("#choice-prompt").textContent = beat.prompt;
  const optionsEl = container.querySelector("#choice-options");

  beat.options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = opt.label;
    btn.addEventListener("click", async () => {
      optionsEl.innerHTML = "";
      if (opt.state) await ctx.mergeState(opt.state);
      if (typeof opt.next === "number") ctx.jumpTo(opt.next);
      else ctx.advance();
    });
    optionsEl.appendChild(btn);
  });
}

EpisodeEngine.registerBeat("choice", renderChoiceBeat);