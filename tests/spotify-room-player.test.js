"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const index=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");
const homeMain=fs.readFileSync(path.join(__dirname,"../public/home-main.js"),"utf8");

test("Spotify controls sit beside the room player and are not duplicated below lyrics",()=>{
  const player=index.indexOf('class="track-card"');
  const spotify=index.indexOf('id="jfDjSpotifyOptions"');
  const actions=index.indexOf('id="jfMobileFunBar"');
  assert.ok(player>=0&&spotify>player&&spotify<actions,"Spotify connect/disconnect should be beside the track card");
  assert.equal((index.match(/id="jfDjSpotifyOptions"/g)||[]).length,1);
  assert.equal((index.match(/id="spotifyConnect"/g)||[]).length,1);
  assert.equal((index.match(/id="spotifyDisconnect"/g)||[]).length,1);
  assert.match(index,/♫ Conectar Spotify/);
  assert.match(index,/Desconectar Spotify/);
  assert.doesNotMatch(index,/Somente o DJ precisa vincular Spotify/);
  assert.doesNotMatch(index,/jfDjSpotifyNote/,"Removed note must not leave a null DOM reference");
  assert.match(index,/body\.jf-in-room #audioDiagnostics/);
  assert.match(index,/body\.jf-in-room #jfCaptureHelp/);
});

test("Room owner gets Spotify metadata as soon as connected, without starting audio capture",()=>{
  assert.match(homeMain,/if \(!joined \|\| !jfRoomOwner \|\| !spotifyConnected \|\| spotifyPollInFlight\) return;/);
  assert.match(homeMain,/if \(spotifyConnected && joined && jfRoomOwner\) startSpotifyPolling\(\);/);
  assert.match(homeMain,/if \(spotifyConnected && jfRoomOwner\) startSpotifyPolling\(\);/);
  assert.match(homeMain,/if \(jfRoomOwner && spotifyConnected\)\s*startSpotifyPolling\(\)/);
});

test("Spotify disconnect clears the local player and broadcasts a clear-track event",()=>{
  const disconnect=homeMain.indexOf('$("spotifyDisconnect").onclick');
  const handler=homeMain.slice(disconnect,disconnect+900);
  assert.match(handler,/spotifyConnected = false/);
  assert.match(handler,/renderTrack\(null\)/);
  assert.match(handler,/socket\.emit\('clear-track', \{ room \}\)/);
});

test("Room view hides duplicate help and styles controls from the active theme",()=>{
  assert.match(index,/body\.jf-in-room #jfRoomEntryPanel #help\{display:none!important\}/);
  assert.match(index,/body\.jf-in-room #jfRoomEntryPanel button\.btn:not\(\.secondary\)/);
  assert.match(index,/background:var\(--jf-ui-button\)!important;color:var\(--jf-ui-button-text\)!important/);
  assert.match(index,/body\.jf-in-room \.jf-player-panel \.player \.cover/);
});
});

test("Spotify polling ignores stale responses, serializes requests and binds updates to the requested room",()=>{
  assert.match(homeMain,/let spotifyPollGeneration = 0;/);
  assert.match(homeMain,/let spotifyPollInFlight = false;/);
  assert.match(homeMain,/if \(!joined \|\| !jfRoomOwner \|\| !spotifyConnected \|\| spotifyPollInFlight\) return;/);
  assert.match(homeMain,/const requestedRoom = room;/);
  assert.match(homeMain,/requestGeneration === spotifyPollGeneration && joined && room === requestedRoom && jfRoomOwner && spotifyConnected/);
  assert.match(homeMain,/socket\.emit\('track-update', \{ room: requestedRoom, track \}\)/);
  assert.match(homeMain,/socket\.emit\('clear-track', \{ room: requestedRoom \}\)/);
  assert.match(homeMain,/invalidateSpotifyPoll\(\);\s*\/\/ If this landing page/);
  assert.match(homeMain,/socket\.on\('disconnect', \(\) => \{ invalidateSpotifyPoll\(\);/);
  assert.match(homeMain,/const leavingRoom=room;\s*invalidateSpotifyPoll\(\);/);
});
