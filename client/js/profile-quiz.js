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

  renderStep();
}

function appendLine(text) {
  const p = document.createElement("p");
  p.textContent = text;
  monologueEl.appendChild(p);
  monologueEl.scrollTop = monologueEl.scrollHeight;
}

function addPoints(pointsObj) {
  if (!pointsObj) return;
  Object.keys(pointsObj).forEach(key => {
    points[key] = (points[key] || 0) + pointsObj[key];
  });
}

function renderStep() {
  optionsEl.innerHTML = "";
  const stepKey = STEPS[stepIndex];

  if (!stepKey) {
    finish();
    return;
  }

  if (stepKey === "name") {
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Her name";
    input.maxLength = 30;

    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = "Continue";
    btn.addEventListener("click", () => {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      answers.name = name;
      appendLine(`Hey, I'm ${name},`);
      advance();
    });

    optionsEl.appendChild(input);
    optionsEl.appendChild(btn);
    input.focus();
    return;
  }

  if (stepKey === "age") {
    quiz.ageOptions.forEach(age => {
      const btn = makeOptionButton(String(age), () => {
        answers.age = age;
        appendLine(`I'm ${age} years old,`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }

  if (stepKey === "zodiac") {
    quiz.zodiacOptions.forEach(sign => {
      const btn = makeOptionButton(sign, () => {
        answers.zodiac = sign;
        appendLine(`I'm a ${sign},`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }

  if (stepKey === "job") {
    quiz.jobOptions.forEach(opt => {
      const btn = makeOptionButton(opt.label, () => {
        answers.job = opt.label;
        appendLine(`And I'm a ${opt.line}`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }

  if (stepKey === "hobby") {
    quiz.hobbyOptions.forEach(opt => {
      const btn = makeOptionButton(opt.label, () => {
        answers.hobby = opt.label;
        addPoints(opt.points);
        appendLine(`In my free time, ${opt.line}`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }

  if (stepKey === "type_pref") {
    quiz.typePrefOptions.forEach(opt => {
      const btn = makeOptionButton(opt.label, () => {
        answers.type_pref = opt.label;
        addPoints(opt.points);
        appendLine(`I would say my usual type is ${opt.line}`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }

  if (stepKey === "looking_for") {
    quiz.lookingForOptions.forEach(opt => {
      const btn = makeOptionButton(opt.label, () => {
        answers.looking_for = opt.label;
        addPoints(opt.points);
        appendLine(`And I'm looking ${opt.line}`);
        advance();
      });
      optionsEl.appendChild(btn);
    });
    return;
  }
}

function makeOptionButton(label, onClick) {
  const btn = document.createElement("button");
  btn.className = "option-btn";
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function advance() {
  stepIndex++;
  renderStep();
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

async function finish() {
  const finalKey = pickFinalType();
  const finalType = quiz.finalTypes[finalKey];

  appendLine(finalType.line);

  optionsEl.innerHTML = "";
  const saveBtn = makeOptionButton("Save & Continue", saveProfile);
  optionsEl.appendChild(saveBtn);

  async function saveProfile() {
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

      alert(`${answers.name} is a ${finalType.label}! This is as far as the game goes for now.`);
      window.location.href = "home.html";
    } catch (err) {
      console.error("Profile save failed:", err);
      saveBtn.disabled = false;
      saveBtn.textContent = "Save & Continue";
      alert("Couldn't save: " + err.message);
    }
  }
}