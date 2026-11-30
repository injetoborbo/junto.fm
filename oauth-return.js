"use strict";

const ORIGIN = "https://junto-return.invalid";
const DEFAULT_RETURN_TO = "/feed";
const PAGE_PATHS = new Set(["/", "/index.html", "/feed", "/quartos", "/mural", "/comunidades"]);
const RESERVED_SEGMENTS = new Set([
  "api", "auth", "spotify", "socket.io", "health", "assets", "static",
  "admin", "login", "logout", "callback"
]);

function safePagePath(pathname) {
  if (PAGE_PATHS.has(pathname)) return true;
  const room = pathname.match(/^\/([a-zA-Z0-9_-]{1,40})$/);
  if (room) return !RESERVED_SEGMENTS.has(room[1].toLowerCase());
  const profile = pathname.match(/^\/u\/([a-zA-Z0-9_]{3,24})$/i);
  return Boolean(profile);
}

function safeAppReturnTo(value, fallback = DEFAULT_RETURN_TO) {
  const fallbackPath = typeof fallback === "string" && safePagePath(fallback) ? fallback : DEFAULT_RETURN_TO;
  if (typeof value !== "string") return fallbackPath;
  const raw = value.trim();
  if (!raw || raw.length > 1024 || !raw.startsWith("/") || raw.startsWith("//") ||
      raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return fallbackPath;

  let target;
  try {
    target = new URL(raw, ORIGIN);
    if (target.origin !== ORIGIN || target.username || target.password || !safePagePath(target.pathname)) return fallbackPath;
    if (target.search.length > 768 || target.hash.length > 256) return fallbackPath;
  } catch (_) {
    return fallbackPath;
  }
  return target.pathname + target.search + target.hash;
}

function returnWithStatus(value, key, status, fallback = DEFAULT_RETURN_TO) {
  const allowed = {
    spotify: new Set(["connected", "denied"]),
    account: new Set(["connected", "denied"]),
    admin: new Set(["connected", "denied"])
  };
  if (!allowed[key] || !allowed[key].has(status)) throw new TypeError("Invalid OAuth return status.");
  const safe = safeAppReturnTo(value, fallback);
  const target = new URL(safe, ORIGIN);
  target.searchParams.delete(key);
  target.searchParams.set(key, status);
  return target.pathname + target.search + target.hash;
}

module.exports = { safeAppReturnTo, returnWithStatus, DEFAULT_RETURN_TO };
