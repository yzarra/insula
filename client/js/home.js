// Home page script
const session = requireSession(); // Redirect to login if not logged in
let nextDefaultSaveNumber = 1;

// If the user is logged in, show their username and load their saves
if (session) {
  document.getElementById("welcome").textContent = "Welcome, " + session.user.username;

  document.getElementById("logout-btn").addEventListener("click", () => {
    clearSession();
    window.location.href = "login.html";
  });

  document.getElementById("new-save-form").addEventListener("submit", event => {
    event.preventDefault();
    startNewSave();
  });

  loadSaves();
}
// functions

// Load the user's saves from the server and display them
async function loadSaves() {
  const listEl = document.getElementById("saves-list");

  try { // Get the saves from the server and filter to season 1
    const { saves } = await apiGet("/api/saves", session.token);
    const season1Saves = saves.filter(s => s.season === 1);
    const highestDefaultNumber = season1Saves.reduce((highest, save) => {
      const match = /^Save (\d+)$/i.exec(save.name || "");
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
    nextDefaultSaveNumber = Math.max(season1Saves.length, highestDefaultNumber) + 1;

    if (season1Saves.length === 0) {
      listEl.innerHTML = "<p>No saves yet.</p>";
      return;
    }

    listEl.innerHTML = ""; // Clear the list before adding saves
    season1Saves.forEach((save, index) => {
      const row = document.createElement("div");
      row.className = "save-row";
      row.innerHTML = `
        <span class="save-name"></span>
        <span class="save-progress"></span>
        <span class="save-row-actions">
          <button class="text-btn small continue-btn"></button>
          <button class="text-btn small danger delete-btn">Delete</button>
        </span>
      `;
      row.querySelector(".save-name").textContent = save.name || `Save ${index + 1}`;
      const episodeId = save.current_episode || "s1e1";
      const episodeNumber = /^s\d+e(\d+)$/i.exec(episodeId)?.[1];
      row.querySelector(".save-progress").textContent = save.current_beat_id == null
        ? "Episode complete"
        : episodeNumber ? `Episode ${episodeNumber}` : `Episode ${episodeId}`;
      row.querySelector(".continue-btn").textContent = save.current_beat_id == null ? "Restart" : "Continue";
      row.querySelector(".continue-btn").addEventListener("click", async () => {
        try {
          if (save.current_beat_id == null) {
            await apiPatch(`/api/saves/${save.id}`, { current_beat_id: "1" }, session.token);
          }
          goToSave(save.id, save.current_episode);
        } catch (err) {
          alert("Couldn't restart that save: " + err.message);
        }
      });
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
  const nameInput = document.getElementById("new-save-name");
  btn.disabled = true;
  btn.textContent = "Starting…";

  try { // Create a new save on the server and navigate to it
      const name = nameInput.value.trim() || `Save ${nextDefaultSaveNumber}`;
      const { save } = await apiPost("/api/saves", { season: 1, name }, session.token);
    goToSave(save.id, save.current_episode);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "+ Start New Save";
    alert("Couldn't start a new game: " + err.message);
  }
}

// Delete save
async function deleteSave(saveId) {
  if (!confirm("Delete this save? This can't be undone.")) return;

  try {
    await apiDelete(`/api/saves/${saveId}`, session.token);
    loadSaves();
  } catch (err) {
    alert("Couldn't delete: " + err.message);
  }
}

// Navigate to a save and episode 
function goToSave(saveId, episode) {
  localStorage.setItem("insula_active_save", saveId);
  window.location.href = `${episode || "s1e1"}.html`;
}