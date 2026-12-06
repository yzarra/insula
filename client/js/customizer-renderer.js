// HTML for the main character's image layers
const CHARACTER_LAYER_MARKUP = `
  <img id="layer-skin" class="layer" alt="" />
  <img id="layer-tattoo" class="layer" alt="" />
  <img id="layer-nose" class="layer" alt="" />
  <img id="layer-lip" class="layer" alt="" />
  <img id="layer-eye" class="layer" alt="" />
  <img id="layer-brow" class="layer" alt="" />
  <img id="layer-hair-back" class="layer" alt="" />
  <img id="layer-outfit" class="layer" alt="" />
  <img id="layer-hair-front" class="layer" alt="" />
`;

// Get character image elements from a container
function getLayerElements(root = document) {
  return {
    skin:      root.getElementById ? root.getElementById("layer-skin") : root.querySelector("#layer-skin"),
    tattoo:    root.getElementById ? root.getElementById("layer-tattoo") : root.querySelector("#layer-tattoo"),
    nose:      root.getElementById ? root.getElementById("layer-nose") : root.querySelector("#layer-nose"),
    lip:       root.getElementById ? root.getElementById("layer-lip") : root.querySelector("#layer-lip"),
    eye:       root.getElementById ? root.getElementById("layer-eye") : root.querySelector("#layer-eye"),
    brow:      root.getElementById ? root.getElementById("layer-brow") : root.querySelector("#layer-brow"),
    hairBack:  root.getElementById ? root.getElementById("layer-hair-back") : root.querySelector("#layer-hair-back"),
    outfit:    root.getElementById ? root.getElementById("layer-outfit") : root.querySelector("#layer-outfit"),
    hairFront: root.getElementById ? root.getElementById("layer-hair-front") : root.querySelector("#layer-hair-front")
  };
}

// Set or remove an image layer source
function setLayerSource(layer, source) {
  if (!source) {
    layer.removeAttribute("src");
    return;
  }
  layer.src = source;
}

// Redraw all character appearance and outfit layers
function reloadLayers(state, layers) {
  const appearance = normalizeAppearance(state);
  const catalog = CHARACTER_CATALOGS.mc.appearance;
  const selected = Object.fromEntries(Object.keys(catalog).map(field => [
    field, catalog[field].find(option => option.id === appearance[field])
  ]));

  if (layers.skin) {
    layers.skin.src = selected.skin.src;
  }

  if (layers.tattoo) {
    setLayerSource(layers.tattoo, selected.tattoo.asset ? `${MC_ASSETS}tattoos/${selected.tattoo.asset}` : "");
  }

  if (layers.nose) {
    layers.nose.src = `${MC_ASSETS}face/Neutral/Nose/${selected.skin.label}/${selected.nose.asset}`;
  }

  if (layers.lip) {
    layers.lip.src = `${MC_ASSETS}face/Neutral/Mouth/${selected.lipShape.asset}/${selected.lipColor.asset}`;
  }

  if (layers.eye) {
    layers.eye.src = `${MC_ASSETS}face/Neutral/Eyes/${selected.eyeShape.asset}/${selected.eyeColor.asset}`;
  }

  if (layers.brow) {
    setLayerSource(layers.brow, selected.browStyle.asset ? `${MC_ASSETS}face/Neutral/Brows/${selected.browStyle.asset}` : "");
  }

  if (layers.hairBack || layers.hairFront) {
    const hairColor = selected.hairColor.asset;
    const hairStyle = selected.hairStyle;
    const hairPath = `${MC_ASSETS}hairs/${hairColor}/${hairStyle.asset}`;

    if (["straight", "half-up", "braids"].includes(hairStyle.id)) {
      if (layers.hairBack)  layers.hairBack.src  = `${hairPath}_back.png`;
      if (layers.hairFront) layers.hairFront.src = `${hairPath}_front.png`;
    } else {
      if (layers.hairBack)  setLayerSource(layers.hairBack, "");
      if (layers.hairFront) layers.hairFront.src = `${hairPath}.png`;
    }
  }

  if (layers.outfit) {
    const category = state.outfitCategory || "Swimwear";
    const options = outfitOptions(category);
    const outfit = options.find(option => option.id === state.outfitId) || options[0];
    if (outfit) layers.outfit.src = outfit.src;
  }
}