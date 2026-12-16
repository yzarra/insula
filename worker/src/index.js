import { createClient } from "@libsql/client/web";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { dummySalt, hashVerifier, signToken, verifyVerifier, verifyToken } from "./auth.js";

const profileFields = [
  "name", "age", "zodiac", "job", "hobby", "type_pref", "looking_for",
  "points_a", "points_c", "points_m", "points_z", "points_f", "points_r", "final_type"
];

const app = new Hono();
app.use("*", cors());
app.use("*", async (context, next) => {
  context.set("db", context.env.db);
  await next();
});

const execute = (db, sql, args = []) => db.execute({ sql, args });
const first = async (db, sql, args = []) => (await execute(db, sql, args)).rows[0] || null;
async function jsonBody(context) {
  if (!/^application\/json(?:\s*;|\s*$)/i.test(context.req.header("Content-Type") || "")) return {};
  const text = await context.req.text();
  if (!text.trim()) return {};
  if (!/^[\s]*[\[{]/.test(text)) throw new SyntaxError("Invalid JSON body");
  return JSON.parse(text);
}
app.onError((error, context) => {
  if (error instanceof SyntaxError) return context.json({ error: "Invalid JSON body." }, 400);
  console.error("Request error:", error);
  return context.json({ error: "Internal Server Error" }, 500);
});
const parsedSave = save => save && { ...save, state: JSON.parse(save.state || "{}") };
const parsedCharacter = character => character && {
  ...character,
  appearance: character.appearance ? JSON.parse(character.appearance) : null
};
const ownedSave = (db, saveId, userId) => first(db,
  "SELECT * FROM saves WHERE id = ? AND user_id = ?", [saveId, userId]);
const missingSave = context => context.json({ error: "Save not found." }, 404);

app.get("/api/health", context => context.json({ status: "ok" }));

app.use("/api/auth/*", async (context, next) => {
  if (context.req.method !== "POST") return next();
  const address = context.req.header("CF-Connecting-IP");
  if (!address || !context.env.AUTH_RATE_LIMITER) {
    return context.json({ error: "Authentication temporarily unavailable." }, 503);
  }
  const { success } = await context.env.AUTH_RATE_LIMITER.limit({ key: address });
  if (!success) return context.json({ error: "Too many requests. Please try again later." }, 429);
  await next();
});

app.post("/api/auth/salt", async context => {
  const { identifier } = await jsonBody(context);
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254) return context.json({ error: "A valid identifier is required." }, 400);
  const normalized = identifier.trim().toLowerCase();
  const user = await first(context.get("db"), "SELECT client_salt FROM users WHERE username = ? OR email = ?", [normalized, normalized]);
  const fallback = await dummySalt(normalized, context.env.SERVER_PEPPER);
  return context.json({ salt: user?.client_salt || fallback }, 200, { "Cache-Control": "no-store" });
});

app.post("/api/auth/signup", async context => {
  const { username, email, client_salt, verifier } = await jsonBody(context);
  if (typeof username !== "string" || typeof email !== "string" || typeof client_salt !== "string" || typeof verifier !== "string" || !/^[0-9a-f]{32}$/.test(client_salt) || !/^[0-9a-f]{64}$/.test(verifier)) return context.json({ error: "Invalid signup details." }, 400);
  const name = username.trim();
  const address = email.trim();
  if (name.length < 3 || name.length > 254) return context.json({ error: "Username must be between 3 and 254 characters." }, 400);
  if (!/^[\x20-\x7e]+$/.test(name) || !/^[\x21-\x7e]+$/.test(address)) return context.json({ error: "Username and email must use ASCII characters." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) return context.json({ error: "That email doesn't look valid." }, 400);
  try {
    const db = context.get("db");
    if (await first(db, "SELECT id FROM users WHERE username IN (?, ?) OR email IN (?, ?)", [name, address, name, address])) {
      return context.json({ error: "That username or email is already taken." }, 409);
    }
    const hash = await hashVerifier(verifier, context.env.SERVER_PEPPER);
    const result = await execute(db, "INSERT INTO users (username, email, client_salt, server_hash) VALUES (?, ?, ?, ?)", [name, address, client_salt, hash]);
    const user = { id: Number(result.lastInsertRowid), username: name };
    return context.json({ token: await signToken(user, context.env.JWT_SECRET), user }, 201);
  } catch (error) {
    if (String(error.code || "").includes("CONSTRAINT")) return context.json({ error: "That username or email is already taken." }, 409);
    console.error("Signup error:", error);
    return context.json({ error: "Something went wrong creating your account." }, 500);
  }
});

app.post("/api/auth/login", async context => {
  const { identifier, verifier } = await jsonBody(context);
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254 || typeof verifier !== "string" || !/^[0-9a-f]{64}$/.test(verifier)) return context.json({ error: "Invalid login details." }, 400);
  try {
    const normalized = identifier.trim().toLowerCase();
    const user = await first(context.get("db"), "SELECT * FROM users WHERE username = ? OR email = ?", [normalized, normalized]);
    const valid = await verifyVerifier(verifier, user?.server_hash || "0".repeat(64), context.env.SERVER_PEPPER);
    if (!user || !valid) return context.json({ error: "Invalid username or password." }, 401);
    const publicUser = { id: user.id, username: user.username };
    return context.json({ token: await signToken(publicUser, context.env.JWT_SECRET), user: publicUser });
  } catch (error) {
    console.error("Login error:", error);
    return context.json({ error: "Something went wrong logging you in." }, 500);
  }
});

app.use("/api/saves/*", requireAuth);
app.use("/api/characters/*", requireAuth);
app.use("/api/profile/*", requireAuth);
app.use("/api/outfits/*", requireAuth);

async function requireAuth(context, next) {
  const header = context.req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) return context.json({ error: "No token provided." }, 401);
  try {
    context.set("user", await verifyToken(header.slice(7), context.env.JWT_SECRET));
  } catch {
    return context.json({ error: "Invalid or expired token." }, 401);
  }
  return next();
}

app.get("/api/saves", async context => {
  try {
    const result = await execute(context.get("db"), "SELECT * FROM saves WHERE user_id = ? ORDER BY last_played DESC", [context.get("user").id]);
    return context.json({ saves: result.rows.map(parsedSave) });
  } catch (error) {
    console.error("List saves error:", error);
    return context.json({ error: "Couldn't load your saves." }, 500);
  }
});

app.post("/api/saves", async context => {
  const { season, name } = await jsonBody(context);
  if (name != null && typeof name !== "string") return context.json({ error: "Save name must be text." }, 400);
  if (typeof name === "string" && name.trim().length > 40) return context.json({ error: "Save names must be 40 characters or fewer." }, 400);
  try {
    const db = context.get("db");
    const result = await execute(db, "INSERT INTO saves (user_id, season, name, current_episode, current_beat_id) VALUES (?, ?, ?, ?, ?)", [context.get("user").id, season || 1, typeof name === "string" && name.trim() ? name.trim() : "Save", "s1e1", "1"]);
    const save = await first(db, "SELECT * FROM saves WHERE id = ?", [Number(result.lastInsertRowid)]);
    return context.json({ save: parsedSave(save) }, 201);
  } catch (error) {
    console.error("Create save error:", error);
    return context.json({ error: "Couldn't create a new save." }, 500);
  }
});

app.get("/api/saves/:id", async context => {
  try {
    const db = context.get("db");
    const save = await ownedSave(db, context.req.param("id"), context.get("user").id);
    if (!save) return missingSave(context);
    await execute(db, "UPDATE saves SET last_played = datetime('now') WHERE id = ? AND user_id = ?", [save.id, context.get("user").id]);
    return context.json({ save: parsedSave(save) });
  } catch (error) {
    console.error("Get save error:", error);
    return context.json({ error: "Couldn't load that save." }, 500);
  }
});

app.patch("/api/saves/:id", async context => {
  const body = await jsonBody(context);
  let transaction;
  try {
    transaction = await context.get("db").transaction("write");
    const save = await ownedSave(transaction, context.req.param("id"), context.get("user").id);
    if (!save) {
      await transaction.rollback();
      return missingSave(context);
    }
    let state = JSON.parse(save.state || "{}");
    if (body.state && typeof body.state === "object") state = { ...state, ...body.state };
    if (body.compatibilityDelta && typeof body.compatibilityDelta === "object") {
      const compatibility = { ...(state.compatibility || {}) };
      for (const name of Object.keys(body.compatibilityDelta)) compatibility[name] = (compatibility[name] || 0) + body.compatibilityDelta[name];
      state.compatibility = compatibility;
    }
    await execute(transaction, `UPDATE saves SET current_episode = COALESCE(?, current_episode),
      current_beat_id = CASE WHEN ? THEN ? ELSE current_beat_id END, state = ?, last_played = datetime('now')
      WHERE id = ? AND user_id = ?`, [body.current_episode ?? null, Object.hasOwn(body, "current_beat_id") ? 1 : 0, body.current_beat_id ?? null, JSON.stringify(state), save.id, context.get("user").id]);
    const updated = await ownedSave(transaction, save.id, context.get("user").id);
    await transaction.commit();
    return context.json({ save: parsedSave(updated) });
  } catch (error) {
    if (transaction && !transaction.closed) await transaction.rollback();
    console.error("Update save error:", error);
    return context.json({ error: "Couldn't update your save." }, 500);
  }
});

app.delete("/api/saves/:id", async context => {
  let transaction;
  try {
    transaction = await context.get("db").transaction("write");
    const save = await ownedSave(transaction, context.req.param("id"), context.get("user").id);
    if (!save) {
      await transaction.rollback();
      return missingSave(context);
    }
    for (const table of ["characters", "profiles", "outfits"]) await execute(transaction, `DELETE FROM ${table} WHERE save_id = ?`, [save.id]);
    await execute(transaction, "DELETE FROM saves WHERE id = ? AND user_id = ?", [save.id, context.get("user").id]);
    await transaction.commit();
    return context.json({ deleted: true });
  } catch (error) {
    if (transaction && !transaction.closed) await transaction.rollback();
    console.error("Delete save error:", error);
    return context.json({ error: "Couldn't delete that save." }, 500);
  }
});

app.use("/api/characters/:saveId", checkSave);
app.use("/api/profile/:saveId", checkSave);
app.use("/api/outfits/:saveId/:category", checkSave);

async function checkSave(context, next) {
  const save = await ownedSave(context.get("db"), context.req.param("saveId"), context.get("user").id);
  if (!save) return missingSave(context);
  context.set("save", save);
  return next();
}

app.get("/api/characters/:saveId", async context => {
  const character = await first(context.get("db"), "SELECT * FROM characters WHERE save_id = ?", [context.get("save").id]);
  return context.json({ character: parsedCharacter(character) });
});

app.put("/api/characters/:saveId", async context => {
  const { appearance } = await jsonBody(context);
  if (!appearance || typeof appearance !== "object" || Array.isArray(appearance)) return context.json({ error: "appearance is required." }, 400);
  try {
    const db = context.get("db");
    const saveId = context.get("save").id;
    await execute(db, "INSERT INTO characters (save_id, appearance) VALUES (?, ?) ON CONFLICT(save_id) DO UPDATE SET appearance = excluded.appearance", [saveId, JSON.stringify(appearance)]);
    return context.json({ character: parsedCharacter(await first(db, "SELECT * FROM characters WHERE save_id = ?", [saveId])) });
  } catch (error) {
    console.error("Save character appearance error:", error);
    return context.json({ error: "Couldn't save your character." }, 500);
  }
});

app.get("/api/profile/:saveId", async context => {
  return context.json({ profile: await first(context.get("db"), "SELECT * FROM profiles WHERE save_id = ?", [context.get("save").id]) });
});

app.put("/api/profile/:saveId", async context => {
  const body = await jsonBody(context);
  try {
    const db = context.get("db");
    const saveId = context.get("save").id;
    await execute(db, `INSERT INTO profiles (save_id, ${profileFields.join(", ")}) VALUES (${profileFields.map(() => "?").join(", ")}, ?) ON CONFLICT(save_id) DO UPDATE SET ${profileFields.map(field => `${field} = excluded.${field}`).join(", ")}`, [saveId, ...profileFields.map(field => body[field] ?? null)]);
    return context.json({ profile: await first(db, "SELECT * FROM profiles WHERE save_id = ?", [saveId]) });
  } catch (error) {
    console.error("Save profile error:", error);
    return context.json({ error: "Couldn't save your profile." }, 500);
  }
});

app.get("/api/outfits/:saveId/:category", async context => {
  return context.json({ outfit: await first(context.get("db"), "SELECT * FROM outfits WHERE save_id = ? AND category = ?", [context.get("save").id, context.req.param("category")]) });
});

app.put("/api/outfits/:saveId/:category", async context => {
  const { outfit_id } = await jsonBody(context);
  if (typeof outfit_id !== "string") return context.json({ error: "outfit_id is required." }, 400);
  try {
    const db = context.get("db");
    const saveId = context.get("save").id;
    const category = context.req.param("category");
    await execute(db, "INSERT INTO outfits (save_id, category, outfit_id) VALUES (?, ?, ?) ON CONFLICT(save_id, category) DO UPDATE SET outfit_id = excluded.outfit_id", [saveId, category, outfit_id]);
    return context.json({ outfit: await first(db, "SELECT * FROM outfits WHERE save_id = ? AND category = ?", [saveId, category]) });
  } catch (error) {
    console.error("Save outfit error:", error);
    return context.json({ error: "Couldn't save that outfit." }, 500);
  }
});

export function createWorker(createDatabase = env => createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN })) {
  return {
    async fetch(request, env, executionContext) {
      if (!env.JWT_SECRET || !env.SERVER_PEPPER || !env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
        return Response.json({ error: "Server configuration error." }, { status: 500 });
      }
      let db;
      try {
        db = createDatabase(env);
        return await app.fetch(request, { ...env, db }, executionContext);
      } finally {
        if (db) db.close();
      }
    }
  };
}

export default createWorker();