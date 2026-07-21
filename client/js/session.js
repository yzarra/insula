// helper for pages that u need to be logged in for

function getSession() {
  const token = localStorage.getItem("insula_token");
  const user = JSON.parse(localStorage.getItem("insula_user") || "null");
  return { token, user };
}

function requireSession() {
  const { token, user } = getSession();
  if (!token || !user) {
    window.location.href = "login.html";
    return null;
  }
  return { token, user };
}

function clearSession() {
  localStorage.removeItem("insula_token");
  localStorage.removeItem("insula_user");
}