"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { safeAppReturnTo, returnWithStatus } = require("../oauth-return");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("OAuth return targets accept only real same-origin Junto.fm pages and room slugs", () => {
  for (const path of ["/", "/feed", "/quartos", "/mural", "/comunidades", "/sala-fzg21b", "/u/macaco_123"]) {
    assert.equal(safeAppReturnTo(path), path);
  }
  for (const value of [
    "https://evil.example/path", "//evil.example/path", "/\\\\evil.example",
    "/api/feed/posts", "/auth/google", "/auth/github", "/spotify/callback",
    "/socket.io", "/health", "/not a page", "/too/ many/segments", "", null,
    "x".repeat(1025)
  ]) assert.equal(safeAppReturnTo(value), "/feed", String(value));
});

test("The authenticated home route forwards only known one-time status flags",()=>{
  const server=read("server.js");
  assert.match(server,/forwarded\.set\("account",req\.query\.account\)/);
  assert.match(server,/forwarded\.set\("admin",req\.query\.admin\)/);
  assert.match(server,/forwarded\.set\("email_verified","1"\)/);
  assert.match(server,/return res\\.redirect\\(302,/);
});

test("OAuth return status preserves safe path, query and fragment without keeping stale provider flags", () => {
  assert.equal(
    returnWithStatus("/sala-fzg21b?invite=abc&spotify=old#player", "spotify", "connected"),
    "/sala-fzg21b?invite=abc&spotify=connected#player"
  );
  assert.equal(
    returnWithStatus("/sala-fzg21b?tab=music#player", "account", "connected"),
    "/sala-fzg21b?tab=music&account=connected#player"
  );
  assert.equal(returnWithStatus("/sala-fzg21b", "admin", "denied"), "/sala-fzg21b?admin=denied");
  assert.throws(() => returnWithStatus("/sala-fzg21b", "spotify", "unexpected"), /Invalid OAuth return status/);
});

test("Spotify OAuth is bound to the browser and returns to the original route", () => {
  const server = read("server.js");
  const index = read("public/index.html");
  assert.match(server, /returnTo: safeSpotifyReturnTo\(req\.query\.returnTo\)/);
  assert.match(server, /setSpotifyOAuthStateCookie\(req,res,state\)/);
  assert.match(server, /stateCookie !== state/);
  assert.match(server, /spotifyReturnLocation\(pending\.returnTo,\s*"connected"\)/);
  assert.match(server, /spotifyReturnLocation\(pending\.returnTo,"denied"\)/);
  assert.match(index, /location\.assign\("\/spotify\/login\?returnTo="\+encodeURIComponent\(returnTo\)\)/);
  assert.match(index, /returnParams\.delete\("spotify"\)/);
  assert.match(index, /remainingQuery/);
  assert.match(index, /history\\.replaceState\\(history\\.state/);
});

test("Google and GitHub admin OAuth preserve route and use per-request browser state cookies", () => {
  const account = read("account-auth.js");
  const admin = read("admin-auth.js");
  const home = read("public/home-entry.js");
  const index = read("public/index.html");
  assert.match(account, /returnTo:safeAppReturnTo\(req\.query\.returnTo,"\/feed"\)/);
  assert.match(account, /returnWithStatus\(pending\.returnTo,"account","connected","\/feed"\)/);
  assert.match(account, /returnWithStatus\(pending\.returnTo,"account","denied","\/feed"\)/);
  assert.match(account, /junto_google_state_"\+state/);
  assert.match(admin, /returnTo: safeAppReturnTo\(req\.query\.returnTo, "\/feed"\)/);
  assert.match(admin, /returnWithStatus\(pending\.returnTo, "admin", "connected", "\/feed"\)/);
  assert.match(admin, /junto_admin_oauth_state_" \+ state/);
  assert.match(admin, /stateCookie !== state/);
  assert.match(home, /location\.assign\("\/auth\/google\?returnTo=" \+ encodeURIComponent\(returnTo\)\)/);
  assert.match(index, /location\.assign\("\/auth\/github\?returnTo="\+encodeURIComponent\(returnTo\)\)/);
});

test("Email verification finishes on the feed and the feed displays the one-time success message", () => {
  const account = read("account-auth.js");
  const feed = read("public/feed.js");
  const html = read("public/feed.html");
  assert.match(account, /res\.redirect\(303,"\/feed\?email_verified=1"\)/);
  assert.match(feed, /emailVerified=returnParams\.get\("email_verified"\)==="1"/);
  assert.match(feed, /E-mail confirmado! Sua conta está pronta para usar\./);
  assert.match(html, /theme-bridge\.js\?v=3/);
  assert.match(html, /feed\.js\?v=oauth-return-flow-1/);
});

test("Expired feed sessions reopen login instead of landing on a blank home state", () => {
  const social = read("social-feed.js");
  const home = read("public/home-entry.js");
  const feed = read("public/feed.js");
  assert.match(social, /res\.redirect\(302,"\/\?feed=login"\)/);
  assert.match(feed, /location\.replace\("\/"\)/);
  assert.match(home, /returnParams\.get\("feed"\) === "login"/);
  assert.match(home, /openAccount\("login"\)/);
  assert.match(home, /history\.replaceState\(history\.state/);
});

test("Returning to a password-protected room reuses its session password, then prompts on failure", () => {
  const index = read("public/index.html");
  assert.match(index, /sessionStorage\.getItem\("jfSpotifyReturnPassword"\)/);
  assert.match(index, /pendingDeepLinkAutoJoin=name/);
  assert.match(index, /joinRoom\(name,savedPassword\)/);
  assert.match(index, /Digite a senha novamente/);
  assert.match(index, /socket\.connected&&!hasRoomDeepLink/);
});

test("All OAuth callbacks stop hard-coding the root page as their success destination", () => {
  const account = read("account-auth.js");
  const admin = read("admin-auth.js");
  const server = read("server.js");
  assert.doesNotMatch(account, /res\.redirect\("\/\?account=connected"\)/);
  assert.doesNotMatch(admin, /res\.redirect\("\/\?admin=connected"\)/);
  assert.doesNotMatch(server, /res\.redirect\("\/\?spotify=connected"\)/);
});
