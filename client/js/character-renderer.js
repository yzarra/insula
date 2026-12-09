// helper module for rendering characters in the scene
const CharacterRenderer = (() => {
  // Creates a new actor element for the scene
  function createActor(actor) {
    const definition = CharacterDefinitions.get(actor.characterId || actor.id);
    const side = ["left", "center", "right"].includes(actor.side) ? actor.side : "center";
    const wrapper = document.createElement("div");
    wrapper.className = `scene-actor scene-actor-${side}`;
    wrapper.dataset.actor = actor.id;

    // Create the character element based on the definition's renderer type
    let expressionController = null;
    if (["layered", "illustrated"].includes(definition?.renderer)) {
      wrapper.classList.add("scene-actor-layered");
      const character = document.createElement("div");
      const layerPrefix = `${definition.id}-`;
      character.className = "scene-character";
      if (definition.renderer === "illustrated") {
        character.innerHTML = definition.layers.map(layer =>
          `<img id="layer-${layerPrefix}${layer}" class="layer" alt="" />`
        ).join("");
      } else {
        character.innerHTML = CHARACTER_LAYER_MARKUP.replaceAll('id="layer-', `id="layer-${layerPrefix}`);
      }
      wrapper.appendChild(character);
      expressionController = CharacterExpressions.create(definition);
    } else {
      const portrait = document.createElement("img");
      portrait.className = "scene-portrait";
      portrait.src = resolveAsset(definition?.portrait || actor.image);
      portrait.alt = actor.name || definition?.name || actor.id;
      wrapper.appendChild(portrait);
      expressionController = CharacterExpressions.create(definition || { expressions: [] });
    }

    // Add a name label if the actor has a name or the definition has a name
    const label = actor.name || definition?.name;
    if (label) {
      const name = document.createElement("div");
      name.className = "scene-actor-name";
      name.textContent = label;
      wrapper.appendChild(name);
    }

    let renderedAppearance = null;
    let renderedOutfitCategory = null;

    // Return the actor element and methods to render and set expressions
    return {
      element: wrapper,
      async render(ctx) {
        if (definition?.renderer === "illustrated") {
          const character = wrapper.querySelector(".scene-character");
          const prefix = `${definition.id}-`;
          const layers = Object.fromEntries(definition.layers.map(layer => [
            layer,
            character.querySelector(`#layer-${prefix}${layer}`)
          ]));
          const root = definition.assets.root;
          const setSource = (layer, source) => {
            if (!layer) return;
            if (source) layer.src = source;
            else layer.removeAttribute("src");
          };
          const category = String(actor.outfitCategory || definition.defaultOutfit).toLowerCase();
          const outfitCategory = definition.outfitCategories.includes(category)
            ? category
            : definition.outfitCategories.includes("swimwear") ? "swimwear" : definition.outfitCategories[0];

          setSource(layers.base, root + definition.assets.base);
          setSource(layers.tattoo, definition.assets.tattoo ? root + definition.assets.tattoo : "");
          setSource(layers.outfit, `${root}outfits/${outfitCategory}.png`);
          setSource(layers.necklace, definition.assets.necklace ? root + definition.assets.necklace : "");
          setSource(layers.hair, root + definition.assets.hair);
          renderedOutfitCategory = outfitCategory;
          expressionController.attach({}, layers);
          expressionController.setExpression(actor.expression || definition.defaultExpression);
          return;
        }
        if (definition?.renderer !== "layered") return;
        let appearance = defaultAppearance(definition.appearance.catalogId);
        if (definition.appearance.source === "save") {
          try {
            const saved = await ctx.loadCharacter();
            if (saved) appearance = normalizeAppearance(saved, definition.appearance.catalogId);
          } catch (error) {
            console.error(`Couldn't load ${definition.name}'s appearance:`, error);
          }
        }

        // Render the character's appearance and outfit layers
        const character = wrapper.querySelector(".scene-character");
        const prefix = `${definition.id}-`;
        const layers = getLayerElements(character, prefix);
        const categoryNames = { swimwear: "Swimwear", everyday: "Everyday", formal: "Formal", sleepwear: "Sleepwear" };
        const requestedCategory = categoryNames[String(actor.outfitCategory || definition.appearance.outfitCategory).toLowerCase()] || definition.appearance.outfitCategory;
        const outfitOptionsForCharacter = outfitOptions(requestedCategory, definition.appearance.catalogId);
        const initialCategory = outfitOptionsForCharacter.length ? requestedCategory : definition.appearance.outfitCategory;
        const initialOptions = outfitOptions(initialCategory, definition.appearance.catalogId);
        reloadLayers({
          ...appearance,
          outfitCategory: initialCategory,
          outfitId: initialOptions[0]?.id
        }, layers, definition.appearance.catalogId);
        expressionController.attach(appearance, layers);
        expressionController.setExpression(actor.expression || definition.defaultExpression);
        renderedAppearance = appearance;
        renderedOutfitCategory = initialCategory;
      },
      // Set the character's outfit category
      setOutfit(outfitCategory) {
        if (!outfitCategory) return;
        const normalizedCategory = String(outfitCategory).toLowerCase();

        if (definition?.renderer === "illustrated") {
          const category = definition.outfitCategories.includes(normalizedCategory)
            ? normalizedCategory
            : definition.outfitCategories[0];
          const outfit = wrapper.querySelector(`#layer-${definition.id}-outfit`);
          if (outfit) outfit.src = `${definition.assets.root}outfits/${category}.png`;
          renderedOutfitCategory = category;
          return;
        }

        if (definition?.renderer === "layered" && renderedAppearance) {
          const categoryNames = { swimwear: "Swimwear", everyday: "Everyday", formal: "Formal", sleepwear: "Sleepwear" };
          const catalogCategory = categoryNames[normalizedCategory] || normalizedCategory;
          const options = outfitOptions(catalogCategory, definition.appearance.catalogId);
          const category = options.length ? catalogCategory : definition.appearance.outfitCategory;
          const categoryOptions = outfitOptions(category, definition.appearance.catalogId);
          const outfitId = categoryOptions[0]?.id;
          if (!outfitId) return;
          renderedOutfitCategory = category;
          const character = wrapper.querySelector(".scene-character");
          const layers = getLayerElements(character, `${definition.id}-`);
          reloadLayers({ ...renderedAppearance, outfitCategory: category, outfitId }, layers, definition.appearance.catalogId);
          expressionController.attach(renderedAppearance, layers);
        }
      },
      // Set the character's expression
      setExpression(expression) {
        return expressionController.setExpression(expression);
      }
    };
  }

  // Return the public API of the CharacterRenderer module
  return { createActor };
})();