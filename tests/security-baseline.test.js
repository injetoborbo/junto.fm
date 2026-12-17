"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("HTTP and Socket.IO reject cross-origin browser requests", () => {
  assert.match(server, /function sameRequestOrigin\(req\)/);
  assert.match(server, /parsed\.host === req\.get\("host"\)/);
  assert.match(server, /req\.headers\["sec-fetch-site"\] !== "cross-site"/);
  assert.match(server, /allowRequest:\s*\(req, callback\)/);
  assert.match(server, /parsed\.host === req\.headers\.host/);
  assert.doesNotMatch(server, /cors:\s*\{\s*origin:\s*true\s*\}/);
});

test("HTTP mutation routes receive a global origin check and security headers", () => {
  assert.match(server, /\["POST", "PUT", "PATCH", "DELETE"\]\.includes\(req\.method\).*sameRequestOrigin\(req\)/s);
  assert.match(server, /X-Content-Type-Options/);
  assert.match(server, /X-Frame-Options/);
  assert.match(server, /Referrer-Policy/);
  assert.match(server, /Strict-Transport-Security/);
  assert.match(server, /Permissions-Policy/);
});

test("HTTP APIs and OAuth routes have per-IP throttling and bounded Socket.IO payloads", () => {
  assert.match(server, /function httpRateLimit\(req, res, next\)/);
  assert.match(server, /httpRateBuckets/);
  assert.match(server, /app\.use\(httpRateLimit\)/);
  assert.match(server, /maxHttpBufferSize:\s*300000/);
  assert.match(server, /if \(password\.length > 100\)[\s\S]*?socket\.emit\("join-error"/);
});


test("Socket.IO rate limits are keyed by stable account or peer identity, not socket ID", () => {
  assert.match(server, /const socketRateBuckets = new Map\(\)/);
  assert.match(server, /function socketRateActor\(socket\)/);
  assert.match(server, /socket\.data\.account\?\.id/);
  assert.match(server, /proxyaddr\(socket\.request, app\.get\("trust proxy fn"\)\)/);
  assert.match(server, /const bucketKey = socketRateActor\(socket\) \+ ":" \+ key/);
  assert.doesNotMatch(server, /socket\.data\.rateLimits/);
});

test("Content Security Policy serves landing scripts externally and denies inline execution", () => {
  assert.match(server, /Content-Security-Policy", contentSecurityPolicy/);
  assert.match(server, /script-src 'self' https:\/\/esm\.sh/);
  assert.match(server, /https:\/\/cdn\.jsdelivr\.net/);
  assert.match(server, /https:\/\/www\.youtube\.com/);
  assert.doesNotMatch(server, /script-src[^\n]*unsafe-inline/);
  assert.doesNotMatch(server, /script-src[^\n]*unsafe-hashes/);
  assert.equal((server.match(/'sha256-[A-Za-z0-9+/]+=*'/g) || []).length, 0);
  assert.match(server, /object-src 'none'/);
  assert.match(server, /frame-ancestors 'self'/);
  const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]));
  assert.equal(inlineScripts.length, 0, "landing page must not contain inline scripts");
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "landing page must not contain inline event handlers");
  for (const script of ["home-bootstrap.js", "home-main.js", "home-dj.js", "home-admin.js"]) {
    assert.ok(html.includes('src="/' + script + '?v=home-csp-external-20261217"'), script + " must be referenced");
    assert.ok(fs.existsSync(path.join(__dirname, "../public", script)), script + " must exist");
  }
});


test("Content Security Policy allows blob URLs used by embedded GLB textures without weakening script policy", () => {
  assert.match(server, /"connect-src 'self' blob: data: https: wss:"/);
  assert.match(server, /"img-src 'self' data: blob: https:"/);
  assert.doesNotMatch(server, /connect-src[^\n]*\*/);
  assert.doesNotMatch(server, /script-src[^\n]*unsafe-inline/);
});

test("dance floor handles the FBX-exported Windows texture path without a broken asset request", () => {
  const dance = fs.readFileSync(path.join(__dirname, "../public/dance-floor.js"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  assert.match(dance, /new THREE\.LoadingManager\(\)/);
  assert.match(dance, /Meshy_AI_Low_Poly_Monkey_1017212200_texture_png/);
  assert.match(dance, /return missingFbxTexture/);
  assert.match(dance, /new FBXLoader\(fbxAssetManager\)/);
  assert.match(html, /dance-floor\.js\?v=fbx-texture-csp-fix-20261217/);
});

test("the site declares a real SVG favicon and serves the legacy favicon.ico request", () => {
  const favicon = fs.readFileSync(path.join(__dirname, "../public/favicon.svg"), "utf8");
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg">/);
  assert.match(server, /app\.get\("\/favicon\.ico"[\s\S]*?favicon\.svg/);
  assert.match(favicon, /<svg[\s\S]*<\/svg>/);
});
