"use strict";
const fs=require("node:fs"),crypto=require("node:crypto");
const html=fs.readFileSync("public/index.html","utf8");
function digest(value){return "'sha256-"+crypto.createHash("sha256").update(value,"utf8").digest("base64")+"'";}
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
 if(/\bsrc\s*=/.test(match[1]))continue;
 console.log("INLINE "+digest(match[2]));
}
for(const match of html.matchAll(/\son[a-z]+\s*=\s*(["'])([\s\S]*?)\1/gi))console.log("HANDLER "+digest(match[2]));
