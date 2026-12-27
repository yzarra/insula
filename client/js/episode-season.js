// Walks every branch of a season and tracks each character's compatibility range, with the steps behind each min and max.
// Compatibility changes are fixed per choice, so each state keeps its lowest and highest total and merges identical states.
// The game does not load this file.
const EpisodeSeason = (() => {
  // Collect the flags and choices that conditions read, so states can merge when those values match
  function collectRefs(node, refs) {
    if (Array.isArray(node)) {
      node.forEach(item => collectRefs(item, refs));
    } else if (node && typeof node === "object") {
      if ("if" in node) {
        const condition = node.if;
        if (typeof condition === "string") refs.add(JSON.stringify(["flag", condition]));
        else if (condition?.choice) refs.add(JSON.stringify(["choice", condition.choice.episode, condition.choice.id]));
      }
      Object.values(node).forEach(value => collectRefs(value, refs));
    }
    return refs;
  }

  // Read one referenced flag or choice from a state, in the same way the game's conditions do
  function readRef(state, ref) {
    const [kind, first, second] = JSON.parse(ref);
    if (kind === "flag") return !!state.flags[first];
    return state.choices[first]?.[second] ?? null;
  }

  // Two states behave the same from here on when their job, type preference and referenced values all match
  function stateKey(node, refs) {
    return JSON.stringify([node.profile.job, node.profile.typePref, refs.map(ref => readRef(node.state, ref))]);
  }

  function emptyCompat(names) {
    return Object.fromEntries(names.map(name => [name, { min: 0, max: 0, minSteps: [], maxSteps: [] }]));
  }

  // Add a fixed change, recording a step only for characters it actually moves
  function addChange(compat, change, label) {
    const next = {};
    for (const name of Object.keys(compat)) {
      const range = compat[name];
      const delta = change?.[name] || 0;
      if (!delta) { next[name] = range; continue; }
      const step = { label, change: delta };
      next[name] = {
        min: range.min + delta, max: range.max + delta,
        minSteps: [...range.minSteps, step], maxSteps: [...range.maxSteps, step]
      };
    }
    return next;
  }

  // Keep the lower minimum and higher maximum per character; ties keep the existing path
  function mergeCompat(a, b) {
    const out = {};
    for (const name of Object.keys(a)) {
      const x = a[name], y = b[name];
      out[name] = {
        min: y.min < x.min ? y.min : x.min,
        minSteps: y.min < x.min ? y.minSteps : x.minSteps,
        max: y.max > x.max ? y.max : x.max,
        maxSteps: y.max > x.max ? y.maxSteps : x.maxSteps
      };
    }
    return out;
  }

  // Add a state to a bucket, merging it into an existing state with the same key
  function addNode(bucket, node, refs) {
    const key = stateKey(node, refs);
    const existing = bucket.get(key);
    if (existing) existing.compat = mergeCompat(existing.compat, node.compat);
    else bucket.set(key, node);
  }

  // Merge the compatibility of every state in a bucket into one range, or null if nothing reaches it
  function rangeOf(bucket) {
    const nodes = [...bucket.values()];
    if (!nodes.length) return null;
    return nodes.slice(1).reduce((acc, node) => mergeCompat(acc, node.compat), nodes[0].compat);
  }

  // Apply a choice option to a state: record the choice and set any flags it sets
  function applyOption(node, option, episodeId, choiceId) {
    return {
      state: {
        flags: { ...node.state.flags, ...(option.state || {}) },
        choices: { ...node.state.choices, [episodeId]: { ...node.state.choices[episodeId], [choiceId]: option.id } }
      },
      profile: node.profile,
      compat: addChange(node.compat, option.compat, `${choiceId}: ${option.label ?? option.id}`)
    };
  }

  // Build every profile-quiz answer as a list of steps; each step is a list of options
  function quizSteps(quiz, zodiacChange) {
    return [
      (quiz.ageOptions || []).map(age => ({ label: `Age ${age}`, change: quiz.ageCompat?.[String(age)] })),
      (quiz.zodiacOptions || []).map(sign => ({ label: `Zodiac ${sign}`, change: zodiacChange(sign) })),
      (quiz.jobOptions || []).map(opt => ({ label: `Job: ${opt.label}`, change: opt.compat, profile: { job: opt.label } })),
      (quiz.hobbyOptions || []).map(opt => ({ label: `Hobby: ${opt.label}`, change: opt.compat })),
      (quiz.typePrefOptions || []).map(opt => ({ label: `Type: ${opt.label}`, profile: { typePref: opt.label } })),
      (quiz.lookingForOptions || []).map(opt => ({ label: `Looking for: ${opt.label}`, change: opt.compat }))
    ];
  }

  // Run every quiz answer from a state, merging identical results after each question
  function expandQuiz(node, quiz, zodiacChange, refs) {
    let nodes = [node];
    for (const options of quizSteps(quiz, zodiacChange)) {
      const bucket = new Map();
      for (const current of nodes) {
        for (const opt of options) {
          addNode(bucket, {
            state: current.state,
            profile: { ...current.profile, ...(opt.profile || {}) },
            compat: addChange(current.compat, opt.change, opt.label)
          }, refs);
        }
      }
      nodes = [...bucket.values()];
    }
    return nodes;
  }

  // Walk one episode from its starting states, returning its per-scene and end-of-episode ranges
  function walkEpisode(episode, startNodes, refs, zodiacChange) {
    const { id, beats, choices, branches, quiz } = episode;
    const n = beats.length;
    const indexById = new Map(beats.map((beat, index) => [beat.id, index]));
    const buckets = Array.from({ length: n + 1 }, () => new Map());
    startNodes.forEach(node => addNode(buckets[0], node, refs));
    let loopDetected = false;

    const sceneOf = index => (index >= n ? null : beats[index].sceneId ?? null);
    const fallthrough = index => (index + 1 < n ? index + 1 : n);

    // Every state a beat can lead to, with the index of the beat it leads to
    function movesFrom(index, node) {
      const beat = beats[index];
      const next = fallthrough(index);
      if (beat.type === "profile-quiz") {
        return expandQuiz(node, quiz, zodiacChange, refs).map(state => ({ next, node: state }));
      }
      if (beat.type === "choice") {
        const choice = choices.get(beat.choiceId);
        const options = choice?.options ?? [];
        if (options.length) {
          return options.map(option => ({
            next: typeof option.next === "string" ? indexById.get(option.next) ?? next : next,
            node: applyOption(node, option, id, choice.id ?? beat.choiceId)
          }));
        }
      }
      if (beat.type === "type-branch") {
        const branch = branches.get(beat.branchId);
        if (branch?.branches) {
          const key = selectTypeBranchKey(branch.branches, node.profile.typePref);
          return [{ next, node: { ...node, compat: addChange(node.compat, branch.compat?.[key], `${branch.id ?? beat.branchId}: ${key}`) } }];
        }
      }
      return [{ next, node }];
    }

    for (let index = 0; index < n; index++) {
      for (const node of buckets[index].values()) {
        for (const move of movesFrom(index, node)) {
          // Jumps backwards would need repeated passes, so they are skipped and reported as a loop
          if (move.next <= index) { loopDetected = true; continue; }
          addNode(buckets[move.next], move.node, refs);
        }
      }
    }

    // Scene ranges: the range of states reaching the first beat after each scene
    const afterScenes = [];
    for (let index = 1; index <= n; index++) {
      if (index === n || sceneOf(index) !== sceneOf(index - 1)) {
        afterScenes.push({ id: sceneOf(index - 1)?.replace(/^scene:/, "") ?? "(no scene)", compat: rangeOf(buckets[index]) });
      }
    }

    return {
      result: {
        id,
        loopDetected,
        unreachableBeats: beats.filter((_, index) => index < n && buckets[index].size === 0).map(beat => beat.id),
        afterScenes,
        end: rangeOf(buckets[n])
      },
      endNodes: [...buckets[n].values()]
    };
  }

  // Walk every episode in order, carrying each reachable state into the next episode
  async function simulate(episodes, { castNames, zodiacChange, loadQuiz }) {
    const tryLoad = async load => { try { return await load(); } catch { return null; } };
    const loaded = [];
    const refs = new Set();
    for (const episode of episodes) {
      const beats = Array.isArray(episode.expanded?.beats) ? episode.expanded.beats.filter(Boolean) : [];
      const choices = new Map(), branches = new Map();
      for (const beat of beats) {
        if (beat.type === "choice" && !choices.has(beat.choiceId)) choices.set(beat.choiceId, await tryLoad(() => episode.loadChoice(beat.choiceId)));
        if (beat.type === "type-branch" && !branches.has(beat.branchId)) branches.set(beat.branchId, await tryLoad(() => episode.loadBranch(beat.branchId)));
      }
      const hasQuiz = beats.some(beat => beat.type === "profile-quiz");
      let quiz = null;
      if (hasQuiz) {
        quiz = await loadQuiz();
        if (!quiz) throw new Error(`Couldn't load the profile quiz for ${episode.id}.`);
      }
      [...choices.values(), ...branches.values()].forEach(file => collectRefs(file, refs));
      loaded.push({ id: episode.id, beats, choices, branches, quiz });
    }

    // Start with a fresh save: no flags, no choices, no profile, zero compatibility
    let nodes = [{ state: { flags: {}, choices: {} }, profile: { job: null, typePref: null }, compat: emptyCompat(castNames) }];
    const refList = [...refs];
    const results = [];
    for (const episode of loaded) {
      const { result, endNodes } = walkEpisode(episode, nodes, refList, zodiacChange);
      results.push(result);
      nodes = endNodes;
    }
    return { exhaustive: true, episodes: results, season: results.at(-1)?.end ?? null };
  }

  return { simulate };
})();
