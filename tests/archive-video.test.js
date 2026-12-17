"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {archiveRequest,resolveArchiveVideo}=require("../archive-video");
const mock=files=>async(url,options)=>{assert.ok(url.startsWith("https://archive.org/metadata/"));assert.equal(options.redirect,"error");return{ok:true,text:async()=>JSON.stringify({files:files.map(name=>({name}))})};};
test("Converte todos os episódios usando os nomes reais e a versão H.264",async()=>{
 const files=Array.from({length:37},(_,i)=>`Episode ${String(i+1).padStart(2,"0")} - Title.ia.mp4`);
 for(let i=1;i<=37;i++){
  const name=`Episode ${String(i).padStart(2,"0")} - Title.mp4`;
  const request=archiveRequest("https://archive.org/details/series/"+name.replace(/ /g,"+"));
  const result=await resolveArchiveVideo(request,mock(files));
  assert.equal(result.url,"https://archive.org/download/series/"+encodeURIComponent(name.replace(/\.mp4$/,".ia.mp4")));
  assert.equal(result.format,"direct");
 }
});
test("Preserva + literal, aceita download e não inventa derivado ausente",async()=>{
 const request=archiveRequest("https://archive.org/download/series/A+B.mp4");
 assert.equal((await resolveArchiveVideo(request,mock(["A+B.mp4","A B.ia.mp4"]))).url,"https://archive.org/download/series/A%20B.ia.mp4");
});
test("Não troca silenciosamente de episódio nem aceita coleção sem arquivo",async()=>{
 assert.deepEqual(archiveRequest("https://archive.org/details/series"),{item:"series",filename:""});
 await assert.rejects(resolveArchiveVideo({item:"series",filename:"missing.mp4"},mock(["other.ia.mp4"])),/MP4 compatível/);
 assert.equal(archiveRequest("https://other.example/video.mp4"),null);
});

test("Prefere MP4 derivado equilibrado e deixa original como opção explícita",async()=>{
 const request=archiveRequest("https://archive.org/details/series/Episode.mp4");
 const original="https://archive.org/download/series/Episode.mp4";
 const derivative="https://archive.org/download/series/Episode.ia.mp4";
 assert.equal((await resolveArchiveVideo(request,mock(["Episode.mp4","Episode.ia.mp4"]))).url,derivative);
 assert.equal((await resolveArchiveVideo(request,mock(["Episode.mp4","Episode.ia.mp4"]),"original")).url,original);
 assert.equal((await resolveArchiveVideo(request,mock(["Episode.ia.mp4"]))).url,derivative);
});

test("Permite priorizar o derivado compatível quando o original trava ou não decodifica",async()=>{
 const request=archiveRequest("https://archive.org/details/series/Episode.mp4");
 const result=await resolveArchiveVideo(request,mock(["Episode.mp4","Episode.ia.mp4"]), "balanced");
 assert.equal(result.url,"https://archive.org/download/series/Episode.ia.mp4");
});

test("Escolhe derivado 720p com bitrate moderado em vez de master pesado",async()=>{
 const request=archiveRequest("https://archive.org/details/series");
 const fetcher=async()=>({ok:true,text:async()=>JSON.stringify({metadata:{runtime:"1200"},files:[
  {name:"master.mp4",format:"MPEG4",video_codec:"h264",audio_codec:"AAC",width:"1920",height:"1080",length:"1500000000"},
  {name:"episode.ia.mp4",format:"MPEG4",video_codec:"h264",audio_codec:"AAC",width:"1280",height:"720",length:"300000000"}
 ]})});
 const result=await resolveArchiveVideo(request,fetcher);
 assert.match(result.url,/episode\.ia\.mp4$/);
 assert.equal(result.quality.height,720);
 assert.equal(result.options.length,2);
});
test("Ignora arquivos com codec incompatível quando há MP4 H.264/AAC",async()=>{
 const request=archiveRequest("https://archive.org/details/series");
 const fetcher=async()=>({ok:true,text:async()=>JSON.stringify({files:[
  {name:"broken.mp4",format:"MPEG4",video_codec:"mpeg2",audio_codec:"ac3",height:"720",length:"100000000"},
  {name:"compatible.ia.mp4",format:"MPEG4",video_codec:"h264",audio_codec:"AAC",height:"720",length:"100000000"}
 ]})});
 const result=await resolveArchiveVideo(request,fetcher);
 assert.match(result.url,/compatible\.ia\.mp4$/);
});
