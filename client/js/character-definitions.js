// helper module for character definitions and expressions
const CharacterDefinitions = (() => {
  // Define the supported expressions for the main character (MC)
  const mcExpressions = {
    neutral: { brows: "Neutral", eyes: "Neutral", nose: "Neutral", mouth: "Neutral" },
    sad: { brows: "Sad", eyes: "Sad", nose: "Neutral", mouth: "Sad" },
    happy: { brows: "Neutral", eyes: "Happy", nose: "Neutral", mouth: "Happy" },
    angry: { brows: "Angry", eyes: "Angry", nose: "Angry", mouth: "Angry" },
    shocked: { brows: "Shocked", eyes: "Shocked", nose: "Neutral", mouth: "Shocked" },
    annoyed: { brows: "Angry", eyes: "Angry", nose: "Neutral", mouth: "Neutral" },
    embarrassed: { brows: "Sad", eyes: "Happy", nose: "Neutral", mouth: "Happy" }
  };

  const illustratedGirl = (id, name, expressions, outfitCategories, accessories = {}, sceneCrop = {}) => ({
    id,
    name,
    renderer: "illustrated",
    layers: ["base", "tattoo", "outfit", "expression", "necklace", "hair"],
    assets: {
      root: `images/characters/girls/${name}/`,
      base: "base.png",
      hair: "hair.png",
      ...accessories
    },
    expressions: Object.fromEntries(expressions.map(expression => [expression, expression])),
    sceneCrop,
    defaultExpression: "neutral",
    defaultOutfit: "swimwear",
    outfitCategories
  });

  // Define the character definitions, including appearance and expressions
  const definitions = {
    // MC
    mc: {
      id: "mc",
      name: "MC",
      renderer: "layered",
      layers: ["skin", "tattoo", "nose", "lip", "eye", "brow", "hairBack", "outfit", "hairFront"],
      appearance: { source: "save", catalogId: "mc", outfitCategory: "Swimwear" },
      assets: { root: "images/characters/mc/" },
      expressions: mcExpressions,
      sceneCrop: { outline: { y: 1829 } },
      defaultExpression: "neutral"
    },

    // Other characters
    claire: illustratedGirl("claire", "Claire", ["angry", "annoyed", "flirty", "happy", "neutral", "sad", "shocked"], ["everyday", "formal", "sleepwear", "swimwear"], { necklace: "necklace.png" }, { outline: { y: 1818 } }),
    sasha: illustratedGirl("sasha", "Sasha", ["angry", "annoyed", "deadpan", "flirty", "happy", "neutral", "sad", "shocked"], ["everyday", "formal", "sleepwear", "swimwear"], { necklace: "necklace.png", tattoo: "tat.png" }, { outline: { y: 1803 } }),
    faith: illustratedGirl("faith", "Faith", ["angry", "flirty", "happy", "neutral", "sad", "shocked"], ["swimwear"], { necklace: "necklace.png" }, { outline: { y: 1832 } }),
    kaleigh: illustratedGirl("kaleigh", "Kaleigh", ["angry", "happy", "neutral", "sad", "shocked"], ["everyday", "formal", "sleepwear", "swimwear"], {}, { outline: { y: 1844 } }),
    theo: { id: "theo", name: "Théo", renderer: "portrait", layers: ["portrait"], expressions: [], portrait: "character.theo" },
    raf: { id: "raf", name: "Raf", renderer: "portrait", layers: ["portrait"], expressions: [], portrait: "character.raf" },
    eric: { id: "eric", name: "Eric", renderer: "portrait", layers: ["portrait"], expressions: [], portrait: "character.eric" },
    jonah: { id: "jonah", name: "Jonah", renderer: "portrait", layers: ["portrait"], expressions: [], portrait: "character.jonah" },
    kiran: { id: "kiran", name: "Kiran", renderer: "portrait", layers: ["portrait"], expressions: [], portrait: "character.kiran" }
  };

  // Define aliases for character IDs to support alternative names
  const aliases = { MC: "mc", "Théo": "theo" };

  // Get a character definition by ID or alias
  function get(characterId) {
    const key = aliases[characterId] || String(characterId || "").toLowerCase();
    return definitions[key] || null;
  }

  // Get all character definitions as an array
  function all() {
    return Object.values(definitions);
  }

  // Return the public API of the CharacterDefinitions module
  return { get, all };
})();