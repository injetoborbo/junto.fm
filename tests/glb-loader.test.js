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
const dance=read("public/dance-floor.js");
const arena=read("public/simios-arena.js");
const rooms=read("public/quartos-3d.js");
const roomsHtml=read("public/quartos.html");

test("shared GLB loader fetches same-origin binaries without stale cache and validates GLB headers",()=>{
  assert.match(helper,/fetch\(url,\{method:"GET",credentials:"same-origin",cache:"no-cache"/);
  assert.match(helper,/response\.ok/);
  assert.match(helper,/0x46546c67/);
  assert.match(helper,/declaredLength!==bytes\.byteLength/);
  assert.match(helper,/loader\.parseAsync\(bytes,basePath\)/);
});

test("base monkey gets a scoped matte PBR response while its embedded color map is preserved",()=>{
  assert.match(helper,/const isBaseMonkey=new URL\(url,location\.href\)\.pathname==="\/macaco\.glb"/);
  assert.match(helper,/if\(isBaseMonkey&&material\.map\)/);
  assert.match(helper,/material\.metalness=Math\.min\(material\.metalness,\.08\)/);
  assert.match(helper,/material\.roughness=Math\.max\(material\.roughness,\.62\)/);
  assert.match(helper,/texture\.colorSpace=THREE\.SRGBColorSpace/);
  assert.doesNotMatch(helper,/material\.map\s*=\s*null|material\.color\.set/);
  assert.doesNotMatch(wardrobe,/function tuneCharacterMaterials\(/);
});

test("wardrobe base monkey and clothing GLBs use the shared direct-fetch parser",()=>{
  assert.match(wardrobe,/loadGLB\("\/macaco\.glb"\)/);
  assert.match(wardrobe,/loadGLB\(url\)/);
  assert.match(wardrobe,/loadGLB\(ASSETS\[name\],\{loader\}\)/);
});

test("all avatar surfaces import the same cache-busted wardrobe module",()=>{
  const v="macaco-material-tune-20261211";
  assert.ok(player.includes('/wardrobe.js?v='+v));
  assert.ok(player.includes('/dance-floor.js?v='+v));
  assert.ok(player.includes('/simios-arena.js?v='+v));
  assert.ok(dance.includes('./wardrobe.js?v='+v));
  assert.ok(arena.includes('./wardrobe.js?v='+v));
  assert.ok(rooms.includes('/wardrobe.js?v='+v));
  assert.ok(roomsHtml.includes('/quartos-3d.js?v='+v));
  assert.ok(wardrobe.includes('glb-loader.js?v='+v));
});

test("mini-player and banana models use the shared direct-fetch parser without changing their authored PBR values",()=>{
  assert.match(player,/loadGLB\(djModelPath,\{loader\}\)/);
  assert.match(player,/loadGLB\("\/macaco\.glb"\)/);
  assert.match(banana,/loadGLB\("\/banana\/barriovazil\.glb",\{loader\}\)/);
  assert.match(banana,/loadGLB\("\/banana\/bananalowpoly\.glb",\{loader\}\)/);
  assert.match(banana,/glb-loader\.js\?v=macaco-material-tune-20261211/);
});
