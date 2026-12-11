"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const tv=fs.readFileSync(path.join(__dirname,"../public/junto-tv.js"),"utf8");
const shell=fs.readFileSync(path.join(__dirname,"../public/windows-xp-shell.css"),"utf8");
const theme=fs.readFileSync(path.join(__dirname,"../public/theme-bridge.js"),"utf8");
const index=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");

test("Junto.TV is video-only and leaves music, Spotify and the 3D DJ in the classic room",()=>{
  assert.equal((tv.match(/id="jfTvSpotifyControls"/g)||[]).length,1);
  assert.match(tv,/#jfTvOverlay \.jf-tv-chat-side,#jfTvOverlay \.jf-tv-bottom-player,#jfTvOverlay \.jf-tv-spotify-controls\{display:none!important\}/);
  assert.match(tv,/#jfTvOverlay \.jf-tv-spotify-controls\{display:none!important\}/);
  assert.match(index,/<div class="jf-player-layout">/);
  assert.match(index,/id="jfMiniDj"/);
  const openTv=tv.slice(tv.indexOf("function openTv()"),tv.indexOf("launch.onclick=openTv"));
  assert.doesNotMatch(openTv,/placeChatInTv\(\)|placeMusicInTv\(\)|jfTvDjDock/);
  assert.match(tv,/restoreAudioToolsFromDetails\(\)/);
  assert.match(tv,/className="jf-tv-advanced-details"/);
  assert.match(tv,/placeAdvancedControls\(\)/);
  assert.match(tv,/restoreAdvancedControls\(\)/);
  assert.match(tv,/jfTvAdminTools","jfTvViewerTools","jfTvRequests","jfTvStatus/);
  assert.match(shell,/grid-template-rows:33px 28px 57px minmax\(0,1fr\) 88px/);
  assert.match(shell,/\.jf-tv-inner\{\s*display:flex!important;flex-direction:column!important/);
  assert.match(shell,/\.jf-tv-people\{\s*display:flex!important;flex:0 0 auto!important/);
  assert.match(shell,/\.jf-tv-advanced-details/);
  assert.match(shell,/jf-tv-window>\.jf-tv-bottom-player/);
  assert.match(tv,/#jfTvOverlay #jfTvDjDock #jfMiniDj:not\(\[hidden\]\)/);
  assert.match(tv,/jf-tv-audio-details-content/);
  assert.match(tv,/tvSpotifyAnchor\.parentNode\.insertBefore\(tvSpotifyNode,tvSpotifyAnchor\)/);
  assert.match(tv,/#jfTvOverlay #jfDjSpotifyOptions\[hidden\]\{display:none!important\}/);
  assert.match(tv,/:has\(#jfDjSpotifyOptions\[hidden\]\)\{display:none!important\}/);
  assert.match(tv,/jfTvSpotifyDock/);
  assert.doesNotMatch(tv,/class="jf-tv-bottom-status"/);
  assert.match(tv,/jfTvNowPlaying/);
  assert.match(tv,/\$\("jfTvDjDock"\)\.appendChild\(tvMiniDj\)/);
  assert.equal((index.match(/id="jfDjSpotifyOptions"/g)||[]).length,1);
  assert.match(index,/♫ Conectar Spotify/);
  assert.match(index,/Desconectar Spotify/);
  assert.match(index,/theme-bridge\.js\?v=3/);
  assert.match(index,/windows-xp-shell\.css\?v=windows-xp-shell-7/);
  assert.match(index,/junto-tv\.js\?v=tv-video-only-classic-room-20261211/);
  assert.match(index,/Sem música no momento/);
  assert.match(index,/Conecte o Spotify para mostrar a faixa atual/);
});

test("Connecting Spotify returns to the classic room without reopening Junto.TV",()=>{
  assert.match(index,/\/spotify\/login\?returnTo="\+encodeURIComponent\(returnTo\)/);
  assert.doesNotMatch(index,/jfOpenTvAfterJoin/);
  assert.doesNotMatch(tv,/jfOpenTvAfterJoin|jfTvReturnToRoomScreen/);
});

test("Windows XP Junto.TV shell uses blue-neutral surfaces instead of its old olive palette",()=>{
  const start=shell.indexOf('html[data-jf-theme="classic"] #jfTvOverlay .jf-tv-workspace{');
  const end=shell.indexOf('html[data-jf-theme="classic"] #jfTvOverlay.jf-tv-windowed{',start);
  assert.ok(start>=0&&end>start,"Junto.TV shell style section must exist");
  const styles=shell.slice(start,end);
  assert.doesNotMatch(styles,/#d7e0d9|#e8edda|#dce4d2|#e8ecd9|#f8fbf4|#e0eadb|#52644e|#465c37|#334b36|#354b3a|#64725e|#f7f6ed|#dfe4d6|#526650|#64736e|#556b57/i);
  assert.match(styles,/grid-template-rows:auto auto minmax\(180px,1fr\) auto auto auto/);
  assert.match(theme,/page = "#d5e5f5"; panel = "#ece9d8"; surface = "#ffffff"; soft = "#e2edf8"/);
});

 
test("TV music dock keeps skip voting beside the progress bar without clipping the footer",()=>{
  assert.match(tv,/\.jf-kodoku-skip-bar\{grid-column:2;grid-row:1\/3/);
  assert.match(tv,/min-height:88px!important;max-height:96px!important/);
  assert.match(tv,/var\(--jf-ui-panel,var\(--jf-ui-page\)\)!important/);
  assert.match(tv,/var\(--jf-ui-button-text\)!important/);
});
