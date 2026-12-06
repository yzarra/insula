// Runs the profile quiz and saves the final character profile

  // Create the character preview and quiz text/answer areas
async function renderProfileQuizBeat(container, beat, ctx) {
  container.innerHTML = `
    <div id="customizer">
      <div id="character">
        ${CHARACTER_LAYER_MARKUP}
      </div>
    </div>
    <div id="quiz-panel">
      <div id="monologue-text"></div>
      <div id="quiz-options"></div>
    </div>
  `;

  // Get the character element and its layer elements
  const layers = getLayerElements(container.querySelector("#character"));
  const monologueEl = container.querySelector("#monologue-text");
  const optionsEl = container.querySelector("#quiz-options");

  // Store answer data and compatibility points
  const answers = { name: "", age: null, zodiac: "", job: "", hobby: "", type_pref: "", looking_for: "" };
  const points = { A: 0, C: 0, M: 0, Z: 0, F: 0, R: 0 };
  const compat = {};
  CAST_LIST.forEach(name => { compat[name] = 0; });

  // Move through one quiz question at a time
  const STEPS = ["name", "age", "zodiac", "job", "hobby", "type_pref", "looking_for"];
  let stepIndex = 0;

  // Load the character and swimwear for the quiz preview
  try {
    const { character } = await apiGet(`/api/characters/${ctx.saveId}`, ctx.session.token);
    const { outfit } = await apiGet(`/api/outfits/${ctx.saveId}/Swimwear`, ctx.session.token);
    if (character) {
      reloadLayers({
        ...normalizeAppearance(character),
        outfitCategory: "Swimwear",
        outfitId: normalizeOutfit("Swimwear", outfit)
      }, layers);
    }
  } catch (err) {
    console.error("Couldn't load character for preview:", err);
  }

  // Load the prompts and answer choices
  const quizRes = await fetch("data/quiz/s1-profile.json");
  const quiz = await quizRes.json();

  // Clear the current prompt and answer text
  function clearBox() {
    monologueEl.innerHTML = "";
    monologueEl.classList.remove("clickable");
    monologueEl.onclick = null;
  }

  // Show the current question prompt
  function showPrompt(text) {
    const p = document.createElement("p");
    p.className = "prompt";
    p.textContent = text;
    monologueEl.appendChild(p);
  }

  // Reveal the player's answer one line at a time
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

  // Display the current quiz step
  function askStep() {
    const stepKey = STEPS[stepIndex];
    if (!stepKey) { finish(); return; }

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

  // Reveal the answer, then advance to the next step
  function answerAndContinue(parts) {
    optionsEl.innerHTML = "";
    clearBox();
    revealAnswer(parts, () => { stepIndex++; askStep(); });
  }

  // Render the text input for the name question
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

  // Save age and apply compatibility changes
  function onAge(opt) {
    answers.age = opt.value;
    mergeCompat(quiz.ageCompat[String(opt.value)]);
    answerAndContinue([`I'm ${opt.value} years old,`]);
  }

  // Save zodiac and apply character compatibility changes
  function onZodiac(sign) {
    answers.zodiac = sign;
    CAST_LIST.forEach(name => {
      compat[name] += zodiacCompatScore(sign, CHARACTER_ZODIAC[name]);
    });
    answerAndContinue([`I'm a ${sign},`]);
  }

  // Save job and apply compatibility changes
  function onJob(opt) {
    answers.job = opt.label;
    mergeCompat(opt.compat);
    answerAndContinue(prefixFirst("And I'm a ", opt.line));
  }

  // Save hobby and apply points and compatibility changes
  function onHobby(opt) {
    answers.hobby = opt.label;
    addPoints(opt.points);
    mergeCompat(opt.compat);
    answerAndContinue(prefixFirst("In my free time, ", opt.line));
  }

  // Save type preference and apply points
  function onTypePref(opt) {
    answers.type_pref = opt.label;
    addPoints(opt.points);
    answerAndContinue(prefixFirst("I would say my usual type is ", opt.line));
  }

  // Save looking-for preference and apply compatibility changes
  function onLookingFor(opt) {
    answers.looking_for = opt.label;
    addPoints(opt.points);
    mergeCompat(opt.compat);
    answerAndContinue(prefixFirst("And I'm looking ", opt.line));
  }

  // Prepare monologue text with a prefix
  function prefixFirst(prefix, lineParts) { return [prefix + lineParts[0], ...lineParts.slice(1)]; }

  // Add quiz points for the selected answer
  function addPoints(pointsObj) {
    if (!pointsObj) return;
    Object.keys(pointsObj).forEach(key => { points[key] = (points[key] || 0) + pointsObj[key]; });
  }

  // Add compatibility changes for the selected answer
  function mergeCompat(compatObj) {
    if (!compatObj) return;
    Object.keys(compatObj).forEach(key => {
      if (compat[key] === undefined) return;
      compat[key] += compatObj[key];
    });
  }

  // Render the text description for a compatibility score
  function compatibilityText(name, score) {
  switch (score) {
    case 3:
      return `${name} is instantly drawn to you.`;
    case 2:
      return `${name} has a really good first impression of you.`;
    case 1:
      return `${name} finds you interesting.`;
    case 0:
      return `${name} feels neutral about you.`;
    case -1:
      return `${name} isn't especially interested.`;
    case -2:
      return `${name} isn't impressed.`;
    case -3:
      return `${name} immediately clashes with you.`;
    default:
      return `${name} feels some type of way about you.`;
    }
   }

  // Render a standard list of answer buttons
  function renderChoiceStep(options, onPick) {
    options.forEach(opt => optionsEl.appendChild(makeOptionButton(opt.label, () => onPick(opt))));
  }

  // Render zodiac signs around a circular wheel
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

  // Create a standard quiz option button
  function makeOptionButton(label, onClick) {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  // Pick the personality type with the highest point total
  function pickFinalType() {
    let best = null, bestScore = -1;
    quiz.tieBreakOrder.forEach(key => {
      const score = points[key] || 0;
      if (score > bestScore) { bestScore = score; best = key; }
    });
    return best;
  }

  // Show the final type and first impressions
  function finish() {
    const finalKey = pickFinalType();
    const finalType = quiz.finalTypes[finalKey];

    clearBox();

    const finalP = document.createElement("p");
    finalP.textContent = finalType.line;
    monologueEl.appendChild(finalP);

    const debugHeader = document.createElement("p");
    debugHeader.style.marginTop = "12px";
    debugHeader.style.color = "#f7ad59";
    debugHeader.style.fontWeight = "bold";
    debugHeader.textContent = `[TEST] MC type: ${finalType.label}`;
    monologueEl.appendChild(debugHeader);

    const impressionsHeader = document.createElement("p");
    impressionsHeader.style.fontWeight = "bold";
    impressionsHeader.textContent = "First impressions:";
    monologueEl.appendChild(impressionsHeader);

    renderCompatCards(monologueEl, compat);

    optionsEl.innerHTML = "";
    optionsEl.appendChild(makeOptionButton("Save & Continue", () => saveProfile(finalType)));
  }

  // Save the profile data to the server
  async function saveProfile(finalType) {
    const btn = optionsEl.querySelector(".option-btn");
    btn.disabled = true;
    btn.textContent = "Saving…";

    try {
      await apiPut(`/api/profile/${ctx.saveId}`, {
        name: answers.name, age: answers.age, zodiac: answers.zodiac,
        job: answers.job, hobby: answers.hobby, type_pref: answers.type_pref,
        looking_for: answers.looking_for,
        points_a: points.A || 0, points_c: points.C || 0, points_m: points.M || 0,
        points_z: points.Z || 0, points_f: points.F || 0, points_r: points.R || 0,
        final_type: finalType.label
      }, ctx.session.token);

      await ctx.mergeState({ compatibility: compat });

      ctx.advance();
    } catch (err) {
      console.error("Profile save failed:", err);
      btn.disabled = false;
      btn.textContent = "Save & Continue";
      alert("Couldn't save: " + err.message);
    }
  }

  askStep();
}

EpisodeEngine.registerBeat("profile-quiz", renderProfileQuizBeat);