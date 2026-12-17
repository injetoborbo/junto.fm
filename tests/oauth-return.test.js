"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { safeAppReturnTo, returnWithStatus } = require("../oauth-return");
const { sealOAuthState, openOAuthState } = require("../oauth-state-cookie");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("OAuth entry and callback routes are never cached",()=>{
  for(const file of ["server.js","account-auth.js","admin-auth.js"]){
    const source=read(file);
    assert.match(source,/res\.set\("Cache-Control","no-store"\)/,file);
    assert.match(source,/res\.set\("Pragma","no-cache"\)/,file);
  if(file==="server.js")assert.match(source,/app\.get\("\/api\/spotify\/status", \(req, res\) => \{\s*res\.set\("Cache-Control","no-store"\)/);
  }
});

test("OAuth state cookies are encrypted, provider-bound, tamper-resistant and expire", () => {
  const secret = "a-long-provider-secret-used-for-oauth-state-tests";
  const createdAt = 1_700_000_000_000;
  const payload = { state: "a".repeat(48), createdAt, returnTo: "/sala-fzg21b", verifier: "pkce-verifier" };
  const token = sealOAuthState(payload, secret, "spotify");
  assert.ok(token);
  assert.notEqual(token, payload.state);
  assert.deepEqual(openOAuthState(token, secret, "spotify", payload.state, createdAt + 1000), payload);
  assert.equal(openOAuthState(token, secret, "google", payload.state, createdAt + 1000), null);
  assert.equal(openOAuthState(token, "different-secret", "spotify", payload.state, createdAt + 1000), null);
  assert.equal(openOAuthState(token, secret, "spotify", "b".repeat(48), createdAt + 1000), null);
  assert.equal(openOAuthState(token, secret, "spotify", payload.state, createdAt + 600001), null);
  const tamperedIndex = Math.min(42, token.length - 3);
  const tampered = token.slice(0, tamperedIndex) + (token[tamperedIndex] === "A" ? "B" : "A") + token.slice(tamperedIndex + 1);
  assert.equal(openOAuthState(tampered, secret, "spotify", payload.state, createdAt + 1000), null);
  assert.equal(sealOAuthState(payload, "short", "spotify"), "");
});

test("OAuth return targets accept only real same-origin Junto.fm pages and room slugs", () => {
  for (const path of ["/", "/index.html?action=create-room", "/feed", "/quartos", "/mural", "/comunidades", "/sala-fzg21b", "/u/macaco_123"]) {
    assert.equal(safeAppReturnTo(path), path);
  }
  for (const value of [
    "https://evil.example/path", "//evil.example/path", "/\\\\evil.example",
    "/api/feed/posts", "/auth/google", "/auth/github", "/spotify/callback",
    "/socket.io", "/health", "/not a page", "/too/ many/segments", "", null,
    "x".repeat(1025)
  ]) assert.equal(safeAppReturnTo(value), "/feed", String(value));
});

test("The root route redirects mobile visitors but preserves explicit room and account flows",()=>{
  const server=read("server.js");
  assert.match(server,/const explicitFlow=req\.query\.action==="create-room"/);
  assert.match(server,/if\(roomInvite\|\|explicitFlow\)return next\(\)/);
  assert.match(server,/Android\|iPhone\|iPad\|iPod\|Mobile/);
  assert.match(server,/return res\.redirect\(302,"\/feed"\)/);
  assert.doesNotMatch(server,/accountAuth\.accountFromRequest\(req\)/);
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

test("Spotify session encryption keeps the existing Render environment variable name",()=>{
  const server=read("server.js");
  assert.match(server,/process\.env\.SPOTIFY_SESSION_SECRET\s*\|\|/);
  assert.doesNotMatch(server,/process\.env\.spotifyCookieSecret/);
});

test("Spotify OAuth is bound to the browser and returns to the original route", () => {
  const server = read("server.js");
  const homeMain = read("public/home-main.js");
  assert.ok(server.includes('returnTo:safeSpotifyReturnTo(req.query.returnTo)'));
  assert.ok(server.includes("setSpotifyOAuthStateCookie(req,res,state,stateCookie)"));
  assert.ok(server.includes('sealOAuthState(pendingState,spotifyCookieSecret,"spotify")'));
  assert.ok(server.includes('openOAuthState(stateCookie,spotifyCookieSecret,"spotify",stateValue)'));
  assert.match(server, /spotifyReturnLocation\(pending\.returnTo,\s*"connected"\)/);
  assert.match(server, /spotifyReturnLocation\(pending\.returnTo,"denied"\)/);
  assert.match(homeMain, /location\.assign\("\/spotify\/login\?returnTo="\+encodeURIComponent\(returnTo\)\)/);
  assert.match(homeMain, /returnParams\.delete\("spotify"\)/);
  assert.match(homeMain, /remainingQuery/);
  assert.ok(homeMain.includes("history.replaceState(history.state"));
});

test("Google and GitHub admin OAuth preserve route and use per-request browser state cookies", () => {
  const account = read("account-auth.js");
  const admin = read("admin-auth.js");
  const home = read("public/home-entry.js");
  const homeMain = read("public/home-main.js");
  const homeAdmin = read("public/home-admin.js");
  assert.ok(homeMain.includes('jfAuthReturnParams.get("account")'));
  assert.ok(homeMain.includes('jfAuthReturnParams.get("admin")'));
  assert.ok(homeMain.includes('jfAuthReturnParams.delete("account")'));
  assert.ok(homeMain.includes('jfAuthReturnParams.delete("admin")'));
  assert.ok(homeMain.includes('jfInitialOAuthStatusMessage="Acesso administrativo confirmado."'));
  assert.ok(account.includes('returnTo:safeAppReturnTo(req.query.returnTo,"/feed")'));
  assert.match(account, /returnWithStatus\(pending\.returnTo,"account","connected","\/feed"\)/);
  assert.match(account, /returnWithStatus\(pending\.returnTo,"account","denied","\/feed"\)/);
  assert.match(account, /junto_google_state_"\+state/);
  assert.ok(account.includes('sealOAuthState(pendingState,secret,"google")'));
  assert.ok(account.includes('openOAuthState(stateCookie,secret,"google",state)'));
  assert.ok(admin.includes('returnTo:safeAppReturnTo(req.query.returnTo,"/feed")'));
  assert.match(admin, /returnWithStatus\(pending\.returnTo, "admin", "connected", "\/feed"\)/);
  assert.match(admin, /junto_admin_oauth_state_" \+ state/);
  assert.ok(admin.includes('openOAuthState(stateCookie,clientSecret,"github-admin",state)'));
  assert.ok(admin.includes('sealOAuthState(pendingState,clientSecret,"github-admin")'));
  assert.ok(admin.includes('openOAuthState(stateCookie,clientSecret,"github-admin",state)'));
  assert.match(home, /location\.assign\("\/auth\/google\?returnTo=" \+ encodeURIComponent\(returnTo\)\)/);
  assert.match(homeAdmin, /location\.assign\("\/auth\/github\?returnTo="\+encodeURIComponent\(returnTo\)\)/);
});

test("Email verification finishes on the feed and the feed displays the one-time success message", () => {
  const account = read("account-auth.js");
  const feed = read("public/feed.js");
  const html = read("public/feed.html");
  assert.match(account, /res\.redirect\(303,"\/feed\?email_verified=1"\)/);
  assert.match(feed, /emailVerified=returnParams\.get\("email_verified"\)==="1"/);
  assert.ok(feed.includes("E-mail confirmado! Sua conta está pronta para usar."));
  assert.match(html, /theme-bridge\.js\?v=3/);
  assert.match(html, /feed\.js\?v=feed-session-fix-/);
  assert.ok(feed.includes('adminConnected=returnParams.get("admin")==="connected"'));
  assert.ok(feed.includes('adminDenied=returnParams.get("admin")==="denied"'));
  assert.ok(feed.includes('accountDenied=returnParams.get("account")==="denied"'));
});

test("Expired feed sessions reopen login instead of landing on a blank home state", () => {
  const social = read("social-feed.js");
  const home = read("public/home-entry.js");
  const feed = read("public/feed.js");
  assert.match(social, /if\(!current&&!options\.optionalAuth\)throw error\("Entre na sua conta para acessar o feed\.",401\)/);
  assert.ok(feed.includes('location.replace("/?feed=login")'));
  assert.match(home, /requestedAccountMode = returnParams\.get\("feed"\)/);
  assert.match(home, /openAccount\("login"\)/);
  assert.match(home, /history\.replaceState\(history\.state/);
});

test("Returning to a password-protected room reuses its session password, then prompts on failure", () => {
  const homeMain = read("public/home-main.js");
  assert.match(homeMain, /sessionStorage\.getItem\("jfSpotifyReturnPassword"\)/);
  assert.match(homeMain, /pendingDeepLinkAutoJoin=name/);
  assert.match(homeMain, /joinRoom\(name,savedPassword\)/);
  assert.match(homeMain, /Digite a senha novamente/);
  assert.match(homeMain, /socket\.connected&&!hasRoomDeepLink/);
});

test("All OAuth callbacks stop hard-coding the root page as their success destination", () => {
  const account = read("account-auth.js");
  const admin = read("admin-auth.js");
  const server = read("server.js");
  assert.doesNotMatch(account, /res\.redirect\("\/\?account=connected"\)/);
  assert.doesNotMatch(admin, /res\.redirect\("\/\?admin=connected"\)/);
  assert.doesNotMatch(server, /res\.redirect\("\/\?spotify=connected"\)/);
});
