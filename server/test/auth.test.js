const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { pbkdf2Sync } = require("node:crypto");
const Database = require("better-sqlite3");
const express = require("express");

test("local verifier signup, salt lookup and login", async t => {
  const db = new Database(":memory:");
  db.exec(readFileSync(require("node:path").join(__dirname, "../../worker/schema.sql"), "utf8"));
  const databasePath = require.resolve("../database");
  require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true, exports: db };
  process.env.JWT_SECRET = "local-test-jwt-secret";
  process.env.SERVER_PEPPER = "local-test-pepper";
  const app = express();
  app.use(express.json());
  app.use("/api/auth", require("../routes/auth"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => { server.close(); db.close(); delete require.cache[databasePath]; });
  const origin = `http://127.0.0.1:${server.address().port}`;
  async function post(path, body) {
    const response = await fetch(origin + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  }
  const client_salt = "01".repeat(16);
  const verifier = pbkdf2Sync("password123", Buffer.from(client_salt, "hex"), 310000, 32, "sha256").toString("hex");
  assert.equal((await post("/api/auth/signup", { username: "Player", email: "player@example.com", client_salt, verifier })).status, 201);
  assert.equal((await post("/api/auth/salt", { identifier: "PLAYER@example.com" })).body.salt, client_salt);
  assert.equal((await post("/api/auth/login", { identifier: "player", verifier })).status, 200);
  assert.equal((await post("/api/auth/login", { identifier: "player", verifier: "00".repeat(32) })).status, 401);
  assert.notEqual(db.prepare("SELECT server_hash FROM users").get().server_hash, verifier);
});