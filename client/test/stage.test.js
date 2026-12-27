// Runs with Node or JavaScriptCore, without third-party test dependencies.
function loadScript(file) {
  if (typeof require === "function") {
    const fs = require("node:fs");
    const vm = require("node:vm");
    vm.runInThisContext(fs.readFileSync(`${__dirname}/../js/${file}`, "utf8"), { filename: file });
  } else {
    load(`client/js/${file}`);
  }
}
loadScript("stage.js");
loadScript("episode-rules.js");
loadScript("beats/beat-helpers.js");

// Simple assertion and equality functions for testing conditions
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Helper function to create mock DOM elements for testing stage behavior
function equal(actual, expected, message) {
  assert(JSON.stringify(actual) === JSON.stringify(expected),
    `${message}: ${JSON.stringify(actual)} !== ${JSON.stringify(expected)}`);
}

// Creates a mock DOM element with basic properties and methods for testing stage interactions
function makeElement() {
  const classes = new Set();
  return {
    children: [],
    textContent: "",
    classList: { add: name => classes.add(name), contains: name => classes.has(name) },
    setAttribute() {},
    appendChild(child) { this.children.push(child); child.parentElement = this; },
    replaceChildren() { this.children = []; this.textContent = ""; },
    addEventListener(type, handler) { this[type] = handler; },
    remove() { this.removed = true; }
  };
}

// Main test function for stage behavior and dialogue scene interactions
async function test() {
  const stage = createStage();
  equal(stage, { slots: [null, null, null], lastSpoke: {}, tick: 0 }, "initial stage");
  updateStage(stage, "a");
  updateStage(stage, "b");
  updateStage(stage, "c");
  equal(stage.slots, ["b", "a", "c"], "center-left-right order");
  updateStage(stage, "a");
  const beforeNarration = JSON.stringify(stage);
  updateStage(stage, null);
  assert(JSON.stringify(stage) === beforeNarration, "narration must not change stage or tick");
  updateStage(stage, "d");
  equal(stage.slots, ["d", "a", "c"], "least recent speaker is evicted");
  updateStage(stage, "b");
  equal(stage.slots, ["d", "a", "b"], "evicted speaker re-enters in least recent slot");
  resetStage(stage);
  equal(stage, { slots: [null, null, null], lastSpoke: {}, tick: 0 }, "reset");
  updateStage(stage, "__proto__");
  assert(stage.lastSpoke.__proto__ === 1, "speaker IDs must be own keys");
  equal(createStage(1).slots, [null], "custom size");

  // Set up character definitions, mock DOM, and character renderer for dialogue scene tests
  const definitions = Object.fromEntries(["a", "b", "c", "d"].map(id => [id, {
    id, name: id, expressions: ["happy"]
  }]));
  // Mock the document and character renderer to simulate the environment for dialogue scenes
  globalThis.CharacterDefinitions = { get: id => definitions[String(id || "").toLowerCase()] };
  const overlays = [];
  globalThis.document = {
    body: { style: {}, appendChild(element) { overlays.push(element); } },
    createElement: makeElement,
    getElementById() { return null; }
  };
  globalThis.CharacterRenderer = {
    createActor(spec) {
      return {
        id: spec.id, side: spec.side, element: makeElement(),
        async render() {},
        setExpression(value) { this.expression = value; },
        setOutfit(value) { this.outfit = value; }
      };
    }
  };
  // Set up mock asset resolver and stage elements for dialogue scene rendering
  globalThis.resolveAsset = path => path;
  const stageElement = makeElement();
  const box = makeElement();
  const speaker = makeElement();
  const text = makeElement();
  const extra = makeElement();
  const container = { querySelectorAll: () => [] };
  const root = { parentElement: container, querySelector: () => stageElement, querySelectorAll: () => [] };
  box.closest = () => root;
  const scene = { box, speaker, text, extra, actors: new Map() };
  container.dialogueScene = { root, scene, stage: createStage(), entries: Array(3).fill(null) };
  const ctx = { async getProfile() { return { name: "Player" }; }, advance() {} };
  await createDialogueScene(container, {}, ctx);
  await scene.showSpeaker("A");
  const first = scene.actors.get("a");

  // Verify that the first speaker is correctly assigned to the center stage slot
  assert(first.side === "center", "first speaker renders in center");
  await scene.showSpeaker("b");
  await scene.showSpeaker("c");
  await scene.showSpeaker("a");
  await scene.showSpeaker(null);

  // Verify that repeated speakers and narration do not replace existing stage actors
  assert(scene.actors.get("a") === first, "narration and repeat speakers preserve sprites");
  await scene.showSpeaker("d");
  equal(container.dialogueScene.stage.slots, ["d", "a", "c"], "renderer follows LRU stage");
  assert(scene.actors.get("d").side === "left", "replacement keeps evicted slot");

  // Verify that the stage correctly applies exit and enter animations for replaced actors
  assert(stageElement.children[1].classList.contains("scene-actor-exit"), "replacement fades out");
  assert(stageElement.children[3].classList.contains("scene-actor-enter"), "replacement fades in");
  await createDialogueScene(container, {}, ctx);
  equal(container.dialogueScene.stage.slots, ["d", "a", "c"], "next dialogue preserves stage");
  await createDialogueScene(container, {}, ctx, true);
  equal(container.dialogueScene.stage.slots, [null, null, null], "new scene resets stage");
  assert(stageElement.children.length === 0, "new scene clears rendered sprites");

  // Set up episode engine and register beat renderers for testing scene and dialogue beats
  const renderers = {};
  globalThis.EpisodeEngine = { registerBeat(type, renderer) { renderers[type] = renderer; } };
  loadScript("beats/scene-beat.js");
  loadScript("beats/dialogue-beat.js");
  await renderers.scene(container, {
    lines: [
      { speaker: "a", text: "Hello", expression: "happy" },
      { speaker: null, text: "Narration" },
      { speaker: "b", text: "Hi" }
    ]
  }, ctx);
  // Verify that the initial scene rendering places the first speaker correctly on the stage
  equal(container.dialogueScene.stage.slots, [null, "a", null], "scene first line");
  assert(scene.actors.get("a").expression === "happy", "scene applies speaker expression");
  box.onclick();
  for (let i = 0; i < 30; i++) await Promise.resolve();
  equal(container.dialogueScene.stage.slots, [null, "a", null], "scene narration keeps speaker");
  box.onclick();
  for (let i = 0; i < 30; i++) await Promise.resolve();
  equal(container.dialogueScene.stage.slots, ["b", "a", null], "scene adds next speaker");

  // Test rendering of narrator and speaker beats and their impact on the stage
  await renderers.narrator(container, { type: "narrator", name: "a", portraitSize: "large", lines: [["Narration"]] }, ctx);
  equal(container.dialogueScene.stage.slots, ["b", "a", null], "narrator beat preserves stage");
  await renderers.speaker(container, { type: "speaker", name: "c", lines: [["Hello"]] }, ctx);
  equal(container.dialogueScene.stage.slots, ["b", "a", "c"], "speaker beat continues stage");
  await renderers.speaker(container, { type: "speaker", name: "c", lines: [["Hello {name}"]] }, ctx);
  assert(text.children[text.children.length - 1].textContent === "Hello Player", "dialogue substitutes the player's name");
  playSceneDialogueGroups(scene, [[{ speaker: "d", text: "Hi" }]], () => {});
  for (let i = 0; i < 30; i++) await Promise.resolve();
  equal(container.dialogueScene.stage.slots, ["b", "d", "c"], "choice dialogue evicts least recent speaker");

  // Conditional dialogue plays on the stage or advances when the condition is false.
  let conditionalAdvances = 0;
  const conditionalCtx = {
    state: { choices: { s1e1: { choice_08: "2" } } },
    async getProfile() { return { name: "Player", job: "Software Developer" }; },
    advance() { conditionalAdvances++; }
  };
  const conditionalBeat = { reaction: [{
    if: { job: "Software Developer", choice: { episode: "s1e1", id: "choice_08", option: "2" } },
    then: [[{ speaker: "a", text: "Hi {name}" }]]
  }] };
  await renderers["conditional-dialogue"](container, conditionalBeat, conditionalCtx);
  for (let i = 0; i < 30; i++) await Promise.resolve();
  assert(scene.text.textContent === "Hi Player", "conditional dialogue renders and substitutes the player's name");
  box.onclick();
  assert(conditionalAdvances === 1, "conditional dialogue advances when finished");
  await renderers["conditional-dialogue"](container, conditionalBeat, {
    ...conditionalCtx, async getProfile() { return { job: "Vet" }; }
  });
  assert(conditionalAdvances === 2, "unmatched conditional dialogue advances without showing a line");

  // Test rendering of choice beats and stage behavior with preceding portraits
  loadScript("beats/choice-beat.js");
  resetDialogueScene(container);
  const options = makeElement();
  options.querySelectorAll = () => options.children;
  extra.querySelector = () => options;
  const portraitRoot = { parentElement: container };
  container.dialoguePortrait = { root: portraitRoot, characterId: "a" };
  const choiceCtx = {
    ...ctx,
    async loadChoice() {
      return { id: "choice", options: [{ id: "1", label: "Continue", reaction: [[{ speaker: "a", text: "First line" }]] }] };
    },
    async recordChoice() {},
    getRecordedChoice() { return null; }
  };

  // Render a choice beat and verify that the preceding portrait is correctly placed on the stage
  await renderers.choice(container, { choiceId: "choice" }, choiceCtx);
  equal(container.dialogueScene.stage.slots, [null, "a", null], "choice brings the preceding portrait onto the stage");
  assert(options.children.length === 1, "choice buttons remain available");
  portraitRoot.parentElement = null;
  await renderers.choice(container, { choiceId: "choice" }, choiceCtx);
  equal(container.dialogueScene.stage.slots, [null, "a", null], "following choices preserve the existing stage");
  let stopped = false;
  options.children[0].click({ stopPropagation() { stopped = true; } });
  for (let i = 0; i < 30; i++) await Promise.resolve();
  assert(stopped && scene.text.textContent === "First line",
    "selecting a choice stops the click and displays its first reaction line");

  // Keep the scene hidden until each line's character images are ready.
  let resolveImage;
  let rejectImage;
  let decodeCount = 0;
  const image = {
    src: "character.png",
    decode() {
      decodeCount++;
      return new Promise((resolve, reject) => { resolveImage = resolve; rejectImage = reject; });
    }
  };
  container.querySelectorAll = () => [image];
  const loadingScene = renderers.scene(container, {
    lines: [
      { speaker: "a", text: "First", expression: "happy" },
      { speaker: "a", text: "Second", expression: "happy" },
      { speaker: "b", text: "Third" }
    ]
  }, ctx);
  for (let i = 0; i < 30 && decodeCount < 1; i++) await Promise.resolve();
  assert(decodeCount === 1 && scene.text.textContent === "" && !overlays.at(-1).removed,
    "the first line remains hidden behind the loading screen until its image is decoded");
  resolveImage();
  await loadingScene;
  assert(scene.text.textContent === "First" && overlays.at(-1).removed,
    "the first line appears and the loading screen closes when the image is ready");
  image.src = "character-happy.png";
  box.onclick();
  for (let i = 0; i < 30 && decodeCount < 2; i++) await Promise.resolve();
  box.onclick();
  assert(decodeCount === 2 && scene.text.textContent === "First" && !overlays.at(-1).removed,
    "the next line waits for its image and ignores extra clicks while loading");
  resolveImage();
  for (let i = 0; i < 30; i++) await Promise.resolve();
  assert(scene.text.textContent === "Second" && overlays.at(-1).removed,
    "the next line appears once the image is ready");
  image.src = "another-character.png";
  box.onclick();
  for (let i = 0; i < 30 && decodeCount < 3; i++) await Promise.resolve();
  rejectImage(new Error("network error"));
  for (let i = 0; i < 30; i++) await Promise.resolve();
  assert(scene.text.textContent.includes("Couldn't load image") && overlays.at(-1).removed,
    "image errors are shown and do not leave the loading screen stuck");
  container.querySelectorAll = () => [];

  let backgroundCount = 0;
  globalThis.Image = class {
    constructor() { backgroundCount++; }
    decode() {
      return new Promise((resolve, reject) => { resolveImage = resolve; rejectImage = reject; });
    }
  };
  const background = applyBackground("pond.png");
  assert(!document.body.style.backgroundImage, "the background is not applied before it is decoded");
  resolveImage();
  await background;
  await applyBackground("pond.png");
  assert(document.body.style.backgroundImage === "url(pond.png)" && backgroundCount === 1,
    "the decoded background is applied and reused");
  const failedBackground = preloadSceneImage("missing.png");
  rejectImage(new Error("network error"));
  let backgroundError;
  try {
    await failedBackground;
  } catch (error) {
    backgroundError = error;
  }
  assert(backgroundError?.message.includes("missing.png"), "background loading errors identify the image");
  const retriedBackground = preloadSceneImage("missing.png");
  resolveImage();
  await retriedBackground;
  assert(backgroundCount === 3, "a failed background can be retried");

  // Validate that the episode validator correctly identifies unknown scene speakers
  loadScript("episode-validator.js");
  await EpisodeValidator.validate({ beats: [{
    id: "1", type: "scene", lines: [
      { speaker: "a", expression: "happy", text: "Hello" },
      { speaker: null, expressions: { b: "happy" }, text: "Narration" }
    ]
  }] }, { episodeId: "test" });
  let validationError = "";
  try {
    await EpisodeValidator.validate({ beats: [{
      id: "1", type: "scene", lines: [{ speaker: "missing", text: "Hello" }]
    }] }, { episodeId: "test" });
  } catch (error) {
    validationError = error.message;
  }
  assert(validationError.includes("unknown character ID"), "unknown scene speakers are rejected");
}

// End of test function for stage behavior and dialogue scene interactions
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
