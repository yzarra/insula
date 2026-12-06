// Test character appearance and expressions in a browser-only preview

const DEFAULT_CHARACTER = defaultAppearance();

// variables
const TEST_SAVE_KEY = "insula_expression_test_character";
const FIELD_LABELS = {
  skin: "Skin tone",
  hairStyle: "Hair style",
  hairColor: "Hair color",
  nose: "Nose shape",
  lipShape: "Lip shape",
  lipColor: "Lip color",
  eyeShape: "Eye shape",
  eyeColor: "Eye color",
  browStyle: "Brows",
  tattoo: "Tattoo"
};

// functions
// Read the saved character appearance from localStorage, or return defaults
function readSavedCharacter() {
  try {
    const saved = JSON.parse(localStorage.getItem(TEST_SAVE_KEY) || "null");
    if (!saved) return { ...DEFAULT_CHARACTER };

    return normalizeAppearance(saved);
  } catch {
    return { ...DEFAULT_CHARACTER };
  }
}

// Write the character appearance to localStorage
let state = readSavedCharacter();
let currentExpression = "neutral";
const layers = getLayerElements();
const appearanceControls = document.getElementById("appearance-controls");
const status = document.getElementById("save-status");

// Create buttons for each appearance field
Object.keys(FIELD_LABELS).forEach(key => {
  const button = document.createElement("button");
  button.className = "feature-button";
  button.type = "button";
  button.dataset.field = key;
  button.innerHTML = `<span>${FIELD_LABELS[key]}</span><strong></strong>`;
  button.addEventListener("click", () => {
    state = cycleAppearance(state, key);
    render();
  });
  appearanceControls.appendChild(button);
});

// Get the label for the active appearance choice
function displayValue(key) {
  return appearanceOptions(key).find(option => option.id === state[key]).label;
}

// Redraw the character and update control labels
function render() {
  reloadLayers({ ...state, outfitCategory: "Swimwear", outfitId: outfitOptions("Swimwear")[0].id }, layers);
  MC.attach(state, layers);
  MC.setExpression(currentExpression);

  // Update the appearance control labels and aria-labels
  appearanceControls.querySelectorAll("[data-field]").forEach(button => {
    const key = button.dataset.field;
    button.querySelector("strong").textContent = displayValue(key);
    button.setAttribute("aria-label", `${FIELD_LABELS[key]}: ${displayValue(key)}. Click to change.`);
  });

  // Update the expression display and button states
  document.getElementById("expression-name").textContent = currentExpression[0].toUpperCase() + currentExpression.slice(1);
  document.querySelectorAll("[data-expression]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.expression === currentExpression));
  });
}

// Change the character's expression when an expression button is clicked
document.querySelectorAll("[data-expression]").forEach(button => {
  button.addEventListener("click", () => {
    currentExpression = button.dataset.expression;
    MC.setExpression(currentExpression);
    render();
  });
});

// Save the character appearance to localStorage
document.getElementById("save-appearance").addEventListener("click", () => {
  localStorage.setItem(TEST_SAVE_KEY, JSON.stringify(state));
  status.textContent = "Appearance saved in this browser.";
});

// Reset the character appearance to defaults and clear the saved state
document.getElementById("reset-appearance").addEventListener("click", () => {
  state = { ...DEFAULT_CHARACTER };
  currentExpression = "neutral";
  localStorage.removeItem(TEST_SAVE_KEY);
  status.textContent = "Appearance reset to defaults.";
  render();
});

render();