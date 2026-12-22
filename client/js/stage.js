function createStage(size = 3) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("Stage size must be a positive integer.");
  return { slots: Array(size).fill(null), lastSpoke: {}, tick: 0 };
}

function updateStage(stage, speakerId) {
  if (speakerId == null) return stage;
  stage.tick++;
  Object.defineProperty(stage.lastSpoke, speakerId, {
    value: stage.tick, writable: true, enumerable: true, configurable: true
  });
  if (stage.slots.includes(speakerId)) return stage;

  const center = Math.floor(stage.slots.length / 2);
  const order = [center];
  for (let distance = 1; order.length < stage.slots.length; distance++) {
    if (center - distance >= 0) order.push(center - distance);
    if (center + distance < stage.slots.length) order.push(center + distance);
  }
  const empty = order.find(index => stage.slots[index] == null);
  const index = empty ?? stage.slots.reduce((oldest, id, index) =>
    stage.lastSpoke[id] < stage.lastSpoke[stage.slots[oldest]] ? index : oldest, 0);
  stage.slots[index] = speakerId;
  return stage;
}

function resetStage(stage) {
  stage.slots.fill(null);
  stage.lastSpoke = {};
  stage.tick = 0;
  return stage;
}

if (typeof module !== "undefined") module.exports = { createStage, updateStage, resetStage };
