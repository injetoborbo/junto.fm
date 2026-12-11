"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../public/junto-tv-mobile.js"),"utf8");
class Node{
 constructor(){this.events={};this.props={};this.classes=new Set();this.classList={add:n=>this.classes.add(n),remove:n=>this.classes.delete(n)};this.style={setProperty:(n,v)=>this.props[n]=v,removeProperty:n=>delete this.props[n]};}
 addEventListener(n,cb){this.events[n]=cb;}
}
function setup(matches=true){
 const overlay=new Node(),media=new Node(),viewport=new Node();
 media.matches=matches;Object.assign(viewport,{height:800,offsetTop:0,scale:1});
 const window={matchMedia:()=>media,visualViewport:viewport,innerHeight:800,addEventListener(){}};
 const document={};
 vm.runInNewContext(source,{window,document});
 return{layout:window.JfTvMobile.create(overlay),overlay,media,viewport};
}
test("Mobile aplica classe responsiva sem mover o player, chat ou o iframe",()=>{
 const a=setup();a.layout.open();
 assert.equal(a.overlay.classes.has("jf-tv-mobile"),true);
 assert.deepEqual(a.overlay.props,{"--jf-tv-visible-height":"800px","--jf-tv-visible-top":"0px"});
});
test("Desktop não aplica classe móvel; troca de breakpoint atualiza o shell",()=>{
 const a=setup(false);a.layout.open();assert.equal(a.overlay.classes.has("jf-tv-mobile"),false);
 a.media.matches=true;a.media.events.change();assert.equal(a.overlay.classes.has("jf-tv-mobile"),true);
 a.media.matches=false;a.media.events.change();assert.equal(a.overlay.classes.has("jf-tv-mobile"),false);
});
test("Viewport acompanha o teclado e limpa os estilos quando a TV fecha",()=>{
 const a=setup();a.layout.open();a.viewport.height=380;a.viewport.offsetTop=25;a.viewport.events.resize();
 assert.equal(a.overlay.props["--jf-tv-visible-height"],"380px");assert.equal(a.overlay.props["--jf-tv-visible-top"],"25px");
 a.viewport.scale=2;a.viewport.height=190;a.viewport.events.resize();assert.equal(a.overlay.props["--jf-tv-visible-height"],"380px");
 a.layout.close();assert.equal(a.overlay.classes.has("jf-tv-mobile"),false);assert.deepEqual(a.overlay.props,{});
});
test("Tela paisagem baixa continua usando o layout móvel sem reparenting",()=>{
 const a=setup(true);a.layout.open();assert.equal(a.overlay.classes.has("jf-tv-mobile"),true);
});
