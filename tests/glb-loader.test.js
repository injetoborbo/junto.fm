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

test("shared GLB loader delegates to the native Three.js GLTFLoader pipeline",()=>{
  assert.match(helper,/return loader\.loadAsync\(url\)/);
  assert.doesNotMatch(helper,/fetch\(|parseAsync\(|DataView|SRGBColorSpace|metalness|roughness/);
});

test("wardrobe base monkey and clothing GLBs use the shared native GLTFLoader wrapper",()=>{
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
  assert.ok(wardrobe.includes('glb-loader.js?v=native-gltf-restore-20261211'));
});

test("mini-player and banana models use the shared native GLTFLoader wrapper and preserve their authored materials",()=>{
  assert.match(player,/loadGLB\(djModelPath,\{loader\}\)/);
  assert.match(player,/loadGLB\("\/macaco\.glb"\)/);
  assert.match(banana,/loadGLB\("\/banana\/barriovazil\.glb",\{loader\}\)/);
  assert.match(banana,/loadGLB\("\/banana\/bananalowpoly\.glb",\{loader\}\)/);
  assert.match(banana,/glb-loader\.js\?v=native-gltf-restore-20261211/);
});
