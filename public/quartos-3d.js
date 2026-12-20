import * as THREE from "https://esm.sh/three@0.170.0";
import {GLTFLoader} from "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";
import {createWardrobeFittedAvatar} from "/wardrobe.js?v=macaco-material-tune-20261211";

const canvas=document.getElementById("quarto3d");
if(!canvas)throw new Error("Camada 3D dos quartos não encontrada.");
let renderer,scene,camera,lastSize={width:0,height:0};
const avatars=new Map();
const furnitureRecords=new Map(),modelCache=new Map(),modelLoads=new Map();
let previewRecord=null,latestPayload=null,shadowDirty=false,moveRing=null,moveRingStarted=0;
const ASSET_ROOT="https://raw.githubusercontent.com/Vuena/free-apartment-props-cc0/41b06c6223d847d9de6519dd25a493d40e65992d/GLB/";
const CITY_ASSET_ROOT="https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/d9de7e25d476d8b8572971840b129c28a68e9cf7/models/";
const FURNITURE_ASSETS={
 coffeeTable:{file:"Living/ap_coffee_table.glb",height:0.62,surfaceHeight:0.43},
 diningChair:{file:"Kitchen/ap_dining_chair.glb",height:1.02,seatHeight:0.73},
 floorLamp:{file:"Living/ap_floor_lamp.glb",height:1.72},
 cactus:{file:"Living/ap_plant_cactus.glb",height:1.05},
 plant:{file:"Living/ap_plant_small.glb",height:1.28},
 sideTable:{file:"Living/ap_side_table.glb",height:0.68,surfaceHeight:0.48},
 tableLamp:{file:"Living/ap_table_lamp.glb",height:0.78},
 books:{file:"Clutter/ap_book_stack.glb",height:0.2},
 vase:{file:"Clutter/ap_vase.glb",height:0.7},
 basket:{file:"Clutter/ap_basket.glb",height:0.48},
 pillow:{file:"Clutter/ap_pillow_square.glb",height:0.28},
 nightstand:{file:"Bedroom/ap_nightstand.glb",height:0.72,surfaceHeight:0.55},
 kettle:{file:"Kitchen/ap_kettle.glb",height:0.38},
 mug:{file:"Clutter/ap_mug.glb",height:0.22},
 bench:{file:"mobiliario/banco_praca.glb",height:0.72,seatHeight:0.48,city:true},
 planter:{file:"mobiliario/vaso_planta.glb",height:0.9,city:true},
 sofa:{file:"mobiliario/banco_praca.glb",height:0.78,seatHeight:0.36,city:true},
 chair:{file:"Kitchen/ap_dining_chair.glb",height:1.02,seatHeight:0.73},
 table:{file:"Living/ap_coffee_table.glb",height:0.62,surfaceHeight:0.43},
 bed:{file:"Living/ap_coffee_table.glb",height:0.52},
 shelf:{file:"Bedroom/ap_nightstand.glb",height:1.05,surfaceHeight:0.82},
 lamp:{file:"Living/ap_floor_lamp.glb",height:1.72},
 tv:{file:"Bedroom/ap_nightstand.glb",height:0.72,surfaceHeight:0.55},
 speaker:{file:"Clutter/ap_mug.glb",height:0.35},
 arcade:{file:"Bedroom/ap_nightstand.glb",height:1.15},
 banana:{file:"Living/ap_plant_small.glb",height:1.28}
};
const SEAT_TYPES=["diningChair","bench","sofa","chair"];
let seatCalibrationOverrides={};
const clampSeatValue=(value,fallback,min,max)=>{
 const number=Number(value);return Number.isFinite(number)?Math.max(min,Math.min(max,number)):fallback;
};
function getSeatCalibration(type){
 const spec=FURNITURE_ASSETS[type];if(!spec?.seatHeight)return null;
 const saved=seatCalibrationOverrides[type]||{};
 return {
  seatHeight:clampSeatValue(saved.seatHeight,spec.seatHeight,.1,.9),
  offsetX:clampSeatValue(saved.offsetX,0,-.5,.5),
  offsetZ:clampSeatValue(saved.offsetZ,0,-.5,.5),
  bodyTilt:clampSeatValue(saved.bodyTilt,-7,-30,30),
  yawOffset:clampSeatValue(saved.yawOffset,0,-180,180)
 };
}
function setSeatCalibrations(values={}){
 const source=values&&typeof values==="object"?values:{},clean={};
 for(const type of SEAT_TYPES){
  const saved=source[type];if(!saved||typeof saved!=="object")continue;
  const base=FURNITURE_ASSETS[type]?.seatHeight||.36;
  clean[type]={
   seatHeight:clampSeatValue(saved.seatHeight,base,.1,.9),
   offsetX:clampSeatValue(saved.offsetX,0,-.5,.5),
   offsetZ:clampSeatValue(saved.offsetZ,0,-.5,.5),
   bodyTilt:clampSeatValue(saved.bodyTilt,-7,-30,30),
   yawOffset:clampSeatValue(saved.yawOffset,0,-180,180)
  };
 }
 seatCalibrationOverrides=clean;
 if(latestPayload)update(latestPayload);
}
let animationFrame=0,lastFrame=0;
const DANCES=new Set(["idle","shake","macarena","party","capoeira","groove"]);
function boneName(value){return String(value||"").toLowerCase().replace(/mixamorig\d*[:_]?/g,"").replace(/[^a-z0-9]/g,"");}
const animationFiles={
 shake:"/dance/macacochaqualha.glb",
 macarena:"/dance/macacomacarena.glb",
 party:"/dance/macacodanca.glb",
 capoeira:"/dance/macacocapoera.glb",
 groove:"/dance/macacodancagay.glb"
};
const gltfLoader=new GLTFLoader(),clipPromises=new Map(),animationClips=new Map();
const boneKey=name=>String(name).split("/").pop().replace(/^.*[|:]/,"").replace(/^mixamorig\d*/i,"").toLowerCase().replace(/[^a-z0-9]/g,"");
function loadClip(style){
 if(!animationFiles[style])return Promise.resolve(null);
 if(!clipPromises.has(style)){
  clipPromises.set(style,gltfLoader.loadAsync(animationFiles[style]).then(gltf=>{
   const clip=gltf.animations?.find(c=>c.tracks?.length)||null;
   if(clip)animationClips.set(style,{clip,scene:gltf.scene});
   return clip;
  }).catch(error=>{console.warn("Quartos: animação indisponível",style,error);return null;}));
 }
 return clipPromises.get(style);
}
function buildAnimationAction(record,style){
 const data=animationClips.get(style);if(!record.rig||!data)return null;
 const sourceBones=new Map(),targetBones=new Map();
 data.scene.updateMatrixWorld(true);record.rig.updateMatrixWorld(true);
 data.scene.traverse(obj=>{if(obj.name)sourceBones.set(boneKey(obj.name),obj);});
 record.rig.traverse(obj=>{if(obj.isBone)targetBones.set(boneKey(obj.name),obj);});
 const tracks=[],invSourceRest=new THREE.Quaternion(),sample=new THREE.Quaternion(),corrected=new THREE.Quaternion(),reference=new THREE.Quaternion();
 for(const track of data.clip.tracks){
  const dot=track.name.lastIndexOf(".");if(dot<0||track.name.slice(dot+1)!=="quaternion")continue;
  const key=boneKey(track.name.slice(0,dot)),source=sourceBones.get(key),target=targetBones.get(key);
  if(!source||!target)continue;
  const rest=record.restQuaternion?.get(target.uuid)||target.quaternion.clone();
  const baseline=source.quaternion.clone();invSourceRest.copy(baseline).invert();
  const values=new Float32Array(track.values.length);
  for(let i=0;i<track.values.length;i+=4){
   sample.fromArray(track.values,i);corrected.copy(invSourceRest).multiply(sample).premultiply(rest).normalize();
   if(i>0){reference.fromArray(values,i-4);if(reference.dot(corrected)<0)corrected.set(-corrected.x,-corrected.y,-corrected.z,-corrected.w);}
   corrected.toArray(values,i);
  }
  tracks.push(new THREE.QuaternionKeyframeTrack(target.name+".quaternion",track.times.slice(),values));
 }
 if(tracks.length<5)return null;
 record.mixer ||=new THREE.AnimationMixer(record.rig);
 const clip=new THREE.AnimationClip("quarto-"+style,data.clip.duration,tracks);
 const action=record.mixer.clipAction(clip);action.setLoop(THREE.LoopRepeat,Infinity);return action;
}
function switchDance(record,style){
 if(record.currentDance===style)return;
 record.action?.fadeOut(.24);record.action=null;record.currentDance=style;
 if(style==="idle"||!animationClips.has(style))return;
 const action=buildAnimationAction(record,style);
 if(action){action.reset().fadeIn(.24).play();record.action=action;}
}
function furnitureAssetUrl(type){
 const spec=FURNITURE_ASSETS[type];return spec?(spec.city?CITY_ASSET_ROOT:ASSET_ROOT)+spec.file:null;
}
function loadFurnitureModel(type){
 const url=furnitureAssetUrl(type);if(!url)return Promise.resolve(null);
 if(modelCache.has(url))return Promise.resolve(modelCache.get(url));
 if(!modelLoads.has(url)){
  modelLoads.set(url,gltfLoader.loadAsync(url).then(gltf=>{
   const root=gltf.scene;
   root.traverse(obj=>{
    if(!obj.isMesh)return;
    obj.castShadow=false;obj.receiveShadow=false;
    if(obj.material){obj.material.side=THREE.FrontSide;if("roughness" in obj.material)obj.material.roughness=Math.max(.72,obj.material.roughness||0);}
   });
   modelCache.set(url,root);return root;
  }).catch(error=>{console.warn("Quartos: móvel 3D indisponível",type,error);return null;}));
 }
 return modelLoads.get(url);
}
function furnitureGround(item,payload){
 const type=window.RoomRules?.itemType(item.type);if(!type)return {x:0,z:0};
 const w=item.rotation%2?type.h:type.w,h=item.rotation%2?type.w:type.h;
 const sx=payload.width/2+((item.x+w/2)-(item.y+h/2))*32*payload.scale;
 const sy=payload.height/2-120*payload.scale+((item.x+w/2)+(item.y+h/2))*16*payload.scale;
 return screenToGround(sx,sy,payload.width,payload.height,payload.scale);
}
function buildFurnitureObject(item,payload,source,ghost=false){
 const spec=FURNITURE_ASSETS[item.type],type=window.RoomRules?.itemType(item.type);if(!spec||!type)return null;
 const root=new THREE.Group(),model=source.clone(true);
 const box=new THREE.Box3().setFromObject(model),size=new THREE.Vector3(),center=new THREE.Vector3();
 box.getSize(size);box.getCenter(center);
 if(size.lengthSq()===0)return null;
 model.position.set(-center.x,-box.min.y,-center.z);
 const w=item.rotation%2?type.h:type.w,h=item.rotation%2?type.w:type.h;
 const targetWidth=Math.max(.28,w*.92),targetDepth=Math.max(.28,h*.92),targetHeight=spec.height;
 const fit=Math.min(targetWidth/Math.max(size.x,.01),targetDepth/Math.max(size.z,.01),targetHeight/Math.max(size.y,.01));
 model.scale.setScalar(fit);
 if(ghost)model.traverse(obj=>{
  if(!obj.isMesh||!obj.material)return;
  obj.material=obj.material.clone();
  obj.material.userData={...obj.material.userData,jfDisposeOnFurnitureClear:true};
  obj.userData={...obj.userData,jfDisposeMaterial:true};
  obj.material.transparent=true;obj.material.opacity=.48;obj.material.depthWrite=false;
});
 root.add(model);
 const ground=furnitureGround(item,payload);
 const support=item.parentId?(payload.furniture||[]).find(entry=>entry.id===item.parentId):null;
 const supportHeight=support?(FURNITURE_ASSETS[support.type]?.surfaceHeight||0):0;
 root.position.set(ground.x,supportHeight,ground.z);
 root.rotation.y=window.RoomRules.rotationRadians(item.rotation);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(Math.max(.25,Math.max(w,h)*.38),12),new THREE.MeshBasicMaterial({color:0x09091d,transparent:true,opacity:ghost?.08:.17,depthWrite:false}));
 shadow.userData={jfDisposeGeometry:true,jfDisposeMaterial:true};
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.004;root.add(shadow);
 const realShadow=new THREE.Mesh(new THREE.PlaneGeometry(Math.max(.5,w*1.25),Math.max(.5,h*1.25)),new THREE.ShadowMaterial({color:0x171322,opacity:ghost?.08:.2}));
 realShadow.userData={jfDisposeGeometry:true,jfDisposeMaterial:true};realShadow.rotation.x=-Math.PI/2;realShadow.position.y=.006;realShadow.receiveShadow=true;root.add(realShadow);
 root.traverse(obj=>{if(obj.isMesh){obj.frustumCulled=true;obj.castShadow=!ghost&&obj!==shadow&&obj!==realShadow;obj.receiveShadow=obj===realShadow;}});
 return root;
}
function clearFurnitureRecord(record){
  const object=record?.object;
  if(!object)return;
  scene.remove(object);
  // Geometry/materials from the shared model cache must stay alive. Only
  // resources explicitly cloned/created for this furniture instance belong
  // to this record and can be disposed when the object is replaced/removed.
  object.traverse(node=>{
    if(node.userData?.jfDisposeGeometry)node.geometry?.dispose?.();
    if(node.userData?.jfDisposeMaterial){
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for(const material of materials)material?.dispose?.();
    }
  });
}
function syncFurniture(items,payload){
 latestPayload=payload;
 const visible=new Set((items||[]).filter(i=>i.type!=="rug").map(i=>i.id));
 for(const [id,record] of furnitureRecords)if(!visible.has(id)){clearFurnitureRecord(record);furnitureRecords.delete(id);shadowDirty=true;}
 for(const item of items||[]){
  if(item.type==="rug")continue;
  const signature=[item.type,item.x,item.y,item.rotation,item.parentId||""].join(":");
  let record=furnitureRecords.get(item.id);
  if(record?.signature===signature){
   if(record.object){const ground=furnitureGround(item,payload);if(Math.abs(record.object.position.x-ground.x)>.001||Math.abs(record.object.position.z-ground.z)>.001||Math.abs(record.object.rotation.y-window.RoomRules.rotationRadians(item.rotation))>.001)shadowDirty=true;record.object.position.x=ground.x;record.object.position.z=ground.z;record.object.rotation.y=window.RoomRules.rotationRadians(item.rotation);}
   continue;
  }
  if(record)clearFurnitureRecord(record);
  shadowDirty=true;
  record={signature,object:null};furnitureRecords.set(item.id,record);
  void loadFurnitureModel(item.type).then(model=>{
   if(!model||furnitureRecords.get(item.id)!==record)return;
   const object=buildFurnitureObject(item,payload,model,false);if(!object)return;
   record.object=object;scene.add(object);shadowDirty=true;if(latestPayload)syncFurniture(latestPayload.furniture||[],latestPayload);render();
  });
 }
 const preview=payload.preview,previewSignature=preview&&preview.type!=="rug"?[preview.type,preview.parentId||""].join(":"):null;
 if(previewRecord?.signature!==previewSignature){clearFurnitureRecord(previewRecord);previewRecord=null;}
 if(preview&&!previewRecord&&preview.type!=="rug"){
  const record={signature:previewSignature,object:null};previewRecord=record;
  void loadFurnitureModel(preview.type).then(model=>{
   if(!model||previewRecord!==record)return;
   // The model may finish loading after the cursor has moved. Use the latest
   // preview payload so the ghost never appears at an obsolete position.
   const latest=latestPayload?.preview;
   if(!latest||latest.type==="rug"||[latest.type,latest.parentId||""].join(":")!==record.signature)return;
   record.object=buildFurnitureObject(latest,latestPayload,model,true);
   if(record.object){scene.add(record.object);render();}
  });
 }else if(previewRecord?.object&&preview){
  const ground=furnitureGround(preview,payload);
  const support=preview.parentId?(payload.furniture||[]).find(entry=>entry.id===preview.parentId):null;
  previewRecord.object.position.set(ground.x,support?(FURNITURE_ASSETS[support.type]?.surfaceHeight||0):0,ground.z);
  previewRecord.object.rotation.y=window.RoomRules.rotationRadians(preview.rotation);
 }
 if(shadowDirty&&renderer?.shadowMap){renderer.shadowMap.needsUpdate=true;shadowDirty=false;}
}
function showMoveTarget(x,z){
 if(!scene||!Number.isFinite(x)||!Number.isFinite(z))return;
 if(moveRing){scene.remove(moveRing);moveRing.geometry.dispose();moveRing.material.dispose();}
 const material=new THREE.MeshBasicMaterial({color:0x75e7e0,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide});
 moveRing=new THREE.Mesh(new THREE.RingGeometry(.11,.19,28),material);
 moveRing.rotation.x=-Math.PI/2;moveRing.position.set(x,.018,z);moveRing.scale.setScalar(.8);moveRingStarted=performance.now();scene.add(moveRing);scheduleAnimation();
}
function animate(now){
 animationFrame=0;
 const dt=Math.min(.065,Math.max(0,(now-(lastFrame||now))/1000));lastFrame=now;
 let keepAnimating=false;
 if(moveRing){const age=(now-moveRingStarted)/620;if(age>=1){scene.remove(moveRing);moveRing.geometry.dispose();moveRing.material.dispose();moveRing=null;}else{const eased=1-Math.pow(1-age,2);moveRing.scale.setScalar(.8+eased*1.8);moveRing.material.opacity=.82*(1-age);keepAnimating=true;}}
 for(const record of avatars.values()){
  if(!record.root||!record.target||!record.rig)continue;
  const logical=record.logical||(record.logical={x:record.root.position.x,z:record.root.position.z});
  const target=record.target,dx=target.x-logical.x,dz=target.z-logical.z,distance=Math.hypot(dx,dz);
  const walking=distance>.035;
  const sitting=!walking&&record.pose==="sitting"&&record.poseTarget,lying=!walking&&record.pose==="lying";
  const style=walking||sitting||lying?"idle":(DANCES.has(record.dance)?record.dance:"idle");
  if(walking){
   const step=Math.min(distance,1.35*dt);
   logical.x+=dx/distance*step;logical.z+=dz/distance*step;
   const heading=Math.atan2(dx,dz);
   const diff=Math.atan2(Math.sin(heading-record.root.rotation.y),Math.cos(heading-record.root.rotation.y));
   record.root.rotation.y+=Math.max(-dt*4,Math.min(dt*4,diff));
   record.walkTime=(record.walkTime||0)+dt*7.8;keepAnimating=true;
  }else{logical.x=target.x;logical.z=target.z;}
  switchDance(record,style);record.mixer?.update(dt);
  const phase=now/1000*({shake:12,macarena:4.8,party:7.2,capoeira:5.6,groove:5.1}[style]||2);
  const pulse=Math.sin(phase),stride=Math.sin(record.walkTime||0);
  const bob=walking?Math.abs(stride)*.045:sitting?.012*Math.sin(now/1000*2):lying?0:style==="idle"?.008*Math.sin(now/1000*2):Math.abs(pulse)*.035;
  if(sitting){
   const seatOffset=new THREE.Vector3(record.poseOffsetX||0,0,record.poseOffsetZ||0).applyAxisAngle(new THREE.Vector3(0,1,0),Number.isFinite(record.poseFurnitureYaw)?record.poseFurnitureYaw:record.root.rotation.y);
   const hipOffset=(record.hipOffset||new THREE.Vector3()).clone().applyAxisAngle(new THREE.Vector3(0,1,0),record.root.rotation.y);
   record.root.position.set(logical.x+seatOffset.x-hipOffset.x,(record.poseHeight||0.36)-hipOffset.y+bob,logical.z+seatOffset.z-hipOffset.z);
  }else record.root.position.set(logical.x,bob,logical.z);
  if(sitting&&Number.isFinite(record.poseYaw)){
   const diff=Math.atan2(Math.sin(record.poseYaw-record.root.rotation.y),Math.cos(record.poseYaw-record.root.rotation.y));
   record.root.rotation.y+=Math.max(-dt*4,Math.min(dt*4,diff));
  }else if(!walking&&!lying&&!sitting){
   const targetYaw=record.baseYaw||0;
   record.root.rotation.y+=Math.atan2(Math.sin(targetYaw-record.root.rotation.y),Math.cos(targetYaw-record.root.rotation.y))*Math.min(1,dt*1.6);
  }
  record.root.rotation.z=lying?1.25:0;
  record.root.rotation.x=sitting?(Number.isFinite(record.poseTilt)?record.poseTilt:-.12):!walking&&style==="capoeira"?.14*pulse:!walking&&style==="groove"?.12*pulse:!walking&&style==="shake"?.07*pulse:0;
  if(!record.action)for(const bone of record.animationBones){
   const base=record.rest.get(bone.uuid);if(!base)continue;
   const n=boneName(bone.name),left=/left|^l(?:arm|hand|thigh|calf|leg)/.test(n),side=left?1:-1;
   const upperLeg=/(upleg|upperleg|thigh)/.test(n),lowerLeg=/(calf|shin|lowerleg|leg$)/.test(n)&&!upperLeg;
   const forearm=/(forearm|lowerarm)/.test(n),upperArm=/(upperarm|arm$|shoulder)/.test(n)&&!forearm,torso=/spine/.test(n);
   let x=base.x,y=base.y,z=base.z;
   if(sitting){if(upperLeg)x-=.88;if(lowerLeg)x+=1.02;if(upperArm)x-=.12;}
   else if(lying){if(upperLeg)x-=.10;if(lowerLeg)x+=.12;}
   else if(walking){if(upperLeg)x+=side*.36*stride;if(lowerLeg)x+=.15*Math.max(0,-side*stride);if(upperArm)x-=side*.26*stride;if(forearm)x-=side*.10*stride;if(torso)z+=.022*stride;}
   else if(style==="shake"){if(upperArm){x+=side*.26*Math.sin(phase);z+=side*.22*Math.cos(phase);}if(forearm)x+=side*.22*Math.sin(phase+1);if(upperLeg)x+=side*.08*Math.sin(phase);if(torso){y+=.09*Math.sin(phase);z+=.055*Math.cos(phase);}}
   else if(style==="macarena"){const beat=Math.floor(phase/Math.PI*2)%8,reach=beat<2?1:beat<4?.55:beat<6?-.35:-.1;if(upperArm){x+=reach*.65;z+=side*(beat>=2&&beat<4?.8:beat>=4&&beat<6?.35:.08);}if(forearm)x+=(beat>=4&&beat<6?-.65:beat>=6?.65:.12);if(upperLeg)x+=side*.075*Math.sin(phase/2);if(torso)y+=.15*Math.sin(phase/2);}
   else if(style==="party"){if(upperArm){x+=side*.55*Math.sin(phase);z+=side*(.4+.25*Math.cos(phase));}if(forearm)x+=.30+.22*Math.sin(phase+side);if(upperLeg)x+=side*.17*Math.sin(phase);if(torso){y+=.12*Math.sin(phase);z+=.05*Math.cos(phase);}}
   else if(style==="capoeira"){if(upperLeg)x+=side*.24*Math.sin(phase);if(lowerLeg)x+=.12*Math.max(0,side*Math.sin(phase));if(upperArm){x+=-side*.28*Math.sin(phase);z+=side*.28;}if(forearm)x-=.32;if(torso){y+=.14*Math.sin(phase);z+=.11*Math.sin(phase);}}
   else if(style==="groove"){if(upperArm){x+=.25*Math.sin(phase+side);z+=side*(.28+.2*Math.sin(phase));}if(forearm)x+=side*.18*Math.cos(phase);if(upperLeg)x+=side*.13*Math.cos(phase);if(torso){y+=.18*Math.sin(phase);z+=.08*Math.sin(phase/2);}}
   bone.rotation.set(x,y,z);
  }
  record.walking=walking;record.lastPose=walking?"walking":record.pose;
  if(walking||sitting||lying||style!=="idle")keepAnimating=true;
 }
 render();if(keepAnimating)animationFrame=requestAnimationFrame(animate);else lastFrame=0;
}
function scheduleAnimation(){if(!animationFrame)animationFrame=requestAnimationFrame(animate);}
function init(){
 if(renderer)return;
 scene=new THREE.Scene();
 camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,1000);
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:"low-power"});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.matchMedia("(max-width:760px)").matches?1:1.25));
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
 scene.add(new THREE.HemisphereLight(0xffffff,0x51406b,2.0));
 const key=new THREE.DirectionalLight(0xffffff,2.0);key.position.set(-120,220,300);key.castShadow=true;key.shadow.mapSize.set(512,512);key.shadow.camera.near=1;key.shadow.camera.far=650;key.shadow.camera.left=-35;key.shadow.camera.right=35;key.shadow.camera.top=35;key.shadow.camera.bottom=-35;key.shadow.bias=-.00025;key.shadow.normalBias=.025;scene.add(key);
 const fill=new THREE.DirectionalLight(0x9deaff,.7);fill.position.set(160,-80,180);scene.add(fill);
}
function resize(width,height,scale=1){
 if(lastSize.width===width&&lastSize.height===height&&lastSize.scale===scale)return;
 lastSize={width,height,scale};renderer.setSize(width,height,false);
 const worldPerPixel=.022097/scale;
 camera.left=-width*worldPerPixel/2;camera.right=width*worldPerPixel/2;
 camera.top=height*worldPerPixel/2;camera.bottom=-height*worldPerPixel/2;
 camera.position.set(12.75,7.35,12.75);camera.lookAt(3.75,0,3.75);camera.updateProjectionMatrix();
}
function screenToGround(x,y,width,height,scale){
 const originY=height/2-120*scale;
 const dx=(x-width/2)/(32*scale),dy=(y-originY)/(16*scale);
 return {x:(dx+dy)/2,z:(dy-dx)/2};
}
function render(){if(renderer)renderer.render(scene,camera);}
function signature(wardrobe){return JSON.stringify(wardrobe||{});}
function removeAvatar(id,record){
 if(record.root)scene.remove(record.root);
 record.mixer?.stopAllAction();record.mixer?.uncacheRoot(record.rig);
 record.dispose?.();
 avatars.delete(id);
}
async function createAvatar(person,scale,record){
 try{
  const avatar=await createWardrobeFittedAvatar(person.wardrobe||{},{local:!!person.local});
  if(avatars.get(person.id)!==record){avatar.dispose();return;}
  avatar.group.scale.setScalar(1.5/1.8);
  avatar.group.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;}});
  record.root=avatar.group;record.dispose=avatar.dispose;record.rig=avatar.rig;
  record.rest=new Map();record.restQuaternion=new Map();record.animationBones=[];
  record.rig?.updateMatrixWorld(true);
  record.rig?.traverse?.(bone=>{
   if(!bone.isBone)return;
   record.animationBones.push(bone);
   record.rest.set(bone.uuid,{x:bone.rotation.x,y:bone.rotation.y,z:bone.rotation.z});
   record.restQuaternion.set(bone.uuid,bone.quaternion.clone());
  });
  // The avatar group is centered on the normalized monkey mesh, not at its feet.
  // Align the rig's hips (rather than the mesh origin) with the furniture seat.
  record.root.updateWorldMatrix(true,true);
  const hips=record.animationBones.find(bone=>boneName(bone.name)==="hips"||boneName(bone.name).endsWith("hips"));
  record.hipOffset=hips?record.root.worldToLocal(hips.getWorldPosition(new THREE.Vector3())):new THREE.Vector3();
  if(record.target){record.logical={x:record.target.x,z:record.target.z};record.root.position.copy(record.target);}
  scene.add(record.root);scheduleAnimation();
 }catch(error){console.warn("Quartos: não foi possível montar o traje 3D de "+(person.name||"visitante"),error);}
}
function update(payload){
 if(!payload||!Number.isFinite(payload.width)||!Number.isFinite(payload.height))return;
 init();resize(payload.width,payload.height,payload.scale||1);
 syncFurniture(payload.furniture||[],payload);
 const visible=new Set((payload.avatars||[]).map(p=>p.id));
 for(const [id,record] of avatars)if(!visible.has(id))removeAvatar(id,record);
 for(const p of payload.avatars||[]){
  const key=signature(p.wardrobe),old=avatars.get(p.id);
  let record=old;
  if(!record||record.signature!==key){
   if(record)removeAvatar(p.id,record);
   record={signature:key,root:null,rig:null,dispose:null,target:null,pose:"standing",dance:p.dance||"idle",walking:false,rest:new Map(),animationBones:[],walkTime:0,baseYaw:0,scale:payload.scale||1};avatars.set(p.id,record);
   void createAvatar(p,payload.scale||1,record);
  }
  const sittingTarget=p.pose==="sitting"&&p.poseTarget&&FURNITURE_ASSETS[p.poseTarget.type]?p.poseTarget:null;
  const calibration=sittingTarget?getSeatCalibration(sittingTarget.type):null;
  const ground=sittingTarget?furnitureGround(sittingTarget,payload):screenToGround(p.x,p.y,payload.width,payload.height,payload.scale||1);
  const prevTarget=record.target;
  if(p.local&&prevTarget&&Math.hypot(ground.x-prevTarget.x,ground.z-prevTarget.z)>.08)showMoveTarget(ground.x,ground.z);
  record.target=new THREE.Vector3(ground.x,0,ground.z);
  record.pose=p.pose||"standing";record.poseTarget=Boolean(sittingTarget);
  record.poseHeight=calibration?calibration.seatHeight:0;
  record.poseOffsetX=calibration?calibration.offsetX:0;record.poseOffsetZ=calibration?calibration.offsetZ:0;
  record.poseTilt=calibration?THREE.MathUtils.degToRad(calibration.bodyTilt):-.12;
  record.poseFurnitureYaw=sittingTarget?window.RoomRules.rotationRadians(sittingTarget.rotation||0):null;
  record.poseYaw=sittingTarget?record.poseFurnitureYaw+THREE.MathUtils.degToRad(calibration?.yawOffset||0):null;
  record.dance=p.dance||"idle";record.scale=payload.scale||1;
  if(record.dance!=="idle"&&!animationClips.has(record.dance))void loadClip(record.dance).then(clip=>{
   if(clip&&avatars.get(p.id)===record&&record.dance===p.dance){record.currentDance=null;scheduleAnimation();}
  });
  if(record.root){
   record.root.scale.setScalar(1.5/1.8);
   if(!record.logical)record.logical={x:record.root.position.x,z:record.root.position.z};
  }
 }
 render();scheduleAnimation();
}
window.JFQuartos3D={update,getSeatCalibration,setSeatCalibrations,seatTypes:SEAT_TYPES};
window.dispatchEvent(new Event("jf-quartos-3d-ready"));
