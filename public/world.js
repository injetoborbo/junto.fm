import * as THREE from "https://esm.sh/three@0.170.0";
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
renderer.shadowMap.enabled=false;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bcbd0);
scene.fog=new THREE.Fog(0x9bcbd0,24,48);
const camera=new THREE.OrthographicCamera(-12,12,8,-8,.1,100);
camera.position.set(15,19,15);camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xffffff,0x56745d,2.2));
const sun=new THREE.DirectionalLight(0xfff0d3,2.1);sun.position.set(-8,18,10);scene.add(sun);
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
function enterWorldSocket(){if(!socket.connected)return;playerTarget.set(0,0,currentArea==="plaza"?3:5);if(player)player.position.copy(playerTarget);lastSentX=Infinity;lastSentZ=Infinity;socket.emit("world-join",{area:currentArea,profile:currentWorldProfile()});}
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
  record.root=avatar.group;record.rig=avatar.rig;record.dispose=avatar.dispose;record.root.scale.setScalar(.92);
  record.root.position.copy(record.target);record.root.add(makeNameSprite(data.name));
  scene.add(record.root);
 }catch(error){console.warn("Junto World: não foi possível montar avatar remoto.",error);remotePlayers.delete(data.id);}
}
function removeRemotePlayer(id){
 const record=remotePlayers.get(id);if(!record)return;
 if(record.root)scene.remove(record.root);record.dispose?.();remotePlayers.delete(id);
}
function syncRemotePlayers(players){
 const present=new Set();
 for(const p of players||[]){if(p.id===socket.id)continue;present.add(p.id);const old=remotePlayers.get(p.id);if(old){old.target.set(p.x,0,p.z);}else void addRemotePlayer(p);}
 for(const id of remotePlayers.keys())if(!present.has(id))removeRemotePlayer(id);
}
socket.on("connect",enterWorldSocket);
socket.on("world-state",data=>{syncRemotePlayers(data.players||[]);const me=(data.players||[]).find(p=>p.id===socket.id);if(me){document.getElementById("playerName").textContent=me.name;if(!worldNameInput.value)worldNameInput.value=me.name;}document.getElementById("nearbyCount").textContent=String((data.players||[]).length);});
socket.on("world-player-joined",data=>{void addRemotePlayer(data);document.getElementById("nearbyCount").textContent=String(remotePlayers.size+1);});
socket.on("world-player-left",data=>{removeRemotePlayer(data.id);document.getElementById("nearbyCount").textContent=String(remotePlayers.size+1);});
socket.on("world-player-moved",data=>{const p=remotePlayers.get(data.id);if(p)p.target.set(data.x,0,data.z);});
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

const shared={};
function material(color,roughness=1){const key=String(color);if(!shared[key])shared[key]=new THREE.MeshStandardMaterial({color,roughness,flatShading:true});return shared[key];}
function box(group,x,y,z,w,h,d,color){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function cylinder(group,x,y,z,r1,r2,h,color,segments=8){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function cone(group,x,y,z,r,h,color,segments=7){const mesh=new THREE.Mesh(new THREE.ConeGeometry(r,h,segments),material(color));mesh.position.set(x,y+h/2,z);group.add(mesh);return mesh;}
function plane(group,w,d,color){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material(color));mesh.rotation.x=-Math.PI/2;mesh.position.y=-.035;group.add(mesh);return mesh;}
function tree(group,x,z,scale=1){cylinder(group,x,0,z,.16*scale,.21*scale,1.1*scale,0x8d5d3e,6);cone(group,x,.65*scale,z,.8*scale,1.45*scale,0x3d9468,7);cone(group,x,1.25*scale,z,.59*scale,1.15*scale,0x58ad75,7);}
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
 const spriteMaterial=new THREE.SpriteMaterial({map:texture,transparent:false,depthTest:false,depthWrite:false});spriteMaterial.userData.worldSign=true;
 const sprite=new THREE.Sprite(spriteMaterial);sprite.scale.set(width, .68, 1);sprite.position.set(x,y+.02,z+frontDirection*.12);sprite.renderOrder=10;group.add(sprite);
 return sign;
}
function establishment(group,x,z,w,d,height,color,roof,label,accent,frontDirection=1){
 building(group,x,z,w,d,height,color,roof,frontDirection);
 const entranceFront=z+frontDirection*(d/2+.13);
 makeSign(group,x,2.25,entranceFront,w*.88,label,accent,frontDirection);
 // The plaza camera looks from +Z; duplicate the sign on that visible facade
 // when the actual doorway faces the opposite direction.
 if(frontDirection<0)makeSign(group,x,2.25,z+d/2+.13,w*.88,label,accent,1);
 box(group,x,0,z+frontDirection*(d/2+.25),w*.48,.12,.52,0xe8d5b4);
}
function building(group,x,z,w,d,height,color,roof,frontDirection=-1){
 box(group,x,0,z,w,height,d,color);
 box(group,x,height,z,w+.18,.12,d+.18,0x765b4d);
 gableRoof(group,x,height+.1,z,w+.34,d+.34,Math.min(1.35,w*.22),roof);
 const front=z+frontDirection*(d/2+.055),doorW=Math.min(.82,w*.2);
 box(group,x,0,front,doorW,1.48,.1,0x79513e);
 box(group,x,1.5,front-.01,doorW+.12,.12,.13,0xf0d8a6);
 for(const side of [-1,1]){
  const wx=x+side*w*.27;
  box(group,wx,1.05,front,.62,.72,.09,0x654c43);
  box(group,wx,1.05,front-.055,.49,.58,.035,0x9cdae0);
  box(group,wx,1.05,front-.08,.055,.62,.035,0xe8e1c9);
  box(group,wx,1.05,front-.08,.52,.055,.035,0xe8e1c9);
 }
 box(group,x,0,z+frontDirection*(d/2+.16),w*.34,.12,.38,0xcbb99a);
}
function fountain(group,x,z){cylinder(group,x,0,z,1.65,1.8,.28,0xd7d7c6,12);cylinder(group,x,.28,z,1.25,1.35,.12,0x62b6c1,12);cylinder(group,x,.4,z,.23,.28,.8,0xe8e1c9,8);cylinder(group,x,1.1,z,.58,.58,.12,0x6cc5d0,10);}
function areaSpec(id){return ({
 plaza:{title:"Junto Plaza",description:"O ponto de encontro da cidade.",sky:0x9bcbd0,ground:0x78b985},
 cafe:{title:"Junto Café",description:"Um cantinho aconchegante pra conversar.",sky:0xb4c9c4,ground:0x8bb78b},
 arcade:{title:"Junto Arcade",description:"Jogos, desafios e recordes.",sky:0x8fa9c8,ground:0x738c9d},
 food:{title:"Junto Lanches",description:"Um ponto de encontro para comer, conversar e relaxar.",sky:0xe8c49a,ground:0xc7a879},
 beach:{title:"Junto Beach",description:"Sol, mar e encontros à beira d'água.",sky:0x8ed4df,ground:0xd7c18d},
 club:{title:"The Simios",description:"A pista de dança da comunidade.",sky:0x3e456f,ground:0x39395e}
})[id];}
let areaGroup=null,currentArea="plaza",player=null,playerRig=null,playerMixer=null,playerAction=null,playerTarget=new THREE.Vector3(0,0,3),keys=new Set(),nearExit=null,transitioning=false,lastFrame=0;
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
  box(group,0,.015,0,5,.05,24,0xd7c69c);box(group,0,.02,0,24,.05,5,0xd7c69c);fountain(group,0,0);
  establishment(group,-8,-5,4,4,3.2,0xf0c58b,0xc56d58,"Junto Café",0x6a9e9b);establishment(group,8,-5,4,4,3.2,0xb5a0d9,0x7569a9,"Junto Arcade",0x3d4f7d);
  establishment(group,-8,5,4,4,3.2,0xe6a0a0,0xc56b78,"Junto Club",0x9b3d70,-1);establishment(group,8,5,4,4,3.2,0x9bc9b3,0x548c77,"Lanches",0x56866b,-1);
  for(const [x,z] of [[-10,-10],[10,-10],[-10,10],[10,10],[-5,-10],[5,-10],[-10,0],[10,0]])tree(group,x,z,.8);
  for(const [x,z] of [[-5,-5],[5,-5],[-5,5],[5,5]])lamp(group,x,z);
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
  makeSign(group,0,3.1,-2.37,5.2,"Junto Lanches",0x9b5d42,1);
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
function disposeGroup(group){if(!group)return;group.traverse(node=>{if(node.geometry)node.geometry.dispose();if(node.material?.userData?.worldSign){node.material.map?.dispose();node.material.dispose();}});scene.remove(group);}
function resize(){const rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),aspect=w/h,view=11.5;camera.left=-view*aspect;camera.right=view*aspect;camera.top=view;camera.bottom=-view;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
function addAvatar(){
 return createWardrobeFittedAvatar(currentWorldProfile().wardrobe,{local:true}).then(avatar=>{
  player=avatar.group;playerRig=avatar.rig;player.scale.setScalar(.92);player.position.copy(playerTarget);scene.add(player);playerMixer=new THREE.AnimationMixer(avatar.rig);return avatar;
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
async function travel(id){
 if(id==="junto-club"){window.location.href="/junto-club";return;}
 if(transitioning||id===currentArea||!areaSpec(id))return;
 transitioning=true;loading.hidden=false;loading.querySelector("strong").textContent="Indo para "+areaSpec(id).title+"...";
 await new Promise(resolve=>setTimeout(resolve,220));
 if(areaGroup)disposeGroup(areaGroup);
 currentArea=id;areaGroup=makeArea(id);scene.add(areaGroup);
 playerTarget.set(0,0,id==="plaza"?3:5);if(player)player.position.copy(playerTarget);
 const spec=areaSpec(id);areaName.textContent=spec.title.toUpperCase();locationTitle.textContent=spec.title;locationDescription.textContent=spec.description;
 updateExitHint();worldMap.hidden=true;socket.emit("world-join",{area:currentArea,profile:currentWorldProfile()});
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 loading.hidden=true;transitioning=false;
}
function moveBy(dx,dz){playerTarget.x=THREE.MathUtils.clamp(playerTarget.x+dx,-10,10);playerTarget.z=THREE.MathUtils.clamp(playerTarget.z+dz,-10,10);updateExitHint();}
function onPointer(event){if(transitioning||worldMap.hidden===false)return;const rect=canvas.getBoundingClientRect();pointer.x=((event.clientX-rect.left)/rect.width)*2-1;pointer.y=-((event.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();if(raycaster.ray.intersectPlane(ground,hit)){playerTarget.set(THREE.MathUtils.clamp(hit.x,-10,10),0,THREE.MathUtils.clamp(hit.z,-10,10));updateExitHint();}}
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);if(!transitioning&&worldMap.hidden){let dx=0,dz=0;if(keys.has("w")||keys.has("arrowup"))dz-=1;if(keys.has("s")||keys.has("arrowdown"))dz+=1;if(keys.has("a")||keys.has("arrowleft"))dx-=1;if(keys.has("d")||keys.has("arrowright"))dx+=1;if(dx||dz){const length=Math.hypot(dx,dz);playerTarget.x=THREE.MathUtils.clamp(playerTarget.x+dx/length*dt*4.2,-10,10);playerTarget.z=THREE.MathUtils.clamp(playerTarget.z+dz/length*dt*4.2,-10,10);updateExitHint();}if(player){const delta=playerTarget.clone().sub(player.position);if(delta.length()>.035){const step=Math.min(delta.length(),dt*4.2);player.position.add(delta.normalize().multiplyScalar(step));player.rotation.y=Math.atan2(dx||playerTarget.x-player.position.x,dz||playerTarget.z-player.position.z);}}}if(playerMixer)playerMixer.update(dt);updateAvatarEmotes(performance.now());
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
 resize();areaGroup=makeArea("plaza");scene.add(areaGroup);
 try{await addAvatar();document.getElementById("playerName").textContent="Seu macaco";}catch(error){console.warn("Junto World: avatar 3D indisponível.",error);document.getElementById("playerName").textContent="Explorador";}
 playerTarget.set(0,0,3);if(player)player.position.copy(playerTarget);
 loading.hidden=true;updateExitHint();if(socket.connected)enterWorldSocket();loop();
}
start();
