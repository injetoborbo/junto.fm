import * as THREE from "https://esm.sh/three@0.170.0";
import {GLTFLoader} from "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";

/**
 * Loads a GLB through Fetch first, then parses its ArrayBuffer.
 * This avoids FileLoader/LoadingManager URL rewriting and stale immutable
 * asset URLs on the production CDN. GLB assets in this project embed textures.
 */
export async function loadGLB(url,{loader=new GLTFLoader(),signal}={}){
  const response=await fetch(url,{method:"GET",credentials:"same-origin",cache:"no-cache",signal});
  if(!response.ok)throw new Error("GLB "+url+" respondeu HTTP "+response.status);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength<20)throw new Error("GLB "+url+" retornou apenas "+bytes.byteLength+" bytes.");
  const view=new DataView(bytes);
  if(view.getUint32(0,true)!==0x46546c67){
    const preview=new TextDecoder().decode(new Uint8Array(bytes,0,Math.min(96,bytes.byteLength))).replace(/\s+/g," ").slice(0,96);
    throw new Error("Resposta de "+url+" não é um GLB (Content-Type: "+(response.headers.get("content-type")||"desconhecido")+"). Início: "+preview);
  }
  const declaredLength=view.getUint32(8,true);
  if(declaredLength!==bytes.byteLength)throw new Error("GLB "+url+" truncado: cabeçalho declara "+declaredLength+" bytes, recebido "+bytes.byteLength+".");
  const basePath=new URL(".",response.url||new URL(url,location.href).href).href;
  const gltf=await loader.parseAsync(bytes,basePath);
  const isBaseMonkey=new URL(url,location.href).pathname==="/macaco.glb";
  // macaco.glb is an organic, fully textured character, but its single PBR
  // material was exported with metallic=0.40 and roughness=0.30. Those values
  // make the fur/skin read as polished blue-silver under the site's lights.
  // Keep its embedded color map untouched and use a matte skin response only
  // for this one asset. All other GLBs retain their authored PBR materials.
  gltf.scene.traverse(node=>{
    if(!node.isMesh||!node.material)return;
    for(const material of (Array.isArray(node.material)?node.material:[node.material])){
      let changed=false;
      for(const key of ["map","emissiveMap"]){
        const texture=material[key];
        if(texture&&texture.colorSpace!==THREE.SRGBColorSpace){
          texture.colorSpace=THREE.SRGBColorSpace;
          texture.needsUpdate=true;
          changed=true;
        }
      }
      if(isBaseMonkey&&material.map){
        if(Number.isFinite(material.metalness))material.metalness=Math.min(material.metalness,.08);
        if(Number.isFinite(material.roughness))material.roughness=Math.max(material.roughness,.62);
        if(Number.isFinite(material.envMapIntensity))material.envMapIntensity=Math.min(material.envMapIntensity,.5);
        changed=true;
      }
      if(changed)material.needsUpdate=true;
    }
  });
  return gltf;
}
