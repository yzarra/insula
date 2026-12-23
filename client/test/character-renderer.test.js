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

// Simple assertion function for testing conditions.
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Main test function that sets up the environment and runs assertions.
async function test() {
  loadScript("customizer-assets.js");
  loadScript("character-definitions.js");
  loadScript("episode-persistence.js");

  // Set up mock API and persistence for character outfits
  const savedOutfits = {};
  globalThis.apiPut = async (path, body) => {
    savedOutfits[path.split("/").pop()] = { outfit_id: body.outfit_id };
    return { outfit: savedOutfits[path.split("/").pop()] };
  };
  globalThis.apiGet = async path => path.includes("/characters/")
    ? { character: defaultAppearance() }
    : { outfit: savedOutfits[path.split("/").pop()] || null };
  const persistence = EpisodePersistence.create({ id: 1 }, { token: "test" });
  await persistence.saveOutfit("Swimwear", "leopard");
  await persistence.saveOutfit("Formal", "cream");

  // Mock the document object for DOM manipulation within the character renderer
  globalThis.document = {
    createElement() {
      return {
        dataset: {}, style: { setProperty() {}, removeProperty() {} },
        classList: { add() {}, remove() {}, contains() { return false; } },
        appendChild(child) { this.child = child; },
        querySelector() { return this.child; }
      };
    }
  };
  globalThis.CharacterExpressions = { create: () => ({ attach() {}, setExpression() {} }) };
  globalThis.CHARACTER_LAYER_MARKUP = "";
  globalThis.getLayerElements = () => ({});

  // Track the rendered state for assertions
  let rendered;
  globalThis.reloadLayers = state => { rendered = state; };
  loadScript("character-renderer.js");

  // Create an actor and render it with the initial persistence state
  const actor = CharacterRenderer.createActor({ id: "mc" });
  await actor.render(persistence);
  assert(rendered.outfitCategory === "Swimwear" && rendered.outfitId === "leopard",
    "scene rendering uses the saved swimsuit");
  await actor.setOutfit("formal");
  assert(rendered.outfitCategory === "Formal" && rendered.outfitId === "cream",
    "changing category uses that category's saved outfit");
  await actor.setOutfit("sleepwear");
  assert(rendered.outfitCategory === "Sleepwear" && rendered.outfitId === "soft-set",
    "an unsaved category uses its default outfit");
  await actor.setOutfit("swimwear");
  assert(rendered.outfitId === "leopard", "returning to swimwear restores the saved selection");

  // Test handling of outfit loading errors
  const failingActor = CharacterRenderer.createActor({ id: "mc" });
  let error;
  try {
    await failingActor.render({ ...persistence, async loadOutfit() { throw new Error("outfit unavailable"); } });
  } catch (failure) {
    error = failure;
  }
  assert(error?.message === "outfit unavailable", "outfit loading errors are surfaced");
}

// End of test function for character renderer behavior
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
