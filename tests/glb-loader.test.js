"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const helper=read("public/glb-loader.js");
const wardrobe=read("public/wardrobe.js");
const player=read("public/index.html");
const banana=read("public/banana-barrel.js");

test("shared GLB loader fetches same-origin binaries without stale cache and validates GLB headers",()=>{
  assert.match(helper,/fetch\(url,\{method:"GET",credentials:"same-origin",cache:"no-cache"/);
  assert.match(helper,/response\.ok/);
  assert.match(helper,/0x46546c67/);
  assert.match(helper,/declaredLength!==bytes\.byteLength/);
  assert.match(helper,/loader\.parseAsync\(bytes,basePath\)/);
});

test("shared GLB loader restores sRGB texture interpretation without overwriting authored PBR values",()=>{
  assert.match(helper,/texture\.colorSpace=THREE\.SRGBColorSpace/);
  assert.match(helper,/texture\.needsUpdate=true/);
  assert.doesNotMatch(helper,/metalness\s*=|roughness\s*=/);
});

test("wardrobe base monkey and clothing GLBs use shared direct-fetch parser",()=>{
  assert.match(wardrobe,/loadGLB\("\/macaco\.glb"\)/);
  assert.match(wardrobe,/loadGLB\(url\)/);
  assert.match(wardrobe,/loadGLB\(ASSETS\[name\],\{loader\}\)/);
});

test("mini-player and banana models use shared direct-fetch parser",()=>{
  assert.match(player,/loadGLB\(djModelPath,\{loader\}\)/);
  assert.match(player,/loadGLB\("\/macaco\.glb"\)/);
  assert.match(banana,/loadGLB\("\/banana\/barriovazil\.glb",\{loader\}\)/);
  assert.match(banana,/loadGLB\("\/banana\/bananalowpoly\.glb",\{loader\}\)/);
});
