// Controls the main character's expression and face layers

const MC = (() => { // maps expression names of file
  const EXPRESSION_FEATURES = {
    neutral: { brows: "Neutral", eyes: "Neutral", nose: "Neutral", mouth: "Neutral" },
    sad: { brows: "Sad", eyes: "Sad", nose: "Neutral", mouth: "Sad" },
    happy: { brows: "Neutral", eyes: "Happy", nose: "Neutral", mouth: "Happy" },
    angry: { brows: "Angry", eyes: "Angry", nose: "Angry", mouth: "Angry" },
    shocked: { brows: "Shocked", eyes: "Shocked", nose: "Neutral", mouth: "Shocked" },
    annoyed: { brows: "Angry", eyes: "Angry", nose: "Neutral", mouth: "Neutral" },
    embarrassed: { brows: "Sad", eyes: "Happy", nose: "Neutral", mouth: "Happy" }
  };

  // Current character state and image layers
  let characterState = null;
  let characterLayers = null;
  let currentExpression = "neutral";

  // Set or remove an expression image source
  function setLayerSource(layer, source) {
    if (!source) {
      layer.removeAttribute("src");
      return;
    }
    layer.src = source;
  }

  // Build the image path for one facial feature
  function featurePath(feature, expression) {
    const root = `${MC_ASSETS}face/${expression}/${feature}/`;
    const appearance = normalizeAppearance(characterState);
    const catalog = CHARACTER_CATALOGS.mc.appearance;

    // Get the correct asset path for the feature based on the character's appearance
    if (feature === "Brows") {
      const style = catalog.browStyle.find(option => option.id === appearance.browStyle);
      return style.asset ? root + style.asset : "";
    }
    if (feature === "Eyes") {
      const shape = catalog.eyeShape.find(option => option.id === appearance.eyeShape);
      const color = catalog.eyeColor.find(option => option.id === appearance.eyeColor);
      return root + shape.asset + "/" + color.asset;
    }
    if (feature === "Nose") {
      const skin = catalog.skin.find(option => option.id === appearance.skin);
      const nose = catalog.nose.find(option => option.id === appearance.nose);
      return root + skin.label + "/" + nose.asset;
    }
    const shape = catalog.lipShape.find(option => option.id === appearance.lipShape);
    const color = catalog.lipColor.find(option => option.id === appearance.lipColor);
    return root + shape.asset + "/" + color.asset;
  }

  // Change the active expression and redraw face layers
  function setExpression(name) {
    const expression = String(name || "").toLowerCase();
    const mapping = EXPRESSION_FEATURES[expression];
    if (!mapping) return false;

    currentExpression = expression;
    if (!characterState || !characterLayers) return true;

    setLayerSource(characterLayers.brow, featurePath("Brows", mapping.brows));
    characterLayers.eye.src = featurePath("Eyes", mapping.eyes);
    characterLayers.nose.src = featurePath("Nose", mapping.nose);
    characterLayers.lip.src = featurePath("Mouth", mapping.mouth);
    return true;
  }

  // Attach character data and image layers for expression updates
  function attach(state, layers) {
    characterState = state;
    characterLayers = layers;
    return setExpression(currentExpression);
  }

  // Expose methods for setting expressions and attaching character data
  const methods = {};
  Object.keys(EXPRESSION_FEATURES).forEach(name => {
    methods[name] = () => setExpression(name);
    methods[name[0].toUpperCase() + name.slice(1)] = methods[name];
  });

  return Object.assign({ attach, setExpression, neutral: () => setExpression("neutral"), expressions: EXPRESSION_FEATURES }, methods);
})();

// Expose the MC object globally for use in other scripts
window.MC = MC;