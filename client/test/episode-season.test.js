// Runs with Node or JavaScriptCore, without third-party test dependencies.
function loadScript(path) {
  if (typeof require === "function") {
    require("node:vm").runInThisContext(require("node:fs").readFileSync(`${__dirname}/../../${path}`, "utf8"), { filename: path });
  } else {
    load(path);
  }
}

// Simple assertion function for testing conditions.
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Fake season with known answers for Kiran's compatibility.
// Quiz: age 22 gives +1, hobby "Go out" gives +1, so the quiz adds 0 to 2.
// Episode one: choice A gives +2 and goes through a type branch (Funny +3, Brave +1);
// choice B gives -1 and jumps over the type branch. A later choice gives +1 or 0.
// Beat "orphan" can never be reached.
async function test() {
  loadScript("client/js/episode-rules.js");
  loadScript("client/js/episode-season.js");

  const choices = {
    decide: {
      id: "decide",
      options: [
        { id: "a", label: "A", compat: { Kiran: 2 }, state: { met: true } },
        { id: "b", label: "B", compat: { Kiran: -1 }, next: "after" }
      ]
    },
    flirt: {
      id: "flirt",
      options: [
        { id: "x", label: "Flirt", compat: { Kiran: 1 }, next: "closing" },
        { id: "y", label: "Ignore", next: "closing" }
      ]
    },
    last: {
      id: "last",
      options: [
        { id: "x", label: "X", compat: { Kiran: 1 } },
        { id: "y", label: "Y" }
      ]
    }
  };
  const branches = {
    tb: { id: "tb", branches: { Funny: [], Brave: [] }, compat: { Funny: { Kiran: 3 }, Brave: { Kiran: 1 } } }
  };
  const quiz = {
    ageOptions: [22, 27],
    ageCompat: { "22": { Kiran: 1 } },
    zodiacOptions: ["Aries"],
    jobOptions: [{ label: "Dev" }],
    hobbyOptions: [{ label: "Go out", compat: { Kiran: 1 } }, { label: "Read" }],
    typePrefOptions: [{ label: "Funny" }, { label: "Brave" }],
    lookingForOptions: [{ label: "Love" }]
  };

  const one = {
    beats: [
      { id: "quiz", type: "profile-quiz", sceneId: "scene:one" },
      { id: "pick", type: "choice", sceneId: "scene:one", choiceId: "decide" },
      { id: "tb", type: "type-branch", sceneId: "scene:one", branchId: "tb" },
      { id: "after", type: "choice", sceneId: "scene:two", choiceId: "flirt" },
      { id: "orphan", type: "narration", sceneId: "scene:two" },
      { id: "closing", type: "narration", sceneId: "scene:two" }
    ]
  };
  const two = {
    beats: [{ id: "last", type: "choice", sceneId: "scene:three", choiceId: "last" }]
  };
  const deps = {
    loadChoice: async id => choices[id],
    loadBranch: async id => branches[id],
    loadQuiz: async () => quiz
  };
  const episodes = [
    { id: "t1", expanded: one, ...deps },
    { id: "t2", expanded: two, ...deps }
  ];
  const zodiacChange = () => ({});

  const result = await EpisodeSeason.simulate(episodes, { castNames: ["Kiran", "Theo"], zodiacChange, loadQuiz: deps.loadQuiz });
  const first = result.episodes[0];
  assert(result.exhaustive, "the season walk is exhaustive");
  assert(!first.loopDetected, "a straight episode has no loop");
  assert(JSON.stringify(first.unreachableBeats) === JSON.stringify(["orphan"]),
    `only the orphan beat is unreachable, got ${JSON.stringify(first.unreachableBeats)}`);

  assert(first.afterScenes[0].compat.Kiran.min === -1 && first.afterScenes[0].compat.Kiran.max === 7,
    `after scene one Kiran is -1 to 7, got ${JSON.stringify(first.afterScenes[0].compat.Kiran)}`);
  assert(first.end.Kiran.min === -1 && first.end.Kiran.max === 8,
    `after episode one Kiran is -1 to 8, got ${JSON.stringify(first.end.Kiran)}`);
  assert(first.end.Theo.min === 0 && first.end.Theo.max === 0, "a character nobody scores for stays at zero");
  assert(JSON.stringify(first.end.Kiran.minSteps.map(step => step.label)) === JSON.stringify(["decide: B"]),
    `minimum path is choice B only, got ${JSON.stringify(first.end.Kiran.minSteps)}`);
  assert(JSON.stringify(first.end.Kiran.maxSteps.map(step => step.label))
    === JSON.stringify(["Age 22", "Hobby: Go out", "decide: A", "tb: Funny", "flirt: Flirt"]),
    `maximum path is the best choices, got ${JSON.stringify(first.end.Kiran.maxSteps)}`);

  // Episode two carries episode one's states forward: min -1 + 0, max 8 + 1
  const season = result.season.Kiran;
  assert(season.min === -1 && season.max === 9, `season Kiran is -1 to 9 across both episodes, got ${JSON.stringify(season)}`);
  console.log("episode-season tests passed");
}

// End of test function for episode season
test().then(() => {
  if (typeof print === "function") print("Test262:AsyncTestComplete");
}).catch(error => {
  if (typeof print === "function") {
    print(String(error));
    print(error.stack || "");
    quit(1);
  }
  throw error;
});
