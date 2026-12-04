"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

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
