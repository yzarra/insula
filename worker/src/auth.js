import { SignJWT, jwtVerify } from "jose";

const encoder = new TextEncoder();
const toHex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
const fromHex = value => Uint8Array.from(value.match(/../g), byte => parseInt(byte, 16));
let cachedPepper;
let cachedKey;

async function hmacKey(pepper) {
  if (cachedPepper === pepper && cachedKey) return cachedKey;
  const key = await crypto.subtle.importKey("raw", encoder.encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  cachedPepper = pepper;
  cachedKey = key;
  return key;
}

export async function hashVerifier(verifier, pepper) {
  const key = await hmacKey(pepper);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(verifier)));
}

export async function verifyVerifier(verifier, hash, pepper) {
  if (!/^[0-9a-f]{64}$/.test(hash)) return false;
  const key = await hmacKey(pepper);
  const expected = fromHex(hash);
  const actual = await crypto.subtle.sign("HMAC", key, encoder.encode(verifier));
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(expected, actual);
  return crypto.subtle.verify("HMAC", key, expected, encoder.encode(verifier));
}

export async function dummySalt(identifier, pepper) {
  const key = await hmacKey(pepper);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(identifier.trim().toLowerCase()))).slice(0, 32);
}

export function signToken(user, secret) {
  return new SignJWT({ id: user.id, username: user.username })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(new TextEncoder().encode(secret));
}

export async function verifyToken(token, secret) {
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
    algorithms: ["HS256"]
  });
  return payload;
}