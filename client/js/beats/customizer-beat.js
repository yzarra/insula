// Create or edit the main character appearance

// render the customizer beat for the main character
async function renderCustomizerBeat(container, beat, ctx) {
  // Create the customizer controls and character preview
  container.innerHTML = `
    <div id="customizer">
      <div id="character" class="zoomed">
        ${CHARACTER_LAYER_MARKUP}
      </div>

      <div id="left-panel" class="panel">
        <button class="cycle-btn" data-action="skin">Skin Tone</button>
        <button class="cycle-btn" data-action="hairColor">Hair Color</button>
        <button class="cycle-btn" data-action="hairStyle">Hair Style</button>
        <button class="cycle-btn" data-action="eyeColor">Eye Color</button>
        <button class="cycle-btn" data-action="eyeShape">Eye Shape</button>
        <button class="cycle-btn" data-action="nose">Nose Shape</button>
        <button class="cycle-btn" data-action="browStyle">Brows</button>
        <button class="cycle-btn" data-action="lipShape">Lip Shape</button>
        <button class="cycle-btn" data-action="lipColor">Lipstick</button>
        <button class="cycle-btn" data-action="tattoo">Tattoos</button>
      </div>

      <div id="right-panel" class="panel">
        <button class="text-btn" id="save-btn">Save &amp; Continue</button>
      </div>
    </div>
  `;

  // Get the character element and its layer elements
  const characterElement = container.querySelector("#character");
  const layers = getLayerElements(characterElement);

  // Start with defaults and load the saved appearance
  const state = defaultAppearance();

  // Load the character appearance from the save file if it exists
  try {
    const { character } = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
    if (character) Object.assign(state, normalizeAppearance(character));
  } catch (err) {
    console.error("Couldn't load existing character:", err);
  }

  // Redraw the character after appearance changes
  function render() {
    reloadLayers({ ...state, outfitCategory: "Swimwear", outfitId: outfitOptions("Swimwear")[0].id }, layers);
    MC.attach(state, layers);
  }

  render();

  // Cycle an appearance field when its button is clicked
  container.querySelectorAll(".cycle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const field = btn.dataset.action;
      Object.assign(state, cycleAppearance(state, field));
      render();
    });
  });

  // Save the appearance and continue
  container.querySelector("#save-btn").addEventListener("click", async () => {
    const btn = container.querySelector("#save-btn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    try {
      await apiPut(`/api/characters/${ctx.saveId}`, { appearance: state }, ctx.session.token);
      ctx.advance();
    } catch (err) {
      console.error("Character save failed:", err);
      btn.disabled = false;
      btn.textContent = "Save & Continue";
      alert("Couldn't save your character: " + err.message);
    }
  });
}

// Register the customizer beat with the episode engine
EpisodeEngine.registerBeat("customizer", renderCustomizerBeat);