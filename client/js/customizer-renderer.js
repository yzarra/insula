function getLayerElements() {
  return {
    skin:      document.getElementById("layer-skin"),
    tattoo:    document.getElementById("layer-tattoo"),
    nose:      document.getElementById("layer-nose"),
    lip:       document.getElementById("layer-lip"),
    eye:       document.getElementById("layer-eye"),
    brow:      document.getElementById("layer-brow"),
    hairBack:  document.getElementById("layer-hair-back"),
    outfit:    document.getElementById("layer-outfit"),
    hairFront: document.getElementById("layer-hair-front")
  };
}

function setLayerSource(layer, source) {
  if (!source) {
    layer.removeAttribute("src");
    return;
  }
  layer.src = source;
}

function reloadLayers(state, layers) {
  if (layers.skin) {
    layers.skin.src = SKIN_PATH + SKINS[state.skin_idx];
  }

  if (layers.tattoo) {
    setLayerSource(layers.tattoo, TATTOOS[state.tattoo_idx] === "None"
      ? ""
      : TATTOO_PATH + TATTOOS[state.tattoo_idx]);
  }

  if (layers.nose) {
    const skinFolder = SKINS[state.skin_idx].replace(".png", "");
    layers.nose.src = NOSE_PATH + skinFolder + "/" + NOSE_SHAPES[state.nose_idx];
  }

  if (layers.lip) {
    layers.lip.src = LIP_PATH + LIP_SHAPES[state.lip_shape] + "/" + LIP_COLORS[state.lip_color];
  }

  if (layers.eye) {
    layers.eye.src = EYE_PATH + EYE_SHAPES[state.eye_shape] + "/" + EYE_COLORS[state.eye_color];
  }

  if (layers.brow) {
    setLayerSource(layers.brow, BROW_STYLES[state.brow_style] === "None"
      ? ""
      : BROW_PATH + BROW_STYLES[state.brow_style]);
  }

  if (layers.hairBack || layers.hairFront) {
    const hairColor = HAIR_COLORS[state.hair_color];
    const hairStyle = HAIR_STYLES[state.hair_style];

    if (SPLIT_HAIRS.includes(hairStyle)) {
      if (layers.hairBack)  layers.hairBack.src  = HAIR_PATH + hairColor + "/" + hairStyle + "_back.png";
      if (layers.hairFront) layers.hairFront.src = HAIR_PATH + hairColor + "/" + hairStyle + "_front.png";
    } else {
      if (layers.hairBack)  setLayerSource(layers.hairBack, "");
      if (layers.hairFront) layers.hairFront.src = HAIR_PATH + hairColor + "/" + hairStyle + ".png";
    }
  }

  if (layers.outfit && state.cat_idx !== undefined && state.outfit_idx !== undefined) {
    layers.outfit.src = OUTFIT_PATHS[state.cat_idx] + OUTFITS[state.cat_idx][state.outfit_idx];
  }
}