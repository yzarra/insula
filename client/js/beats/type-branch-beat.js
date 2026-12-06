async function renderTypeBranchBeat(container, beat, ctx) {
  applyBackground(beat.background);

  const profile = await ctx.getProfile();
  const typePref = profile ? profile.type_pref : null;
  const branchKey = (typePref && beat.branches[typePref]) ? typePref : Object.keys(beat.branches)[0];

  container.innerHTML = `
    <div id="beat-content">
      <div class="dialogue-box" id="branch-box">
        <div id="branch-text"></div>
        <span class="dialogue-continue">click to continue ▸</span>
      </div>
    </div>
  `;

  const textEl = container.querySelector("#branch-text");
  const box = container.querySelector("#branch-box");

  const introGroups = (beat.intro || []).map(
    group => group.map(line => line.replace(/\{type_pref\}/g, typePref || ""))
  );
  const groups = [...introGroups, ...beat.branches[branchKey]];

  playClickThroughGroups(textEl, box, groups, async () => {
    if (beat.compat && beat.compat[branchKey]) {
      await ctx.addCompatibility(beat.compat[branchKey]);
    }
    ctx.advance();
  });
}

EpisodeEngine.registerBeat("type-branch", renderTypeBranchBeat);