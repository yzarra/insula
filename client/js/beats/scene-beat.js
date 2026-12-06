const SCENE_CHARACTER_DEFAULTS = {
  skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
  lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
  brow_style: 0, tattoo_idx: 0
};

const SCENE_LAYER_MARKUP = `
  <img id="layer-skin" class="layer" alt="" />
  <img id="layer-tattoo" class="layer" alt="" />
  <img id="layer-nose" class="layer" alt="" />
  <img id="layer-lip" class="layer" alt="" />
  <img id="layer-eye" class="layer" alt="" />
  <img id="layer-brow" class="layer" alt="" />
  <img id="layer-hair-back" class="layer" alt="" />
  <img id="layer-outfit" class="layer" alt="" />
  <img id="layer-hair-front" class="layer" alt="" />
`;

function createSceneActor(actor) {
  const side = ["left", "center", "right"].includes(actor.side) ? actor.side : "center";
  const wrapper = document.createElement("div");
  wrapper.className = `scene-actor scene-actor-${side}`;
  wrapper.dataset.actor = actor.id;

  if (actor.type === "mc" || actor.id === "MC") {
    wrapper.classList.add("scene-actor-mc");
    const character = document.createElement("div");
    character.id = "character";
    character.innerHTML = SCENE_LAYER_MARKUP;
    wrapper.appendChild(character);
  } else {
    const portrait = document.createElement("img");
    portrait.className = "scene-portrait";
    portrait.src = actor.image || "";
    portrait.alt = actor.name || actor.id;
    wrapper.appendChild(portrait);
  }

  if (actor.name) {
    const label = document.createElement("div");
    label.className = "scene-actor-name";
    label.textContent = actor.name;
    wrapper.appendChild(label);
  }

  return wrapper;
}

async function renderSceneBeat(container, beat, ctx) {
  applyBackground(beat.background);

  const actors = Array.isArray(beat.actors) ? beat.actors : [];
  const lines = Array.isArray(beat.lines) ? beat.lines : [];
  container.innerHTML = `
    <div class="scene">
      <div class="scene-stage" aria-label="Scene characters"></div>
      <div class="dialogue-box scene-dialogue-box" id="scene-dialogue-box" role="button" tabindex="0">
        <div id="scene-speaker"></div>
        <div id="scene-text"></div>
        <span class="dialogue-continue">click to continue &#9656;</span>
      </div>
    </div>
  `;

  const stage = container.querySelector(".scene-stage");
  actors.forEach(actor => stage.appendChild(createSceneActor(actor)));

  const mcActor = actors.find(actor => actor.id === "MC" || actor.type === "mc");
  let characterState = { ...SCENE_CHARACTER_DEFAULTS };
  if (mcActor) {
    try {
      const { character } = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
      if (character) characterState = { ...characterState, ...character };
    } catch (error) {
      console.error("Couldn't load the MC appearance for this scene:", error);
    }

    const layers = getLayerElements();
    reloadLayers({ ...characterState, cat_idx: 0, outfit_idx: 0 }, layers);
    MC.attach(characterState, layers);
    MC.setExpression(mcActor.expression || "neutral");
  }

  const speaker = container.querySelector("#scene-speaker");
  const text = container.querySelector("#scene-text");
  const dialogueBox = container.querySelector("#scene-dialogue-box");
  let lineIndex = 0;

  function showLine() {
    const line = lines[lineIndex];
    if (!line) {
      ctx.advance();
      return;
    }

    const expressions = { ...(line.expressions || {}) };
    if (line.speaker === "MC" && line.expression) expressions.MC = line.expression;
    Object.entries(expressions).forEach(([actorId, expression]) => {
      if (actorId === "MC") MC.setExpression(expression);
    });

    speaker.textContent = line.speaker || "";
    text.textContent = line.text || "";
  }

  function advanceLine() {
    lineIndex++;
    if (lineIndex >= lines.length) {
      ctx.advance();
      return;
    }
    showLine();
  }

  dialogueBox.addEventListener("click", advanceLine);
  dialogueBox.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      advanceLine();
    }
  });

  showLine();
}

EpisodeEngine.registerBeat("scene", renderSceneBeat);