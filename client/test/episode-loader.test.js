// Runs with Node or JavaScriptCore, without third-party test dependencies.
function readText(path) {
  if (typeof require === "function") {
    return require("node:fs").readFileSync(`${__dirname}/../../${path}`, "utf8");
  }
  return readFile(path);
}

// Loads and executes a JavaScript file in the current context.
function loadScript(path) {
  if (typeof require === "function") {
    require("node:vm").runInThisContext(readText(path), { filename: path });
  } else {
    load(path);
  }
}

// Simple assertion function for testing conditions.
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Main test function that sets up the environment and runs assertions.
async function test() {
  globalThis.window = globalThis;
  globalThis.fetch = async (path, options = {}) => {
    if (options.method === "HEAD") {
      if (typeof require !== "function") return { ok: true };
      return { ok: require("node:fs").existsSync(`${__dirname}/../${path}`) };
    }
    if (path.includes("/missing/")) return { ok: false };
    try {
      const contents = readText(`client/${path}`);
      return { ok: true, async json() { return JSON.parse(contents); } };
    } catch (error) {
      if (typeof require !== "function" || error.code === "ENOENT") return { ok: false };
      throw error;
    }
  };
  loadScript("client/js/assets/asset-catalog.js");
  loadScript("client/js/character-definitions.js");
  loadScript("client/js/episode-authoring.js");
  loadScript("client/js/episode-validator.js");
  loadScript("client/js/episode-loader.js");
  loadScript("client/data/episodes/s1e1.js");

  // Ensure episode is loaded correctly before running assertions
  const episode = await EpisodeLoader.load("s1e1");
  assert(resolveAsset("background.pond") === "images/backgrounds/ThePond_Day.png" &&
    resolveAsset("background.pond-night") === "images/backgrounds/ThePond_Night.png" &&
    resolveAsset("background.echo-chamber") === "images/backgrounds/EchoChamber.png",
    "background catalog resolves the uploaded images");
  if (typeof require === "function") {
    assert((await fetch(resolveAsset("background.pond-night"), { method: "HEAD" })).ok,
      "the night pond background exists");
  }
  const ids = episode.beats.map(beat => beat.id);
  const byId = id => episode.beats.find(beat => beat.id === id);
  assert(ids.length === 76 && new Set(ids).size === ids.length, "all episode beats have unique IDs");
  assert(ids.indexOf("11") < ids.indexOf("12") && ids.indexOf("12") < ids.indexOf("13"), "Sasha intro follows her arrival");
  
  // Claire's conversation scene check
  assert(byId("11").sceneId === byId("10").sceneId && byId("11").sceneId === "scene:claire-convo",
    "Claire's introduction of Sasha remains in Claire's conversation");
  assert(ids.indexOf("23") < ids.indexOf("24") && ids.indexOf("24") < ids.indexOf("25"), "Faith intro precedes her conversation");
  assert(byId("7").name === "Claire" && byId("7").lines.length === 5, "intro files become speaker beats");
  assert(byId("8").choiceId === "choice_01" && byId("10").choiceId === "choice_02", "original choice IDs stay stable");
  assert(byId("21").type === "type-branch" && byId("21").branchId === "branch_01", "branch references load");
  assert(byId("25").sceneId === byId("35").sceneId, "scene beats share a boundary");
  assert(byId("28").type === "narrator" && byId("34").type === "score-recap", "original late beat IDs stay stable");
  assert(episode.resumeAliases["27"] === "28", "removed placeholder has a resume destination");
  assert((await EpisodeLoader.loadChoice("s1e1", "choice_05")).options[0].reaction[0][0].speaker === null,
    "choice narration does not refer to a character");

    // Echo narration check
  assert(byId("69").type === "narrator" && !byId("69").name && byId("69").lines[0][0].startsWith("Echo:"),
    "Echo is presented as narration without a stage character");
  assert(byId("76").name === "Eric" && byId("77").name === "Théo", "the boys' introductions follow the pond entrance");
  const firstKaleighChoice = await EpisodeLoader.loadChoice("s1e1", "choice_06");
  assert(firstKaleighChoice.options[2].reaction.length === 0, "the silent response continues without added dialogue");
  assert(firstKaleighChoice.options[0].compat.Kaleigh === 1 && firstKaleighChoice.options[1].compat.Sasha === 2,
    "the first Kaleigh choice applies the authored compatibility changes");
  const echoChoice = await EpisodeLoader.loadChoice("s1e1", "choice_07");
  assert(echoChoice.options[1].compat.Faith === -1 && echoChoice.options[2].compat.Claire === -1,
    "the Echo choice applies the authored compatibility changes");

  // Missing scene check
  EpisodeAuthoring.register("missing", [scene("does-not-exist")]);
  let error = "";
  try {
    await EpisodeLoader.load("missing");
  } catch (failure) {
    error = failure.message;
  }
  assert(error.includes("Couldn't load scenes file"), "missing scene is reported");

  // Episode navigation and engine initialization check
  loadScript("client/js/episode-navigation.js");
  let save = { id: 1, current_beat_id: "27", state: {} };
  const rendered = [];
  const resets = [];
  let currentContext;
  const container = { textContent: "" };
  globalThis.document = { getElementById() { return container; } };
  globalThis.requireSession = () => ({ token: "test" });
  globalThis.resetDialogueScene = () => resets.push("reset");
  globalThis.EpisodePersistence = {
    async loadActiveSave() { return save; },
    create() {
      return {
        async saveBeatPosition(id) { save = { ...save, current_beat_id: id }; },
        getSave() { return save; }
      };
    }
  };
  // Episode state setup for the engine
  globalThis.EpisodeState = { create: () => ({ data: {}, async getProfile() { return { name: "Player" }; } }) };
  loadScript("client/js/episode-engine.js");
  for (const type of new Set(episode.beats.map(beat => beat.type))) {
    EpisodeEngine.registerBeat(type, (target, beat, ctx) => {
      rendered.push(beat.id);
      currentContext = ctx;
    });
  }
  await EpisodeEngine.init("s1e1");
  assert(save.current_beat_id === "28" && rendered.at(-1) === "28", "legacy placeholder resumes at next beat");
  await currentContext.advance();
  assert(rendered.at(-1) === "29" && resets.length === 2, "entering the intro resets the stage");

  // Reset to a specific beat and clear rendered and resets arrays for testing stage reset behavior
  save = { id: 1, current_beat_id: "25", state: {} };
  rendered.length = 0;
  resets.length = 0;
  await EpisodeEngine.init("s1e1");
  await currentContext.advance();
  assert(rendered.join(",") === "25,35" && resets.length === 1,
    "narration within a scene does not reset the stage");

  // Reset to a specific beat within a scene and test stage reset behavior
  save = { id: 1, current_beat_id: "16", state: {} };
  rendered.length = 0;
  resets.length = 0;
  await EpisodeEngine.init("s1e1");
  await currentContext.advance();
  assert(rendered.join(",") === "16,17" && resets.length === 1,
    "a choice at the start of the next scene preserves the stage");
  await currentContext.advance();
  assert(rendered.at(-1) === "18" && resets.length === 1,
    "dialogue after the choice continues the same stage");
}
// End of test function for episode loader and engine behavior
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
