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

// Main test function that checks the score recap is never saved as the resume point.
async function test() {
  loadScript("client/js/episode-navigation.js");

  const beats = [
    { id: "1", type: "dialogue" },
    { id: "2", type: "score-recap" },
    { id: "3", type: "dialogue" }
  ];
  const saves = [];
  const persistence = { saveBeatPosition: async beatId => { saves.push(beatId); } };

  const navigation = EpisodeNavigation.create(beats, "1", persistence, () => {});
  await navigation.advance();
  assert(navigation.currentBeatId === "2", "advancing reaches the score recap");
  assert(saves.length === 0, `no save should be made for the score recap, got ${JSON.stringify(saves)}`);

  await navigation.advance();
  assert(JSON.stringify(saves) === JSON.stringify(["3"]), `beats after the recap are saved, got ${JSON.stringify(saves)}`);
}
// End of test function for episode navigation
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
