const session = requireSession();
const saveId = localStorage.getItem("insula_active_save");
const layers = getLayerElements();

const SWIMWEAR_CATEGORY_IDX = CATEGORIES.indexOf("Swimwear");

const state = {
  skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
  lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
  brow_style: 0, tattoo_idx: 0,
  cat_idx: SWIMWEAR_CATEGORY_IDX,
  outfit_idx: 0
};

init();

async function init() {
  if (!session) return;

  if (!saveId) {
    alert("No active save selected — returning to Home.");
    window.location.href = "home.html";
    return;
  }

  let character;
  try {
    const res = await apiGet(`/api/characters/${saveId}`, session.token);
    character = res.character;
  } catch (err) {
    console.error(err);
  }

  if (!character) {
    alert("Let's finish your character first.");
    window.location.href = "customize.html";
    return;
  }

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

  try {
    const { outfit } = await apiGet(`/api/outfits/${saveId}/Swimwear`, session.token);
    if (outfit) state.outfit_idx = outfit.outfit_idx;
  } catch (err) {
    console.error(err);
  }

  reloadLayers(state, layers);
  updateLabel();

  document.getElementById("next-swimsuit-btn").addEventListener("click", () => {
    state.outfit_idx = (state.outfit_idx + 1) % OUTFITS[SWIMWEAR_CATEGORY_IDX].length;
    reloadLayers(state, layers);
    updateLabel();
  });

  document.getElementById("save-btn").addEventListener("click", saveAndFinish);
}

function updateLabel() {
  const name = OUTFITS[SWIMWEAR_CATEGORY_IDX][state.outfit_idx].replace(".png", "");
  document.getElementById("outfit-label").textContent = "Swimsuit: " + name;
}

async function saveAndFinish() {
  const btn = document.getElementById("save-btn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    await apiPut(`/api/outfits/${saveId}/Swimwear`, { outfit_idx: state.outfit_idx }, session.token);
    await apiPatch(`/api/saves/${saveId}`, { current_beat: 2 }, session.token);
    alert("Character saved! This is as far as the game goes for now.");
    window.location.href = "profile.html";
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Save";
    alert("Couldn't save: " + err.message);
  }
}