"use strict";
const fs=require("node:fs"),crypto=require("node:crypto");
const html=fs.readFileSync("public/index.html","utf8");
for(const match of html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script\\s*>/gi)){
 if(/\\bsrc\\s*=/.test(match[1]))continue;
 const digest=crypto.createHash("sha256").update(match[2],"utf8").digest("base64");
 console.log("'sha256-"+digest+"'");
}
