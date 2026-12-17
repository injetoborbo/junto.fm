"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const tv=fs.readFileSync(path.join(__dirname,"../public/junto-tv.js"),"utf8");
const shell=fs.readFileSync(path.join(__dirname,"../public/windows-xp-shell.css"),"utf8");
const theme=fs.readFileSync(path.join(__dirname,"../public/theme-bridge.js"),"utf8");
const index=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
const homeMain=fs.readFileSync(path.join(__dirname,"../public/home-main.js"),"utf8");

test("Junto.TV shows the retro session bar while the room music player stays separate",()=>{
  assert.equal((tv.match(/id="jfTvSpotifyControls"/g)||[]).length,1);
  assert.match(tv,/id="jfTvSessionDescription"/);
  assert.match(tv,/id="jfTvPlaylist"/);
  assert.match(tv,/id="jfTvShare"/);
  assert.match(tv,/id="jfTvFullscreen"/);
  const openTv=tv.slice(tv.indexOf("function openTv()"),tv.indexOf("launch.onclick=openTv"));
  assert.match(openTv,/placeChatInTv\(\)/);
  assert.doesNotMatch(openTv,/placeMusicInTv\(\)|jfTvDjDock/);
  assert.match(openTv,/placeAdvancedControls\(\);placeChatInTv\(\);syncTvProfile\(\)/);
  assert.match(tv,/jf-tv-session-bar/);
  assert.match(tv,/grid-template-rows:34px 0 40px minmax\(0,1fr\) 0px!important/);
  assert.match(tv,/\.jf-tv-screen\{\s*order:1!important/);
  assert.match(tv,/\.jf-tv-people\{\s*order:2!important/);
  assert.match(tv,/\.jf-tv-tabs\{order:3!important/);
  assert.match(tv,/\.jf-tv-bottom-player\{display:none!important;height:0!important/);
  assert.match(shell,/\.jf-tv-inner/);
  assert.match(tv,/restoreAudioToolsFromDetails\(\)/);
  assert.match(tv,/className="jf-tv-advanced-details"/);
  assert.match(tv,/placeAdvancedControls\(\)/);
  assert.match(tv,/restoreAdvancedControls\(\)/);
  assert.match(tv,/jfTvAdminTools","jfTvViewerTools","jfTvRequests","jfTvStatus/);
  assert.match(index,/<div class="jf-player-layout">/);
  assert.match(index,/id="jfMiniDj"/);
});

test("Connecting Spotify returns to the classic room without reopening Junto.TV",()=>{
  assert.match(homeMain,/\/spotify\/login\?returnTo="\+encodeURIComponent\(returnTo\)/);
  assert.doesNotMatch(index,/jfOpenTvAfterJoin/);
  assert.doesNotMatch(tv,/jfOpenTvAfterJoin|jfTvReturnToRoomScreen/);
});

test("Windows XP Junto.TV shell uses blue-neutral surfaces instead of its old olive palette",()=>{
  const start=shell.indexOf('html[data-jf-theme="classic"] #jfTvOverlay .jf-tv-workspace{');
  const end=shell.indexOf('html[data-jf-theme="classic"] #jfTvOverlay.jf-tv-windowed{',start);
  assert.ok(start>=0&&end>start,"Junto.TV shell style section must exist");
  const styles=shell.slice(start,end);
  assert.doesNotMatch(styles,/#d7e0d9|#e8edda|#dce4d2|#e8ecd9|#f8fbf4|#e0eadb|#52644e|#465c37|#334b36|#354b3a|#64725e|#f7f6ed|#dfe4d6|#526650|#64736e|#556b57/i);
  assert.match(styles,/grid-template-rows:auto minmax\(180px,1fr\) auto auto auto/);
  assert.match(theme,/page = "#d5e5f5"; panel = "#ece9d8"; surface = "#ffffff"; soft = "#e2edf8"/);
});

 
test("Junto.TV session actions and status bar use theme tokens without duplicating room music controls",()=>{
  assert.match(tv,/class="jf-tv-people jf-tv-session-bar"/);
  assert.match(tv,/\.jf-tv-session-actions button[\s\S]*?var\(--jf-ui-button,var\(--jf-primary\)\)/);
  assert.match(tv,/id="jfTvSessionDescription"/);
  assert.match(tv,/id="jfTvPeopleCount"/);
  assert.match(tv,/id="jfTvPlaylist"/);
  assert.match(tv,/id="jfTvShare"/);
  assert.match(tv,/id="jfTvFullscreen"/);
  const openTv=tv.slice(tv.indexOf("function openTv()"),tv.indexOf("launch.onclick=openTv"));
  assert.doesNotMatch(openTv,/placeMusicInTv\(\)/);
  assert.match(tv,/restoreMusicFromTv\(\)/);
});

test("Junto.TV settings are collapsed by default, themed, and no longer show the search placeholder",()=>{
  assert.doesNotMatch(tv,/jf-tv-toolbar-search|Buscar no Junto\.fm/);
  assert.match(tv,/tvAdvancedSummary\.textContent=expanded\?"Fechar configurações de vídeo":"Configurações de vídeo"/);
  assert.match(tv,/tvAdvancedBody\.hidden=true/);
  assert.match(tv,/tvAdvancedBody\.appendChild\(tvAdvancedHint\)/);
  assert.match(tv,/tvAdvancedSummary\.addEventListener\("click",event=>\{event\?\.preventDefault\?\.\(\);event\?\.stopPropagation\?\.\(\);setTvAdvancedOpen\(tvAdvancedBody\.hidden\);\}\)/);
  assert.match(tv,/var\(--jf-ui-text,var\(--ink\)\)/);
  assert.match(tv,/var\(--jf-ui-muted,var\(--muted\)\)/);
  assert.match(tv,/\.jf-tv-tools\[hidden\],[\s\S]*?display:none!important/);
  assert.match(tv,/jf-tv-advanced-details-content\[hidden\]\{display:none!important\}/);
  assert.match(index,/windows-xp-shell\.css\?v=windows-xp-shell-10/);
  assert.match(index,/junto-tv\.js\?v=settings-popover-20261211-1/);
});

test("Junto.TV removes both redundant desktop menubars and collapses their grid tracks",()=>{
  const markup=tv.slice(tv.indexOf("overlay.innerHTML=["),tv.indexOf("].join(",tv.indexOf("overlay.innerHTML=["))); 
  assert.doesNotMatch(markup,/jf-app-menubar|jf-tv-menu|Arquivo|Reprodução|Exibir|Favoritos|Ajuda/);
  assert.match(tv,/grid-template-rows:30px minmax\(0,1fr\)/);
  assert.match(tv,/grid-row:2;display:grid!important;grid-template-rows:auto minmax\(0,1fr\) auto/);
  assert.match(shell,/grid-template-rows:33px 0 57px minmax\(0,1fr\) 88px!important/);
  assert.match(shell,/grid-template-rows:29px minmax\(0,1fr\)/);
  assert.match(index,/windows-xp-shell\.css\?v=windows-xp-shell-10/);
});

test("The same settings button opens and closes the panel with explicit hidden state",()=>{
  assert.match(tv,/const tvAdvancedSummary=document\.createElement\("button"\)/);
  assert.match(tv,/tvAdvancedSummary\.type="button"/);
  assert.match(tv,/tvAdvancedBody\.hidden=true/);
  assert.match(tv,/tvAdvancedSummary\.addEventListener\("click",event=>\{event\?\.preventDefault\?\.\(\);event\?\.stopPropagation\?\.\(\);setTvAdvancedOpen\(tvAdvancedBody\.hidden\);\}\)/);
  assert.match(tv,/tvAdvancedBody\.hidden=!expanded/);
  assert.match(tv,/tvAdvancedSummary\.textContent=expanded\?"Fechar configurações de vídeo":"Configurações de vídeo"/);
  assert.match(tv,/jf-tv-advanced-details-content\[hidden\]\{display:none!important\}/);
});

test("Settings popover is anchored outside the clipped video scroller",()=>{
  assert.match(tv,/const tvAdvancedInner=overlay\.querySelector\("\.jf-tv-main-window"\)/);
  assert.match(tv,/tvAdvancedInner\.appendChild\(tvAdvancedDetails\)/);
  assert.match(tv,/event\?\.stopPropagation\?\.\(\)/);
  assert.match(tv,/\.jf-tv-advanced-details-content:not\(\[hidden\]\)\{display:grid!important\}/);
  assert.match(shell,/\.jf-tv-advanced-details-content:not\(\[hidden\]\)\{display:grid!important\}/);
  assert.match(index,/junto-tv\.js\?v=settings-popover-20261211-1/);
});
