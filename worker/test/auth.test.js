import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { dummySalt, hashVerifier, signToken, verifyVerifier, verifyToken } from "../src/auth.js";

test("HMAC keys are reused only for the same pepper", async t => {
  const importKey = mock.method(crypto.subtle, "importKey");
  t.after(() => importKey.mock.restore());
  await hashVerifier("ab".repeat(32), "cache-test-pepper");
  await dummySalt("player", "cache-test-pepper");
  assert.equal(importKey.mock.callCount(), 1);
  await hashVerifier("ab".repeat(32), "different-cache-pepper");
  assert.equal(importKey.mock.callCount(), 2);
});

test("verifier HMAC, dummy salts, and HS256 tokens round-trip", async () => {
  const verifier = "ab".repeat(32);
  const hash = await hashVerifier(verifier, "test-pepper");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, verifier);
  assert.equal(await verifyVerifier(verifier, hash, "test-pepper"), true);
  assert.equal(await verifyVerifier("cd".repeat(32), hash, "test-pepper"), false);
  assert.equal(await verifyVerifier(verifier, hash, "wrong-pepper"), false);
  assert.equal(await dummySalt(" Player ", "test-pepper"), await dummySalt("player", "test-pepper"));
  assert.match(await dummySalt("player", "test-pepper"), /^[0-9a-f]{32}$/);

  const token = await signToken({ id: 7, username: "player" }, "test-secret");
  const payload = await verifyToken(token, "test-secret");
  assert.equal(payload.id, 7);
  assert.equal(payload.username, "player");
  assert.equal(payload.exp - payload.iat, 30 * 24 * 60 * 60);
  await assert.rejects(verifyToken(token, "wrong-secret"));
});