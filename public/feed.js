"use strict";
(()=> {
  const $=id=>document.getElementById(id);
  const setHidden=(id,value)=>{const element=$(id);if(element)element.hidden=Boolean(value);return element;};
  const menuButton=$("feedMenuButton"),menuPanel=$("feedMenuPanel");
  if(menuButton&&menuPanel){
    const closeMenu=()=>{menuPanel.hidden=true;menuButton.setAttribute("aria-expanded","false");};
    menuButton.addEventListener("click",event=>{
      event.stopPropagation();
      const opening=menuPanel.hidden;
      menuPanel.hidden=!opening;
      menuButton.setAttribute("aria-expanded",String(opening));
    });
    menuPanel.addEventListener("click",event=>event.stopPropagation());
    document.addEventListener("click",closeMenu);
    document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMenu();menuButton.focus();}});
  }
  const postsNode=$("feedPosts"),feedStatus=$("feedStatus"),postBody=$("postBody");
  let profile=null,posts=[],clientKey=crypto.randomUUID(),isLoggedIn=false;
  const returnParams=new URLSearchParams(location.search);
  const emailVerified=returnParams.get("email_verified")==="1";
  const accountConnected=returnParams.get("account")==="connected";
  const accountDenied=returnParams.get("account")==="denied";
  const adminConnected=returnParams.get("admin")==="connected";
  const adminDenied=returnParams.get("admin")==="denied";
  if(emailVerified||accountConnected||accountDenied||adminConnected||adminDenied){
    returnParams.delete("email_verified");
    returnParams.delete("account");
    returnParams.delete("admin");
    const query=returnParams.toString();
    history.replaceState(history.state,"",location.pathname+(query?"?"+query:"")+location.hash);
  }
  const escapeUrl=value=>{
    try{const url=new URL(value);return ["http:","https:"].includes(url.protocol)?url.href:"";}catch{return "";}
  };
  function avatarSource(value){
    const source=String(value||"");
    return /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(source)&&source.length<=220000?source:"";
  }
  function makeAvatar(value,name){
    const image=document.createElement("img");image.className="avatar";image.alt="";
    const src=avatarSource(value);
    if(src){image.src=src;image.hidden=false;}
    else{image.remove();}
    return image;
  }
  function appendAvatar(parent,value,name){
    const src=avatarSource(value);
    if(src){const image=document.createElement("img");image.className="avatar";image.alt="";image.src=src;parent.append(image);}
    else{const fallback=document.createElement("span");fallback.className="avatar fallback";fallback.setAttribute("aria-hidden","true");fallback.textContent="🐒";parent.append(fallback);}
  }
  async function request(url,options={}){
    const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){if(response.status===401){location.replace("/?feed=login");throw new Error("Sua sessão expirou. Entre novamente.");}throw new Error(data.error||"Não foi possível concluir.");}
    return data;
  }
  function dateLabel(value){
    const date=new Date(value);if(!Number.isFinite(date.getTime()))return "agora";
    return new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}).format(date);
  }
  function profileLink(username){
    return /^[a-z0-9_]{3,24}$/i.test(String(username||""))?"/u/"+encodeURIComponent(username):"";
  }
  function appendPostText(container,body){
    const pattern=/(https?:\/\/[^\s]+)/gi;let cursor=0,match;
    while((match=pattern.exec(body))){
      if(match.index>cursor)container.append(document.createTextNode(body.slice(cursor,match.index)));
      let raw=match[0],trailing="";
      while(/[.,!?;:)\]]$/.test(raw)){trailing=raw.slice(-1)+trailing;raw=raw.slice(0,-1);}
      const href=escapeUrl(raw);
      if(href){const link=document.createElement("a");link.href=href;link.target="_blank";link.rel="noopener noreferrer";link.textContent=raw;container.append(link);}
      else container.append(document.createTextNode(raw));
      if(trailing)container.append(document.createTextNode(trailing));
      cursor=pattern.lastIndex;
    }
    if(cursor<body.length)container.append(document.createTextNode(body.slice(cursor)));
  }
  function renderEmpty(){
    postsNode.replaceChildren();
    const empty=document.createElement("div");empty.className="feed-empty";
    const title=document.createElement("strong");title.textContent="O feed tá quietinho por enquanto.";
    const copy=document.createElement("p");copy.textContent="Que tal começar com um oi? Talvez alguém esteja procurando exatamente uma conversa como a sua.";
    empty.append(title,copy);postsNode.append(empty);
  }
  function renderComment(comment){
    const row=document.createElement("div");row.className="comment";appendAvatar(row,comment.avatar,comment.name);
    const bubble=document.createElement("div");bubble.className="comment-bubble";
    const name=document.createElement("strong");name.textContent=comment.name||"Macaco";bubble.append(name,document.createTextNode(comment.body||""));
    row.append(bubble);return row;
  }
  function renderPost(post){
    const article=document.createElement("article");article.className="feed-post";article.dataset.postId=String(post.id);
    const author=document.createElement("div");author.className="post-author";appendAvatar(author,post.avatar,post.name);
    const info=document.createElement("div");info.className="post-author-info";
    const name=document.createElement("strong"),href=profileLink(post.username);
    if(href){const link=document.createElement("a");link.href=href;link.textContent=post.name||"Macaco";name.append(link);}
    else name.textContent=post.name||"Macaco";
    const time=document.createElement("time");time.dateTime=post.created_at;time.textContent=dateLabel(post.created_at);
    info.append(name,time);author.append(info);
    const body=document.createElement("div");body.className="post-body";appendPostText(body,String(post.body||""));
    const counts=document.createElement("div");counts.className="post-counts";
    const likes=document.createElement("span");likes.className="like-count";likes.textContent=(Number(post.like_count)||0)+" curtidas";
    const commentsCount=document.createElement("span");commentsCount.className="comment-count";commentsCount.textContent=(Number(post.comment_count)||0)+" comentários";
    counts.append(likes,commentsCount);
    const actions=document.createElement("div");actions.className="post-actions";
    const like=document.createElement("button");like.type="button";like.className="post-action";like.setAttribute("aria-pressed",String(Boolean(post.liked_by_me)));like.textContent=post.liked_by_me?"♥ Curtido":(isLoggedIn?"♡ Curtir":"♡ Entrar para curtir");
    like.addEventListener("click",async()=>{
      if(!isLoggedIn){location.assign("/?feed=login");return;}
      like.disabled=true;
      try{const data=await request("/api/feed/posts/"+encodeURIComponent(post.id)+"/like",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});post.liked_by_me=data.liked;post.like_count=data.likeCount;like.setAttribute("aria-pressed",String(data.liked));like.textContent=data.liked?"♥ Curtido":"♡ Curtir";likes.textContent=data.likeCount+" curtidas";}
      catch(error){feedStatus.textContent=error.message;}
      finally{like.disabled=false;}
    });
    const commentButton=document.createElement("button");commentButton.type="button";commentButton.className="post-action";commentButton.textContent=isLoggedIn?"Comentar":"Entrar para comentar";
    const comments=document.createElement("section");comments.className="comments";comments.hidden=true;
    const commentList=document.createElement("div");commentList.className="comment-list";
    const commentForm=document.createElement("form");commentForm.className="comment-form";
    const input=document.createElement("input");input.type="text";input.maxLength=500;input.placeholder="Escreva um comentário…";input.setAttribute("aria-label","Escreva um comentário");input.required=true;
    const send=document.createElement("button");send.type="submit";send.textContent="Enviar";send.disabled=!isLoggedIn;
    commentForm.append(input,send);comments.append(commentList,commentForm);
    let commentsLoaded=false;
    commentButton.addEventListener("click",async()=>{
      if(!isLoggedIn){location.assign("/?feed=login");return;}
      comments.hidden=!comments.hidden;
      if(comments.hidden)return;
      input.focus();
      if(commentsLoaded)return;
      commentList.textContent="Carregando comentários…";
      try{const data=await request("/api/feed/posts/"+encodeURIComponent(post.id)+"/comments");commentList.replaceChildren();for(const comment of data.comments)commentList.append(renderComment(comment));if(!data.comments.length){const empty=document.createElement("p");empty.className="feed-status";empty.textContent="Ainda não há comentários. Manda o primeiro!";commentList.append(empty);}commentsLoaded=true;}
      catch(error){commentList.textContent=error.message;}
    });
    commentForm.addEventListener("submit",async event=>{
      event.preventDefault();const bodyText=input.value.trim();if(!bodyText)return;send.disabled=true;
      try{const data=await request("/api/feed/posts/"+encodeURIComponent(post.id)+"/comments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:bodyText})});commentList.querySelector(".feed-status")?.remove();commentList.append(renderComment({...data.comment,name:profile?.name,avatar:profile?.avatar}));input.value="";post.comment_count=(Number(post.comment_count)||0)+1;commentsCount.textContent=post.comment_count+" comentários";}
      catch(error){feedStatus.textContent=error.message;}
      finally{send.disabled=false;}
    });
    actions.append(like,commentButton);article.append(author,body,counts,actions,comments);return article;
  }
  function renderFeed(){
    if(!postsNode)return;
    postsNode.replaceChildren();
    if(!posts.length){renderEmpty();return;}
    for(const post of posts)postsNode.append(renderPost(post));
  }
  async function loadFeed(){
    if(feedStatus)feedStatus.textContent="Buscando as novidades…";
    try{const data=await request("/api/feed/posts");posts=Array.isArray(data.posts)?data.posts:[];renderFeed();if(feedStatus)feedStatus.textContent=posts.length?"":"Ainda não apareceu nenhuma publicação.";}
    catch(error){if(feedStatus)feedStatus.textContent=error.message;}
  }
  if(postBody)postBody.addEventListener("input",()=>{$("postCounter").textContent=postBody.value.length+" / 1200";});
  $("postForm").addEventListener("submit",async event=>{
    event.preventDefault();const body=postBody.value.trim();if(!body)return;
    const button=$("publishButton");button.disabled=true;button.textContent="Publicando…";$("composerStatus").textContent="";
    try{await request("/api/feed/posts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body,clientKey})});postBody.value="";$("postCounter").textContent="0 / 1200";clientKey=crypto.randomUUID();$("composerStatus").textContent="Publicado!";await loadFeed();}
    catch(error){$("composerStatus").textContent=error.message;}
    finally{button.disabled=false;button.textContent="Publicar";}
  });
  $("refreshFeed").addEventListener("click",loadFeed);
  $("feedLogout").addEventListener("click",async()=>{
    const button=$("feedLogout");button.disabled=true;
    try{await request("/api/account/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});location.replace("/");}
    catch(error){button.disabled=false;feedStatus.textContent=error.message;}
  });
  request("/api/account/status").then(async data=>{
    // A sessão é resolvida antes de qualquer atualização visual opcional.
    isLoggedIn=Boolean(data.loggedIn);
    profile=data.profile||{};
    setHidden("feedAuthBanner",isLoggedIn);
    setHidden("composer",!isLoggedIn);
    setHidden("feedLogout",!isLoggedIn);
    const bottomProfile=$("feedBottomProfile");
    const bottomLabel=bottomProfile?.querySelector("small");
    const profileLinkEl=$("feedProfileLink");
    const profileHref=profileLink(data.profile?.username);
    if(profileLinkEl){
      profileLinkEl.href=isLoggedIn&&profileHref?profileHref:"/?feed=login";
      profileLinkEl.textContent=isLoggedIn&&profileHref?"Meu perfil":"Entrar";
      setHidden("feedProfileLink",false);
    }
    if(bottomProfile){
      bottomProfile.href=isLoggedIn&&profileHref?profileHref:"/?feed=login";
      if(bottomLabel)bottomLabel.textContent=isLoggedIn&&profileHref?"Perfil":"Entrar";
    }
    setHidden("feedGoogleLogin",!data.googleConfigured);
    const composerName=$("composerName");
    if(composerName)composerName.textContent=profile.name||"Você";
    const composerAvatar=$("composerAvatar");
    const composerFallback=$("composerFallback");
    const src=avatarSource(profile.avatar);
    if(src&&composerAvatar){composerAvatar.src=src;setHidden("composerAvatar",false);setHidden("composerFallback",true);}
    else{setHidden("composerAvatar",true);setHidden("composerFallback",false);}
    if(profileHref&&profileLinkEl)profileLinkEl.href=profileHref;
    await loadFeed();
    if(feedStatus){
      if(emailVerified)feedStatus.textContent="E-mail confirmado! Sua conta está pronta para usar.";
      else if(accountConnected)feedStatus.textContent="Conta conectada. Boas-vindas à galera!";
      else if(accountDenied)feedStatus.textContent="Conexão com a conta Google cancelada.";
      else if(adminConnected)feedStatus.textContent="Acesso administrativo confirmado.";
      else if(adminDenied)feedStatus.textContent="Acesso administrativo não autorizado ou cancelado.";
    }
  }).catch(error=>{
    // Uma falha visual não deve impedir a consulta pública das publicações.
    isLoggedIn=false;
    setHidden("feedAuthBanner",false);
    setHidden("composer",true);
    setHidden("feedLogout",true);
    setHidden("feedProfileLink",false);
    const profileLinkEl=$("feedProfileLink");
    if(profileLinkEl)profileLinkEl.href="/?feed=login";
    const bottomProfile=$("feedBottomProfile");
    if(bottomProfile){bottomProfile.href="/?feed=login";const label=bottomProfile.querySelector("small");if(label)label.textContent="Entrar";}
    if(feedStatus)feedStatus.textContent=error.message;
    void loadFeed();
  });
})();
