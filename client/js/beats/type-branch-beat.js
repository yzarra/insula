// Type Branch Beat Renderer
// Render a type-branch beat, showing dialogue based on the user's type preference
async function renderTypeBranchBeat(container, beat, ctx) {
  try {
    beat = await ctx.loadBranch(beat.branchId);
  } catch (error) {
    container.innerHTML = `<p>${error.message}</p>`;
    return;
  }

  // Load the player's profile and determine their type preference for branching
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
  // Determine if there are any scene dialogue groups to display
  const complete = async () => {
    if (beat.compat && beat.compat[branchKey]) {
      await ctx.addCompatibility(beat.compat[branchKey]);
    }
    ctx.advance();
  };

  // Define a completion callback to handle advancing after the dialogue is finished
  const hasSceneDialogue = hasSceneSpeakers(groups);
  if (container.dialogueScene?.root.parentElement === container || hasSceneDialogue) {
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

    // Prepare the plain text version of the dialogue groups for click-through display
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