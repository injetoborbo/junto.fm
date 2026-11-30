"use strict";

const crypto = require("node:crypto");

function keyFor(secret, provider) {
  const value = String(secret || "");
  if (value.length < 16 || !/^[a-z0-9_-]{1,24}$/i.test(String(provider || ""))) return null;
  return crypto.createHash("sha256")
    .update("junto.fm.oauth-state.v1:")
    .update(String(provider))
    .update(":")
    .update(value)
    .digest();
}

function sealOAuthState(payload, secret, provider) {
  const key = keyFor(secret, provider);
  if (!key || !payload || typeof payload.state !== "string" || !Number.isFinite(payload.createdAt)) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify(payload), "utf8")),
    cipher.final()
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function openOAuthState(token, secret, provider, expectedState, now = Date.now(), maxAge = 10 * 60 * 1000) {
  const key = keyFor(secret, provider);
  if (!key || typeof token !== "string" || token.length < 40 || token.length > 4096 ||
      typeof expectedState !== "string" || !expectedState) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    const payload = JSON.parse(plain.toString("utf8"));
    const age = now - payload.createdAt;
    if (payload.state !== expectedState || !Number.isFinite(payload.createdAt) || age < 0 || age > maxAge) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

module.exports = { sealOAuthState, openOAuthState };
