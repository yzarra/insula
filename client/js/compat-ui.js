// Compatibility UI functions
// Convert a compatibility score to a descriptive text
function scoreToText(score) {
  const clamped = Math.max(-3, Math.min(3, score));
  const phrases = {
    "3": "is immediately captivated by you.",
    "2": "has an excellent first impression of you.",
    "1": "finds you interesting.",
    "0": "doesn't know what to make of you yet.",
    "-1": "doesn't find you interesting.",
    "-2": "is irked by you.",
    "-3": "immediately hates you."
  };
  return phrases[String(clamped)];
}

// Render compatibility cards for each character in the given container
function renderCompatCards(container, compat) {
  const safeCompat = compat || {};
  const score = (name) => safeCompat[name] || 0;

  const topGirl = GIRLS.reduce((best, n) => score(n) > score(best) ? n : best, GIRLS[0]);
  const topBoy = BOYS.reduce((best, n) => score(n) > score(best) ? n : best, BOYS[0]);
  const mostDisliked = CAST_LIST.reduce((worst, n) => score(n) < score(worst) ? n : worst, CAST_LIST[0]);

  const grid = document.createElement("div");
  grid.className = "compat-grid";

  // Create a card for each character, highlighting the top girl, top boy, and most disliked
  CAST_LIST.forEach(name => {
    const card = document.createElement("div");
    card.className = "compat-card";
    if (name === topGirl) card.classList.add("compat-top-girl");
    if (name === topBoy) card.classList.add("compat-top-boy");
    if (name === mostDisliked) card.classList.add("compat-most-disliked");
    card.innerHTML = `<strong>${name}</strong> ${score(name) > 0 ? "+" : ""}${score(name)} — ${scoreToText(score(name))}`;
    grid.appendChild(card);
  });

  // Clear the container and append the grid of compatibility cards
  container.appendChild(grid);
}