'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const wardrobe=read('public/wardrobe.js');
const banana=read('public/banana-barrel.js');
const html=read('public/index.html');
const loader=read('public/glb-loader.js');
const dance=read('public/dance-floor.js');
const arena=read('public/simios-arena.js');
const rooms=read('public/quartos-3d.js');
const roomHtml=read('public/quartos.html');

test('avatar GLB failures release the cached promise so a later room entry can retry',()=>{
 assert.match(wardrobe,/baseLoadPromise=null;\s*console\.warn\("Guarda-roupa: macaco\.glb não foi encontrado; uma nova tentativa será permitida\."/);
 assert.doesNotMatch(wardrobe,/function tuneCharacterMaterials\(/);
});

test('the organic base monkey receives only a scoped PBR correction',()=>{
 assert.match(loader,/const isBaseMonkey=new URL\(url,location\.href\)\.pathname==="\/macaco\.glb"/);
 assert.match(loader,/if\(isBaseMonkey&&material\.map\)/);
 assert.match(loader,/material\.metalness=Math\.min\(material\.metalness,\.08\)/);
 assert.match(loader,/material\.roughness=Math\.max\(material\.roughness,\.62\)/);
 assert.doesNotMatch(html,/tuneDjMaterials/);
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

test('all 3D avatar entry points use the same fresh wardrobe module URL',()=>{
 const v='macaco-material-tune-20261211';
 assert.ok(html.includes('/wardrobe.js?v='+v));
 assert.ok(html.includes('/dance-floor.js?v='+v));
 assert.ok(html.includes('/simios-arena.js?v='+v));
 assert.ok(html.includes('/banana-barrel.js?v='+v));
 assert.ok(dance.includes('./wardrobe.js?v='+v));
 assert.ok(arena.includes('./wardrobe.js?v='+v));
 assert.ok(rooms.includes('/wardrobe.js?v='+v));
 assert.ok(roomHtml.includes('/quartos-3d.js?v='+v));
});

test('production character and banana GLB assets remain present and non-empty',()=>{
 for(const file of ['public/macaco.glb','public/meshypint-player.glb','public/banana/barriovazil.glb','public/banana/bananalowpoly.glb']){
  const stat=fs.statSync(path.join(__dirname,'..',file));
  assert.ok(stat.size>25000,file+' is unexpectedly small');
 }
});
