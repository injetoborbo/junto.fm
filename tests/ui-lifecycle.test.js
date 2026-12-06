"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const rooms3d = fs.readFileSync(path.join(root, "public/quartos-3d.js"), "utf8");
const homeEntry = fs.readFileSync(path.join(root, "public/home-entry.js"), "utf8");
const index = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("quarto 3D disposes only per-instance furniture resources", () => {
  assert.match(rooms3d, /jfDisposeGeometry/);
  assert.match(rooms3d, /jfDisposeMaterial/);
  assert.match(rooms3d, /object\.traverse\(node\s*=>/);
  assert.match(rooms3d, /scene\.remove\(object\)/);
  assert.match(rooms3d, /model\.traverse\(obj\s*=>/);
  assert.match(rooms3d, /jfDisposeMaterial:true/);
  assert.match(rooms3d, /jfDisposeGeometry:true/);
});

test("account modal traps keyboard focus and restores the opener", () => {
  assert.match(homeEntry, /let returnFocus = null/);
  assert.match(homeEntry, /returnFocus = document\.activeElement/);
  assert.match(homeEntry, /returnFocus\.focus\(\)/);
  assert.match(homeEntry, /event\.key !== "Tab"/);
  assert.match(homeEntry, /event\.shiftKey/);
  assert.match(homeEntry, /!backdrop\.contains\(document\.activeElement\)/);
});

test("obsolete Android zoom no-op is not shipped", () => {
  assert.doesNotMatch(index, /jf-android-scale|zoom:\s*1\s*;/);
  assert.match(index, /home-entry\.js\?v=account-modal-a11y-2/);
});
