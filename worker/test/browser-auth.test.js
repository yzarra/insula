import test from "node:test";
import assert from "node:assert/strict";
import { pbkdf2Sync, webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("browser derives the same verifier for signup and login", async () => {
  const source = await readFile(new URL("../../client/js/auth.js", import.meta.url), "utf8");
  const elements = new Map();
  const getElementById = id => {
    if (!elements.has(id)) elements.set(id, { value: "", textContent: "", disabled: false, classList: { add() {}, remove() {} }, addEventListener(event, handler) { this.handler = handler; } });
    return elements.get(id);
  };
  const calls = [];
  let salt;
  const context = {
    document: { getElementById }, crypto: webcrypto, TextEncoder, Uint8Array,
    localStorage: { getItem() { return null; }, setItem() {} }, window: { location: {} },
    async apiPost(path, body) {
      calls.push({ path, body });
      if (path.endsWith("/signup")) { salt = body.client_salt; return { token: "token", user: {} }; }
      if (path.endsWith("/salt")) return { salt };
      return { token: "token", user: {} };
    }
  };
  vm.runInNewContext(source, context);
  getElementById("signup-username").value = "player";
  getElementById("signup-email").value = "player@example.com";
  getElementById("signup-password").value = "password123";
  await getElementById("signup-btn").handler();
  const signup = calls[0].body;
  assert.match(signup.client_salt, /^[0-9a-f]{32}$/);
  assert.equal(signup.verifier, pbkdf2Sync("password123", Buffer.from(salt, "hex"), 310000, 32, "sha256").toString("hex"));
  assert.equal("password" in signup, false);
  getElementById("login-username").value = "player@example.com";
  getElementById("login-password").value = "password123";
  await getElementById("login-btn").handler();
  assert.equal(calls[1].path, "/api/auth/salt");
  assert.equal(calls[2].body.verifier, signup.verifier);
  assert.equal("password" in calls[2].body, false);
});