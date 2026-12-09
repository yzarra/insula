// Type Branch Beat Renderer
// This beat type allows for branching dialogue based on the user's type preference.
async function renderTypeBranchBeat(container, beat, ctx) {
  try {
    beat = await ctx.loadBranch(beat.branchId);
  } catch (error) {
    container.innerHTML = `<p>${error.message}</p>`;
    return;
  }

  applyBackground(beat.background);
  // variables
  const profile = await ctx.getProfile();
  const typePref = profile ? profile.type_pref : null;
  const branchKey = (typePref && beat.branches[typePref]) ? typePref : Object.keys(beat.branches)[0];

  // Render the beat content with a dialogue box and continue prompt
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

  // Play through the dialogue groups, then apply compatibility and advance
  playClickThroughGroups(textEl, box, groups, async () => {
    if (beat.compat && beat.compat[branchKey]) {
      await ctx.addCompatibility(beat.compat[branchKey]);
    }
    ctx.advance();
  });
}

// Register the type-branch beat renderer with the EpisodeEngine
EpisodeEngine.registerBeat("type-branch", renderTypeBranchBeat);