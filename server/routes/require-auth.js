// Checks incoming requests for a valid login token

// variables
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET;

// Reject requests without a valid Bearer token
function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided." });
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

// Export this middleware for protected routes
module.exports = requireAuth;
