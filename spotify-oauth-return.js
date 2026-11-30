"use strict";

const LOCAL_ORIGIN = "https://junto.fm.invalid";
const DEFAULT_RETURN_TO = "/feed";

function safeSpotifyReturnTo(value) {
  if (typeof value !== "string") return DEFAULT_RETURN_TO;
  const raw = value.trim();
  if (!raw || raw.length > 512 || !raw.startsWith("/") || raw.startsWith("//") ||
      raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) {
    return DEFAULT_RETURN_TO;
  }

  let target;
  try {
    target = new URL(raw, LOCAL_ORIGIN);
  } catch (_) {
    return DEFAULT_RETURN_TO;
  }
  if (target.origin !== LOCAL_ORIGIN) return DEFAULT_RETURN_TO;
  if (target.pathname === "/" || target.pathname === "/spotify/login" ||
      target.pathname === "/spotify/callback" || target.pathname.startsWith("/api/")) {
    return DEFAULT_RETURN_TO;
  }

  target.searchParams.delete("spotify");
  return target.pathname + target.search + target.hash;
}

function spotifyReturnLocation(returnTo, status) {
  if (status !== "connected" && status !== "denied") {
    throw new TypeError("Invalid Spotify OAuth return status.");
  }
  const target = new URL(safeSpotifyReturnTo(returnTo), LOCAL_ORIGIN);
  target.searchParams.set("spotify", status);
  return target.pathname + target.search + target.hash;
}

module.exports = { safeSpotifyReturnTo, spotifyReturnLocation };
