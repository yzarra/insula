const DEFAULT_CHARACTER = {
  skin_idx: 0, hair_style: 0, hair_color: 0, nose_idx: 0,
  lip_shape: 0, lip_color: 0, eye_shape: 0, eye_color: 0,
  brow_style: 0, tattoo_idx: 0
};

const TEST_SAVE_KEY = "insula_expression_test_character";
const FIELD_OPTIONS = {
  skin_idx: SKINS,
  hair_style: HAIR_STYLES,
  hair_color: HAIR_COLORS,
  nose_idx: NOSE_SHAPES,
  lip_shape: LIP_SHAPES,
  lip_color: LIP_COLORS,
  eye_shape: EYE_SHAPES,
  eye_color: EYE_COLORS,
  brow_style: BROW_STYLES,
  tattoo_idx: TATTOOS
};
const FIELD_LABELS = {
  skin_idx: "Skin tone",
  hair_style: "Hair style",
  hair_color: "Hair color",
  nose_idx: "Nose shape",
  lip_shape: "Lip shape",
  lip_color: "Lip color",
  eye_shape: "Eye shape",
  eye_color: "Eye color",
  brow_style: "Brows",
  tattoo_idx: "Tattoo"
};

function readSavedCharacter() {
  try {
    const saved = JSON.parse(localStorage.getItem(TEST_SAVE_KEY) || "null");
    if (!saved) return { ...DEFAULT_CHARACTER };

    const state = { ...DEFAULT_CHARACTER };
    Object.keys(FIELD_OPTIONS).forEach(key => {
      const value = saved[key];
      if (Number.isInteger(value) && value >= 0 && value < FIELD_OPTIONS[key].length) {
        state[key] = value;
      }
    });
    return state;
  } catch {
    return { ...DEFAULT_CHARACTER };
  }
}

let state = readSavedCharacter();
let currentExpression = "neutral";
const layers = getLayerElements();
const appearanceControls = document.getElementById("appearance-controls");
const status = document.getElementById("save-status");

Object.keys(FIELD_OPTIONS).forEach(key => {
  const button = document.createElement("button");
  button.className = "feature-button";
  button.type = "button";
  button.dataset.field = key;
  button.innerHTML = `<span>${FIELD_LABELS[key]}</span><strong></strong>`;
  button.addEventListener("click", () => {
    state[key] = (state[key] + 1) % FIELD_OPTIONS[key].length;
    render();
  });
  appearanceControls.appendChild(button);
});

function displayValue(key) {
  const value = FIELD_OPTIONS[key][state[key]];
  return value.replace(/\.png$/i, "");
}

function render() {
  reloadLayers({ ...state, cat_idx: 0, outfit_idx: 0 }, layers);
  MC.attach(state, layers);
  MC.setExpression(currentExpression);

  appearanceControls.querySelectorAll("[data-field]").forEach(button => {
    const key = button.dataset.field;
    button.querySelector("strong").textContent = displayValue(key);
    button.setAttribute("aria-label", `${FIELD_LABELS[key]}: ${displayValue(key)}. Click to change.`);
  });

  document.getElementById("expression-name").textContent = currentExpression[0].toUpperCase() + currentExpression.slice(1);
  document.querySelectorAll("[data-expression]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.expression === currentExpression));
  });
}

document.querySelectorAll("[data-expression]").forEach(button => {
  button.addEventListener("click", () => {
    currentExpression = button.dataset.expression;
    MC.setExpression(currentExpression);
    render();
  });
});

document.getElementById("save-appearance").addEventListener("click", () => {
  localStorage.setItem(TEST_SAVE_KEY, JSON.stringify(state));
  status.textContent = "Appearance saved in this browser.";
});

document.getElementById("reset-appearance").addEventListener("click", () => {
  state = { ...DEFAULT_CHARACTER };
  currentExpression = "neutral";
  localStorage.removeItem(TEST_SAVE_KEY);
  status.textContent = "Appearance reset to defaults.";
  render();
});

render();