import * as THREE from "https://esm.sh/three@0.170.0";
import {GLTFLoader} from "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";
import {createWardrobeFittedAvatar} from "/wardrobe.js?v=macaco-material-tune-20261211";

const canvas=document.getElementById("worldCanvas");
const loading=document.getElementById("loading");
const areaName=document.getElementById("areaName");
const locationTitle=document.getElementById("locationTitle");
const locationDescription=document.getElementById("locationDescription");
const worldMap=document.getElementById("worldMap");
const exitHint=document.getElementById("exitHint");
const exitName=document.getElementById("exitName");
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:"low-power"});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.16;
renderer.shadowMap.enabled=false;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bcbd0);
scene.fog=new THREE.Fog(0x9bcbd0,24,48);
const camera=new THREE.OrthographicCamera(-12,12,8,-8,.1,100);
camera.position.set(15,19,15);camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xfff4d8,0x39734b,2.55));
const sun=new THREE.DirectionalLight(0xffd08a,3.0);sun.position.set(-8,18,10);scene.add(sun);
sun.castShadow=false;
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const clock=new THREE.Clock();
const clientIdKey="junto.world.client-id.v1";
let clientId=localStorage.getItem(clientIdKey);
if(!clientId){clientId=crypto.randomUUID().replace(/-/g,"");localStorage.setItem(clientIdKey,clientId);}
const socket=io({auth:{clientId},transports:["websocket","polling"]});
const remotePlayers=new Map();
let lastMoveSent=0,lastSentX=Infinity,lastSentZ=Infinity;
const worldNameInput=document.getElementById("worldNameInput");
const chatLog=document.getElementById("worldChatLog");
const chatInput=document.getElementById("worldChatInput");
const chatStatus=document.getElementById("worldChatStatus");
function readSavedWorldProfile(){
 try{return JSON.parse(localStorage.getItem("junto_profile")||"{}")||{};}catch{return {};}
}
function currentWorldProfile(){
 const saved=readSavedWorldProfile(),bridge=window.jfDanceBridge?.getProfile?.()||{};
 const savedWardrobe=bridge.wardrobe||saved.wardrobe||{};
 const savedName=bridge.name||saved.displayName||saved.name||saved.username||"";
 const name=(worldNameInput.value||"").trim().slice(0,24)||String(savedName).trim().slice(0,24)||"Macaco";
 return {name,wardrobe:{hat:savedWardrobe.hat||"nenhum",glasses:savedWardrobe.glasses||"nenhum",headphones:savedWardrobe.headphones||"nenhum",outfit:savedWardrobe.outfit||"padrao"}};
}
function enterWorldSocket(){if(!socket.connected)return;playerTarget.set(0,playerFloorY,currentArea==="plaza"?3:5);if(player)player.position.copy(playerTarget);lastSentX=Infinity;lastSentZ=Infinity;socket.emit("world-join",{area:currentArea,profile:currentWorldProfile()});}
function addChatMessage(message){
 const empty=chatLog.querySelector(".chat-empty");if(empty)empty.remove();
 const row=document.createElement("div");row.className="world-chat-message";
 const name=document.createElement("strong");name.textContent=(message.name||"Macaco")+":";
 const body=document.createElement("span");body.textContent=message.text||"";
 row.append(name,body);chatLog.append(row);
 while(chatLog.children.length>40)chatLog.firstElementChild.remove();
 chatLog.scrollTop=chatLog.scrollHeight;
}
function makeNameSprite(name){
 const canvas=document.createElement("canvas");canvas.width=320;canvas.height=64;
 const ctx=canvas.getContext("2d");ctx.fillStyle="rgba(20,39,55,.88)";ctx.strokeStyle="#e4f5e9";ctx.lineWidth=3;
 ctx.beginPath();ctx.roundRect(5,5,310,54,12);ctx.fill();ctx.stroke();
 ctx.fillStyle="#ffffff";ctx.font="bold 27px Trebuchet MS,Arial";ctx.textAlign="center";ctx.textBaseline="middle";
 ctx.fillText(String(name||"Macaco").slice(0,24),160,33,290);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
 sprite.scale.set(2.1,.42,1);sprite.position.y=2.35;return sprite;
}
async function addRemotePlayer(data){
 if(!data||data.id===socket.id||remotePlayers.has(data.id))return;
 const record={target:new THREE.Vector3(Number(data.x)||0,0,Number(data.z)||0),root:null,rig:null,dispose:null};
 remotePlayers.set(data.id,record);
 try{
  const avatar=await createWardrobeFittedAvatar(data.wardrobe||{},{local:false});
  if(remotePlayers.get(data.id)!==record){avatar.dispose();return;}
  record.root=avatar.group;record.rig=avatar.rig;record.dispose=avatar.dispose;record.floorY=groundAvatar(record.root,1.472);
  record.target.set(record.target.x,record.floorY,record.target.z);record.root.position.copy(record.target);record.root.add(makeNameSprite(data.name));
  scene.add(record.root);
 }catch(error){console.warn("Junto World: não foi possível montar avatar remoto.",error);remotePlayers.delete(data.id);}
}
function removeRemotePlayer(id){
 const record=remotePlayers.get(id);if(!record)return;
 if(record.root)scene.remove(record.root);record.dispose?.();remotePlayers.delete(id);
}
function syncRemotePlayers(players){
 const present=new Set();
 for(const p of players||[]){if(p.id===socket.id)continue;present.add(p.id);const old=remotePlayers.get(p.id);if(old){old.target.set(p.x,old.floorY||0,p.z);}else void addRemotePlayer(p);}
 for(const id of remotePlayers.keys())if(!present.has(id))removeRemotePlayer(id);
}
socket.on("connect",enterWorldSocket);
socket.on("world-state",data=>{syncRemotePlayers(data.players||[]);const me=(data.players||[]).find(p=>p.id===socket.id);if(me){document.getElementById("playerName").textContent=me.name;if(!worldNameInput.value)worldNameInput.value=me.name;}document.getElementById("nearbyCount").textContent=String((data.players||[]).length);});
socket.on("world-player-joined",data=>{void addRemotePlayer(data);document.getElementById("nearbyCount").textContent=String(remotePlayers.size+1);});
socket.on("world-player-left",data=>{removeRemotePlayer(data.id);document.getElementById("nearbyCount").textContent=String(remotePlayers.size+1);});
socket.on("world-player-moved",data=>{const p=remotePlayers.get(data.id);if(p)p.target.set(data.x,p.floorY||0,data.z);});
socket.on("world-player-emote",data=>{const p=remotePlayers.get(data.id);if(p?.root)playAvatarEmote(data.id,p.root,p.rig,data.emote);});
socket.on("world-chat-message",addChatMessage);
socket.on("world-chat-error",data=>{chatStatus.textContent=data.message||"Não foi possível enviar.";});
socket.on("world-error",data=>{chatStatus.textContent=data.message||"Falha ao entrar no local.";});
document.getElementById("worldChatForm").addEventListener("submit",event=>{
 event.preventDefault();const text=chatInput.value.trim();if(!text)return;
 if(!socket.connected){chatStatus.textContent="Reconectando ao mundo...";return;}
 socket.emit("world-chat",{text});chatInput.value="";chatStatus.textContent="";
});
worldNameInput.addEventListener("change",()=>{if(socket.connected){socket.emit("world-join",{area:currentArea,profile:currentWorldProfile()});document.getElementById("playerName").textContent=currentWorldProfile().name;}});
window.addEventListener("pagehide",()=>socket.emit("world-leave"));

const shared={},geometryCache=new Map(),sharedGeometrySet=new WeakSet(),modelCache=new Map(),propLoader=new GLTFLoader(),swayNodes=[],orbiters=[],plazaNpcs=[],benchHitMeshes=[];
let npcDancePromise=null;
function cachedGeometry(key,create){if(!geometryCache.has(key)){const geometry=create();geometryCache.set(key,geometry);sharedGeometrySet.add(geometry);}return geometryCache.get(key);}
function loadWorldModel(path){if(!modelCache.has(path))modelCache.set(path,propLoader.loadAsync(path).then(g=>g.scene).catch(e=>{modelCache.delete(path);console.warn("Prop não carregado:",path,e);return null;}));return modelCache.get(path);}
async function addCachedProp(group,path,x,z,width=1.5){const source=await loadWorldModel(path);if(!source)return null;const model=source.clone(true),bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=width/Math.max(size.x,size.z,.001);model.scale.setScalar(scale);model.position.set(x-center.x*scale,-bounds.min.y*scale,z-center.z*scale);model.traverse(n=>{if(n.isMesh){n.frustumCulled=true;n.userData.sharedAsset=true;n.castShadow=false;n.receiveShadow=true;}});group.add(model);return model;}
function material(color,roughness=1){const key=String(color);if(!shared[key])shared[key]=new THREE.MeshStandardMaterial({color,roughness,flatShading:true});return shared[key];}
function box(group,x,y,z,w,h,d,color){const geometry=cachedGeometry("box:"+[w,h,d].join(","),()=>new THREE.BoxGeometry(w,h,d));const mesh=new THREE.Mesh(geometry,material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function cylinder(group,x,y,z,r1,r2,h,color,segments=8){const geometry=cachedGeometry("cylinder:"+[r1,r2,h,segments].join(","),()=>new THREE.CylinderGeometry(r1,r2,h,segments));const mesh=new THREE.Mesh(geometry,material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function cone(group,x,y,z,r,h,color,segments=7){const geometry=cachedGeometry("cone:"+[r,h,segments].join(","),()=>new THREE.ConeGeometry(r,h,segments));const mesh=new THREE.Mesh(geometry,material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function plane(group,w,d,color){const geometry=cachedGeometry("plane:"+[w,d].join(","),()=>new THREE.PlaneGeometry(w,d));const mesh=new THREE.Mesh(geometry,material(color));mesh.rotation.x=-Math.PI/2;mesh.position.y=-.035;group.add(mesh);return mesh;}
function tree(group,x,z,scale=1){cylinder(group,x,0,z,.16*scale,.21*scale,1.1*scale,0x8d5d3e,6);const crown=new THREE.Group();crown.position.set(x,0,z);cone(crown,0,.65*scale,0,.8*scale,1.45*scale,0x27985c,7);cone(crown,0,1.25*scale,0,.59*scale,1.15*scale,0x58c879,7);group.add(crown);swayNodes.push({object:crown,phase:Math.random()*6.28,amount:.035});}
function lamp(group,x,z){cylinder(group,x,0,z,.07,.09,2.1,0x354b58,7);cylinder(group,x,1.95,z,.25,.25,.24,0xffe7a0,8);}
function gableRoof(group,x,y,z,w,d,rise,color){
 const a=w/2,b=d/2;
 const vertices=[
  -a,0,-b, 0,rise,-b, 0,rise,b, -a,0,b,
  a,0,-b, a,0,b, 0,rise,b, 0,rise,-b,
  -a,0,-b, a,0,-b, 0,rise,-b,
  -a,0,b, 0,rise,b, a,0,b
 ];
 const indices=[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,11,12,13];
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,material(color));mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function makeSign(group,x,y,z,width,label,accent,frontDirection=1){
 const sign=box(group,x,y,z,width,.58,.16,accent);
 const canvas=document.createElement("canvas");canvas.width=768;canvas.height=144;
 const ctx=canvas.getContext("2d");ctx.fillStyle="#17283b";ctx.fillRect(0,0,768,144);ctx.strokeStyle="#f4d89a";ctx.lineWidth=8;ctx.strokeRect(7,7,754,130);ctx.fillStyle="#fff5df";ctx.font="900 54px Trebuchet MS,Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(label.toUpperCase(),384,72,710);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const faceMaterial=new THREE.MeshBasicMaterial({map:texture,transparent:false,side:THREE.DoubleSide});faceMaterial.userData.worldSign=true;
 const face=new THREE.Mesh(new THREE.PlaneGeometry(width-.12,.46),faceMaterial);face.position.set(x,y,z+frontDirection*.091);group.add(face);
 return sign;
}
function establishment(group,x,z,w,d,height,color,roof,label,accent,frontDirection=1){
 const baseShadow=new THREE.Mesh(new THREE.CircleGeometry(Math.max(w,d)*.72,16),new THREE.MeshBasicMaterial({color:0x29432e,transparent:true,opacity:.16,depthWrite:false}));
 baseShadow.rotation.x=-Math.PI/2;baseShadow.position.set(x,.006,z);group.add(baseShadow);
 building(group,x,z,w,d,height,color,roof,frontDirection);
 const entranceFront=z+frontDirection*(d/2+.13);
 makeSign(group,x,2.25,entranceFront,w*.88,label,accent,frontDirection);
 box(group,x,0,z+frontDirection*(d/2+.25),w*.48,.12,.52,0xe8d5b4);
}
function building(group,x,z,w,d,height,color,roof,frontDirection=-1){
 box(group,x,0,z,w,height,d,color);box(group,x,height,z,w+.22,.16,d+.22,0x765b4d);gableRoof(group,x,height+.12,z,w+.38,d+.38,Math.min(1.35,w*.22),roof);
 const front=z+frontDirection*(d/2+.055),doorW=Math.min(.82,w*.2);
 box(group,x,0,front,doorW+.22,1.58,.16,0x59433b);box(group,x,0,front+frontDirection*.09,doorW,1.46,.09,0x79513e);box(group,x,1.5,front-frontDirection*.015,doorW+.34,.14,.22,0xf0d8a6);box(group,x,0,front+frontDirection*.34,doorW+.55,.14,.48,0xd6c19c);
 for(const side of [-1,1]){const wx=x+side*w*.29;box(group,wx,1.12,front,.72,.84,.12,0x654c43);const pane=box(group,wx,1.12,front-frontDirection*.075,.57,.68,.045,0x9cdae0);pane.material=new THREE.MeshStandardMaterial({color:0xffe7a6,emissive:0xffbd58,emissiveIntensity:.26,roughness:.35});box(group,wx,1.12,front-frontDirection*.11,.06,.72,.045,0xf5e5c6);box(group,wx,1.12,front-frontDirection*.11,.62,.06,.045,0xf5e5c6);box(group,wx,1.58,front-frontDirection*.11,.7,.09,.18,0xc8a47a);}
 const awning=new THREE.Group();awning.position.set(x,2.03,front+frontDirection*.28);group.add(awning);box(awning,0,0,0,w*.58,.12,.62,0xf5e6c8);for(let i=0;i<8;i++)box(awning,-w*.29+(i+.5)*(w*.58/8),-.075,0,w*.58/8*.96,.09,.64,i%2?0xf3c45f:0xd85d65);swayNodes.push({object:awning,phase:Math.random()*6.28,amount:.012});
 box(group,x+w*.3,height+1.05,z-d*.18,.42,.9,.42,0x9a6654);box(group,x-w*.28,height+.38,z,.78,.38,.55,0x9caeb1);for(let i=0;i<3;i++)box(group,x-w*.28-.25+i*.25,height+.59,z,.035,.08,.58,0x526b78);box(group,x,0,z+frontDirection*(d/2+.16),w*.34,.12,.38,0xcbb99a);
}
let fountainAnimation=null;
function makeBench(group,x,z,rotation=0){const bench=new THREE.Group();bench.position.set(x,0,z);bench.rotation.y=rotation;group.add(bench);box(bench,0,.48,0,1.65,.16,.52,0x9a6240);box(bench,0,.82,-.22,1.65,.72,.14,0x9a6240);for(const sx of [-.62,.62]){box(bench,sx,.22,0,.13,.48,.16,0x45515a);box(bench,sx,.52,-.2,.13,.55,.13,0x45515a);}const hit=new THREE.Mesh(new THREE.BoxGeometry(1.9,1.1,.85),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.y=.55;hit.userData.bench=bench;bench.add(hit);benchHitMeshes.push(hit);return bench;}
function addFlowerBed(group,x,z){const bed=new THREE.Mesh(new THREE.CylinderGeometry(.65,.72,.18,10),material(0x9b7952));bed.position.set(x,.09,z);group.add(bed);for(let i=0;i<7;i++){const a=i*Math.PI*2/7,fx=x+Math.cos(a)*.4,fz=z+Math.sin(a)*.4;cylinder(group,fx,.18,fz,.025,.025,.28,0x398b4b,5);const bloom=new THREE.Mesh(new THREE.SphereGeometry(.12,6,5),material([0xff82a9,0xffd76d,0xffffff,0x9b8cff][i%4]));bloom.position.set(fx,.47,fz);group.add(bloom);}}
function addOutdoorTable(group,x,z){cylinder(group,x,0,z,.56,.56,.12,0x8c5b3f,10);cylinder(group,x,.12,z,.10,.10,.72,0x67432f,8);for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const chair=new THREE.Group();chair.position.set(x+Math.cos(a)*1.05,0,z+Math.sin(a)*1.05);chair.rotation.y=-a;group.add(chair);box(chair,0,.43,0,.48,.12,.48,0xd69b5b);box(chair,0,.78,-.19,.48,.62,.1,0xd69b5b);cylinder(chair,-.16,0,.14,.035,.035,.43,0x584c43,5);cylinder(chair,.16,0,.14,.035,.035,.43,0x584c43,5);}const umbrella=new THREE.Group();umbrella.position.set(x,.82,z);group.add(umbrella);cylinder(umbrella,0,0,0,.035,.035,1.35,0x5b4b3d,6);const canopy=new THREE.Mesh(new THREE.ConeGeometry(1.12,.42,8),material(0xf1b85d));canopy.position.y=1.45;umbrella.add(canopy);for(let i=0;i<8;i++){const a=i*Math.PI/4,p=new THREE.Mesh(new THREE.BoxGeometry(.045,.34,1.02),material(i%2?0xf4e6c9:0xe66d71));p.position.set(Math.cos(a)*.35,1.47,Math.sin(a)*.35);p.rotation.y=-a;umbrella.add(p);}swayNodes.push({object:umbrella,phase:Math.random()*6.28,amount:.018});}
function addStreetLife(group){for(const [x,z,r] of [[-10,-2,.7],[10,2,.75],[-10,7,.65],[10,-7,.65]]){const shrub=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),material(0x3b9a61));shrub.position.set(x,.48,z);group.add(shrub);swayNodes.push({object:shrub,phase:Math.random()*6.28,amount:.045});}for(const [x,z] of [[-11,-8],[11,-8],[-11,8],[11,8]])addFlowerBed(group,x,z);for(const [x,z] of [[-5,0],[5,0],[-11,1],[11,-1]])makeBench(group,x,z,Math.PI/2);for(const [x,z] of [[-10,-4],[10,4]]){cylinder(group,x,0,z,.22,.25,.8,0x4e8b79,8);cylinder(group,x,.8,z,.26,.26,.1,0x9ac8ad,8);}for(const [x,z] of [[-11,4],[11,-4]]){cylinder(group,x,0,z,.18,.22,.55,0xd94d49,8);cylinder(group,x,.52,z,.26,.26,.12,0xe7c4a4,8);cylinder(group,x,.68,z,.11,.11,.25,0xe7c4a4,8);}}
function addButterflies(group){for(let i=0;i<5;i++){const root=new THREE.Group(),body=new THREE.Mesh(new THREE.CapsuleGeometry(.025,.18,2,4),material(0x343b4d));root.add(body);for(const side of [-1,1]){const wing=new THREE.Mesh(new THREE.SphereGeometry(.11,6,5),material([0xff9ac8,0xffdb70,0x8de5f0,0xc6a5ff,0xffffff][i]));wing.scale.set(1,.16,1.4);wing.position.set(side*.1,0,0);root.add(wing);}group.add(root);orbiters.push({object:root,index:i,radius:2.2+i*.55,height:2.4+i*.28,speed:.28+i*.035,phase:i*1.26});}}
function fountain(group,x,z){
 cylinder(group,x,0,z,1.65,1.8,.28,0xd7d7c6,12);cylinder(group,x,.28,z,1.25,1.35,.12,0x62b6c1,12);cylinder(group,x,.4,z,.23,.28,.8,0xe8e1c9,8);cylinder(group,x,1.1,z,.58,.58,.12,0x6cc5d0,10);
 const water=new THREE.Mesh(new THREE.CircleGeometry(1.18,32),new THREE.MeshPhysicalMaterial({color:0x24c9e8,roughness:.18,metalness:.12,transparent:true,opacity:.78,clearcoat:1,clearcoatRoughness:.08}));
 water.rotation.x=-Math.PI/2;water.position.set(x,.414,z);group.add(water);
 const rings=[];
 for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.18,.025,5,32),new THREE.MeshBasicMaterial({color:0xb8ffff,transparent:true,opacity:.8}));ring.rotation.x=Math.PI/2;ring.position.set(x,.425+i*.003,z);group.add(ring);rings.push(ring);}
 const jet=new THREE.Mesh(new THREE.CylinderGeometry(.035,.075,.7,8),new THREE.MeshBasicMaterial({color:0xb9f8ff,transparent:true,opacity:.8}));jet.position.set(x,.82,z);group.add(jet);
 const drops=[];for(let i=0;i<7;i++){const drop=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),new THREE.MeshBasicMaterial({color:0xd8ffff,transparent:true,opacity:.85}));group.add(drop);drops.push(drop);}
 fountainAnimation={water,rings,jet,drops,time:0,x,z};
}
function areaSpec(id){return ({
 plaza:{title:"Junto Plaza",description:"O ponto de encontro da cidade.",sky:0x9bcbd0,ground:0x78b985},
 cafe:{title:"Junto Café",description:"Um cantinho aconchegante pra conversar.",sky:0xb4c9c4,ground:0x8bb78b},
 arcade:{title:"Junto Arcade",description:"Jogos, desafios e recordes.",sky:0x8fa9c8,ground:0x738c9d},
 food:{title:"Junto Lanches",description:"Um ponto de encontro para comer, conversar e relaxar.",sky:0xe8c49a,ground:0xc7a879},
 beach:{title:"Junto Beach",description:"Sol, mar e encontros à beira d'água.",sky:0x8ed4df,ground:0xd7c18d},
 club:{title:"The Simios",description:"A pista de dança da comunidade.",sky:0x3e456f,ground:0x39395e}
})[id];}
let areaGroup=null,currentArea="plaza",player=null,playerRig=null,playerMixer=null,playerAction=null,playerTarget=new THREE.Vector3(0,0,3),playerFloorY=0,playerShadow=null,keys=new Set(),nearExit=null,transitioning=false,lastFrame=0,lastTriggeredExit=null;
const avatarEmotes=new Map();
const emoteDurations={wave:2400,dance:4200,laugh:2600,cheer:2600,clap:2400};
const exits={
 plaza:[{id:"cafe",x:-8,z:-3,label:"Junto Café"},{id:"arcade",x:8,z:-3,label:"Junto Arcade"},{id:"junto-club",x:-8,z:3,label:"Junto Club"},{id:"food",x:8,z:3,label:"Junto Lanches"},{id:"beach",x:0,z:8,label:"Junto Beach"},{id:"club",x:0,z:-8,label:"The Simios"}],
 cafe:[{id:"plaza",x:0,z:8,label:"Junto Plaza"}],arcade:[{id:"plaza",x:0,z:8,label:"Junto Plaza"}],food:[{id:"plaza",x:0,z:8,label:"Junto Plaza"}],beach:[{id:"plaza",x:0,z:-8,label:"Junto Plaza"}],club:[{id:"plaza",x:0,z:8,label:"Junto Plaza"}]
};
function makeArea(id){
 const group=new THREE.Group(),spec=areaSpec(id);
 scene.background.setHex(spec.sky);scene.fog.color.setHex(spec.sky);
 plane(group,24,24,spec.ground);
 // Main pedestrian paths and a simple plaza layout.
 if(id==="plaza"){
  for(const [x,z,w,d,c] of [[-8,-8,5,5,0x69b978],[7,-8,6,5,0x80c783],[-8,8,6,5,0x6ebd78],[8,8,5,5,0x78c27d]]){const patch=new THREE.Mesh(new THREE.CircleGeometry(1,16),material(c));patch.rotation.x=-Math.PI/2;patch.scale.set(w,d,1);patch.position.set(x,-.022,z);group.add(patch);}
  box(group,0,.012,0,5.45,.08,24,0xb6a27c);box(group,0,.012,0,24,.08,5.45,0xb6a27c);
  box(group,0,.065,0,5,.05,24,0xe8d5ad);box(group,0,.07,0,24,.05,5,0xe8d5ad);fountain(group,0,0);
  establishment(group,-8,-5,4,4,3.2,0xf0c58b,0xc56d58,"Junto Café",0x6a9e9b);establishment(group,8,-5,4,4,3.2,0xb5a0d9,0x7569a9,"Junto Arcade",0x3d4f7d);
  establishment(group,-8,5,4,4,3.2,0xe6a0a0,0xc56b78,"Junto Club",0x9b3d70,-1);establishment(group,8,5,4,4,3.2,0x9bc9b3,0x548c77,"Lanches",0x56866b,-1);
  for(const [x,z] of [[-10,-10],[10,-10],[-10,10],[10,10],[-5,-10],[5,-10],[-10,0],[10,0]])tree(group,x,z,.8);
  for(const [x,z] of [[-5,-5],[5,-5],[-5,5],[5,5]])lamp(group,x,z);
  addStreetLife(group);addButterflies(group);for(const [x,z] of [[-9,-1.5],[-7,-1.5],[7,-1.5],[9,-1.5]])addOutdoorTable(group,x,z);
  box(group,-8,.035,3.65,2.25,.07,1.65,0x9c315e);for(const x of [-9.15,-6.85]){cylinder(group,x,0,3.05,.06,.08,.92,0xd5b46d,8);cylinder(group,x,.88,3.05,.16,.16,.12,0xffd36b,8);}for(let i=0;i<5;i++){const cord=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,5),material(0xd7a7c6));cord.rotation.z=Math.PI/2;cord.position.set(-8.92+i*.46,.66,3.05);group.add(cord);}
  for(const x of [-10,-6]){box(group,x,0,3.15,.52,1.25,.42,0x262b43);for(const y of [.35,.85])cylinder(group,x,y,3.38,.15,.15,.06,0x9a7bd8,12);}for(let i=-2;i<=2;i++){box(group,8+i*.58,.18,-2.75,.42,1.05,.34,[0xf16fae,0x61e2dc,0xf3d46c,0x8b8aff,0x7fc9ff][i+2]);box(group,8+i*.58,.55,-2.94,.28,.38,.035,0x202e4a);}for(const [x,z] of [[-9,-2],[9,-2]]){cylinder(group,x,0,z,.09,.12,2.3,0x384f67,8);cylinder(group,x,2.1,z,.32,.32,.22,0xff9bd8,10);}
  void addCachedProp(group,"/club/mesinhabalada_otimizado.glb",-10.1,-1.8,1.55);void addCachedProp(group,"/club/mesinhabalada_otimizado.glb",10.1,1.8,1.55);
 }else if(id==="cafe"){
  plane(group,24,24,0x8bb78b);building(group,0,-5,8,5,3.8,0xe7c99c,0x9b5e4b,1);box(group,0,1.25,-7.56,2.2,1.1,.08,0x7bc4c1);
  for(const [x,z] of [[-5,0],[5,0],[-7,7],[7,7]])tree(group,x,z,1);
  for(const [x,z] of [[-3,2],[3,2],[-3,5],[3,5]]){cylinder(group,x,0,z,.65,.65,.12,0x986b4e,10);cylinder(group,x,.12,z,.12,.12,.65,0x765039,8);}
 }else if(id==="arcade"){
  plane(group,24,24,0x778fa3);building(group,0,-6,10,5,4,0x657da0,0x394b72,1);
  for(let i=-2;i<=2;i++){box(group,i*2,0,-3,1.25,2.5,.9,[0xe875a7,0x72d6d0,0xe7c66e,0x8b85d8,0x78b9e8][i+2]);box(group,i*2,.3,-3.48,.9,1.3,.08,0x27384f);}
  for(const [x,z] of [[-8,3],[8,3],[-8,9],[8,9]])lamp(group,x,z);
 }else if(id==="food"){
  plane(group,24,24,0xc7a879);building(group,0,-5,10,5,3.8,0xf0d5a7,0xb86f4c,1);
  box(group,0,1.05,-3.45,5.8,1.05,.28,0x9b5d42);box(group,0,1.65,-3.28,5.5,.12,.08,0xffe0a5);
  for(const x of [-3,0,3]){box(group,x,2.05,-3.25,.7,.58,.12,0x6e9d83);box(group,x,2.05,-3.17,.48,.36,.04,0xf7e5bd);}
  for(const [x,z] of [[-4,1],[0,1],[4,1],[-4,6],[0,6],[4,6]]){cylinder(group,x,0,z,.72,.72,.13,0x986b4e,10);cylinder(group,x,.13,z,.12,.12,.72,0x765039,8);}

}else if(id==="beach"){
  plane(group,24,24,0xd8c18e);box(group,0,-.02,-9,24,.08,5,0x62c6d4);
  for(const [x,z] of [[-8,0],[-3,4],[5,1],[9,7]])tree(group,x,z,1.15);
  for(const [x,z] of [[-5,-2],[2,-1],[7,-4]]){cylinder(group,x,0,z,.08,.1,1.7,0x8d5d3e,6);cone(group,x,.8,z,1.2,1.1,0xffd16f,6);}
 }else{
  plane(group,24,24,0x38395e);building(group,0,-7,12,4,4,0x4a467a,0x282743,1);
  box(group,0,.05,0,12,.08,9,0x5e4e9c);
  for(let x=-4;x<=4;x+=2){cylinder(group,x,0,2,.08,.08,3,0x42466d,7);cylinder(group,x,2.8,2,.42,.42,.35,0x77e8ed,8);}
  for(let x=-5;x<=5;x+=2.5)box(group,x,.14,5,1.2,.12,1.2,0xe47ab6);
 }
 const doors=exits[id]||[];
 for(const exit of doors){const marker=new THREE.Group();cylinder(marker,0,0,0,.85,.85,.12,0xf3d77c,10);cylinder(marker,0,.12,0,.05,.05,.05,0xffffff,6);marker.position.set(exit.x,0,exit.z);marker.userData.destination=exit.id;marker.userData.label=exit.label;group.add(marker);}
 return group;
}
function disposeGroup(group){if(!group)return;if(fountainAnimation){for(const node of [fountainAnimation.water,...fountainAnimation.rings,fountainAnimation.jet,...fountainAnimation.drops]){node.geometry?.dispose();node.material?.dispose();}fountainAnimation=null;}group.traverse(node=>{if(node.userData.sharedAsset)return;if(node.geometry&&!sharedGeometrySet.has(node.geometry))node.geometry.dispose();if(node.material?.userData?.worldSign){node.material.map?.dispose();node.material.dispose();}});scene.remove(group);}
function resize(){const rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),aspect=w/h,view=11.5;camera.left=-view*aspect;camera.right=view*aspect;camera.top=view;camera.bottom=-view;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
function groundAvatar(root,scale=1.472){
 root.scale.setScalar(scale);root.position.y=0;
 const bounds=new THREE.Box3().setFromObject(root);
 const floorOffset=Number.isFinite(bounds.min.y)?-bounds.min.y:0;
 root.position.y=floorOffset;return floorOffset;
}
function addAvatar(){
 return createWardrobeFittedAvatar(currentWorldProfile().wardrobe,{local:true}).then(avatar=>{
  player=avatar.group;playerRig=avatar.rig;playerFloorY=groundAvatar(player,1.472);
  playerTarget.set(playerTarget.x,playerFloorY,playerTarget.z);player.position.copy(playerTarget);
  playerShadow=new THREE.Mesh(new THREE.CircleGeometry(.58,24),new THREE.MeshBasicMaterial({color:0x24402d,transparent:true,opacity:.28,depthWrite:false}));
  playerShadow.rotation.x=-Math.PI/2;playerShadow.position.set(player.position.x,.01,player.position.z);playerShadow.scale.set(1.2,1.2,1);scene.add(playerShadow);
  scene.add(player);playerMixer=new THREE.AnimationMixer(avatar.rig);return avatar;
 });
}
function findEmoteBones(rig){
 const found={};if(!rig)return found;
 rig.traverse(node=>{if(!node.isBone)return;const n=String(node.name||"").toLowerCase().replace(/mixamorig\d*/g,"").replace(/[^a-z]/g,"");
  if(!found.leftArm&&n.endsWith("leftarm"))found.leftArm=node;
  if(!found.rightArm&&n.endsWith("rightarm"))found.rightArm=node;
  if(!found.spine&&(/spine$|spine1$/.test(n)))found.spine=node;
  if(!found.head&&n.endsWith("head"))found.head=node;
 });return found;
}
function playAvatarEmote(id,root,rig,emote){
 if(!root||!emoteDurations[emote])return;
 const previous=avatarEmotes.get(id);if(previous){for(const [key,bone] of Object.entries(previous.bones))bone.rotation.copy(previous.base[key]);previous.root.position.y=previous.baseY;avatarEmotes.delete(id);}
 const bones=findEmoteBones(rig),base={};for(const [key,bone] of Object.entries(bones))base[key]=bone.rotation.clone();
 avatarEmotes.set(id,{root,bones,base,emote,start:performance.now(),duration:emoteDurations[emote],baseY:root.position.y});
}
function updateAvatarEmotes(now){
 for(const [id,state] of avatarEmotes){const t=(now-state.start)/1000;if(t*1000>=state.duration){for(const [key,bone] of Object.entries(state.bones))bone.rotation.copy(state.base[key]);state.root.position.y=state.baseY;avatarEmotes.delete(id);continue;}
  const pulse=Math.sin(t*9),slow=Math.sin(t*4.5);
  const rotate=(key,x,y,z)=>{const bone=state.bones[key],base=state.base[key];if(bone&&base)bone.rotation.set(base.x+x,base.y+y,base.z+z);};
  state.root.position.y=state.baseY+(state.emote==="dance"||state.emote==="cheer"?Math.max(0,Math.sin(t*8))*.12:0);
  if(state.emote==="wave"){rotate("leftArm",-1.35,0,-.45+pulse*.42);rotate("rightArm",-.15,0,.08);}
  else if(state.emote==="cheer"){rotate("leftArm",-1.65,0,-.75);rotate("rightArm",-1.65,0,.75);rotate("spine",-.08,0,0);}
  else if(state.emote==="dance"){rotate("leftArm",-.95+pulse*.25,0,-.55+slow*.3);rotate("rightArm",-.95-pulse*.25,0,.55-slow*.3);rotate("spine",0,slow*.18,0);}
  else if(state.emote==="laugh"){rotate("leftArm",-.55,0,-.2);rotate("rightArm",-.55,0,.2);rotate("spine",.22+Math.max(0,pulse)*.12,0,0);rotate("head",.12+Math.max(0,pulse)*.12,0,0);}
  else if(state.emote==="clap"){rotate("leftArm",-1.05,0,-.32+Math.abs(pulse)*.22);rotate("rightArm",-1.05,0,.32-Math.abs(pulse)*.22);}
 }
}
function updateExitHint(){
 nearExit=null;let nearest=Infinity;
 for(const exit of exits[currentArea]||[]){const d=Math.hypot(playerTarget.x-exit.x,playerTarget.z-exit.z);if(d<1.65&&d<nearest){nearest=d;nearExit=exit;}}
 exitHint.hidden=!nearExit;if(nearExit)exitName.textContent=nearExit.label;
 document.querySelectorAll(".map-place").forEach(button=>button.classList.toggle("current",button.dataset.destination===currentArea));
}
function boneKey(name){return String(name||"").replace(/^.*[|:]/,"").replace(/^mixamorig\d*/i,"").replace(/[^a-z0-9]/gi,"").toLowerCase();}
function speechSprite(text){const c=document.createElement("canvas");c.width=512;c.height=128;const x=c.getContext("2d");x.fillStyle="#fff8df";x.strokeStyle="#38536b";x.lineWidth=8;x.beginPath();x.roundRect(8,8,496,105,24);x.fill();x.stroke();x.fillStyle="#243c50";x.font="bold 34px Trebuchet MS";x.textAlign="center";x.textBaseline="middle";x.fillText(text,256,60,450);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sprite.scale.set(2.1,.53,1);sprite.position.y=2.8;return sprite;}
async function makeNpcDanceAction(npc){if(!npcDancePromise)npcDancePromise=propLoader.loadAsync("/dance/macacodanca.glb").then(g=>({scene:g.scene,clip:g.animations?.find(c=>c.tracks?.length)})).catch(e=>{console.warn("Dança NPC indisponível",e);return null;});const data=await npcDancePromise;if(!data?.clip||!npc?.rig)return null;const sources=new Map(),targets=new Map();data.scene.updateMatrixWorld(true);npc.rig.updateMatrixWorld(true);data.scene.traverse(n=>{if(n.name&&/^mixamorig/i.test(n.name))sources.set(boneKey(n.name),n);});npc.rig.traverse(n=>{if(n.isBone)targets.set(boneKey(n.name),n);});const tracks=[];for(const track of data.clip.tracks){const dot=track.name.lastIndexOf(".");if(dot<0||track.name.slice(dot+1)!=="quaternion")continue;const key=boneKey(track.name.slice(0,dot)),source=sources.get(key),target=targets.get(key);if(!source||!target)continue;const rest=target.quaternion.clone(),inv=source.quaternion.clone().invert(),values=new Float32Array(track.values.length),q=new THREE.Quaternion(),prev=new THREE.Quaternion();for(let i=0;i<track.values.length;i+=4){q.fromArray(track.values,i).premultiply(inv).premultiply(rest).normalize();if(i){prev.fromArray(values,i-4);if(prev.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);}q.toArray(values,i);}tracks.push(new THREE.QuaternionKeyframeTrack(target.name+".quaternion",track.times.slice(),values));}if(tracks.length<5)return null;npc.mixer=new THREE.AnimationMixer(npc.rig);const clip=new THREE.AnimationClip("junto-world-npc-dance",data.clip.duration,tracks),action=npc.mixer.clipAction(clip);action.setLoop(THREE.LoopRepeat,Infinity).play();return action;}
async function spawnPlazaNpcs(group){const specs=[{name:"DJ Mico",x:-6.2,z:4,wardrobe:{hat:"bone",glasses:"escuros",headphones:"preto",outfit:"punk"},dance:true},{name:"Cafecito",x:-9.8,z:-2.6,wardrobe:{hat:"palha",glasses:"redondos",headphones:"azul",outfit:"rosa"},speech:["E aí! Bem-vindo!","Pega um café ☕","A praça tá linda hoje!"]},{name:"Lanchinho",x:9.8,z:2.5,wardrobe:{hat:"gorro",glasses:"nenhum",headphones:"rosa",outfit:"padrao"},speech:["Bora comer algo?","Tem lanche quentinho!","Chega mais!"]}];for(const spec of specs){try{const avatar=await createWardrobeFittedAvatar(spec.wardrobe,{local:false}),root=avatar.group;groundAvatar(root,1.08);root.position.set(spec.x,root.position.y,spec.z);root.rotation.y=spec.dance?Math.PI/2:Math.PI;const npc={...spec,root,rig:avatar.rig,dispose:avatar.dispose,bubble:null,bubbleAt:performance.now()+4500+Math.random()*3000};if(spec.speech){npc.bubble=speechSprite(spec.speech[0]);npc.bubble.visible=false;root.add(npc.bubble);}group.add(root);plazaNpcs.push(npc);if(spec.dance)await makeNpcDanceAction(npc);else playAvatarEmote("npc-"+spec.name,root,avatar.rig,"wave");}catch(e){console.warn("NPC não carregado",spec.name,e);}}}
function clearPlazaNpcs(){for(const npc of plazaNpcs){npc.mixer?.stopAllAction();npc.root?.parent?.remove(npc.root);npc.dispose?.();npc.bubble?.material?.map?.dispose();npc.bubble?.material?.dispose();}plazaNpcs.length=0;}
function updatePlazaLife(dt,now){for(const sway of swayNodes){sway.object.rotation.z=Math.sin(now*.0012+sway.phase)*sway.amount;sway.object.rotation.x=Math.cos(now*.0009+sway.phase)*sway.amount*.45;}for(const bird of orbiters){const a=now*.001*bird.speed+bird.phase;bird.object.position.set(Math.cos(a)*bird.radius,bird.height+Math.sin(a*2)*.18,Math.sin(a)*bird.radius);bird.object.rotation.y=-a+Math.PI/2;bird.object.children.slice(1).forEach((wing,i)=>wing.scale.y=.12+Math.abs(Math.sin(now*.012+bird.index+i))*.12);}for(const npc of plazaNpcs){npc.mixer?.update(dt);if(npc.speech&&now>npc.bubbleAt){npc.bubble?.parent?.remove(npc.bubble);npc.bubble?.material?.map?.dispose();npc.bubble?.material?.dispose();npc.bubble=speechSprite(npc.speech[Math.floor(Math.random()*npc.speech.length)]);npc.root.add(npc.bubble);npc.bubble.visible=true;npc.bubbleAt=now+5000+Math.random()*5000;}else if(npc.bubble?.visible&&now>npc.bubbleAt-2400)npc.bubble.visible=false;}}
async function travel(id){
 if(transitioning)return;
 const external={"junto-club":{url:"/club",title:"Junto Club"},arcade:{url:"/junto-arcade?openArena=1",title:"Junto Arcade"}};
 if(external[id]){transitioning=true;keys.clear();loading.hidden=false;loading.querySelector("strong").textContent="Abrindo "+external[id].title+"...";await new Promise(resolve=>setTimeout(resolve,620));window.location.assign(external[id].url);return;}
 if(id===currentArea||!areaSpec(id))return;
 transitioning=true;keys.clear();loading.hidden=false;loading.querySelector("strong").textContent="Indo para "+areaSpec(id).title+"...";
 await new Promise(resolve=>setTimeout(resolve,360));
 if(areaGroup)disposeGroup(areaGroup);
 clearPlazaNpcs();swayNodes.length=0;orbiters.length=0;benchHitMeshes.length=0;
 currentArea=id;areaGroup=makeArea(id);scene.add(areaGroup);if(id==="plaza")void spawnPlazaNpcs(areaGroup);
 playerTarget.set(0,playerFloorY,id==="plaza"?3:5);if(player)player.position.copy(playerTarget);
 const spec=areaSpec(id);areaName.textContent=spec.title.toUpperCase();locationTitle.textContent=spec.title;locationDescription.textContent=spec.description;
 updateExitHint();worldMap.hidden=true;socket.emit("world-join",{area:currentArea,profile:currentWorldProfile()});
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 loading.hidden=true;transitioning=false;
}
function moveBy(dx,dz){playerTarget.x=THREE.MathUtils.clamp(playerTarget.x+dx,-10,10);playerTarget.z=THREE.MathUtils.clamp(playerTarget.z+dz,-10,10);updateExitHint();}
function updateFountain(dt){
 if(!fountainAnimation)return;const f=fountainAnimation;f.time+=dt;
 f.water.material.opacity=.7+Math.sin(f.time*2.4)*.08;f.water.rotation.z=Math.sin(f.time*.7)*.035;
 f.rings.forEach((ring,i)=>{const phase=(f.time*.62+i/3)%1;ring.scale.setScalar(.25+phase*3.2);ring.material.opacity=(1-phase)*.75;});
 f.jet.scale.y=.72+Math.sin(f.time*5)*.18;f.jet.position.y=.79+Math.sin(f.time*5)*.045;
 f.drops.forEach((drop,i)=>{const t=(f.time*1.25+i/f.drops.length)%1;drop.position.set(f.x+Math.cos(i*2.4)*(.1+t*.45),.55+Math.sin(t*Math.PI)*.72,f.z+Math.sin(i*2.4)*(.1+t*.45));drop.visible=t<.92;});
}
function checkDoorTriggers(){
 if(!player||transitioning)return;let closest=null,dist=Infinity;
 for(const exit of exits[currentArea]||[]){const d=Math.hypot(player.position.x-exit.x,player.position.z-exit.z);if(d<dist){dist=d;closest=exit;}}
 if(dist>1.15)lastTriggeredExit=null;
 if(closest&&dist<.72&&lastTriggeredExit!==closest.id){lastTriggeredExit=closest.id;void travel(closest.id);}
}
function setPlayerSitting(sitting){if(!playerRig||!player)return;player.userData.sitting=sitting;player.userData.sitPose||=[];if(!sitting){for(const item of player.userData.sitPose)item.bone.rotation.copy(item.rotation);player.userData.sitPose=[];return;}const names={leftupleg:-1.05,rightupleg:-1.05,leftleg:1.25,rightleg:1.25,spine:.12};playerRig.traverse(b=>{if(!b.isBone)return;const key=boneKey(b.name);for(const [part,angle] of Object.entries(names))if(key.endsWith(part)){player.userData.sitPose.push({bone:b,rotation:b.rotation.clone()});b.rotation.x+=angle;}});}
function onPointer(event){if(transitioning||worldMap.hidden===false)return;const rect=canvas.getBoundingClientRect();pointer.x=((event.clientX-rect.left)/rect.width)*2-1;pointer.y=-((event.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const benchHit=raycaster.intersectObjects(benchHitMeshes,false)[0];if(benchHit?.object?.userData?.bench&&player){const spot=benchHit.object.userData.bench.getWorldPosition(new THREE.Vector3());setPlayerSitting(true);playerTarget.set(spot.x,playerFloorY,spot.z);player.position.copy(playerTarget);return;}const ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();if(raycaster.ray.intersectPlane(ground,hit)){setPlayerSitting(false);playerTarget.set(THREE.MathUtils.clamp(hit.x,-10,10),playerFloorY,THREE.MathUtils.clamp(hit.z,-10,10));updateExitHint();}}
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05),now=performance.now();if(!transitioning&&worldMap.hidden){let dx=0,dz=0;if(keys.has("w")||keys.has("arrowup"))dz-=1;if(keys.has("s")||keys.has("arrowdown"))dz+=1;if(keys.has("a")||keys.has("arrowleft"))dx-=1;if(keys.has("d")||keys.has("arrowright"))dx+=1;if(dx||dz){if(player?.userData.sitting)setPlayerSitting(false);const length=Math.hypot(dx,dz);playerTarget.x=THREE.MathUtils.clamp(playerTarget.x+dx/length*dt*4.2,-10,10);playerTarget.z=THREE.MathUtils.clamp(playerTarget.z+dz/length*dt*4.2,-10,10);updateExitHint();}if(player){const delta=playerTarget.clone().sub(player.position);if(delta.length()>.035){const step=Math.min(delta.length(),dt*4.2);player.position.add(delta.normalize().multiplyScalar(step));player.rotation.y=Math.atan2(dx||playerTarget.x-player.position.x,dz||playerTarget.z-player.position.z);}}}if(playerMixer)playerMixer.update(dt);updateAvatarEmotes(performance.now());updateFountain(dt);updatePlazaLife(dt,now);checkDoorTriggers();if(playerShadow&&player){playerShadow.position.x=player.position.x;playerShadow.position.z=player.position.z;playerShadow.position.y=.01;}
 if(player&&socket.connected&&Date.now()-lastMoveSent>100&&(Math.abs(player.position.x-lastSentX)>.08||Math.abs(player.position.z-lastSentZ)>.08)){
  lastMoveSent=Date.now();lastSentX=player.position.x;lastSentZ=player.position.z;
  socket.emit("world-move",{area:currentArea,x:player.position.x,z:player.position.z});
 }
 for(const remote of remotePlayers.values())if(remote.root){const delta=remote.target.clone().sub(remote.root.position);if(delta.length()>.015){const step=Math.min(delta.length(),dt*7);remote.root.position.add(delta.normalize().multiplyScalar(step));}}
 document.getElementById("nearbyCount").textContent=String(remotePlayers.size+1);
 renderer.render(scene,camera);}
document.addEventListener("keydown",event=>{const key=event.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(key)){keys.add(key);event.preventDefault();}if(key==="e"&&nearExit)travel(nearExit.id);if(key==="escape"){worldMap.hidden=true;emotePanel.hidden=true;emoteToggle.setAttribute("aria-expanded","false");}});
document.addEventListener("keyup",event=>keys.delete(event.key.toLowerCase()));
window.addEventListener("blur",()=>keys.clear());
canvas.addEventListener("pointerdown",onPointer);
document.querySelectorAll("[data-destination]").forEach(button=>button.addEventListener("click",()=>travel(button.dataset.destination)));
document.getElementById("mapToggle").onclick=()=>worldMap.hidden=!worldMap.hidden;
const emoteToggle=document.getElementById("emoteToggle"),emotePanel=document.getElementById("emotePanel");
emoteToggle.addEventListener("click",()=>{emotePanel.hidden=!emotePanel.hidden;emoteToggle.setAttribute("aria-expanded",String(!emotePanel.hidden));});
document.querySelectorAll("[data-emote]").forEach(button=>button.addEventListener("click",()=>{const emote=button.dataset.emote;if(!player)return;playAvatarEmote(socket.id,player,playerRig,emote);if(socket.connected)socket.emit("world-emote",{emote});emotePanel.hidden=true;emoteToggle.setAttribute("aria-expanded","false");}));
document.getElementById("closeMap").onclick=()=>worldMap.hidden=true;
document.getElementById("homeButton").onclick=()=>travel("plaza");
document.querySelectorAll("[data-move]").forEach(button=>{const map={up:"w",down:"s",left:"a",right:"d"};button.addEventListener("pointerdown",event=>{event.preventDefault();keys.add(map[button.dataset.move]);});for(const name of ["pointerup","pointercancel","pointerleave"])button.addEventListener(name,()=>keys.delete(map[button.dataset.move]));});
window.addEventListener("resize",resize);
async function start(){
 resize();areaGroup=makeArea("plaza");scene.add(areaGroup);void spawnPlazaNpcs(areaGroup);
 try{await addAvatar();document.getElementById("playerName").textContent="Seu macaco";}catch(error){console.warn("Junto World: avatar 3D indisponível.",error);document.getElementById("playerName").textContent="Explorador";}
 playerTarget.set(0,playerFloorY,3);if(player)player.position.copy(playerTarget);
 loading.hidden=true;updateExitHint();if(socket.connected)enterWorldSocket();loop();
}
start();
