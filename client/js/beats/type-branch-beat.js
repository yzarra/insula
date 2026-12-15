// Type Branch Beat Renderer
// This beat type allows for branching dialogue based on the user's type preference.
async function renderTypeBranchBeat(container, beat, ctx) {
  try {
    beat = await ctx.loadBranch(beat.branchId);
  } catch (error) {
    container.innerHTML = `<p>${error.message}</p>`;
    return;
  }

  const profile = await ctx.getProfile();
  const typePref = profile ? profile.type_pref : null;
  const branchKey = (typePref && beat.branches[typePref]) ? typePref : Object.keys(beat.branches)[0];
  const subLine = (line) => {
    if (typeof line === "string") return line.replace(/\{type_pref\}/g, typePref || "");
    if (line && typeof line === "object") {
      return { ...line, text: String(line.text || "").replace(/\{type_pref\}/g, typePref || "") };
    }
    return line;
  };
  const introGroups = (beat.intro || []).map(group => group.map(subLine));
  const branchGroups = (beat.branches[branchKey] || []).map(group => group.map(subLine));
  const groups = [...introGroups, ...branchGroups];

  const complete = async () => {
    if (beat.compat && beat.compat[branchKey]) {
      await ctx.addCompatibility(beat.compat[branchKey]);
    }
    ctx.advance();
  };

  if (Array.isArray(beat.actors) && beat.actors.length) {
    const scene = await createDialogueScene(container, beat, ctx);
    playSceneDialogueGroups(scene, groups, complete, profile?.name);
  } else {
    applyBackground(beat.background);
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
    const plainGroups = groups.map(group => group.map(line =>
      typeof line === "string" ? line : String(line.text || "")
    ));
    playClickThroughGroups(textEl, box, plainGroups, complete);
  }
}

// Register the type-branch beat renderer with the EpisodeEngine
EpisodeEngine.registerBeat("type-branch", renderTypeBranchBeat);