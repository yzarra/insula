async function renderCustomizerBeat(container, beat, ctx) {
  container.innerHTML = `
    <div id="customizer">
      <div id="character" class="zoomed">
        <img id="layer-skin"       class="layer" src="" alt="" />
        <img id="layer-tattoo"     class="layer" src="" alt="" />
        <img id="layer-nose"       class="layer" src="" alt="" />
        <img id="layer-lip"        class="layer" src="" alt="" />
        <img id="layer-eye"        class="layer" src="" alt="" />
        <img id="layer-brow"       class="layer" src="" alt="" />
        <img id="layer-hair-back"  class="layer" src="" alt="" />
        <img id="layer-outfit"     class="layer" src="" alt="" />
        <img id="layer-hair-front" class="layer" src="" alt="" />
      </div>

      <div id="left-panel" class="panel">
        <button class="cycle-btn" data-action="skin_idx">Skin Tone</button>
        <button class="cycle-btn" data-action="hair_color">Hair Color</button>
        <button class="cycle-btn" data-action="hair_style">Hair Style</button>
        <button class="cycle-btn" data-action="eye_color">Eye Color</button>
        <button class="cycle-btn" data-action="eye_shape">Eye Shape</button>
        <button class="cycle-btn" data-action="nose_idx">Nose Shape</button>
        <button class="cycle-btn" data-action="brow_style">Brows</button>
        <button class="cycle-btn" data-action="lip_shape">Lip Shape</button>
        <button class="cycle-btn" data-action="lip_color">Lipstick</button>
        <button class="cycle-btn" data-action="tattoo_idx">Tattoos</button>
      </div>

      <div id="right-panel" class="panel">
        <button class="text-btn" id="save-btn">Save &amp; Continue</button>
      </div>
    </div>
  `;

  const layers = getLayerElements();

  const state = {
    skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
    lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
    brow_style: 0, tattoo_idx: 0
  };

  try {
    const { character } = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
    if (character) {
      Object.assign(state, {
        skin_idx: character.skin_idx, hair_style: character.hair_style,
        hair_color: character.hair_color, nose_idx: character.nose_idx,
        lip_shape: character.lip_shape, lip_color: character.lip_color,
        eye_shape: character.eye_shape, eye_color: character.eye_color,
        brow_style: character.brow_style, tattoo_idx: character.tattoo_idx
      });
    }
  } catch (err) {
    console.error("Couldn't load existing character:", err);
  }

  function render() {
    reloadLayers({ ...state, cat_idx: 0, outfit_idx: 0 }, layers);
    MC.attach(state, layers);
  }

  render();

  container.querySelectorAll(".cycle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const attr = btn.dataset.action;
      if (attr === "skin_idx")   state.skin_idx   = (state.skin_idx + 1) % SKINS.length;
      else if (attr === "hair_style") state.hair_style = (state.hair_style + 1) % HAIR_STYLES.length;
      else if (attr === "hair_color") state.hair_color = (state.hair_color + 1) % HAIR_COLORS.length;
      else if (attr === "nose_idx")   state.nose_idx   = (state.nose_idx + 1) % NOSE_SHAPES.length;
      else if (attr === "lip_shape")  state.lip_shape  = (state.lip_shape + 1) % LIP_SHAPES.length;
      else if (attr === "lip_color")  state.lip_color  = (state.lip_color + 1) % LIP_COLORS.length;
      else if (attr === "eye_shape")  state.eye_shape  = (state.eye_shape + 1) % EYE_SHAPES.length;
      else if (attr === "eye_color")  state.eye_color  = (state.eye_color + 1) % EYE_COLORS.length;
      else if (attr === "brow_style") state.brow_style = (state.brow_style + 1) % BROW_STYLES.length;
      else if (attr === "tattoo_idx") state.tattoo_idx = (state.tattoo_idx + 1) % TATTOOS.length;
      render();
    });
  });

  container.querySelector("#save-btn").addEventListener("click", async () => {
    const btn = container.querySelector("#save-btn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    try {
      await apiPut(`/api/characters/${ctx.saveId}`, state, ctx.session.token);
      ctx.advance();
    } catch (err) {
      console.error("Character save failed:", err);
      btn.disabled = false;
      btn.textContent = "Save & Continue";
      alert("Couldn't save your character: " + err.message);
    }
  });
}

EpisodeEngine.registerBeat("customizer", renderCustomizerBeat);