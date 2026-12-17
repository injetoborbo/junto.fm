"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/world.html"), "utf8");
const client = fs.readFileSync(path.join(__dirname, "../public/world.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../public/world.css"), "utf8");

test("Junto World uses isolated allowlisted locations, not music rooms", () => {
  assert.match(server, /const WORLD_AREAS=new Set\(\["plaza","cafe","arcade","food","beach","club"\]\)/);
  assert.match(server, /function worldRoom\(area\)\{return "junto-world:"\+area;\}/);
  assert.match(server, /socket\.on\("world-join"/);
  assert.match(server, /if\(!WORLD_AREAS\.has\(area\)\)/);
  assert.match(server, /socket\.join\(worldRoom\(area\)\)/);
  assert.doesNotMatch(client, /socket\.emit\("join-room"/);
});

test("Junto World validates and rate-limits movement and caps each location", () => {
  assert.match(server, /occupied>=32/);
  assert.match(server, /isRateLimited\(socket,"world-move",22,1000\)/);
  assert.match(server, /if\(!Number\.isFinite\(x\)\|\|!Number\.isFinite\(z\)\)return/);
  assert.match(server, /Math\.max\(-10,Math\.min\(10,x\)\)/);
  assert.match(server, /const maxStep=Math\.min\(2\.5,Math\.max\(\.8,elapsed\/1000\*6\+\.25\)\)/);
  assert.match(server, /Math\.hypot\(nextX-player\.x,nextZ-player\.z\)>maxStep/);
  assert.match(client, /socket\.emit\("world-move"/);
  assert.match(client, /world-player-moved/);
});

test("Junto World proximity chat is bounded, rate-limited, and server-routed by distance", () => {
  assert.match(server, /socket\.on\("world-chat"/);
  assert.match(server, /isRateLimited\(socket,"world-chat",4,5000\)/);
  assert.match(server, /slice\(0,180\)/);
  assert.match(server, /Math\.hypot\(other\.x-player\.x,other\.z-player\.z\)<=7/);
  assert.match(client, /worldChatForm/);
  assert.match(client, /world-chat-message/);
});

test("Junto World removes presence on leave and disconnect", () => {
  assert.match(server, /function leaveWorld\(socket\)/);
  assert.match(server, /socket\.on\("world-leave",\(\)=>leaveWorld\(socket\)\)/);
  assert.match(server, /socket\.on\("disconnect", \(\) => \{\s*leaveWorld\(socket\);/);
  assert.match(client, /window\.addEventListener\("pagehide",\(\)=>socket\.emit\("world-leave"\)\)/);
});

test("Junto World page loads Socket.IO and exposes the multiplayer interface", () => {
  assert.match(html, /src="\/socket\.io\/socket\.io\.js"/);
  assert.match(html, /id="worldCanvas"/);
  assert.match(html, /id="worldChatForm"/);
  assert.match(html, /id="worldNameInput"/);
  assert.match(css, /\.world-chat-panel/);
  assert.match(css, /\.mobile-pad/);
});

test("Junto World reuses the saved Junto avatar wardrobe and low-poly house geometry", () => {
  assert.match(client, /window\.jfDanceBridge\?\.getProfile\?\.\(\)/);
  assert.match(client, /localStorage\.getItem\("junto_profile"\)/);
  assert.match(client, /bridge\.wardrobe\|\|saved\.wardrobe/);
  assert.match(client, /createWardrobeFittedAvatar\(currentWorldProfile\(\)\.wardrobe/);
  assert.match(client, /function gableRoof\(/);
  assert.match(client, /new THREE\.Float32BufferAttribute\(vertices,3\)/);
  assert.match(server, /const wardrobe=cleanWardrobe\(profile\.wardrobe\)/);
});

test("Junto World emotes are allowlisted, rate-limited, synchronized, and accessible from the HUD", () => {
  assert.match(server, /const WORLD_EMOTES=new Set\(\["wave","dance","laugh","cheer","clap"\]\)/);
  assert.match(server, /socket\.on\("world-emote"/);
  assert.match(server, /isRateLimited\(socket,"world-emote",2,2500\)/);
  assert.match(server, /world-player-emote/);
  assert.match(client, /function playAvatarEmote\(/);
  assert.match(client, /socket\.emit\("world-emote"/);
  assert.match(client, /socket\.on\("world-player-emote"/);
  assert.match(html, /id="emoteToggle"/);
  assert.match(html, /data-emote="dance"/);
  assert.match(css, /\.emote-panel/);
});

test("Junto World venue signs stay visible from the plaza camera", () => {
  assert.match(client, /new THREE\.Sprite\(spriteMaterial\)/);
  assert.match(client, /depthTest:false,depthWrite:false/);
  assert.match(client, /if\(frontDirection<0\)makeSign/);
  assert.match(client, /"Junto Café"/);
  assert.match(client, /"Junto Arcade"/);
});

test("Junto World adds a food venue and a Junto Club entrance", () => {
  assert.match(client, /food:\{title:"Junto Lanches"/);
  assert.match(client, /id:"junto-club"/);
  assert.match(client, /window\.location\.href="\/junto-club"/);
  assert.match(html, /data-destination="food"/);
  assert.match(html, /data-destination="junto-club"/);
});
