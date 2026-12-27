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

// Builds a string of the given word count.
function words(count) {
  return Array(count).fill("word").join(" ");
}

// Fake episode with known timings at 200 words per minute (300 words = 1 minute).
// Start: 200 words (60s). Choice: 5s. Option A: 100 words (30s).
// Option B: 100 words (30s) plus 200 conditional words (60s, only shown sometimes).
async function test() {
  loadScript("client/js/episode-length.js");

  const choices = {
    decide: {
      id: "decide",
      options: [
        { id: "a", label: "A", reaction: [[{ speaker: "x", text: words(100) }]], next: "end" },
        { id: "b", label: "B", reaction: [[{ speaker: "x", text: words(100) }], { if: "flag", then: [[{ speaker: "x", text: words(200) }]] }] }
      ]
    }
  };
  const fake = {
    beats: [
      { id: "start", type: "narration", sceneId: "scene:one", text: words(200) },
      { id: "pick", type: "choice", sceneId: "scene:one", choiceId: "decide" },
      { id: "end", type: "narration", sceneId: "scene:one", text: "" }
    ]
  };
  const deps = { loadChoice: async id => choices[id], loadBranch: async () => null, loadQuiz: null };

  const result = await EpisodeLength.measure(fake, deps);
  assert(!result.loopDetected, "a straight episode has no loop");
  assert(result.episode.shortestMinutes === 1.6, `shortest is 95s (1.6 min), got ${result.episode.shortestMinutes}`);
  assert(result.episode.averageMinutes === 1.6, `average is 95s (1.6 min), got ${result.episode.averageMinutes}`);
  assert(result.episode.longestMinutes === 2.6, `longest is 155s (2.6 min), got ${result.episode.longestMinutes}`);
  assert(result.episode.words === 600, `authored words include both options, got ${result.episode.words}`);
  assert(result.scenes.length === 1 && result.scenes[0].minutes === 3.1,
    `scene total includes every option (185s, 3.1 min), got ${JSON.stringify(result.scenes)}`);

  // A beat that jumps back to the start must be reported as a loop, not hang
  const looping = {
    beats: [
      { id: "start", type: "narration", sceneId: "scene:loop", text: words(300) },
      { id: "pick", type: "choice", sceneId: "scene:loop", choiceId: "back" }
    ]
  };
  const loopDeps = {
    loadChoice: async () => ({ id: "back", options: [{ id: "a", label: "A", reaction: [], next: "start" }] }),
    loadBranch: async () => null,
    loadQuiz: null
  };
  const loopResult = await EpisodeLength.measure(looping, loopDeps);
  assert(loopResult.loopDetected, "a jump back to an earlier beat is reported as a loop");

  console.log("episode-length tests passed");
}

// End of test function for episode length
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
