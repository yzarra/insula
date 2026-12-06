// Handles the login page

// variables
const loginView = document.getElementById("login-view");
const signupView = document.getElementById("signup-view");

// Show the signup form and hide the login form
document.getElementById("show-signup").addEventListener("click", () => {
  loginView.classList.add("hidden");
  signupView.classList.remove("hidden");
});

// Show the login form and hide the signup form
document.getElementById("show-login").addEventListener("click", () => {
  signupView.classList.add("hidden");
  loginView.classList.remove("hidden");
});

// Save the session token and user data to localStorage
function saveSession(token, user) {
  // localStorage is fine here — this is a real website, not a sandboxed artifact.
  localStorage.setItem("insula_token", token);
  localStorage.setItem("insula_user", JSON.stringify(user));
}

// Handle login form submission
document.getElementById("login-btn").addEventListener("click", async () => {
  const errorEl = document.getElementById("login-error");
  errorEl.textContent = "";

  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;

  if (!username || !password) {
    errorEl.textContent = "Please fill in both fields.";
    return;
  }

  // Attempt to log in and save the session
  try {
    const data = await apiPost("/api/auth/login", { username, password });
    saveSession(data.token, data.user);
    window.location.href = "home.html";
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

// Handle signup form submission
document.getElementById("signup-btn").addEventListener("click", async () => {
  const errorEl = document.getElementById("signup-error");
  errorEl.textContent = "";

  const username = document.getElementById("signup-username").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;

  if (!username || !email || !password) {
    errorEl.textContent = "Please fill in every field.";
    return;
  }

  // Attempt to sign up and save the session
  try {
    const data = await apiPost("/api/auth/signup", { username, email, password });
    saveSession(data.token, data.user);
    window.location.href = "home.html";
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

// If already logged in, skip straight to home
if (localStorage.getItem("insula_token")) {
  window.location.href = "home.html";
}
