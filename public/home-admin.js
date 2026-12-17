
(()=> {
 const login=document.getElementById("jfAdminLogin"),entry=document.getElementById("jfAdminEntry"),logout=document.getElementById("jfAdminLogout"),wrap=document.getElementById("jfAdminSkinWrap"),check=document.getElementById("jfAdminSkin"),status=document.getElementById("jfAdminStatus");
 const apply=skin=>document.getElementById("jfMiniDj")?.classList.toggle("jf-homelander",skin==="capitao-patria");
 // Prévia visual exclusivamente local: não altera permissões nem envia skin pela rede.
 const isLocal=["localhost","127.0.0.1","[::1]"].includes(location.hostname);
 if(isLocal){
  const preview=document.createElement("button");
  preview.type="button";preview.id="jfLocalSkinPreview";
  preview.textContent="👁 Testar Capitão Pátria (local)";
  preview.setAttribute("aria-pressed","false");
  document.getElementById("jfAdminPanel").appendChild(preview);
  const setPreview=enabled=>{
   apply(enabled?"capitao-patria":"default");
   window.dispatchEvent(new CustomEvent("jf-local-skin-preview",{detail:{enabled}}));
   preview.setAttribute("aria-pressed",String(enabled));
   preview.textContent=enabled?"↩ Remover skin de teste":"👁 Testar Capitão Pátria (local)";
   status.textContent=enabled?"Prévia local: uniforme e olhos vermelhos (sem login ou sincronização)":"Prévia disponível somente neste computador";
  };
  preview.addEventListener("click",()=>setPreview(preview.getAttribute("aria-pressed")!=="true"));
 }
 fetch("/api/admin/status",{credentials:"same-origin"}).then(r=>r.json()).then(data=>{
  status.textContent=data.admin?"Administrador autenticado":data.configured?"Entre pelo GitHub para usar a skin administrativa":"GitHub administrativo não configurado neste servidor";
  // O ícone é sempre apresentado no hall; somente o servidor concede acesso.
  login.hidden=Boolean(data.admin);entry.hidden=Boolean(data.admin);
  login.title=data.configured?"Entrar como administrador pelo GitHub":"GitHub administrativo não configurado neste servidor";
  logout.hidden=!data.admin;wrap.hidden=!data.admin;
  if(data.admin){check.checked=sessionStorage.getItem("jf-admin-skin")==="capitao-patria";apply(check.checked?"capitao-patria":"default");window.dispatchEvent(new CustomEvent("jf-admin-skin-changed",{detail:{skin:check.checked?"capitao-patria":"default"}}));}
 }).catch(()=>{status.textContent="Não foi possível verificar o administrador";login.hidden=false;entry.hidden=false;});
 login.addEventListener("click",()=>{
  const returnTo=location.pathname+location.search+location.hash;
  location.assign("/auth/github?returnTo="+encodeURIComponent(returnTo));
 });
 logout.addEventListener("click",async()=>{await fetch("/api/admin/logout",{method:"POST"});sessionStorage.removeItem("jf-admin-skin");location.reload();});
 check.addEventListener("change",async()=>{
  const skin=check.checked?"capitao-patria":"default";
  const r=await fetch("/api/avatar/equip",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({skin})});
  if(!r.ok){check.checked=false;status.textContent="Skin bloqueada pelo servidor";return;}
  sessionStorage.setItem("jf-admin-skin",skin);apply(skin);
  // Evento de sincronização: só funciona quando o cliente Socket.IO da sala estiver disponível.
  window.dispatchEvent(new CustomEvent("jf-admin-skin-changed",{detail:{skin}}));
 });
})();
