import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, pbkdf2Sync } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { SignJWT } from "jose";
import { createWorker } from "../src/index.js";

const schema = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
const secret = "test-jwt-secret";

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), "insula-worker-"));
  const url = `file:${join(directory, "test.db")}`;
  const db = createClient({ url });
  await db.executeMultiple(schema);
  let created = 0;
  let closed = 0;
  const worker = createWorker(env => {
    created++;
    const client = createClient({ url: env.TURSO_DATABASE_URL });
    const close = client.close.bind(client);
    client.close = () => { closed++; close(); };
    return client;
  });
  const env = { JWT_SECRET: secret, SERVER_PEPPER: "test-pepper", TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: "test-token", AUTH_RATE_LIMITER: { limit: async () => ({ success: true }) } };
  t.after(async () => {
    db.close();
    await rm(directory, { recursive: true, force: true });
  });
  async function request(path, { method = "GET", body, token, overrideEnv = env } = {}) {
    const headers = { "CF-Connecting-IP": "192.0.2.1" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await worker.fetch(new Request(`http://localhost${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    }), overrideEnv);
    return { status: response.status, body: await response.json() };
  }
  return { db, env, request, worker, counts: () => ({ created, closed }) };
}

async function signup(request, username) {
  const client_salt = "01".repeat(16);
  const verifier = pbkdf2Sync("password123", Buffer.from(client_salt, "hex"), 310000, 32, "sha256").toString("hex");
  const result = await request("/api/auth/signup", { method: "POST", body: {
    username, email: `${username}@example.com`, client_salt, verifier
  } });
  assert.equal(result.status, 201);
  return result.body;
}

test("authentication requests are rate limited before account operations", async t => {
  const { env, request, worker } = await setup(t);
  const keys = [];
  const limitedEnv = { ...env, AUTH_RATE_LIMITER: { limit: async ({ key }) => { keys.push(key); return { success: false }; } } };
  for (const path of ["/api/auth/salt", "/api/auth/signup", "/api/auth/login"]) {
    const response = await request(path, { method: "POST", body: {}, overrideEnv: limitedEnv });
    assert.equal(response.status, 429);
  }
  assert.deepEqual(keys, ["192.0.2.1", "192.0.2.1", "192.0.2.1"]);
  assert.equal((await request("/api/auth/login", { method: "POST", overrideEnv: { ...env, AUTH_RATE_LIMITER: undefined } })).status, 503);
  const missingAddress = await worker.fetch(new Request("http://localhost/api/auth/login", { method: "POST" }), env);
  assert.equal(missingAddress.status, 503);
  assert.equal((await request("/api/health", { overrideEnv: limitedEnv })).status, 200);
});

test("signup, login, salts, and JWT validation", async t => {
  const { db, request, env, counts } = await setup(t);
  assert.deepEqual(await request("/api/health"), { status: 200, body: { status: "ok" } });
  assert.equal((await request("/api/auth/signup", { method: "POST", body: {} })).status, 400);
  assert.equal((await request("/api/auth/login", { method: "POST" })).status, 400);
  const player = await signup(request, "player");
  const [header, payload, signature] = player.token.split(".");
  assert.equal(createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url"), signature);
  const legacyHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const legacyPayload = Buffer.from(JSON.stringify({ id: player.user.id, username: "player", iat: 1700000000 })).toString("base64url");
  const legacySignature = createHmac("sha256", secret).update(`${legacyHeader}.${legacyPayload}`).digest("base64url");
  assert.equal((await request("/api/saves", { token: `${legacyHeader}.${legacyPayload}.${legacySignature}` })).status, 200);
  const stored = (await db.execute("SELECT * FROM users WHERE username = 'player'")).rows[0];
  const verifier = pbkdf2Sync("password123", Buffer.from(stored.client_salt, "hex"), 310000, 32, "sha256").toString("hex");
  assert.notEqual(stored.server_hash, verifier);
  assert.equal((await request("/api/auth/salt", { method: "POST", body: { identifier: "PLAYER@example.com" } })).body.salt, stored.client_salt);
  assert.equal((await request("/api/auth/salt", { method: "POST", body: { identifier: " Player " } })).body.salt, stored.client_salt);
  const missing = await request("/api/auth/salt", { method: "POST", body: { identifier: "missing" } });
  assert.match(missing.body.salt, /^[0-9a-f]{32}$/);
  assert.deepEqual(missing, await request("/api/auth/salt", { method: "POST", body: { identifier: " MISSING " } }));
  assert.equal((await request("/api/auth/signup", { method: "POST", body: { username: "PLAYER", email: "other@example.com", client_salt: stored.client_salt, verifier } })).status, 409);
  assert.equal((await request("/api/auth/login", { method: "POST", body: { identifier: "player@example.com", verifier } })).body.user.id, player.user.id);
  assert.equal((await request("/api/auth/login", { method: "POST", body: { identifier: "player", verifier: "00".repeat(32) } })).status, 401);
  assert.equal((await request("/api/auth/login", { method: "POST", body: { identifier: "missing", verifier } })).status, 401);
  assert.equal((await request("/api/auth/login", { method: "POST", body: { identifier: "player", verifier: [verifier] } })).status, 400);
  assert.equal((await request("/api/saves")).body.error, "No token provided.");
  assert.equal((await request("/api/saves", { token: "invalid" })).body.error, "Invalid or expired token.");
  const expired = await new SignJWT({ id: player.user.id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1 second ago").sign(new TextEncoder().encode(secret));
  assert.equal((await request("/api/saves", { token: expired })).status, 401);
  assert.equal((await request("/api/saves", { token: player.token, overrideEnv: { ...env, JWT_SECRET: "other-secret" } })).status, 401);
  assert.equal((await request("/api/saves", { overrideEnv: { ...env, JWT_SECRET: "" } })).status, 500);
  assert.equal(counts().created, counts().closed);
});

test("saves and dependent resources enforce ownership and preserve contract", async t => {
  const { db, request } = await setup(t);
  const owner = await signup(request, "owner");
  const other = await signup(request, "other");
  const create = await request("/api/saves", { method: "POST", token: owner.token, body: { season: 2, name: "  My save  " } });
  assert.equal(create.status, 201);
  const save = create.body.save;
  assert.equal(save.name, "My save");
  assert.equal(save.season, 2);
  assert.equal(save.current_episode, "s1e1");
  assert.equal(save.current_beat_id, "1");
  assert.deepEqual(save.state, {});
  const savePath = `/api/saves/${save.id}`;
  assert.equal((await request("/api/saves", { token: owner.token })).body.saves.length, 1);
  assert.equal((await request("/api/saves", { token: other.token })).body.saves.length, 0);
  assert.equal((await request("/api/saves", { method: "POST", token: owner.token, body: { name: 7 } })).status, 400);
  assert.equal((await request("/api/saves", { method: "POST", token: owner.token, body: { name: "x".repeat(41) } })).status, 400);
  for (const [path, method, body] of [
    [savePath, "GET"], [savePath, "PATCH", {}], [savePath, "DELETE"],
    [`/api/characters/${save.id}`, "GET"], [`/api/characters/${save.id}`, "PUT", { appearance: {} }],
    [`/api/profile/${save.id}`, "GET"], [`/api/profile/${save.id}`, "PUT", {}],
    [`/api/outfits/${save.id}/formal`, "GET"], [`/api/outfits/${save.id}/formal`, "PUT", { outfit_id: "dress" }]
  ]) assert.equal((await request(path, { method, body, token: other.token })).status, 404, `${method} ${path}`);
  assert.equal((await request(savePath, { token: owner.token })).body.save.id, save.id);
  const firstPatch = await request(savePath, { method: "PATCH", token: owner.token, body: { current_episode: "s1e2", current_beat_id: "12", state: { seen: true, compatibility: { Alex: 2 } }, compatibilityDelta: { Alex: 3 } } });
  assert.equal(firstPatch.body.save.current_episode, "s1e2");
  assert.deepEqual(firstPatch.body.save.state, { seen: true, compatibility: { Alex: 5 } });
  const secondPatch = await request(savePath, { method: "PATCH", token: owner.token, body: { current_beat_id: null, compatibilityDelta: { Alex: -1, Sam: 4 } } });
  assert.equal(secondPatch.body.save.current_beat_id, null);
  assert.deepEqual(secondPatch.body.save.state.compatibility, { Alex: 4, Sam: 4 });
  const characterPath = `/api/characters/${save.id}`;
  assert.equal((await request(characterPath, { token: owner.token })).body.character, null);
  assert.equal((await request(characterPath, { method: "PUT", token: owner.token, body: { appearance: [] } })).status, 400);
  assert.deepEqual((await request(characterPath, { method: "PUT", token: owner.token, body: { appearance: { hair: "red" } } })).body.character.appearance, { hair: "red" });
  assert.deepEqual((await request(characterPath, { token: owner.token })).body.character.appearance, { hair: "red" });
  const profilePath = `/api/profile/${save.id}`;
  assert.equal((await request(profilePath, { token: owner.token })).body.profile, null);
  assert.equal((await request(profilePath, { method: "PUT", token: owner.token, body: { name: "Alex", points_a: 4 } })).body.profile.points_a, 4);
  assert.equal((await request(profilePath, { token: owner.token })).body.profile.name, "Alex");
  const outfitPath = `/api/outfits/${save.id}/formal`;
  assert.equal((await request(outfitPath, { token: owner.token })).body.outfit, null);
  assert.equal((await request(outfitPath, { method: "PUT", token: owner.token, body: {} })).status, 400);
  assert.equal((await request(outfitPath, { method: "PUT", token: owner.token, body: { outfit_id: "dress" } })).body.outfit.outfit_id, "dress");
  assert.equal((await request(outfitPath, { method: "PUT", token: owner.token, body: { outfit_id: "suit" } })).body.outfit.outfit_id, "suit");
  assert.equal((await request(outfitPath, { token: owner.token })).body.outfit.outfit_id, "suit");
  assert.deepEqual((await request(savePath, { method: "DELETE", token: owner.token })).body, { deleted: true });
  for (const table of ["saves", "characters", "profiles", "outfits"]) {
    assert.equal((await db.execute(`SELECT COUNT(*) AS count FROM ${table}`)).rows[0].count, 0, table);
  }
});

test("overlapping requests use and close only their own database clients", async t => {
  const firstDatabase = await setup(t);
  const secondDatabase = await setup(t);
  const [first, second] = await Promise.all([
    signup(firstDatabase.request, "first"),
    signup((path, options) => firstDatabase.request(path, { ...options, overrideEnv: secondDatabase.env }), "second")
  ]);
  assert.equal(first.user.id, 1);
  assert.equal(second.user.id, 1);
  const [firstRows, secondRows] = await Promise.all([
    firstDatabase.db.execute("SELECT username FROM users"),
    secondDatabase.db.execute("SELECT username FROM users")
  ]);
  assert.deepEqual(firstRows.rows.map(row => row.username), ["first"]);
  assert.deepEqual(secondRows.rows.map(row => row.username), ["second"]);
  assert.deepEqual(firstDatabase.counts(), { created: 2, closed: 2 });
});

test("schema cascades user deletion through saves and dependent records", async t => {
  const { db } = await setup(t);
  await db.execute("PRAGMA foreign_keys = ON");
  await db.execute("INSERT INTO users (username, email, client_salt, server_hash) VALUES ('cascade', 'cascade@example.com', 'salt', 'hash')");
  await db.execute("INSERT INTO saves (user_id) VALUES (1)");
  await db.execute("INSERT INTO characters (save_id) VALUES (1)");
  await db.execute("INSERT INTO profiles (save_id) VALUES (1)");
  await db.execute("INSERT INTO outfits (save_id, category) VALUES (1, 'formal')");
  await db.execute("DELETE FROM users WHERE id = 1");
  for (const table of ["saves", "characters", "profiles", "outfits"]) {
    assert.equal((await db.execute(`SELECT COUNT(*) AS count FROM ${table}`)).rows[0].count, 0, table);
  }
});

test("worker schema matches the existing Express SQLite schema", async t => {
  const { db } = await setup(t);
  const existing = createClient({ url: "file::memory:" });
  t.after(() => existing.close());
  const source = await readFile(new URL("../../server/database.js", import.meta.url), "utf8");
  const statements = [...source.matchAll(/db\.exec\(`\s*(CREATE TABLE IF NOT EXISTS [\s\S]*?;)\s*`\)/g)];
  assert.equal(statements.length, 5);
  for (const statement of statements) await existing.execute(statement[1]);
  await existing.execute("ALTER TABLE saves ADD COLUMN name TEXT");
  for (const table of ["users", "saves", "characters", "profiles", "outfits"]) {
    for (const pragma of ["table_info", "foreign_key_list", "index_list"]) {
      const expected = await existing.execute(`PRAGMA ${pragma}(${table})`);
      const actual = await db.execute(`PRAGMA ${pragma}(${table})`);
      assert.deepEqual(actual.rows.map(row => ({ ...row })), expected.rows.map(row => ({ ...row })), `${pragma}(${table})`);
    }
  }
});