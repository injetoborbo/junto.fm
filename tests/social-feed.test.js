"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("feed uses the existing account session and persistent PostgreSQL tables",()=>{
  const source=read("social-feed.js");
  assert.match(source,/accounts\.accountFromRequest\(req\)/);
  assert.match(source,/CREATE TABLE IF NOT EXISTS junto_social_posts/);
  assert.match(source,/junto_social_post_likes/);
  assert.match(source,/junto_social_post_comments/);
  assert.match(source,/ORDER BY p\.created_at DESC,p\.id DESC LIMIT 60/);
  assert.match(source,/UNIQUE\(account_id,client_key\)/);
  assert.match(source,/sameOrigin\(req\)/);
});

test("feed page and API remain separated from the existing landing page",()=>{
  const server=read("server.js");
  assert.match(server,/social-feed"\)\(app,accountAuth\)/);
  assert.ok(server.includes("accountAuth.accountFromRequest(req)"));
  assert.ok(server.includes('return res.redirect(302,"/feed"+(query?"?"+query:""));'));
  assert.ok(fs.existsSync(path.join(root,"public","feed.html")));
  assert.ok(fs.existsSync(path.join(root,"public","feed.css")));
  assert.ok(fs.existsSync(path.join(root,"public","feed.js")));
  const page=read("public/feed.html");
  assert.match(page,/Entrar em uma sala/);
  assert.match(page,/<a class="feed-nav-create" href="\/index\.html\?action=create-room">/);
  assert.match(page,/feed\.css\?v=4/);
  assert.match(page,/feed\.js\?v=oauth-return-flow-1/);
  assert.match(page,/Criar uma sala/);
  assert.match(page,/href="\/quartos"/);
  assert.match(page,/href="\/index\.html\?action=create-room"/);
  const landing=read("public/index.html");
  assert.match(landing,/new URLSearchParams\(location\.search\)\.get\("action"\) === "create-room"/);
  assert.match(landing,/openCreateRoomModal\(\)/);
  assert.match(landing,/history\.replaceState\(null, "", location\.pathname\)/);
});

test("feed renders user content safely and sends real post and comment requests",()=>{
  const client=read("public/feed.js");
  assert.match(client,/body\.textContent|document\.createTextNode/);
  assert.match(client,/link\.rel="noopener noreferrer"/);
  assert.match(client,/\/api\/feed\/posts/);
  assert.match(client,/\/comments/);
  assert.match(client,/\/like/);
  assert.match(client,/crypto\.randomUUID\(\)/);
  assert.doesNotMatch(client,/mock|fake|Lorem ipsum/i);
});

test("feed styling inherits the shared theme tokens and supports narrow screens",()=>{
  const css=read("public/feed.css");
  for(const token of ["--jf-ui-page","--jf-ui-panel","--jf-ui-text","--jf-ui-muted","--jf-ui-border","--jf-ui-button"])assert.ok(css.includes(token),token+" is used");
  assert.match(css,/@media\(max-width:540px\)/);
  assert.match(css,/prefers-reduced-motion/);
});
