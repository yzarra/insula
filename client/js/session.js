// helper for pages that u need to be logged in for

// Get the current session from localStorage
function getSession() {
  const token = localStorage.getItem("insula_token");
  const user = JSON.parse(localStorage.getItem("insula_user") || "null");
  return { token, user };
}

// Redirect to login if not logged in
function requireSession() {
  const { token, user } = getSession();
  if (!token || !user) {
    window.location.href = "login.html";
    return null;
  }
  return { token, user };
}

// Clear the session from localStorage
function clearSession() {
  localStorage.removeItem("insula_token");
  localStorage.removeItem("insula_user");
}