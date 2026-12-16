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

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function deriveVerifier(password, salt) {
  if (!globalThis.crypto?.subtle || !/^[0-9a-f]{32}$/.test(salt)) throw new Error("Secure password processing is unavailable.");
  const saltBytes = Uint8Array.from(salt.match(/../g), byte => parseInt(byte, 16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: 310000 }, key, 256);
  return toHex(bits);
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
    document.getElementById("login-btn").disabled = true;
    const { salt } = await apiPost("/api/auth/salt", { identifier: username });
    const verifier = await deriveVerifier(password, salt);
    const data = await apiPost("/api/auth/login", { identifier: username, verifier });
    saveSession(data.token, data.user);
    window.location.href = "home.html";
  } catch (err) {
    errorEl.textContent = err.message;
  } finally {
    document.getElementById("login-btn").disabled = false;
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
  if (password.length < 8) {
    errorEl.textContent = "Password must be at least 8 characters.";
    return;
  }

  // Attempt to sign up and save the session
  try {
    document.getElementById("signup-btn").disabled = true;
    const client_salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const verifier = await deriveVerifier(password, client_salt);
    const data = await apiPost("/api/auth/signup", { username, email, client_salt, verifier });
    saveSession(data.token, data.user);
    window.location.href = "home.html";
  } catch (err) {
    errorEl.textContent = err.message;
  } finally {
    document.getElementById("signup-btn").disabled = false;
  }
});

// If already logged in, skip straight to home
if (localStorage.getItem("insula_token")) {
  window.location.href = "home.html";
}
