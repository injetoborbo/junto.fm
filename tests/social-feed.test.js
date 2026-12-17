"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("feed keeps persistent posts and exposes only read-only browsing to guests",()=>{
  const source=read("social-feed.js");
  assert.match(source,/accounts\.accountFromRequest\(req\)/);
  assert.match(source,/CREATE TABLE IF NOT EXISTS junto_social_posts/);
  assert.match(source,/junto_social_post_likes/);
  assert.match(source,/junto_social_post_comments/);
  assert.match(source,/ORDER BY p\.created_at DESC,p\.id DESC LIMIT 60/);
  assert.match(source,/UNIQUE\(account_id,client_key\)/);
  assert.match(source,/sameOrigin\(req\)/);
  assert.match(source,/const wrap=\(fn,options=\{\}\)/);
  assert.equal((source.match(/optionalAuth:true/g)||[]).length,2);
  assert.match(source,/current\?\.id\|\|null/);
  assert.match(source,/if\(!current&&!options\.optionalAuth\)/);
});

test("mobile Feed is a public entry while desktop landing and room flows remain available",()=>{
  const server=read("server.js");
  assert.match(server,/social-feed"\)\(app,accountAuth\)/);
  assert.match(server,/Android|iPhone|iPad|iPod|Mobile/);
  assert.match(server,/if\(roomInvite\|\|explicitFlow\)return next\(\)/);
  assert.match(server,/return res.redirect\(302,"\/feed"\)/);
  assert.doesNotMatch(server,/accountAuth\.accountFromRequest\(req\)/);
  assert.match(server,/req\.query\.room/);
  assert.ok(fs.existsSync(path.join(root,"public","feed.html")));
  assert.ok(fs.existsSync(path.join(root,"public","feed.css")));
  assert.ok(fs.existsSync(path.join(root,"public","feed.js")));
  const page=read("public/feed.html");
  assert.match(page,/Entrar em uma sala/);
  assert.match(page,/feedAuthBanner/);
  assert.match(page,/Continuar com Google/);
  assert.match(page,/\?feed=login/);
  assert.match(page,/\?feed=register/);
  assert.match(page,/feed-bottom-nav/);
  assert.match(page,/href="\/world\.html"/);
  assert.match(page,/href="\/quartos"/);
  assert.match(page,/href="\/mural"/);
  assert.match(page,/feed\.css\?v=feed-session-fix-/);
  assert.match(page,/feed\.js\?v=feed-session-fix-/);
  const landing=read("public/index.html");
  const bootstrap=read("public/home-bootstrap.js");
  const homeMain=read("public/home-main.js");
  assert.match(bootstrap,/matchMedia\("\(max-width: 760px\)"\)/);
  assert.match(homeMain,/roomQueryInvite/);
  assert.match(homeMain,/get\("action"\) === "create-room"/);
  assert.match(homeMain,/openCreateRoomModal\(\)/);
  assert.match(landing,/jf-mobile-entry-viewport-fix/);
});

test("authenticated Feed session matches HTML IDs and safely updates optional UI",()=>{
  const client=read("public/feed.js");
  const page=read("public/feed.html");
  const htmlIds=new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]));
  const referencedIds=[...client.matchAll(/\$\("([^"]+)"\)/g)].map(match=>match[1]);
  const missing=[...new Set(referencedIds)].filter(id=>!htmlIds.has(id));
  assert.deepEqual(missing,[]);
  assert.match(page,/<section id="composer" class="composer"/);
  assert.match(client,/const setHidden=\(id,value\)=>\{const element=\$\(id\);if\(element\)element\.hidden=Boolean\(value\)/);
  assert.match(client,/request\("\/api\/account\/status"\)\.then\(async data=>/);
  assert.match(client,/await loadFeed\(\)/);
  assert.match(client,/setHidden\("composer",!isLoggedIn\)/);
  assert.match(client,/setHidden\("composer",true\)/);
});

test("guest Feed is read-only and account actions use the existing account modal",()=>{
  const client=read("public/feed.js");
  assert.match(client,/body\.textContent|document\.createTextNode/);
  assert.match(client,/link\.rel="noopener noreferrer"/);
  assert.match(client,/\/api\/feed\/posts/);
  assert.match(client,/\/comments/);
  assert.match(client,/\/like/);
  assert.match(client,/crypto\.randomUUID\(\)/);
  assert.match(client,/isLoggedIn=Boolean\(data\.loggedIn\)/);
  assert.match(client,/Entrar para curtir/);
  assert.match(client,/Entrar para comentar/);
  assert.match(client,/feedBottomProfile/);
  assert.doesNotMatch(client,/mock|fake|Lorem ipsum/i);
  const account=read("public/home-entry.js");
  assert.match(account,/requestedAccountMode === "register"/);
});

test("mobile Feed and home layout follow theme tokens and stay within viewport",()=>{
  const css=read("public/feed.css");
  for(const token of ["--jf-ui-page","--jf-ui-panel","--jf-ui-text","--jf-ui-muted","--jf-ui-border","--jf-ui-button"])assert.ok(css.includes(token),token+" is used");
  assert.match(css,/@media\(max-width:760px\)/);
  assert.match(css,/feed-bottom-nav\{position:fixed/);
  assert.match(css,/prefers-reduced-motion/);
  const home=read("public/home-entry.css");
  assert.match(home,/right:12px!important/);
  assert.match(home,/padding:10px 16px!important/);
});
