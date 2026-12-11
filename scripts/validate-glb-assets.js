"use strict";
const fs=require("node:fs");
const validator=require("gltf-validator");
(async()=>{
 for(const file of ["public/macaco.glb","public/meshypint-player.glb","public/banana/barriovazil.glb","public/banana/bananalowpoly.glb"]){
  const bytes=new Uint8Array(fs.readFileSync(file));
  const report=await validator.validateBytes(bytes,{uri:file,format:"glb",maxIssues:1000});
  const issues=report.issues||{};
  console.log(JSON.stringify({file,errors:issues.numErrors,warnings:issues.numWarnings,infos:issues.numInfos,hints:issues.numHints,messages:(issues.messages||[]).slice(0,30)}));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
