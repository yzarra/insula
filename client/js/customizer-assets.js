// store the main character assets and their options for the customizer

const MC_ASSETS = "images/characters/mc/"; // initial file path for the MC assets
const assetId = name => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

// all constants are stored in this object for easy access from files
const CHARACTER_CATALOGS = {
  mc: {
    appearance: {
      skin: ["White", "Light", "Olive", "Tan", "Brown", "Dark", "Black"].map(name => ({
        id: name.toLowerCase(), label: name, src: `${MC_ASSETS}skins/${name}.png`
      })),
      hairStyle: ["Straight", "Blowout", "HalfUp", "Braids", "Bounce", "Bob", "Buns"].map(name => ({
        id: assetId(name),
        label: name, asset: name
      })),
      hairColor: ["Black", "Brown", "Red", "Ginger", "Honey", "Blonde", "Platinum"].map(name => ({
        id: name.toLowerCase(), label: name, asset: name
      })),
      nose: ["Small", "Wide", "Angular"].map(name => ({ id: name.toLowerCase(), label: name, asset: `${name}.png` })),
      lipShape: ["Big", "Med", "Thin"].map(name => ({ id: name.toLowerCase(), label: name, asset: name })),
      lipColor: ["RumRaisin", "PillowTalk", "Bubblegum", "Berry", "Bean", "Black"].map(name => ({
        id: assetId(name),
        label: name.replace(/([a-z])([A-Z])/g, "$1 $2"), asset: `${name}.png`
      })),
      eyeShape: ["Sultry", "Doe", "Cat", "Sleepy"].map(name => ({ id: name.toLowerCase(), label: name, asset: name })),
      eyeColor: ["Brown", "Green", "Blue"].map(name => ({ id: name.toLowerCase(), label: name, asset: `${name}.png` })),
      browStyle: [
        { id: "thin", label: "Thin", asset: "Thin.png" },
        { id: "thick", label: "Thick", asset: "Thick.png" },
        { id: "defined", label: "Defined", asset: "Cunt.png" },
        { id: "bleached", label: "Bleached", asset: "Bleached.png" },
        { id: "none", label: "None", asset: null }
      ],
      tattoo: [
        { id: "none", label: "None", asset: null },
        ...["CollarboneIns", "HipIns", "HiPus", "xoxoBoob", "AnchorArm", "Xboob", "HeartHip", "SnakeArm"].map(name => ({
          id: assetId(name),
          label: name.replace(/([a-z])([A-Z])/g, "$1 $2"), asset: `${name}.png`
        }))
      ]
    },
    outfits: {
      Swimwear: ["Baywatch", "Leopard", "Blue", "Glitter", "Gold", "Bandeau"],
      Everyday: ["Milf", "Jorts", "Underboob", "Bows", "Cheetah", "EmoLace", "FairyLace", "PolkaDots", "Ruffles"],
      Formal: ["Silver", "Cream", "Clown", "BugSuit", "LBD", "Ruffle"],
      Sleepwear: ["SoftSet", "EmoLace", "ButterflySet", "PolkaSlip", "SkimsSet", "Tee"]
    }
  }
};

// functions
// Grabs available options for a given appearance field
function appearanceOptions(field, characterId = "mc") {
  return CHARACTER_CATALOGS[characterId].appearance[field];
}

// Cycles through the appearance options for a given field
function cycleAppearance(appearance, field, characterId = "mc") {
  const options = appearanceOptions(field, characterId);
  const index = options.findIndex(option => option.id === appearance[field]);
  return { ...appearance, [field]: options[(index + 1) % options.length].id };
}

// Returns the default appearance for a given character
function defaultAppearance(characterId = "mc") {
  return Object.fromEntries(Object.entries(CHARACTER_CATALOGS[characterId].appearance)
    .map(([field, options]) => [field, options[0].id]));
}

// Checks if a given appearance object is valid for a given character and returns a normalized version of it
function normalizeAppearance(raw, characterId = "mc") {
  let source = raw || {};
  if (typeof source.appearance === "string") {
    try { source = { ...source, appearance: JSON.parse(source.appearance) }; } catch { source = { ...source, appearance: null }; }
  }
  if (source.appearance && typeof source.appearance === "object") source = { ...source, ...source.appearance };

  const normalized = defaultAppearance(characterId);
  Object.entries(CHARACTER_CATALOGS[characterId].appearance).forEach(([field, options]) => {
    if (options.some(option => option.id === source[field])) {
      normalized[field] = source[field];
    }
  });
  return normalized;
}

// Grabs available outfit options for a given category
function outfitOptions(category, characterId = "mc") {
  const files = CHARACTER_CATALOGS[characterId].outfits[category] || [];
  return files.map(name => ({
    id: assetId(name),
    label: name.replace(/([a-z])([A-Z])/g, "$1 $2"),
    src: `${MC_ASSETS}outfits/${category === "Swimwear" ? "swimsuits" : category.toLowerCase()}/${name}.png`
  }));
}

// Resolve the selected outfit by its saved outfit ID
function normalizeOutfit(category, outfit) {
  const options = outfitOptions(category);
  if (outfit && options.some(option => option.id === outfit.outfit_id)) return outfit.outfit_id;
  return options[0]?.id;
}