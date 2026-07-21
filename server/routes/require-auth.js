// routes/require-auth.js
// Middleware that checks for a valid JWT on incoming requests.
// Use this on any route that should only work for a logged-in user,
// e.g. router.get("/saves", requireAuth, (req, res) => { ... })
// Inside those routes, req.user.id gives you the logged-in user's id.

const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET;

function requireAuth(req, res, next) {
  const header = req.headers.authorization; // expected format: "Bearer <token>"

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided." });
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { id, username }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

module.exports = requireAuth;
