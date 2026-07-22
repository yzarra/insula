// customize.js
const session = requireSession();
const saveId = localStorage.getItem("insula_active_save");
const layers = getLayerElements();

const state = {
  skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
  lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
  brow_style: 0, tattoo_idx: 0
};

init();

async function init() {
  if (!session) return;

  if (!saveId) {
    alert("No active save selected — returning to Home.");
    window.location.href = "home.html";
    return;
  }

  try {
    const { character } = await apiGet(`/api/characters/${saveId}`, session.token);
    if (character) {
      Object.assign(state, {
        skin_idx: character.skin_idx,
        hair_style: character.hair_style,
        hair_color: character.hair_color,
        nose_idx: character.nose_idx,
        lip_shape: character.lip_shape,
        lip_color: character.lip_color,
        eye_shape: character.eye_shape,
        eye_color: character.eye_color,
        brow_style: character.brow_style,
        tattoo_idx: character.tattoo_idx
      });
    }
  } catch (err) {
    console.error("Couldn't load existing character:", err);
  }

  render();

  document.querySelectorAll(".cycle-btn").forEach(btn => {
    btn.addEventListener("click", () => cycle(btn.dataset.action));
  });

  document.getElementById("save-btn").addEventListener("click", saveAndContinue);
}

function render() {
  reloadLayers({ ...state, cat_idx: 0, outfit_idx: 0 }, layers);
}

function cycle(attr) {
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
}

async function saveAndContinue() {
  const btn = document.getElementById("save-btn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    await apiPut(`/api/characters/${saveId}`, state, session.token);
    window.location.href = "swimsuit.html";
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Save & Continue";
    console.error("Character save failed:", err);
    alert("Couldn't save your character: " + err.message);
  }
}