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
function getLayerElements(root = document, prefix = "") {
  const layerId = name => `#layer-${prefix}${name.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`)}`;
  const findLayer = name => {
    const id = layerId(name).slice(1);
    if (!prefix && root.getElementById) return root.getElementById(id);
    return root.querySelector(layerId(name));
  };
  return {
    skin:      findLayer("skin"),
    tattoo:    findLayer("tattoo"),
    nose:      findLayer("nose"),
    lip:       findLayer("lip"),
    eye:       findLayer("eye"),
    brow:      findLayer("brow"),
    hairBack:  findLayer("hair-back"),
    outfit:    findLayer("outfit"),
    hairFront: findLayer("hair-front")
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
function reloadLayers(state, layers, characterId = "mc") {
  const definition = CharacterDefinitions.get(characterId);
  const appearance = normalizeAppearance(state, characterId);
  const catalog = CHARACTER_CATALOGS[characterId].appearance;
  const assetRoot = definition.assets.root;
  const selected = Object.fromEntries(Object.keys(catalog).map(field => [
    field, catalog[field].find(option => option.id === appearance[field])
  ]));

  if (layers.skin) {
    layers.skin.src = selected.skin.src;
  }

  if (layers.tattoo) {
    setLayerSource(layers.tattoo, selected.tattoo.asset ? `${assetRoot}tattoos/${selected.tattoo.asset}` : "");
  }

  if (layers.nose) {
    layers.nose.src = `${assetRoot}face/Neutral/Nose/${selected.skin.label}/${selected.nose.asset}`;
  }

  if (layers.lip) {
    layers.lip.src = `${assetRoot}face/Neutral/Mouth/${selected.lipShape.asset}/${selected.lipColor.asset}`;
  }

  if (layers.eye) {
    layers.eye.src = `${assetRoot}face/Neutral/Eyes/${selected.eyeShape.asset}/${selected.eyeColor.asset}`;
  }

  if (layers.brow) {
    setLayerSource(layers.brow, selected.browStyle.asset ? `${assetRoot}face/Neutral/Brows/${selected.browStyle.asset}` : "");
  }

  if (layers.hairBack || layers.hairFront) {
    const hairColor = selected.hairColor.asset;
    const hairStyle = selected.hairStyle;
    const hairPath = `${assetRoot}hairs/${hairColor}/${hairStyle.asset}`;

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
    const options = outfitOptions(category, characterId);
    const outfit = options.find(option => option.id === state.outfitId) || options[0];
    if (outfit) layers.outfit.src = outfit.src;
  }
}