// Checks if user already has a season 1 save

const session = requireSession();

if (session) {
  document.getElementById("welcome").textContent = "Welcome, " + session.user.username;

  document.getElementById("logout-btn").addEventListener("click", () => {
    clearSession();
    window.location.href = "login.html";
  });

  loadSeasonOne();
}

async function loadSeasonOne() {
  const statusEl = document.getElementById("season1-status");
  const btn = document.getElementById("season1-btn");

  try {
    const { saves } = await apiGet("/api/saves", session.token);
    const existingSave = saves.find(s => s.season === 1);

    if (existingSave) {
      statusEl.textContent = "Episode: " + existingSave.current_episode;
      btn.textContent = "Continue";
      btn.addEventListener("click", () => goToSave(existingSave.id));
    } else {
      statusEl.textContent = "Not started";
      btn.textContent = "New Game";
      btn.addEventListener("click", startNewSave);
    }
  } catch (err) {
    statusEl.textContent = "Couldn't load — try refreshing.";
    console.error(err);
  }
}

async function startNewSave() {
  const btn = document.getElementById("season1-btn");
  btn.disabled = true;
  btn.textContent = "Starting…";

  try {
    const { save } = await apiPost("/api/saves", { season: 1 }, session.token);
    goToSave(save.id);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "New Game";
    alert("Couldn't start a new game: " + err.message);
  }
}

function goToSave(saveId) {
  localStorage.setItem("insula_active_save", saveId);
  window.location.href = "season1.html";
}