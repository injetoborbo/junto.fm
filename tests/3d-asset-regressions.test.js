'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const wardrobe=read('public/wardrobe.js');
const banana=read('public/banana-barrel.js');
const html=read('public/index.html');

test('avatar GLB failures release the cached promise so a later room entry can retry',()=>{
 assert.match(wardrobe,/baseLoadPromise=null;\s*console\.warn\("Guarda-roupa: macaco\.glb não foi encontrado; uma nova tentativa será permitida\."/);
 assert.doesNotMatch(wardrobe,/function tuneCharacterMaterials\(/);
});

test('miniplayer preserves the original GLB material values and does not clamp PBR channels',()=>{
 assert.doesNotMatch(html,/tuneDjMaterials/);
 assert.doesNotMatch(html,/material\.metalness=Math\.min\(material\.metalness/);
 assert.doesNotMatch(html,/material\.roughness=Math\.max\(material\.roughness/);
 assert.match(html,/meshypint-player\.glb/);
});

test('banana barrel initialization can retry after a transient GLB or WebGL failure',()=>{
 assert.match(banana,/barrelLoadStarted=false;console\.warn\("Barril 3D aguardando GLB; uma nova tentativa será permitida:/);
 assert.match(banana,/holder\.replaceChildren\(\);\s*try\{/);
});

test('3D modules use fresh cache-busting versions after material and retry fixes',()=>{
 assert.match(html,/wardrobe\.js\?v=restore-original-3d-materials-20261211/);
 assert.match(html,/banana-barrel\.js\?v=retry-glb-load-20261211/);
});

test('production character and banana GLB assets remain present and non-empty',()=>{
 for(const file of ['public/macaco.glb','public/meshypint-player.glb','public/banana/barriovazil.glb','public/banana/bananalowpoly.glb']){
  const stat=fs.statSync(path.join(__dirname,'..',file));
  assert.ok(stat.size>25000,file+' is unexpectedly small');
 }
});
