"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const tv=fs.readFileSync(path.join(__dirname,"../public/junto-tv.js"),"utf8");
const rooms=fs.readFileSync(path.join(__dirname,"../public/quartos.js"),"utf8");
const roomHtml=fs.readFileSync(path.join(__dirname,"../public/quartos.html"),"utf8");
const index=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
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

test("A room created or joined in the TV subpage is promoted to the top-level room app",()=>{
  assert.match(index,/window\.parent!==window\).*?jf-tv-child-room-joined/s);
  assert.match(index,/postMessage\(\{type:"jf-tv-child-room-joined",room:joinedRoom\}/);
  assert.match(tv,/sessionStorage\.setItem\("jfOpenTvAfterJoin","1"\)/);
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
  assert.match(feedHtml,/feed\.css\?v=3/);
  assert.doesNotMatch(feedCss,/#b6d987|#4b9c3c|#e4eee0|#f8fbf4/i,"Old hard-coded green surfaces must not return");
});
