const express = require("express");
const { createHmac, timingSafeEqual } = require("node:crypto");
const jwt = require("jsonwebtoken");
const db = require("../database");

const router = express.Router();
const jwtSecret = process.env.JWT_SECRET;
const pepper = process.env.SERVER_PEPPER || createHmac("sha256", jwtSecret || "").update("insula-local-auth-v1").digest("hex");
const hasLegacyColumn = db.prepare("PRAGMA table_info(users)").all().some(column => column.name === "password_hash");
const hmac = value => createHmac("sha256", pepper).update(value).digest("hex");
const findUser = identifier => db.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE").get(identifier, identifier);
const makeToken = user => jwt.sign({ id: user.id, username: user.username }, jwtSecret, { expiresIn: "30d" });

router.post("/salt", (req, res) => {
  const { identifier } = req.body;
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254) return res.status(400).json({ error: "A valid identifier is required." });
  const normalized = identifier.trim().toLowerCase();
  const user = findUser(normalized);
  const fallback = hmac(normalized).slice(0, 32);
  return res.set("Cache-Control", "no-store").json({ salt: user?.client_salt || fallback });
});

router.post("/signup", (req, res) => {
  const { username, email, client_salt, verifier } = req.body;
  if (typeof username !== "string" || typeof email !== "string" || typeof client_salt !== "string" || typeof verifier !== "string" || !/^[0-9a-f]{32}$/.test(client_salt) || !/^[0-9a-f]{64}$/.test(verifier)) return res.status(400).json({ error: "Invalid signup details." });
  const name = username.trim();
  const address = email.trim();
  if (name.length < 3 || name.length > 254) return res.status(400).json({ error: "Username must be between 3 and 254 characters." });
  if (!/^[\x20-\x7e]+$/.test(name) || !/^[\x21-\x7e]+$/.test(address)) return res.status(400).json({ error: "Username and email must use ASCII characters." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) return res.status(400).json({ error: "That email doesn't look valid." });
  try {
    if (findUser(name) || findUser(address)) return res.status(409).json({ error: "That username or email is already taken." });
    const statement = hasLegacyColumn
      ? "INSERT INTO users (username, email, client_salt, server_hash, password_hash) VALUES (?, ?, ?, ?, '')"
      : "INSERT INTO users (username, email, client_salt, server_hash) VALUES (?, ?, ?, ?)";
    const result = db.prepare(statement).run(name, address, client_salt, hmac(verifier));
    const user = { id: Number(result.lastInsertRowid), username: name };
    return res.status(201).json({ token: makeToken(user), user });
  } catch (error) {
    if (String(error.code || "").includes("CONSTRAINT")) return res.status(409).json({ error: "That username or email is already taken." });
    console.error("Signup error:", error);
    return res.status(500).json({ error: "Something went wrong creating your account." });
  }
});

router.post("/login", (req, res) => {
  const { identifier, verifier } = req.body;
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254 || typeof verifier !== "string" || !/^[0-9a-f]{64}$/.test(verifier)) return res.status(400).json({ error: "Invalid login details." });
  try {
    const user = findUser(identifier.trim().toLowerCase());
    const hash = user?.server_hash && /^[0-9a-f]{64}$/.test(user.server_hash) ? user.server_hash : "0".repeat(64);
    const valid = timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(hmac(verifier), "hex"));
    if (!user || !user.server_hash || !valid) return res.status(401).json({ error: "Invalid username or password." });
    const publicUser = { id: user.id, username: user.username };
    return res.json({ token: makeToken(publicUser), user: publicUser });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Something went wrong logging you in." });
  }
});

module.exports = router;