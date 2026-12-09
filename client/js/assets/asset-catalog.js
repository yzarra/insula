// TEMPORARY! catalog of reusable asset names; add more as backgrounds, UI, and character assets expand
const ASSET_CATALOG = {
  "background.pond": "images/backgrounds/thePond.jpg",
  "background.echo-chamber": "images/backgrounds/echoChamber.jpg",
  "background.dressing-room": "images/backgrounds/DressingRoom.png",
  "character.claire": "images/characters/girls/Claire/base.png",
  "character.faith": "images/characters/girls/Faith/base.png",
  "character.kaleigh": "images/characters/girls/Kaleigh/base.png",
  "character.sasha": "images/characters/girls/Sasha/base.png",
  "character.theo": "images/characters/boyCelebs/Theo.jpg",
  "character.raf": "images/characters/boyCelebs/Raf.jpg",
  "character.eric": "images/characters/boyCelebs/Eric.jpg",
  "character.jonah": "images/characters/boyCelebs/Jonah.jpg",
  "character.kiran": "images/characters/boyCelebs/Kiran.jpg",
  "ui.logo": "images/UI/logo.png",
  "ui.favicon": "images/UI/favicon.png"
};

function resolveAsset(reference) {
  if (!reference) return "";
  return ASSET_CATALOG[reference] || reference;
}