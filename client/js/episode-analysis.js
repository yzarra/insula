// Static checks for an authored episode, used by the testing dashboard. The game does not load this file.
const EpisodeAnalysis = (() => {
  // Beat types that have a registered renderer in client/js/beats
  const KNOWN_BEAT_TYPES = [
    "dialogue", "narrator", "speaker", "conditional-dialogue", "scene", "choice",
    "type-branch", "profile-quiz", "customizer", "outfit", "score-recap"
  ];
  // State keys the engine writes itself, so conditions may read them without an option setting them
  const ENGINE_STATE_KEYS = ["compatibility", "choices"];

  // Check an episode and return problems, each with its episode, scene, beat and message
  async function check(episode, { episodeId, castNames = null, knownFlags = [], loadChoice, loadBranch, loadQuiz }) {
    const problems = [];
    const beats = Array.isArray(episode?.beats) ? episode.beats : [];
    const beatById = new Map(beats.filter(Boolean).map(beat => [beat.id, beat]));
    const indexById = new Map(beats.map((beat, index) => [beat?.id, index]));
    const report = (beat, message) => problems.push({
      episode: episodeId,
      scene: beat?.sceneId ? beat.sceneId.replace(/^scene:/, "") : null,
      beat: beat?.id ?? null,
      message
    });

    // Run the game's own validator and turn its combined error into one problem per line
    try {
      await EpisodeValidator.validate(episode, { episodeId, loadChoice, loadBranch });
    } catch (error) {
      const lines = error.message.split("\n").filter(line => line.startsWith("- ")).map(line => line.slice(2));
      for (const message of lines.length ? lines : [error.message]) {
        report(ownerOfMessage(message), message);
      }
    }

    // Load the choice, branch and quiz files the beats use; a file that fails to load is already reported
    const choices = new Map(), branches = new Map();
    for (const beat of beats) {
      if (beat?.type === "choice" && !choices.has(beat.choiceId)) choices.set(beat.choiceId, await tryLoad(() => loadChoice(beat.choiceId)));
      if (beat?.type === "type-branch" && !branches.has(beat.branchId)) branches.set(beat.branchId, await tryLoad(() => loadBranch(beat.branchId)));
    }
    const quiz = beats.some(beat => beat?.type === "profile-quiz") && loadQuiz ? await tryLoad(loadQuiz) : null;

    // Find the beat that owns a validator message, by its beat or choice ID
    function ownerOfMessage(message) {
      const beatMatch = /beat "([^"]+)"/.exec(message);
      if (beatMatch) return beatById.get(beatMatch[1]) ?? null;
      const choiceMatch = /[Cc]hoice "([^"]+)"/.exec(message);
      if (choiceMatch) return beats.find(beat => beat?.choiceId === choiceMatch[1]) ?? null;
      return null;
    }

    // Check beat types, then walk the flow graph for unreachable beats and dead ends
    beats.forEach(beat => {
      if (beat && !KNOWN_BEAT_TYPES.includes(beat.type)) report(beat, `Unknown beat type "${beat.type}".`);
    });
    checkFlow();

    // Check conditions and score changes in each beat and in the files it loads
    const flags = new Set([...knownFlags, ...ENGINE_STATE_KEYS]);
    for (const choice of choices.values()) {
      for (const option of choice?.options || []) Object.keys(option?.state || {}).forEach(key => flags.add(key));
    }
    const jobs = new Set((quiz?.jobOptions || []).map(job => job.label));
    const choiceIdsInEpisode = new Set([...choices.keys()]);
    const contentRoots = [];
    for (const beat of beats) {
      if (!beat) continue;
      contentRoots.push({ owner: beat, content: beat });
      if (beat.type === "choice" && choices.get(beat.choiceId)) contentRoots.push({ owner: beat, content: choices.get(beat.choiceId) });
      if (beat.type === "profile-quiz" && quiz) contentRoots.push({ owner: beat, content: quiz });
      if (beat.type === "type-branch" && branches.get(beat.branchId)) {
        // Branch compat is keyed by branch name, so check its nested character names separately
        const { compat, ...rest } = branches.get(beat.branchId);
        contentRoots.push({ owner: beat, content: rest });
        Object.values(compat || {}).forEach(delta => checkCharacters(Object.keys(delta || {}), beat));
      }
    }
    for (const { owner, content } of contentRoots) {
      forEachObject(content, object => {
        if ("if" in object) checkCondition(object.if, owner);
        if (object.compat && typeof object.compat === "object" && !Array.isArray(object.compat)) {
          checkCharacters(Object.keys(object.compat), owner);
        }
      });
    }

    // Build successors: a beat continues to the next beat, and a choice option can jump to its own next beat
    function successors(index) {
      const beat = beats[index];
      const next = index + 1 < beats.length ? index + 1 : -1;
      if (beat?.type !== "choice") return [next];
      const options = choices.get(beat.choiceId)?.options;
      if (!Array.isArray(options)) return [next];
      return options
        .map(option => typeof option?.next === "string" ? indexById.get(option.next) ?? null : next)
        .filter(target => target !== null);
    }

    // Walk the flow from the first beat and every resume alias target, then mark beats that can reach the end
    function checkFlow() {
      const entries = beats.length ? [0, ...Object.values(episode?.resumeAliases || {}).map(id => indexById.get(id)).filter(i => i !== undefined)] : [];
      const reachable = new Set(entries);
      const queue = [...entries];
      while (queue.length) {
        const index = queue.shift();
        for (const target of successors(index)) {
          if (target !== -1 && !reachable.has(target)) { reachable.add(target); queue.push(target); }
        }
      }

      const predecessors = beats.map(() => []);
      const canEnd = new Set();
      beats.forEach((_, index) => {
        for (const target of successors(index)) {
          if (target === -1) canEnd.add(index);
          else predecessors[target].push(index);
        }
      });
      const endQueue = [...canEnd];
      while (endQueue.length) {
        const index = endQueue.shift();
        for (const source of predecessors[index]) {
          if (!canEnd.has(source)) { canEnd.add(source); endQueue.push(source); }
        }
      }

      beats.forEach((beat, index) => {
        if (!beat) return;
        if (!reachable.has(index)) report(beat, "Beat can't be reached from the start of the episode.");
        else if (!canEnd.has(index)) report(beat, "Beat has no path to the end of the episode.");
      });
    }

    // Check a condition: flags must be set somewhere, jobs must be quiz answers, and choice references must exist
    function checkCondition(condition, owner) {
      if (typeof condition === "string") {
        if (!flags.has(condition)) report(owner, `Condition checks flag "${condition}", which nothing sets.`);
        return;
      }
      if (!condition || typeof condition !== "object") return;
      if (condition.job != null && quiz && !jobs.has(condition.job)) {
        report(owner, `Condition checks job "${condition.job}", which isn't a quiz answer.`);
      }
      const ref = condition.choice;
      if (ref && ref.episode === episodeId) {
        if (!choiceIdsInEpisode.has(ref.id)) {
          report(owner, `Condition checks choice "${ref.id}", which isn't in this episode.`);
        } else if (choices.get(ref.id)) {
          const optionIds = (choices.get(ref.id).options || []).map(option => option?.id);
          if (!optionIds.includes(ref.option)) report(owner, `Condition checks option "${ref.option}" of choice "${ref.id}", which doesn't exist.`);
        }
      }
    }

    // Check that score changes only name characters in the cast
    function checkCharacters(names, owner) {
      if (!castNames) return;
      names.forEach(name => {
        if (!castNames.includes(name)) report(owner, `Score change for "${name}", who isn't a character.`);
      });
    }

    return problems;
  }

  // Call a loader and return null instead of throwing
  async function tryLoad(load) {
    try { return await load(); } catch { return null; }
  }

  // Visit every object inside a JSON value, including objects nested in arrays
  function forEachObject(node, visit) {
    if (Array.isArray(node)) { node.forEach(item => forEachObject(item, visit)); return; }
    if (!node || typeof node !== "object") return;
    visit(node);
    Object.values(node).forEach(child => forEachObject(child, visit));
  }

  // Expose the public API of the EpisodeAnalysis module
  return { check, KNOWN_BEAT_TYPES };
})();
