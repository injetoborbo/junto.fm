"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { safeSpotifyReturnTo, spotifyReturnLocation } = require("../spotify-oauth-return");

test("Spotify OAuth keeps the user on the room route after authorization", () => {
  assert.equal(safeSpotifyReturnTo("/sala-fzg21b"), "/sala-fzg21b");
  assert.equal(safeSpotifyReturnTo("/"), "/");
  assert.equal(spotifyReturnLocation("/sala-fzg21b", "connected"), "/sala-fzg21b?spotify=connected");
});

test("Spotify OAuth preserves useful same-origin query parameters and replaces its own status", () => {
  assert.equal(
    spotifyReturnLocation("/sala-fzg21b?invite=abc&spotify=old", "connected"),
    "/sala-fzg21b?invite=abc&spotify=connected"
  );
  assert.equal(
    spotifyReturnLocation("/sala-fzg21b?invite=abc", "denied"),
    "/sala-fzg21b?invite=abc&spotify=denied"
  );
});

test("Spotify OAuth rejects external, protocol-relative and unsafe return destinations", () => {
  for (const value of [
    "https://evil.example/steal",
    "//evil.example/steal",
    "/\\\\evil.example",
    "/spotify/callback",
    "/spotify/login",
    "/api/spotify/status",
    "/auth/github/callback",
    "",
    "   ",
    null
  ]) assert.equal(safeSpotifyReturnTo(value), "/feed", String(value));
  assert.throws(() => spotifyReturnLocation("/sala-fzg21b", "unexpected"), /Invalid OAuth return status/);
});

test("Spotify login stores a validated return route and callback uses it on success or denial", () => {
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  const index = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  assert.ok(server.includes('returnTo:safeSpotifyReturnTo(req.query.returnTo)'));
  assert.ok(server.includes('openOAuthState(stateCookie,spotifyCookieSecret,"spotify",stateValue)'));
  assert.match(server, /spotifyReturnLocation\(pending\.returnTo, "connected"\)/);
  assert.match(index, /const returnTo=location\.pathname\+location\.search\+location\.hash/);
  assert.match(index, /\/spotify\/login\?returnTo="\+encodeURIComponent\(returnTo\)/);
  assert.doesNotMatch(index, /jfOpenTvAfterJoin/, "Spotify OAuth must return to the classic room without reopening Junto.TV");
  assert.match(index, /const hasRoomDeepLink=Boolean\(pendingDeepLink\)/);
  assert.match(index, /socket\.connected&&!hasRoomDeepLink/);
  assert.match(index, /if\(socket\.connected\)handleDeepLink\(\)/);
  assert.doesNotMatch(server, /res\.redirect\("\/\?spotify=connected"\)/);
});
