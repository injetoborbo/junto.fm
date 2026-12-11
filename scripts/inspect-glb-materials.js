"use strict";
const fs=require("node:fs");
const path=require("node:path");
const files=[
 "public/macaco.glb",
 "public/meshypint-player.glb",
 "public/banana/barriovazil.glb",
 "public/banana/bananalowpoly.glb"
];
function parseGlb(file){
 const buffer=fs.readFileSync(file);
 if(buffer.length<20||buffer.toString("ascii",0,4)!=="glTF")throw new Error(file+": invalid GLB header");
 const version=buffer.readUInt32LE(4),declared=buffer.readUInt32LE(8);
 if(version!==2||declared!==buffer.length)throw new Error(file+": invalid GLB version/length");
 let offset=12,json=null;
 while(offset+8<=buffer.length){
  const length=buffer.readUInt32LE(offset),type=buffer.readUInt32LE(offset+4);offset+=8;
  if(offset+length>buffer.length)throw new Error(file+": invalid chunk bounds");
  if(type===0x4e4f534a){json=JSON.parse(buffer.toString("utf8",offset,offset+length).replace(/\0+$/,""));break;}
  offset+=length;
 }
 if(!json)throw new Error(file+": JSON chunk missing");
 const materials=(json.materials||[]).map((m,i)=>({
  index:i,name:m.name||"",baseColorFactor:m.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1],
  baseColorTexture:m.pbrMetallicRoughness?.baseColorTexture||null,
  metallicFactor:m.pbrMetallicRoughness?.metallicFactor??1,
  roughnessFactor:m.pbrMetallicRoughness?.roughnessFactor??1,
  emissiveFactor:m.emissiveFactor||[0,0,0],
  normalTexture:Boolean(m.normalTexture),occlusionTexture:Boolean(m.occlusionTexture),
  alphaMode:m.alphaMode||"OPAQUE"
 }));
 const images=(json.images||[]).map((x,i)=>({index:i,name:x.name||"",mimeType:x.mimeType||"",embedded:Boolean(Number.isInteger(x.bufferView)),uri:x.uri||null}));
 const meshMaterials=(json.meshes||[]).flatMap((m,i)=>(m.primitives||[]).map(p=>({mesh:m.name||String(i),material:p.material??null,vertexColors:Boolean(p.attributes?.COLOR_0),attributes:Object.keys(p.attributes||{})})));
 return {file,bytes:buffer.length,extensionsUsed:json.extensionsUsed||[],extensionsRequired:json.extensionsRequired||[],asset:json.asset,materials,images,textures:(json.textures||[]).length,meshMaterials};
}
let failed=false;
for(const file of files){
 try{console.log(JSON.stringify(parseGlb(path.join(process.cwd(),file))));}
 catch(error){failed=true;console.error(error.stack||error.message);}
}
if(failed)process.exitCode=1;
