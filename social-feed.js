"use strict";
const path=require("node:path");
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POST_LIMIT=1200,COMMENT_LIMIT=500;

module.exports=function setupSocialFeed(app,accounts){
  const pool=accounts.pool;
  const ready=Promise.resolve(accounts.ready).then(async ok=>{
    if(!ok||!pool)return false;
    await pool.query(
      "CREATE TABLE IF NOT EXISTS junto_social_posts ("+
      "id BIGSERIAL PRIMARY KEY, account_id UUID NOT NULL REFERENCES junto_accounts(id) ON DELETE CASCADE,"+
      "body VARCHAR(1200) NOT NULL, client_key UUID NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),"+
      "UNIQUE(account_id,client_key));"+
      "CREATE INDEX IF NOT EXISTS junto_social_posts_recent ON junto_social_posts(created_at DESC,id DESC);"+
      "CREATE TABLE IF NOT EXISTS junto_social_post_likes ("+
      "post_id BIGINT NOT NULL REFERENCES junto_social_posts(id) ON DELETE CASCADE,"+
      "account_id UUID NOT NULL REFERENCES junto_accounts(id) ON DELETE CASCADE,"+
      "created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(post_id,account_id));"+
      "CREATE TABLE IF NOT EXISTS junto_social_post_comments ("+
      "id BIGSERIAL PRIMARY KEY,post_id BIGINT NOT NULL REFERENCES junto_social_posts(id) ON DELETE CASCADE,"+
      "account_id UUID NOT NULL REFERENCES junto_accounts(id) ON DELETE CASCADE,"+
      "body VARCHAR(500) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());"+
      "CREATE INDEX IF NOT EXISTS junto_social_comments_recent ON junto_social_post_comments(post_id,created_at,id);"
    );
    return true;
  }).catch(error=>{console.error("Feed social:",error.message);return false;});
  const error=(message,status=400)=>Object.assign(Error(message),{status});
  function sameOrigin(req){
    const origin=req.get("origin");
    if(!origin)return false;
    try{
      const parsed=new URL(origin);
      return parsed.host===req.get("host")&&parsed.protocol===(req.secure||req.headers["x-forwarded-proto"]==="https"?"https:":"http:");
    }catch{return false;}
  }
  const account=async req=>accounts.accountFromRequest(req);
  const wrap=fn=>async(req,res)=>{
    res.set("Cache-Control","no-store");
    try{
      if(!await ready)throw error("Feed indisponível no momento.",503);
      const current=await account(req);
      if(!current)throw error("Entre na sua conta para acessar o feed.",401);
      await fn(req,res,current);
    }catch(e){
      if(!e.status)console.error("Feed social:",e.message);
      res.status(e.status||500).json({error:e.status?e.message:"Não foi possível concluir. Tente novamente."});
    }
  };
  app.get("/feed",async(req,res)=>{
    try{
      const current=await account(req);
      if(!current)return res.redirect(302,"/?feed=login");
      res.set("Cache-Control","no-cache");
      return res.sendFile(path.join(__dirname,"public","feed.html"));
    }catch(_){return res.redirect(302,"/?feed=login");}
  });
  app.get("/api/feed/posts",wrap(async(req,res,current)=>{
    const rows=await pool.query(
      "SELECT p.id,p.body,p.created_at,a.id AS author_id,a.username,a.nickname AS name,a.avatar,a.motto,"+
      "(SELECT COUNT(*)::int FROM junto_social_post_likes l WHERE l.post_id=p.id) AS like_count,"+
      "(SELECT COUNT(*)::int FROM junto_social_post_comments c WHERE c.post_id=p.id) AS comment_count,"+
      "EXISTS(SELECT 1 FROM junto_social_post_likes l WHERE l.post_id=p.id AND l.account_id=$1) AS liked_by_me "+
      "FROM junto_social_posts p JOIN junto_accounts a ON a.id=p.account_id "+
      "ORDER BY p.created_at DESC,p.id DESC LIMIT 60",[current.id]);
    res.json({posts:rows.rows});
  }));
  app.post("/api/feed/posts",wrap(async(req,res,current)=>{
    if(!sameOrigin(req))throw error("Origem da requisição inválida.",403);
    const body=typeof req.body?.body==="string"?req.body.body.trim():"";
    const clientKey=String(req.body?.clientKey||"");
    if(!body||body.length>POST_LIMIT)throw error("Escreva algo (até 1.200 caracteres).");
    if(!UUID.test(clientKey))throw error("Não foi possível validar esta publicação. Tente novamente.");
    const result=await pool.query(
      "INSERT INTO junto_social_posts(account_id,body,client_key) VALUES($1,$2,$3) "+
      "ON CONFLICT(account_id,client_key) DO UPDATE SET client_key=EXCLUDED.client_key "+
      "RETURNING id,body,created_at",[current.id,body,clientKey]);
    res.status(201).json({ok:true,post:result.rows[0]});
  }));
  app.post("/api/feed/posts/:id/like",wrap(async(req,res,current)=>{
    if(!sameOrigin(req))throw error("Origem da requisição inválida.",403);
    const id=String(req.params.id||"");
    if(!/^[1-9][0-9]{0,15}$/.test(id))throw error("Publicação inválida.");
    const exists=await pool.query("SELECT 1 FROM junto_social_posts WHERE id=$1",[id]);
    if(!exists.rowCount)throw error("Publicação não encontrada.",404);
    const added=await pool.query("INSERT INTO junto_social_post_likes(post_id,account_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING post_id",[id,current.id]);
    let liked=true;
    if(!added.rowCount){
      await pool.query("DELETE FROM junto_social_post_likes WHERE post_id=$1 AND account_id=$2",[id,current.id]);
      liked=false;
    }
    const count=await pool.query("SELECT COUNT(*)::int AS count FROM junto_social_post_likes WHERE post_id=$1",[id]);
    res.json({ok:true,liked,likeCount:count.rows[0].count});
  }));
  app.get("/api/feed/posts/:id/comments",wrap(async(req,res)=>{
    const id=String(req.params.id||"");
    if(!/^[1-9][0-9]{0,15}$/.test(id))throw error("Publicação inválida.");
    const result=await pool.query(
      "SELECT c.id,c.body,c.created_at,a.id AS author_id,a.username,a.nickname AS name,a.avatar "+
      "FROM junto_social_post_comments c JOIN junto_accounts a ON a.id=c.account_id "+
      "WHERE c.post_id=$1 ORDER BY c.created_at ASC,c.id ASC LIMIT 100",[id]);
    res.json({comments:result.rows});
  }));
  app.post("/api/feed/posts/:id/comments",wrap(async(req,res,current)=>{
    if(!sameOrigin(req))throw error("Origem da requisição inválida.",403);
    const id=String(req.params.id||"");
    const body=typeof req.body?.body==="string"?req.body.body.trim():"";
    if(!/^[1-9][0-9]{0,15}$/.test(id))throw error("Publicação inválida.");
    if(!body||body.length>COMMENT_LIMIT)throw error("O comentário deve ter até 500 caracteres.");
    const result=await pool.query(
      "INSERT INTO junto_social_post_comments(post_id,account_id,body) "+
      "SELECT $1,$2,$3 WHERE EXISTS(SELECT 1 FROM junto_social_posts WHERE id=$1) "+
      "RETURNING id,body,created_at",[id,current.id,body]);
    if(!result.rowCount)throw error("Publicação não encontrada.",404);
    res.status(201).json({ok:true,comment:result.rows[0]});
  }));
  return {ready};
};
