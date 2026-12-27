// Dashboard for episode validation and length. Reads only the published episode files, never save data.
(() => {
  // Add a new episode ID here when it is published
  const EPISODE_IDS = ["s1e1"];
  const QUIZ_PATH = "data/quiz/s1-profile.json";

  const select = document.getElementById("episode-select");
  const runButton = document.getElementById("run-report");
  const statusLine = document.getElementById("status");
  const validationEl = document.getElementById("validation");
  const lengthEl = document.getElementById("length");
  const compatEl = document.getElementById("compat");

  // Adds an element with optional text to a parent
  function el(parent, tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  // Loads an episode's authoring script once, so its beats are registered
  function ensureEpisodeScript(id) {
    if (window.EpisodeAuthoring?.getBeats(id)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `data/episodes/${id}.js`;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load data/episodes/${id}.js`));
      document.head.append(script);
    });
  }

  // Shared loaders for choices, type branches and the profile quiz
  function loaders(id) {
    return {
      loadChoice: choiceId => EpisodeLoader.loadChoice(id, choiceId),
      loadBranch: branchId => EpisodeLoader.loadBranch(id, branchId),
      loadQuiz: () => fetch(QUIZ_PATH).then(response => response.json())
    };
  }

  function renderValidation(problems) {
    validationEl.replaceChildren();
    if (problems.length === 0) {
      el(validationEl, "p", "No problems found.").className = "ok";
      return;
    }
    el(validationEl, "p", `${problems.length} problem(s) found.`).className = "bad";
    const list = el(validationEl, "ul");
    for (const problem of problems) {
      const location = [problem.episode, problem.scene, problem.beat].filter(Boolean).join(" / ");
      const item = el(list, "li");
      el(item, "strong", location || "(episode)");
      item.append(` ${problem.message}`);
    }
  }

  function table(parent, headers, rows) {
    const wrapper = el(parent, "table");
    const head = el(wrapper, "tr");
    headers.forEach(header => el(head, "th", header));
    for (const row of rows) {
      const tr = el(wrapper, "tr");
      row.forEach(cell => el(tr, "td", String(cell)));
    }
  }

  function renderLength(length) {
    lengthEl.replaceChildren();
    if (length.loopDetected) {
      el(lengthEl, "p", "A branch loops back to an earlier beat, so its length is counted once.").className = "bad";
    }
    const { episode, scenes, settings } = length;
    el(lengthEl, "h3", "Episode");
    table(lengthEl, ["Shortest (min)", "Average (min)", "Longest (min)", "Words"],
      [[episode.shortestMinutes, episode.averageMinutes, episode.longestMinutes, episode.words]]);
    el(lengthEl, "h3", "Scenes");
    el(lengthEl, "p", "Scene minutes count every option and branch in the scene, not a single path.").className = "muted";
    table(lengthEl, ["Scene", "Words", "Minutes"],
      scenes.map(scene => [scene.id, scene.words, scene.minutes]));
    el(lengthEl, "p",
      `Estimate: ${settings.wordsPerMinute} words per minute, ${settings.secondsPerChoice}s per choice, ${settings.secondsPerCustomizer}s per customizer screen.`
    ).className = "muted";
  }

  // Formats a list of steps as "label +n" joined by commas
  function describeSteps(steps) {
    if (steps.length === 0) return "(no change)";
    return steps.map(step => `${step.label} ${step.change >= 0 ? "+" : ""}${step.change}`).join(", ");
  }

  // Shows each character's min and max after the episode, and after each scene
  function renderCompat(season) {
    compatEl.replaceChildren();
    el(compatEl, "p", "Exhaustive: every branch of the episode is walked, so these are true minimum and maximum values.").className = "muted";
    el(compatEl, "h3", "Episode end");
    const names = Object.keys(season.episodes[0].end);
    table(compatEl, ["Character", "Min", "Max", "Path to min", "Path to max"],
      names.map(name => {
        const range = season.episodes[0].end[name];
        return [name, range.min, range.max, describeSteps(range.minSteps), describeSteps(range.maxSteps)];
      }));
    const episode = season.episodes[0];
    for (const scene of episode.afterScenes) {
      el(compatEl, "h3", `After ${scene.id}`);
      table(compatEl, ["Character", "Min", "Max"],
        names.map(name => [name, scene.compat[name].min, scene.compat[name].max]));
    }
    if (episode.unreachableBeats.length > 0) {
      el(compatEl, "p", `Unreachable beats skipped: ${episode.unreachableBeats.join(", ")}`).className = "bad";
    }
  }

  async function runReport() {
    const id = select.value;
    runButton.disabled = true;
    statusLine.textContent = "Running...";
    try {
      await ensureEpisodeScript(id);
      const expanded = await EpisodeLoader.expand(id);
      const deps = loaders(id);

      // Validator errors arrive as one combined error, so show the whole message
      const problems = [];
      try {
        await EpisodeLoader.load(id);
      } catch (error) {
        problems.push({ episode: id, scene: "", beat: "", message: `Validator: ${error.message}` });
      }
      problems.push(...await EpisodeAnalysis.check(expanded, { episodeId: id, castNames: CAST_LIST, knownFlags: [], ...deps }));
      renderValidation(problems);

      const length = await EpisodeLength.measure(expanded, deps);
      renderLength(length);

      // Compatibility changes come from the zodiac table in compatibility.js
      const zodiacChange = sign => Object.fromEntries(
        CAST_LIST.map(name => [name, zodiacCompatScore(sign, CHARACTER_ZODIAC[name])])
      );
      const season = await EpisodeSeason.simulate([{ id, expanded, ...deps }],
        { castNames: CAST_LIST, zodiacChange, loadQuiz: deps.loadQuiz });
      renderCompat(season);
      statusLine.textContent = `Report for ${id} ran at ${new Date().toLocaleTimeString()}.`;
    } catch (error) {
      statusLine.textContent = `Report failed: ${error.message}`;
    } finally {
      runButton.disabled = false;
    }
  }

  for (const id of EPISODE_IDS) {
    const option = el(select, "option", id);
    option.value = id;
  }
  runButton.addEventListener("click", runReport);
})();
