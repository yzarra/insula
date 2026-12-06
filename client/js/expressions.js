const MC = (() => {
  const FACE_PATH = "images/characters/mc/face/";
  const EXPRESSION_FEATURES = {
    neutral: { brows: "Neutral", eyes: "Neutral", nose: "Neutral", mouth: "Neutral" },
    sad: { brows: "Sad", eyes: "Sad", nose: "Neutral", mouth: "Sad" },
    happy: { brows: "Neutral", eyes: "Happy", nose: "Neutral", mouth: "Happy" },
    angry: { brows: "Angry", eyes: "Angry", nose: "Angry", mouth: "Angry" },
    shocked: { brows: "Shocked", eyes: "Shocked", nose: "Neutral", mouth: "Shocked" },
    annoyed: { brows: "Angry", eyes: "Angry", nose: "Neutral", mouth: "Neutral" },
    embarrassed: { brows: "Sad", eyes: "Happy", nose: "Neutral", mouth: "Happy" }
  };

  let characterState = null;
  let characterLayers = null;
  let currentExpression = "neutral";

  function setLayerSource(layer, source) {
    if (!source) {
      layer.removeAttribute("src");
      return;
    }
    layer.src = source;
  }

  function featurePath(feature, expression) {
    const root = FACE_PATH + expression + "/" + feature + "/";

    if (feature === "Brows") {
      const style = BROW_STYLES[characterState.brow_style];
      return style === "None" ? "" : root + style;
    }
    if (feature === "Eyes") {
      return root + EYE_SHAPES[characterState.eye_shape] + "/" + EYE_COLORS[characterState.eye_color];
    }
    if (feature === "Nose") {
      const skin = SKINS[characterState.skin_idx].replace(".png", "");
      return root + skin + "/" + NOSE_SHAPES[characterState.nose_idx];
    }
    const shape = LIP_SHAPES[characterState.lip_shape];
    return root + shape + "/" + LIP_COLORS[characterState.lip_color];
  }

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

  function attach(state, layers) {
    characterState = state;
    characterLayers = layers;
    return setExpression(currentExpression);
  }

  const methods = {};
  Object.keys(EXPRESSION_FEATURES).forEach(name => {
    methods[name] = () => setExpression(name);
    methods[name[0].toUpperCase() + name.slice(1)] = methods[name];
  });

  return Object.assign({ attach, setExpression, neutral: () => setExpression("neutral"), expressions: EXPRESSION_FEATURES }, methods);
})();

window.MC = MC;