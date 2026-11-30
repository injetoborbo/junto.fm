"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const tv=fs.readFileSync(path.join(__dirname,"../public/junto-tv.js"),"utf8");
const rooms=fs.readFileSync(path.join(__dirname,"../public/quartos.js"),"utf8");
const roomHtml=fs.readFileSync(path.join(__dirname,"../public/quartos.html"),"utf8");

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

test("TV navigation opens same-origin pages inside the room instead of unloading its socket",()=>{
  assert.match(tv,/openTvSubpage\(url,anchor\.textContent\.trim\(\)\)/);
  assert.match(tv,/event\.preventDefault\(\);openTvSubpage/);
  assert.match(tv,/jf-tv-subpage-open/);
  assert.match(tv,/event\.source!==tvSubpageFrame\?\.contentWindow/);
  assert.match(tv,/event\.data\?\.type==="jf-tv-return-to-room"/);
  assert.match(tv,/jfTvSubpageFrame/);
});

test("Quartos return action exits the embedded page to the active room view",()=>{
  assert.match(roomHtml,/id="lobbyBtn"/);
  assert.match(rooms,/window\.parent!==window/);
  assert.match(rooms,/postMessage\(\{type:'jf-tv-return-to-room'\},location\.origin\)/);
  assert.match(rooms,/document\.referrer/);
  assert.match(rooms,/history\.back\(\)/);
});
