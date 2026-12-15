// Creates expression controllers from each character's declared expression assets
const CharacterExpressions = (() => {
  function create(definition) {
    let characterState = null;
    let characterLayers = null;
    let currentExpression = definition.defaultExpression || "neutral";
    const supportedExpressions = definition.expressions || {};

    function setLayerSource(layer, source) {
      if (!layer) return;
      if (!source) {
        if (layer.hasAttribute("src")) layer.removeAttribute("src");
        return;
      }
      if (layer.getAttribute("src") !== source) layer.src = source;
    }

    function featurePath(feature, folder) {
      const catalogId = definition.appearance?.catalogId;
      const appearance = normalizeAppearance(characterState, catalogId);
      const catalog = CHARACTER_CATALOGS[catalogId].appearance;
      const root = `${definition.assets.root}face/${folder}/${feature}/`;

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

    function setExpression(name) {
      const expression = String(name || "").toLowerCase();
      const mapping = supportedExpressions[expression];
      if (!mapping) return false;

      currentExpression = expression;
      if (!characterState || !characterLayers) return true;

      if (definition.renderer === "illustrated") {
        setLayerSource(characterLayers.expression, `${definition.assets.root}expressions/${mapping}.png`);
        return true;
      }

      setLayerSource(characterLayers.brow, featurePath("Brows", mapping.brows));
      setLayerSource(characterLayers.eye, featurePath("Eyes", mapping.eyes));
      setLayerSource(characterLayers.nose, featurePath("Nose", mapping.nose));
      setLayerSource(characterLayers.lip, featurePath("Mouth", mapping.mouth));
      return true;
    }

    function attach(state, layers) {
      characterState = state;
      characterLayers = layers;
      return setExpression(currentExpression);
    }

    return { attach, setExpression, supportedExpressions: Object.keys(supportedExpressions) };
  }

  return { create };
})();

// Keep the existing customizer and expression-test API for the main character.
const MC = (() => {
  const controller = CharacterExpressions.create(CharacterDefinitions.get("mc"));
  const methods = {};
  controller.supportedExpressions.forEach(name => {
    methods[name] = () => controller.setExpression(name);
    methods[name[0].toUpperCase() + name.slice(1)] = methods[name];
  });
  return Object.assign(controller, methods, {
    neutral: () => controller.setExpression("neutral"),
    expressions: CharacterDefinitions.get("mc").expressions
  });
})();

window.MC = MC;
