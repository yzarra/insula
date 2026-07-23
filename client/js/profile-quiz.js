// profile-quiz.js
const session = requireSession();
const saveId = localStorage.getItem("insula_active_save");
const layers = getLayerElements();

const monologueEl = document.getElementById("monologue-text");
const optionsEl = document.getElementById("quiz-options");

const answers = { name: "", age: null, zodiac: "", job: "", hobby: "", type_pref: "", looking_for: "" };
const points = { A: 0, C: 0, M: 0, Z: 0, F: 0, R: 0 };

let quiz = null;
let stepIndex = 0;

const STEPS = ["name", "age", "zodiac", "job", "hobby", "type_pref", "looking_for"];

init();

async function init() {
  if (!session) return;

  if (!saveId) {
    alert("No active save selected — returning to Home.");
    window.location.href = "home.html";
    return;
  }

  try {
    const { character } = await apiGet(`/api/characters/${saveId}`, session.token);
    const { outfit } = await apiGet(`/api/outfits/${saveId}/Swimwear`, session.token);

    if (character) {
      const renderState = {
        ...character,
        cat_idx: CATEGORIES.indexOf("Swimwear"),
        outfit_idx: outfit ? outfit.outfit_idx : 0
      };
      reloadLayers(renderState, layers);
    }
  } catch (err) {
    console.error("Couldn't load character for preview:", err);
  }

  const quizRes = await fetch("data/quiz/s1-profile.json");
  quiz = await quizRes.json();

  askStep();
}

function clearBox() {
  monologueEl.innerHTML = "";
  monologueEl.classList.remove("clickable");
  monologueEl.onclick = null;
}

function showPrompt(text) {
  const p = document.createElement("p");
  p.className = "prompt";
  p.textContent = text;
  monologueEl.appendChild(p);
}

function revealAnswer(parts, onDone) {
  parts.forEach((line, i) => {
    const p = document.createElement("p");
    p.textContent = line;
    p.style.animationDelay = (i * 0.3) + "s";
    monologueEl.appendChild(p);
  });

  if (onDone) {
    monologueEl.classList.add("clickable");
    monologueEl.onclick = onDone;
  }
}

function askStep() {
  const stepKey = STEPS[stepIndex];

  if (!stepKey) {
    finish();
    return;
  }

  clearBox();
  showPrompt(quiz.prompts[stepKey]);
  optionsEl.innerHTML = "";

  if (stepKey === "name") renderNameStep();
  else if (stepKey === "age") renderChoiceStep(quiz.ageOptions.map(a => ({ label: String(a), value: a })), onAge);
  else if (stepKey === "zodiac") renderZodiacWheel(onZodiac);
  else if (stepKey === "job") renderChoiceStep(quiz.jobOptions, onJob);
  else if (stepKey === "hobby") renderChoiceStep(quiz.hobbyOptions, onHobby);
  else if (stepKey === "type_pref") renderChoiceStep(quiz.typePrefOptions, onTypePref);
  else if (stepKey === "looking_for") renderChoiceStep(quiz.lookingForOptions, onLookingFor);
}

function answerAndContinue(parts) {
  optionsEl.innerHTML = "";
  clearBox();
  revealAnswer(parts, () => {
    stepIndex++;
    askStep();
  });
}

function renderNameStep() {
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Type a name…";
  input.maxLength = 30;

  const btn = makeOptionButton("Continue", () => {
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    answers.name = name;
    answerAndContinue([`Hey, I'm ${name},`]);
  });

  optionsEl.appendChild(input);
  optionsEl.appendChild(btn);
  input.focus();
}

function onAge(opt) {
  answers.age = opt.value;
  answerAndContinue([`I'm ${opt.value} years old,`]);
}

function onZodiac(sign) {
  answers.zodiac = sign;
  answerAndContinue([`I'm a ${sign},`]);
}

function onJob(opt) {
  answers.job = opt.label;
  answerAndContinue(prefixFirst("And I'm a ", opt.line));
}

function onHobby(opt) {
  answers.hobby = opt.label;
  addPoints(opt.points);
  answerAndContinue(prefixFirst("In my free time, ", opt.line));
}

function onTypePref(opt) {
  answers.type_pref = opt.label;
  addPoints(opt.points);
  answerAndContinue(prefixFirst("I would say my usual type is ", opt.line));
}

function onLookingFor(opt) {
  answers.looking_for = opt.label;
  addPoints(opt.points);
  answerAndContinue(prefixFirst("And I'm looking ", opt.line));
}

function prefixFirst(prefix, lineParts) {
  return [prefix + lineParts[0], ...lineParts.slice(1)];
}

function addPoints(pointsObj) {
  if (!pointsObj) return;
  Object.keys(pointsObj).forEach(key => {
    points[key] = (points[key] || 0) + pointsObj[key];
  });
}

function renderChoiceStep(options, onPick) {
  options.forEach(opt => {
    const btn = makeOptionButton(opt.label, () => onPick(opt));
    optionsEl.appendChild(btn);
  });
}

function renderZodiacWheel(onPick) {
  const wheel = document.createElement("div");
  wheel.id = "zodiac-wheel";

  const radius = 100;
  const total = quiz.zodiacOptions.length;

  quiz.zodiacOptions.forEach((sign, i) => {
    const angle = (i / total) * 2 * Math.PI - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    const btn = document.createElement("button");
    btn.className = "zodiac-btn";
    btn.textContent = sign;
    btn.style.transform = `translate(${x}px, ${y}px)`;
    btn.addEventListener("click", () => onPick(sign));
    wheel.appendChild(btn);
  });

  optionsEl.appendChild(wheel);
}

function makeOptionButton(label, onClick) {
  const btn = document.createElement("button");
  btn.className = "option-btn";
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function pickFinalType() {
  let best = null;
  let bestScore = -1;

  quiz.tieBreakOrder.forEach(key => {
    const score = points[key] || 0;
    if (score > bestScore) {
      bestScore = score;
      best = key;
    }
  });

  return best;
}

function finish() {
  const finalKey = pickFinalType();
  const finalType = quiz.finalTypes[finalKey];

  clearBox();
  revealAnswer([finalType.line]);

  optionsEl.innerHTML = "";
  const saveBtn = makeOptionButton("Save & Continue", () => saveProfile(finalType));
  optionsEl.appendChild(saveBtn);
}

async function saveProfile(finalType) {
  const saveBtn = optionsEl.querySelector(".option-btn");
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving…";

  try {
    await apiPut(`/api/profile/${saveId}`, {
      name: answers.name,
      age: answers.age,
      zodiac: answers.zodiac,
      job: answers.job,
      hobby: answers.hobby,
      type_pref: answers.type_pref,
      looking_for: answers.looking_for,
      points_a: points.A || 0,
      points_c: points.C || 0,
      points_m: points.M || 0,
      points_z: points.Z || 0,
      points_f: points.F || 0,
      points_r: points.R || 0,
      final_type: finalType.label
    }, session.token);

    window.location.href = "home.html";
  } catch (err) {
    console.error("Profile save failed:", err);
    saveBtn.disabled = false;
    saveBtn.textContent = "Save & Continue";
    alert("Couldn't save: " + err.message);
  }
}