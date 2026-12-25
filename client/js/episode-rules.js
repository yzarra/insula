// Shared episode rules used by the game renderers and the testing dashboard.
// Keep these functions free of DOM access so they can run in Node tests.

// Check whether one reaction condition matches the current state and profile
function evaluateReactionCondition(condition, state, profile) {
  if (typeof condition === "string") return !!state?.[condition];
  return (condition.job == null || profile?.job === condition.job) &&
    (condition.choice == null ||
      state?.choices?.[condition.choice.episode]?.[condition.choice.id] === condition.choice.option);
}

// Resolve reaction groups based on the current state
function resolveReactionGroups(reaction, state, profile) {
  if (!reaction) return [];
  const groups = [];
  reaction.forEach(item => {
    if (Array.isArray(item)) {
      groups.push(item);
    } else if (item && item.if) {
      const matches = evaluateReactionCondition(item.if, state, profile);
      groups.push(...resolveReactionGroups(matches ? item.then : item.else, state, profile));
    }
  });
  return groups;
}

// Pick the type-branch key for the player's type preference, falling back to the first branch
function selectTypeBranchKey(branches, typePref) {
  return (typePref && branches[typePref]) ? typePref : Object.keys(branches)[0];
}

// Pick the personality type with the highest point total; earlier keys win ties
function pickFinalKey(points, tieBreakOrder) {
  let best = null, bestScore = -1;
  tieBreakOrder.forEach(key => {
    const score = points[key] || 0;
    if (score > bestScore) { bestScore = score; best = key; }
  });
  return best;
}

// Add compatibility changes to known characters only
function applyCompatDelta(compat, delta) {
  if (!delta) return;
  Object.keys(delta).forEach(key => {
    if (compat[key] === undefined) return;
    compat[key] += delta[key];
  });
}

// Add quiz points for a selected answer
function addQuizPoints(points, pointsObj) {
  if (!pointsObj) return;
  Object.keys(pointsObj).forEach(key => { points[key] = (points[key] || 0) + pointsObj[key]; });
}
