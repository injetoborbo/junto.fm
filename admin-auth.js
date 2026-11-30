"use strict";
const crypto = require("crypto");
const {safeAppReturnTo,returnWithStatus}=require("./oauth-return");
const {sealOAuthState,openOAuthState}=require("./oauth-state-cookie");
const ADMIN_GITHUB_ID = 343716655;
const sessions = new Map();
const states = new Map();
const TTL = 7 * 24 * 60 * 60 * 1000;
function cookies(req) {
  const result = {};
  for (const item of String(req.headers.cookie || "").split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    const name = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();
    if (!name) continue;
    try { result[name] = decodeURIComponent(value); } catch (_) { result[name] = value; }
  }
  return result;
}
function secure(req) { return req.secure || req.headers["x-forwarded-proto"] === "https"; }
function setCookie(res, req, value, age, name = "junto_admin") {
  res.append("Set-Cookie", name + "=" + value + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + age + (secure(req) ? "; Secure" : ""));
}
function origin(req) { return (req.headers["x-forwarded-proto"] || req.protocol) + "://" + req.get("host"); }
function session(req) {
  const token = cookies(req).junto_admin;
  const s = token && sessions.get(token);
  if (!s) return null;
  if (s.expires < Date.now()) { sessions.delete(token); return null; }
  return s;
}
module.exports = function setupAdmin(app) {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GITHUB_OAUTH_REDIRECT_URI;
  app.get("/api/admin/status", (req, res) => res.json({ configured: Boolean(clientId && clientSecret), admin: Boolean(session(req)), skin: session(req) ? "capitao-patria" : null }));
  app.get("/auth/github", (req, res) => {
    res.set("Cache-Control","no-store");
    res.set("Pragma","no-cache");
    if (!clientId || !clientSecret) return res.status(503).send("Login administrativo não configurado.");
    const state = crypto.randomBytes(24).toString("hex");
    const pendingState={state,createdAt:Date.now(),expires:Date.now()+10*60*1000,returnTo:safeAppReturnTo(req.query.returnTo,"/feed")};
    states.set(state,pendingState);
    const stateCookie=sealOAuthState(pendingState,clientSecret,"github-admin")||state;
    setCookie(res,req,stateCookie,600,"junto_admin_oauth_state_"+state);
    const url = new URL("https://github.com/login/oauth/authorize");
    url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri || origin(req) + "/auth/github/callback", state }).toString();
    res.redirect(url.toString());
  });
  app.get("/auth/github/callback", async (req, res) => {
    res.set("Cache-Control","no-store");
    res.set("Pragma","no-cache");
    const state = String(req.query.state || "");
    const memoryPending = states.get(state);
    states.delete(state);
    const stateCookieName = /^[a-f0-9]{48}$/.test(state) ? "junto_admin_oauth_state_" + state : "";
    const stateCookie = stateCookieName ? (cookies(req)[stateCookieName] || "") : "";
    if (stateCookieName) setCookie(res, req, "", 0, stateCookieName);
    const fromCookie=openOAuthState(stateCookie,clientSecret,"github-admin",state);
    const fromMemory=stateCookie===state?memoryPending:null;
    const validPending=fromCookie||fromMemory;
    if (!validPending || validPending.expires < Date.now()) return res.status(400).send("Autorização inválida ou expirada.");
    const pending=validPending;
    if (typeof req.query.error === "string") return res.redirect(303, returnWithStatus(pending.returnTo, "admin", "denied", "/feed"));
    if (typeof req.query.code !== "string") return res.status(400).send("Código de autorização ausente.");
    try {
      const response = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code: req.query.code, redirect_uri: redirectUri || origin(req) + "/auth/github/callback" })
      });
      const data = await response.json();
      if (!response.ok || !data.access_token) throw new Error("Falha no token OAuth");
      const userResponse = await fetch("https://api.github.com/user", { headers: { Authorization: "Bearer " + data.access_token, Accept: "application/vnd.github+json", "User-Agent": "junto.fm" } });
      if (!userResponse.ok) throw new Error("Falha na identidade GitHub");
      const user = await userResponse.json();
      if (user.id !== ADMIN_GITHUB_ID) return res.redirect(303, returnWithStatus(pending.returnTo, "admin", "denied", "/feed"));
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { expires: Date.now() + TTL });
      setCookie(res, req, token, TTL / 1000);
      res.redirect(303, returnWithStatus(pending.returnTo, "admin", "connected", "/feed"));
    } catch (error) { console.error("OAuth admin:", error.message); res.status(502).send("Não foi possível validar o login."); }
  });
  app.post("/api/admin/logout", (req, res) => {
    const token = cookies(req).junto_admin;
    if (token) sessions.delete(token);
    setCookie(res, req, "", 0);
    res.json({ ok: true });
  });
  app.post("/api/avatar/equip", (req, res) => {
    const skin = req.body && req.body.skin;
    if (skin === "capitao-patria" && !session(req)) return res.status(403).json({ error: "Skin exclusiva do administrador." });
    if (typeof skin !== "string" || !["default", "capitao-patria"].includes(skin)) return res.status(400).json({ error: "Skin inválida." });
    res.json({ ok: true, skin });
  });
  setInterval(() => {
    for (const [key, pending] of states) if (pending.expires < Date.now()) states.delete(key);
    for (const [key, s] of sessions) if (s.expires < Date.now()) sessions.delete(key);
  }, 60 * 60 * 1000).unref();
  return { isAdmin: req => Boolean(session(req)) };
};
