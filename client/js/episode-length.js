// Estimates how long an authored episode takes to read and play. The game does not load this file.
const EpisodeLength = (() => {
  // Rough estimates for the dashboard, not measured values
  const WORDS_PER_MINUTE = 200;
  const SECONDS_PER_CHOICE = 5;
  const SECONDS_PER_CUSTOMIZER = 30;
  const SECONDS_PER_WORD = 60 / WORDS_PER_MINUTE;
  const ZERO = { min: 0, avg: 0, max: 0, words: 0 };

  // Count words in text fields, split into plain text and text that only shows under an `if` condition
  function countWords(node, conditional = false, inText = false) {
    const counts = { plain: 0, conditional: 0 };
    const add = other => { counts.plain += other.plain; counts.conditional += other.conditional; };
    if (typeof node === "string") {
      if (inText) {
        const words = node.trim().split(/\s+/).filter(Boolean).length;
        counts[conditional ? "conditional" : "plain"] += words;
      }
    } else if (Array.isArray(node)) {
      node.forEach(item => add(countWords(item, conditional, inText)));
    } else if (node && typeof node === "object") {
      // Anything under an `if` only shows sometimes, so it counts toward the longest path only
      const isConditional = conditional || "if" in node;
      for (const [key, value] of Object.entries(node)) {
        const isText = key === "text" || key === "lines" || key === "line";
        add(countWords(value, isConditional, inText || isText));
      }
    }
    return counts;
  }

  // Turn word counts into the shortest, average and longest seconds for a piece of content
  function costOf(node) {
    const { plain, conditional } = countWords(node);
    return {
      min: plain * SECONDS_PER_WORD,
      avg: plain * SECONDS_PER_WORD,
      max: (plain + conditional) * SECONDS_PER_WORD,
      words: plain + conditional
    };
  }

  // Measure an episode: its scene totals, and its shortest, average and longest path
  async function measure(episode, { loadChoice, loadBranch, loadQuiz }) {
    const beats = Array.isArray(episode?.beats) ? episode.beats.filter(Boolean) : [];
    const indexById = new Map(beats.map((beat, index) => [beat.id, index]));

    // Load every choice, branch and the quiz once, skipping files that fail to load
    const tryLoad = async load => { try { return await load(); } catch { return null; } };
    const choices = new Map(), branches = new Map();
    for (const beat of beats) {
      if (beat.type === "choice" && !choices.has(beat.choiceId)) choices.set(beat.choiceId, await tryLoad(() => loadChoice(beat.choiceId)));
      if (beat.type === "type-branch" && !branches.has(beat.branchId)) branches.set(beat.branchId, await tryLoad(() => loadBranch(beat.branchId)));
    }
    const quiz = beats.some(beat => beat.type === "profile-quiz") && loadQuiz ? await tryLoad(loadQuiz) : null;

    // The time a beat takes on its own, before any option or branch is chosen
    function ownCost(beat) {
      if (beat.type === "choice") return { min: SECONDS_PER_CHOICE, avg: SECONDS_PER_CHOICE, max: SECONDS_PER_CHOICE, words: 0 };
      if (beat.type === "profile-quiz") {
        const seconds = Object.keys(quiz?.prompts ?? {}).length * SECONDS_PER_CHOICE;
        return { min: seconds, avg: seconds, max: seconds, words: 0 };
      }
      if (beat.type === "customizer" || beat.type === "outfit") {
        return { min: SECONDS_PER_CUSTOMIZER, avg: SECONDS_PER_CUSTOMIZER, max: SECONDS_PER_CUSTOMIZER, words: 0 };
      }
      return costOf(beat);
    }

    // The ways out of a beat, each with the time spent taking it. Choices and branches offer several
    function edgesFor(index) {
      const beat = beats[index];
      const fallthrough = index + 1 < beats.length ? index + 1 : -1;
      if (beat.type === "choice") {
        const options = choices.get(beat.choiceId)?.options ?? [];
        if (options.length) {
          return options.map(option => ({
            next: typeof option.next === "string" ? indexById.get(option.next) ?? fallthrough : fallthrough,
            cost: costOf(option.reaction)
          }));
        }
      }
      if (beat.type === "type-branch") {
        const branch = branches.get(beat.branchId);
        const keys = Object.keys(branch?.branches ?? {});
        if (keys.length) return keys.map(key => ({ next: fallthrough, cost: costOf(branch.branches[key]) }));
      }
      return [{ next: fallthrough, cost: ZERO }];
    }

    // Shortest, average and longest seconds from a beat to the end, choosing options in the best, average or worst way
    const memo = new Map(), visiting = new Set();
    let loopDetected = false;
    function total(index) {
      if (index === -1) return ZERO;
      if (memo.has(index)) return memo.get(index);
      if (visiting.has(index)) { loopDetected = true; return ZERO; }
      visiting.add(index);
      const own = ownCost(beats[index]);
      const paths = edgesFor(index).map(edge => {
        const rest = total(edge.next);
        return { min: edge.cost.min + rest.min, avg: edge.cost.avg + rest.avg, max: edge.cost.max + rest.max };
      });
      const result = {
        min: own.min + Math.min(...paths.map(path => path.min)),
        avg: own.avg + paths.reduce((sum, path) => sum + path.avg, 0) / paths.length,
        max: own.max + Math.max(...paths.map(path => path.max)),
        words: 0
      };
      visiting.delete(index);
      memo.set(index, result);
      return result;
    }
    const episodeSeconds = total(0);

    // Authored totals per scene: every line in the scene, including all options and branches
    const scenes = new Map();
    beats.forEach((beat, index) => {
      const id = beat.sceneId ? beat.sceneId.replace(/^scene:/, "") : "(no scene)";
      if (!scenes.has(id)) scenes.set(id, { id, words: 0, seconds: 0 });
      const scene = scenes.get(id);
      const own = ownCost(beat);
      scene.words += own.words;
      scene.seconds += own.max;
      for (const edge of edgesFor(index)) {
        scene.words += edge.cost.words;
        scene.seconds += edge.cost.max;
      }
    });

    const toMinutes = seconds => Math.round(seconds / 60 * 10) / 10;
    return {
      loopDetected,
      episode: {
        shortestMinutes: toMinutes(episodeSeconds.min),
        averageMinutes: toMinutes(episodeSeconds.avg),
        longestMinutes: toMinutes(episodeSeconds.max),
        words: [...scenes.values()].reduce((sum, scene) => sum + scene.words, 0)
      },
      scenes: [...scenes.values()].map(scene => ({
        id: scene.id,
        words: scene.words,
        minutes: toMinutes(scene.seconds)
      })),
      settings: { wordsPerMinute: WORDS_PER_MINUTE, secondsPerChoice: SECONDS_PER_CHOICE, secondsPerCustomizer: SECONDS_PER_CUSTOMIZER }
    };
  }

  return { measure };
})();
