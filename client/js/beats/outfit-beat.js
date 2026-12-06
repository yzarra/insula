async function renderOutfitBeat(container, beat, ctx) {
  const categoryIdx = CATEGORIES.indexOf(beat.category);

  container.innerHTML = `
    <div id="customizer">
      <div id="character">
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

      <div id="right-panel" class="panel">
        <button class="cycle-btn" id="next-outfit-btn">Next ${beat.category}</button>
        <button class="text-btn" id="save-btn">Save</button>
      </div>

      <div id="bottom-bar">
        <span id="outfit-label">${beat.category}: —</span>
      </div>
    </div>
  `;

  const layers = getLayerElements();

  const state = {
    skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
    lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
    brow_style: 0, tattoo_idx: 0,
    cat_idx: categoryIdx,
    outfit_idx: 0
  };

  let character;
  try {
    const res = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
    character = res.character;
  } catch (err) {
    console.error(err);
  }

  if (!character) {
    container.innerHTML = "<p>Her look hasn't been created yet.</p>";
    return;
  }

  Object.assign(state, {
    skin_idx: character.skin_idx, hair_style: character.hair_style,
    hair_color: character.hair_color, nose_idx: character.nose_idx,
    lip_shape: character.lip_shape, lip_color: character.lip_color,
    eye_shape: character.eye_shape, eye_color: character.eye_color,
    brow_style: character.brow_style, tattoo_idx: character.tattoo_idx
  });

  try {
    const { outfit } = await apiGet(`/api/outfits/${ctx.saveId}/${beat.category}`, ctx.session.token);
    if (outfit) state.outfit_idx = outfit.outfit_idx;
  } catch (err) {
    console.error(err);
  }

  function render() {
    reloadLayers(state, layers);
    MC.attach(state, layers);
    const name = OUTFITS[categoryIdx][state.outfit_idx].replace(".png", "");
    container.querySelector("#outfit-label").textContent = `${beat.category}: ${name}`;
  }

  render();

  container.querySelector("#next-outfit-btn").addEventListener("click", () => {
    state.outfit_idx = (state.outfit_idx + 1) % OUTFITS[categoryIdx].length;
    render();
  });

  container.querySelector("#save-btn").addEventListener("click", async () => {
    const btn = container.querySelector("#save-btn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    try {
      await apiPut(`/api/outfits/${ctx.saveId}/${beat.category}`, { outfit_idx: state.outfit_idx }, ctx.session.token);
      ctx.advance();
    } catch (err) {
      console.error("Outfit save failed:", err);
      btn.disabled = false;
      btn.textContent = "Save";
      alert("Couldn't save: " + err.message);
    }
  });
}

EpisodeEngine.registerBeat("outfit", renderOutfitBeat);