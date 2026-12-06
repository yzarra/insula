// Home page script
const session = requireSession(); // Redirect to login if not logged in

// If the user is logged in, show their username and load their saves
if (session) {
  document.getElementById("welcome").textContent = "Welcome, " + session.user.username;

  document.getElementById("logout-btn").addEventListener("click", () => {
    clearSession();
    window.location.href = "login.html";
  });

  document.getElementById("new-save-btn").addEventListener("click", startNewSave);

  loadSaves();
}
// functions

// Load the user's saves from the server and display them
async function loadSaves() {
  const listEl = document.getElementById("saves-list");

  try {
    const { saves } = await apiGet("/api/saves", session.token);
    const season1Saves = saves.filter(s => s.season === 1);

    if (season1Saves.length === 0) {
      listEl.innerHTML = "<p>No saves yet.</p>";
      return;
    }

    listEl.innerHTML = "";
    season1Saves.forEach(save => {
      const row = document.createElement("div");
      row.className = "save-row";
      row.innerHTML = `
        <span>Save #${save.id} — episode ${save.current_episode}, beat ${save.current_beat_id ?? (save.current_beat == null ? "complete" : `#${save.current_beat + 1}`)}</span>
        <span class="save-row-actions">
          <button class="text-btn small continue-btn">Continue</button>
          <button class="text-btn small danger delete-btn">Delete</button>
        </span>
      `;
      row.querySelector(".continue-btn").addEventListener("click", () => goToSave(save.id, save.current_episode));
      row.querySelector(".delete-btn").addEventListener("click", () => deleteSave(save.id));
      listEl.appendChild(row);
    });
  } catch (err) {
    listEl.innerHTML = "<p>Couldn't load saves — try refreshing.</p>";
    console.error(err);
  }
}

// Start a new save by creating it on the server and navigating to the first episode
async function startNewSave() {
  const btn = document.getElementById("new-save-btn");
  btn.disabled = true;
  btn.textContent = "Starting…";

  try {
    const { save } = await apiPost("/api/saves", { season: 1 }, session.token);
    goToSave(save.id, save.current_episode);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "+ Start New Save";
    alert("Couldn't start a new game: " + err.message);
  }
}

async function deleteSave(saveId) {
  if (!confirm("Delete this save? This can't be undone.")) return;

  try {
    await apiDelete(`/api/saves/${saveId}`, session.token);
    loadSaves();
  } catch (err) {
    alert("Couldn't delete: " + err.message);
  }
}

// Navigate to a save and episode by storing the save ID in localStorage and redirecting
function goToSave(saveId, episode) {
  localStorage.setItem("insula_active_save", saveId);
  window.location.href = `${episode || "s1e1"}.html`;
}