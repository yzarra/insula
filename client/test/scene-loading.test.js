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

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function element() {
  return {
    style: {},
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    attachShadow() {
      this.shadowRoot = { children: [], append(...children) { this.children.push(...children); } };
      return this.shadowRoot;
    },
    remove() { this.removed = true; }
  };
}

async function test() {
  let keyHandler;
  const overlays = [];
  const container = {
    firstElementChild: {},
    text: "Previous scene",
    querySelector() { return null; },
    cloneNode() { return { ...element(), text: this.text }; },
    contains(target) { return target === this; }
  };
  globalThis.document = {
    baseURI: "https://example.test/",
    styleSheets: [{ href: "https://example.test/css/scene.css", cssRules: [
      { cssText: '.scene { background-image: url("../images/scene.png"); }' }
    ] }],
    body: { appendChild(child) { overlays.push(child); } },
    createElement: element,
    getElementById() { return container; },
    addEventListener(type, handler) { if (type === "keydown") keyHandler = handler; },
    removeEventListener(type, handler) { if (type === "keydown" && keyHandler === handler) keyHandler = null; }
  };
  globalThis.getComputedStyle = () => ({ background: "old background" });
  loadScript("beats/beat-helpers.js");

  let finishOuter;
  let finishInner;
  const outer = withSceneLoading(() => new Promise(resolve => { finishOuter = resolve; }));
  const inner = withSceneLoading(() => new Promise(resolve => { finishInner = resolve; }));
  const overlay = overlays.at(-1);
  const [styles, snapshot, indicator] = overlay.shadowRoot.children;
  assert(overlay.className === "scene-transition" && overlay.style.background === "old background",
    "a transition retains the previous background");
  assert(styles.textContent.includes("https://example.test/images/scene.png"),
    "snapshot styles retain stylesheet-relative asset URLs");
  container.text = "New scene";
  assert(snapshot.text === "Previous scene" && snapshot.inert && snapshot.attributes["aria-hidden"] === "true",
    "the old scene remains isolated and non-interactive while the new scene changes");
  assert(indicator.hidden, "the loading indicator is initially hidden");

  let prevented = false;
  let stopped = false;
  keyHandler({ target: container, key: "Enter", preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
  assert(prevented && stopped, "keyboard activation is blocked while the transition is pending");
  await new Promise(resolve => setTimeout(resolve, 450));
  assert(!indicator.hidden && indicator.textContent === "Loading…", "long waits display an indicator");

  finishInner();
  await inner;
  assert(!overlay.removed, "the previous scene stays visible until all overlapping updates finish");
  finishOuter();
  await outer;
  assert(overlay.removed && !keyHandler, "the snapshot and input guard are removed after loading");

  await withSceneLoading(async () => {});
  const quickOverlay = overlays.at(-1);
  assert(quickOverlay.removed && quickOverlay.shadowRoot.children[2].hidden,
    "quick transitions finish without showing the indicator");

  let error;
  try {
    await withSceneLoading(async () => { throw new Error("load failed"); });
  } catch (failure) {
    error = failure;
  }
  assert(error?.message === "load failed" && overlays.at(-1).removed,
    "loading failures are propagated and do not leave a snapshot open");
}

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
