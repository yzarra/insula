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

// Small fake episode with known answers. Flow: 1 -> 2 -> 5 (end), with 1's second option jumping to 4.
const fakeChoices = {
  c1: { id: "c1", options: [
    { id: "1", label: "A", reaction: [] },
    { id: "2", label: "B", next: "4", state: { flagY: true }, compat: { Sasha: 2, Nobody: 1 }, reaction: [] }
  ] },
  c2: { id: "c2", options: [
    { id: "1", label: "C", next: "5", reaction: [
      { if: "flagX", then: [[{ text: "never set" }]] },
      { if: "flagY", then: [[{ text: "set by c1" }]] }
    ] }
  ] },
  c4: { id: "c4", options: [] }
};
const fakeEpisode = {
  episode: "fake",
  resumeAliases: {},
  beats: [
    { id: "1", type: "choice", choiceId: "c1", sceneId: "scene:fake" },
    { id: "2", type: "choice", choiceId: "c2", sceneId: "scene:fake" },
    { id: "3", type: "dialogue", lines: [["unreachable"]], sceneId: "scene:fake" },
    { id: "4", type: "choice", choiceId: "c4", sceneId: "scene:fake" },
    { id: "5", type: "conditional-dialogue", if: { choice: { episode: "fake", id: "c1", option: "9" } }, lines: [["end"]], sceneId: "scene:fake" }
  ]
};
const fakeLoaders = {
  loadChoice: async id => { if (!fakeChoices[id]) throw new Error("missing"); return fakeChoices[id]; },
  loadBranch: async () => { throw new Error("no branches in fake episode"); }
};

// Main test function that runs the analysis on fake episodes and checks the known answers.
async function test() {
  globalThis.window = globalThis;
  loadScript("client/js/cast-meta.js");
  loadScript("client/js/character-definitions.js");
  loadScript("client/js/episode-validator.js");
  loadScript("client/js/episode-analysis.js");

  const castNames = CAST_LIST;
  const problems = await EpisodeAnalysis.check(fakeEpisode, { episodeId: "fake", castNames, knownFlags: [], ...fakeLoaders });
  const has = (beat, text) => problems.some(problem => problem.beat === beat && problem.message.includes(text));
  assert(problems.length === 6, `fake episode should have 6 problems, got ${problems.length}: ${JSON.stringify(problems)}`);
  assert(has("3", "can't be reached"), "beat 3 is unreachable");
  assert(has("4", "no path to the end"), "beat 4 is a dead end");
  assert(has("4", "must have at least one option"), "the validator reports the zero-option choice");
  assert(has("2", 'flag "flagX"'), "a flag nothing sets is reported, but a flag set by an option is not");
  assert(has("1", '"Nobody"'), "a score change for a non-character is reported");
  assert(has("5", 'option "9"'), "a condition on an option that doesn't exist is reported");
  assert(problems.every(problem => problem.episode === "fake" && problem.scene === "fake"), "problems carry the episode and scene");

  const clean = {
    episode: "clean", resumeAliases: {},
    beats: [
      { id: "1", type: "dialogue", lines: [["hi"]] },
      { id: "2", type: "dialogue", lines: [["bye"]] }
    ]
  };
  assert((await EpisodeAnalysis.check(clean, { episodeId: "clean", castNames, ...fakeLoaders })).length === 0,
    "a clean linear episode has no problems");

  const unknownType = { episode: "odd", resumeAliases: {}, beats: [{ id: "1", type: "mystery" }] };
  const oddProblems = await EpisodeAnalysis.check(unknownType, { episodeId: "odd", castNames, ...fakeLoaders });
  assert(oddProblems.some(problem => problem.message === 'Unknown beat type "mystery".'), "unknown beat types are reported");
}
// End of test function for episode analysis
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
