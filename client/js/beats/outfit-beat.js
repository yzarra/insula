// Cycles through outfits and saves the selected outfit

async function renderOutfitBeat(container, beat, ctx) {
  const options = outfitOptions(beat.category);
  if (options.length === 0) {
    container.innerHTML = `<p>Unknown outfit category: ${beat.category}</p>`;
    return;
  }

  // Create the outfit preview and controls
  container.innerHTML = `
    <div id="customizer">
      <div id="character">
        ${CHARACTER_LAYER_MARKUP}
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

  const characterElement = container.querySelector("#character");
  const layers = getLayerElements(characterElement);
  const state = { ...defaultAppearance(), outfitCategory: beat.category, outfitId: options[0].id };

  // Load the character appearance for the outfit preview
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

  Object.assign(state, normalizeAppearance(character));

  // Load the outfit previously saved for this category
  try {
    const { outfit } = await apiGet(`/api/outfits/${ctx.saveId}/${beat.category}`, ctx.session.token);
    if (outfit) state.outfitId = normalizeOutfit(beat.category, outfit);
  } catch (err) {
    console.error(err);
  }

  // Redraw the character and update the outfit label
  function render() {
    reloadLayers(state, layers);
    MC.attach(state, layers);
    const option = options.find(item => item.id === state.outfitId) || options[0];
    container.querySelector("#outfit-label").textContent = `${beat.category}: ${option.label}`;
  }

  render();

  // Cycle to the next outfit
  container.querySelector("#next-outfit-btn").addEventListener("click", () => {
    const currentIndex = options.findIndex(option => option.id === state.outfitId);
    state.outfitId = options[(currentIndex + 1) % options.length].id;
    render();
  });

  // Save the selected outfit and continue
  container.querySelector("#save-btn").addEventListener("click", async () => {
    const btn = container.querySelector("#save-btn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    try {
      const outfitIndex = options.findIndex(option => option.id === state.outfitId);
      await apiPut(`/api/outfits/${ctx.saveId}/${beat.category}`, {
        outfit_id: state.outfitId
      }, ctx.session.token);
      ctx.advance();
    } catch (err) {
      console.error("Outfit save failed:", err);
      btn.disabled = false;
      btn.textContent = "Save";
      alert("Couldn't save: " + err.message);
    }
  });
}

// Register the beat type with the engine
EpisodeEngine.registerBeat("outfit", renderOutfitBeat);