"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const tv=fs.readFileSync(path.join(__dirname,"../public/junto-tv.js"),"utf8");
const rooms=fs.readFileSync(path.join(__dirname,"../public/quartos.js"),"utf8");
const roomHtml=fs.readFileSync(path.join(__dirname,"../public/quartos.html"),"utf8");
const index=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
const homeDj=fs.readFileSync(path.join(__dirname,"../public/home-dj.js"),"utf8");
const wardrobe=fs.readFileSync(path.join(__dirname,"../public/wardrobe.js"),"utf8");
const glbLoader=fs.readFileSync(path.join(__dirname,"../public/glb-loader.js"),"utf8");
const feedCss=fs.readFileSync(path.join(__dirname,"../public/feed.css"),"utf8");
const feedHtml=fs.readFileSync(path.join(__dirname,"../public/feed.html"),"utf8");

test("Junto.TV player, chat and shell use the selected theme tokens",()=>{
  for(const selector of [
    ".jf-tv-window{position:relative!important;background:linear-gradient(155deg,var(--jf-ui-panel",
    "#jfTvOverlay .jf-tv-chat-side,#jfTvOverlay .jf-tv-bottom-player",
    ".jf-tv-music-dock>.jf-player-panel",
    ".jf-tv-tabs button",
    "#jfTvOverlay input,#jfTvOverlay select,#jfTvOverlay textarea"
  ])assert.ok(tv.includes(selector),`Missing theme-aware TV styling: ${selector}`);
  assert.match(tv,/var\(--jf-ui-button-text/);
  assert.match(tv,/var\(--jf-ui-page/);
});

test("TV navigation opens same-origin pages without creating a stuck browser-history entry",()=>{
  assert.match(tv,/openTvSubpage\(url,anchor\.textContent\.trim\(\)\)/);
  assert.match(tv,/history\.pushState\(\{\.\.\.history\.state,jfTvSubpage:true\}/);
  assert.match(tv,/window\.addEventListener\?\.\("popstate"/);
  assert.match(tv,/returnFromTvSubpage\(\)/);
  assert.match(tv,/childDocument\.addEventListener\("click"/);
  assert.match(tv,/childWindow\.location\.replace\(url\.href\)/);
  assert.match(tv,/event\.source!==tvSubpageFrame\?\.contentWindow/);
  assert.match(tv,/event\.data\.type==="jf-tv-child-room-joined"/);
  assert.match(tv,/location\.replace\("\/"\+encodeURIComponent\(nextRoom\)\)/);
  assert.match(tv,/jfTvSubpageFrame/);
});

test("Creating or joining a room keeps the classic room screen as the default",()=>{
  assert.match(index,/<div class="jf-player-layout">/);
  assert.match(index,/id="jfMiniDj"/);
  assert.doesNotMatch(index,/jfOpenTvAfterJoin/);
  assert.doesNotMatch(tv,/jfOpenTvAfterJoin|jfTvReturnToRoomScreen/);
  assert.doesNotMatch(tv,/body\.jf-tv-open \.jf-player-layout\{display:none!important\}/);
  assert.doesNotMatch(tv,/#jfTvOverlay \.jf-tv-chat-side,#jfTvOverlay \.jf-tv-bottom-player,#jfTvOverlay \.jf-tv-spotify-controls\{display:none!important\}/);
  assert.match(tv,/function openTv\(\)[\s\S]*?placeAdvancedControls\(\);placeChatInTv\(\);syncTvProfile\(\)/);
  assert.match(tv,/grid-template-columns:minmax\(165px,205px\) minmax\(0,1fr\) minmax\(260px,315px\)!important/);
});

test("3D models use the native GLTFLoader pipeline without global material overrides",()=>{
  assert.doesNotMatch(wardrobe,/function tuneCharacterMaterials\(root\)/);
  assert.match(glbLoader,/loader\.loadAsync\(url\)/);
  assert.doesNotMatch(glbLoader,/fetch\(|parseAsync\(|SRGBColorSpace|material\.map\s*=\s*null|material\.color\.set/);
  assert.doesNotMatch(index,/const tuneDjMaterials=object=>object\.traverse/);
  assert.doesNotMatch(index,/tuneDjMaterials\(model\)/);
  assert.match(wardrobe,/loadGLB\("\/macaco\.glb"\)/);
  assert.doesNotMatch(homeDj,/const tuneDjMaterials=object=>object\.traverse|tuneDjMaterials\(model\)/);
  assert.match(homeDj,/meshypint-player\.glb/);
});

test("Mobile Junto.TV keeps the original chat/player nodes mounted and uses a responsive shell class",()=>{
  const mobile=fs.readFileSync(path.join(__dirname,"../public/junto-tv-mobile.js"),"utf8");
  assert.doesNotMatch(mobile,/jfChatWindow|jfChatLauncher|appendChild|insertBefore/);
  assert.match(mobile,/jf-tv-mobile/);
  assert.match(tv,/placeChatInTv\(\);syncTvProfile\(\);mobileLayout\?\.open\(\)/);
  assert.match(tv,/restoreChatFromTv/);
});

test("Quartos return action exits the embedded page to the active room view",()=>{
  assert.match(roomHtml,/id="lobbyBtn"/);
  assert.match(rooms,/window\.parent!==window/);
  assert.match(rooms,/postMessage\(\{type:'jf-tv-return-to-room'\},location\.origin\)/);
  assert.match(rooms,/document\.referrer/);
  assert.match(rooms,/history\.back\(\)/);
});

test("Social feed follows selected theme instead of forcing a green palette",()=>{
  for(const token of ["--jf-ui-page","--jf-ui-panel","--jf-ui-surface","--jf-ui-soft","--jf-ui-text","--jf-ui-muted","--jf-ui-border","--jf-ui-button","--jf-ui-button-text"])
    assert.ok(feedCss.includes(token),`Feed must use theme token ${token}`);
  assert.match(feedHtml,/theme-bridge\.js/);
  assert.match(feedHtml,/feed\.css\?v=4/);
  assert.doesNotMatch(feedCss,/#b6d987|#4b9c3c|#e4eee0|#f8fbf4/i,"Old hard-coded green surfaces must not return");
});


test("Junto.TV exposes Arena and keeps Settings/Arena overlays above the TV",()=>{
  assert.match(tv,/data-jf-tv-action="arena"/);
  assert.match(tv,/arena:"jfOpenArena"/);
  assert.match(tv,/targetId==="jfOpenOptions"\|\|targetId==="jfOpenArena"/);
  assert.match(tv,/body\.jf-tv-open #jfOptionsModal\{z-index:13050!important\}/);
  assert.match(tv,/body\.jf-tv-open #jfArenaModal\{z-index:13050!important\}/);
});

test("Windows XP TV shell is restricted to the Classic theme",()=>{
  const shell=fs.readFileSync(path.join(__dirname,"../public/windows-xp-shell.css"),"utf8");
  assert.match(shell,/html\[data-jf-theme="classic"\] #jfTvOverlay\{/);
  assert.doesNotMatch(shell,/^#jfTvOverlay\{/m);
});

test("Mural and Quartos cover the full page with the active theme tokens",()=>{
  const muralCss=fs.readFileSync(path.join(__dirname,"../public/mural.css"),"utf8");
  const muralHtml=fs.readFileSync(path.join(__dirname,"../public/mural.html"),"utf8");
  const roomCss=fs.readFileSync(path.join(__dirname,"../public/quartos.css"),"utf8");
  const roomHtml=fs.readFileSync(path.join(__dirname,"../public/quartos.html"),"utf8");
  for(const token of ["--jf-ui-page","--jf-ui-panel","--jf-ui-button","--jf-ui-button-text","--jf-ui-border"]){
    assert.ok(muralCss.includes(token),`Mural missing ${token}`);
    assert.ok(roomCss.includes(token),`Quartos missing ${token}`);
  }
  assert.match(muralHtml,/mural\.css\?v=theme-2/);
  assert.match(roomHtml,/quartos\.css\?v=room-theme-cleanup-3/);
  assert.match(muralCss,/html\[data-jf-theme\] body\{[\s\S]*?background:var\(--jf-ui-page\)!important/);
});
