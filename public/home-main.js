
(() => {
  // Stable identity for one browser tab across a reload or reconnect.
  let jfClientId;
  try{
    jfClientId=sessionStorage.getItem("jf-tab-client-id");
    if(!/^[a-zA-Z0-9_-]{16,90}$/.test(jfClientId||"")){
      const bytes=crypto.getRandomValues(new Uint8Array(20));
      jfClientId="tab_"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
      sessionStorage.setItem("jf-tab-client-id",jfClientId);
    }
  }catch(_){jfClientId="tab_"+Math.random().toString(36).slice(2)+Date.now().toString(36);}
  const socket = io({auth:{clientId:jfClientId,chatAvatars:1}});
  // Restore normal messages before the chat, TV and dance listeners run.
  const jfChatAvatars=new Map();
  const hydrateChat=payload=>{
    if(payload.avatarReset)jfChatAvatars.clear();
    for(const [id,avatar] of Object.entries(payload.avatars||{}))jfChatAvatars.set(id,avatar);
    const messages=Array.isArray(payload.messages)?payload.messages:[payload];
    for(const message of messages)if(typeof message.avatarId==="string")message.avatar=jfChatAvatars.get(message.avatarId)||"";
  };
  socket.on("connect",()=>jfChatAvatars.clear());
  socket.on("chat-history",hydrateChat);
  socket.on("chat-message",hydrateChat);
  window.jfSocialSocket=socket;
  window.jfSocialTransmitting=()=>joined&&isSender;
  window.jfBananaSocket=socket;
  const $ = id => document.getElementById(id);
  const shareWrap=document.getElementById("jfShareRoom");
  const rankingDialog=document.getElementById("jfRankDialog");
  async function jfRefreshRanking(){
    const content=document.getElementById("jfRankContent");
    content.textContent="Carregando...";
    try{
      const response=await fetch("/api/listening/ranking",{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok)throw Error(payload.error||"Ranking indisponível");
      content.replaceChildren();
      if(!payload.ranking?.length){content.textContent="Ninguém acumulou horas ainda.";return;}
      for(const [index,person] of payload.ranking.entries()){
        const row=document.createElement("div");row.className="jf-rank-row";
        const name=document.createElement("span");name.textContent=(index+1)+". "+person.name;
        const total=Math.max(0,Number(person.seconds)||0);
        const duration=document.createElement("strong");duration.textContent=Math.floor(total/3600)+"h "+Math.floor((total%3600)/60)+"min";
        row.append(name,duration);content.append(row);
      }
    }catch(e){content.textContent=e.message;}
  };
  document.getElementById("jfOpenRank").onclick=()=>{rankingDialog.hidden=false;jfRefreshRanking();};
  // Reconsulta o ranking a cada hora enquanto o painel estiver aberto.
  setInterval(()=>{if(!rankingDialog.hidden)jfRefreshRanking();},60*60*1000);
  document.getElementById("jfCloseRank").onclick=()=>rankingDialog.hidden=true;
  rankingDialog.addEventListener("click",e=>{if(e.target===rankingDialog)rankingDialog.hidden=true;});
  // Só emitir batimento quando o próprio áudio capturado/reproduzido está ativo.
  const listeningAnalyser={stream:null,ctx:null,analyser:null};
  // AudioContext criado com gesto do DJ para não ficar suspenso por autoplay.
  document.getElementById("start").addEventListener("click",()=>{
    if(!listeningAnalyser.ctx){
      try{listeningAnalyser.ctx=new (window.AudioContext||window.webkitAudioContext)();}
      catch(_){}
    }
    listeningAnalyser.ctx?.resume().catch(()=>{});
  });
  async function audioDetected(stream){
    if(!stream||!stream.getAudioTracks().some(t=>t.readyState==="live"&&t.enabled&&!t.muted))return false;
    try{
      if(listeningAnalyser.stream!==stream){
        const ctx=listeningAnalyser.ctx;
        if(!ctx)return false;
        const source=ctx.createMediaStreamSource(stream);
        const analyser=ctx.createAnalyser();analyser.fftSize=1024;
        source.connect(analyser);
        // Mantém o analisador ativo sem reproduzir o áudio duas vezes no DJ.
        const silent=ctx.createGain();silent.gain.value=0;
        analyser.connect(silent);silent.connect(ctx.destination);
        listeningAnalyser.stream=stream;listeningAnalyser.ctx=ctx;listeningAnalyser.analyser=analyser;
      }
      const analyser=listeningAnalyser.analyser;
      if(listeningAnalyser.ctx.state==="suspended")return false;
      const samples=new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(samples);
      let sum=0;
      for(const sample of samples){const x=(sample-128)/128;sum+=x*x;}
      return Math.sqrt(sum/samples.length)>.002;
    }catch(_){return false;}
  }
  setInterval(async()=>{
    if(!joined||!socket.connected||!jfCurrentTransmitter?.id)return;
    const dj=isSender&&socket.id===jfCurrentTransmitter.id;
    if(dj){
      if(await audioDetected(localStream))socket.emit("listening-heartbeat",{djActive:true});
    }else{
      const a=document.getElementById("remoteAudio");
      if(!a||a.paused||a.muted||a.volume<=0||a.readyState<2)return;
      socket.emit("listening-heartbeat",{playing:true});
    }
  },15000);

  document.getElementById("jfCopyRoomLink").onclick=async()=>{
    const link=location.origin+"/"+encodeURIComponent(room);
    try{await navigator.clipboard.writeText(link);document.getElementById("jfRoomLinkInfo").textContent="Link copiado!";}
    catch(_){document.getElementById("jfRoomLinkInfo").textContent=link;}
  };
  try{if(!localStorage.getItem("jf-welcome-v1")){
    const toast=document.getElementById("jfWelcomeToast");
    toast.hidden=false;localStorage.setItem("jf-welcome-v1","1");
    setTimeout(()=>toast.hidden=true,6500);toast.onclick=()=>toast.hidden=true;
  }}catch(_){}
  const roomQueryInvite=new URLSearchParams(location.search).get("room");
  let pendingDeepLink=/^[a-zA-Z0-9_-]{1,40}$/.test(location.pathname.slice(1))?location.pathname.slice(1):(/^[a-zA-Z0-9_-]{1,40}$/.test(roomQueryInvite||"")?roomQueryInvite:null);
  const hasRoomDeepLink=Boolean(pendingDeepLink);
  let pendingDeepLinkAutoJoin="";
  function handleDeepLink(){
    if(!pendingDeepLink||!socket.connected)return;
    const name=pendingDeepLink;pendingDeepLink=null;
    fetch("/api/room-status/"+encodeURIComponent(name),{cache:"no-store"}).then(r=>r.json()).then(data=>{
      if(!data.exists){setStatus("Essa sala não está ativa no momento.");return;}
      if(data.passwordProtected){
        let savedPassword="";
        try{savedPassword=sessionStorage.getItem("jfSpotifyReturnPassword")||"";}catch(_){}
        if(savedPassword){
          pendingDeepLinkAutoJoin=name;
          joinRoom(name,savedPassword);
        }else{
          openJoinRoomModal();
          $("jfExistingRoomName").value=name;
        }
      }else joinRoom(name,"");
    }).catch(()=>setStatus("Não foi possível consultar a sala."));
  }
  let room = "noite";
  let joined = false;
  let isSender = false;
  let jfRoomOwnerId=null;
  let jfCurrentTransmitter=null;
  let jfRoomOwner=false;
  function jfSyncRoomOwnership(){
    jfRoomOwner=Boolean(joined&&socket.id&&jfRoomOwnerId===socket.id);
    const role=document.getElementById("jfRoomOwnerStatus");
    if(role)role.textContent=!joined?"Entre em uma sala":jfRoomOwner?"👑 Você administra esta sala":"🎧 Ouvinte — somente o dono transmite";
    enableControls();
  }
  function jfNotifyTransmitterAppearance(){
    const id=jfCurrentTransmitter?.active===false?null:jfCurrentTransmitter?.id;
    const profile=id===socket.id?jfProfile:(jfPeerProfiles.get(id)||null);
    const detail={id:id||null,wardrobe:profile?.wardrobe||null,skin:id===socket.id&&document.getElementById("jfMiniDj")?.classList.contains("jf-homelander")?"capitao-patria":"default"};
    window.jfLastTransmitterAppearance=detail;
    window.dispatchEvent(new CustomEvent("jf-player-monkey",{detail}));
  }
  let localStream = null;
  let spotifyConnected = false;
  let spotifyPollTimer = null;
  let spotifyPollGeneration = 0;
  let spotifyPollInFlight = false;
  let currentTrack = null;
  let trackBaseTime = Date.now();
  const peers = new Map(); // socketId -> RTCPeerConnection
  const pendingCandidates = new Map();
  
const config = {
  iceServers: [{ urls: "stun:stun.relay.metered.ca:80" }]
};
// Busca os ICE servers pelo backend; a API key da credencial não é enviada ao navegador.
const turnConfigReady = fetch("/api/turn/ice-servers")
  .then(response => {
    if (!response.ok) throw new Error("TURN não configurado");
    return response.json();
  })
  .then(iceServers => {
    if (!Array.isArray(iceServers) || !iceServers.length) throw new Error("Resposta TURN inválida");
    config.iceServers = iceServers;
    return true;
  })
  .catch(() => {
    console.warn("TURN indisponível; usando STUN como alternativa.");
    return false;
  });


  function setStatus(message, ok = false) {
    $("status").textContent = message;
    $("dot").className = ok ? "dot ok" : "dot";
  }
  let jfInitialOAuthStatusMessage="";
  const jfAuthReturnParams=new URLSearchParams(location.search);
  const jfAccountReturn=jfAuthReturnParams.get("account");
  const jfAdminReturn=jfAuthReturnParams.get("admin");
  if(["connected","denied"].includes(jfAccountReturn)||["connected","denied"].includes(jfAdminReturn)){
    if(jfAccountReturn==="connected")jfInitialOAuthStatusMessage="Conta Google conectada.";
    else if(jfAccountReturn==="denied")jfInitialOAuthStatusMessage="Conexão com o Google cancelada.";
    else if(jfAdminReturn==="connected")jfInitialOAuthStatusMessage="Acesso administrativo confirmado.";
    else if(jfAdminReturn==="denied")jfInitialOAuthStatusMessage="Acesso administrativo não autorizado ou cancelado.";
    jfAuthReturnParams.delete("account");
    jfAuthReturnParams.delete("admin");
    const jfRemainingAuthQuery=jfAuthReturnParams.toString();
    history.replaceState(history.state,"",location.pathname+(jfRemainingAuthQuery?"?"+jfRemainingAuthQuery:"")+location.hash);
  }
  function jfUpdateRoomView() {
    document.body.classList.toggle("jf-in-room", joined);
    $("jfRoomEntryActions").hidden = joined;
    $("jfLeaveRoom").hidden = !joined;
  }
  function formatTime(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }
  // Permite liberar autoplay com clique e pedir uma nova conexão ao DJ.
  let jfLastAudioRecoveryRequest=0;
  function jfUpdateAudioRecoveryUI(){
    const box=$("jfAudioRecovery"),button=$("jfResumeAudio"),hint=$("jfAudioRecoveryHint");
    if(!box||!button||!hint)return;
    const hasDJ=joined&&!isSender&&Boolean(jfCurrentTransmitter?.id);
    box.hidden=!hasDJ;
    if(!hasDJ)return;
    const audio=$("remoteAudio"),stream=audio.srcObject;
    const hasTrack=Boolean(stream?.getAudioTracks?.().some(t=>t.readyState==="live"));
    const peer=peers.get(jfCurrentTransmitter.id);
    const disconnected=peer&&["failed","closed","disconnected"].includes(peer.connectionState);
    if(!hasTrack||disconnected){
      button.textContent="↻ Reconectar áudio";
      hint.textContent="Sem áudio? Reconecte sem precisar de Spotify.";
    }else if(audio.paused){
      button.textContent="▶ Ativar áudio";
      hint.textContent="O navegador pode exigir um clique para liberar o som.";
    }else{
      button.textContent="↻ Sem som? Reconectar";
      hint.textContent=audio.volume===0||audio.muted?"Verifique o volume nas Opções.":"Som conectado. Reconecte se estiver em silêncio.";
    }
  }
  function jfRequestFreshAudioOffer(){
    if(!joined||isSender||!jfCurrentTransmitter?.id||!socket.connected)return;
    const now=Date.now();
    if(now-jfLastAudioRecoveryRequest<8000){
      setStatus("Pedido já enviado. Aguarde alguns segundos antes de tentar novamente.");return;
    }
    jfLastAudioRecoveryRequest=now;
    socket.emit("audio-recovery-request");
    setStatus("Solicitando nova conexão de áudio ao DJ…",true);
  }
  $("jfResumeAudio").addEventListener("click",()=>{
    if(!joined||isSender||!jfCurrentTransmitter?.id)return;
    const audio=$("remoteAudio");
    const hasTrack=Boolean(audio.srcObject?.getAudioTracks?.().some(t=>t.readyState==="live"));
    const peer=peers.get(jfCurrentTransmitter.id);
    if(!hasTrack||!peer||["failed","closed","disconnected"].includes(peer.connectionState)||!audio.paused){
      jfRequestFreshAudioOffer();return;
    }
    // Chamada imediata dentro do clique: preserva a ativação exigida pelo browser.
    audio.muted=false;
    audio.play().then(()=>{
      setStatus("Áudio liberado! Se ainda estiver mudo, clique em Reconectar.",true);
      jfUpdateAudioRecoveryUI();
    }).catch(error=>{
      console.warn("Reprodução de áudio bloqueada:",error);
      setStatus("Não consegui reproduzir. Verifique o volume e tente novamente.");
      jfUpdateAudioRecoveryUI();
    });
  });
  $("remoteAudio").addEventListener("playing",jfUpdateAudioRecoveryUI);
  $("remoteAudio").addEventListener("pause",jfUpdateAudioRecoveryUI);
  $("remoteAudio").addEventListener("emptied",jfUpdateAudioRecoveryUI);
  socket.on("audio-recovery-unavailable",({message}={})=>{
    setStatus(message||"A transmissão do DJ não está ativa.");jfUpdateAudioRecoveryUI();
  });
  function jfRenderMiniDj(transmitter) {
    const active = Boolean(transmitter && transmitter.active !== false && transmitter.id);
    const miniDj = $("jfMiniDj");
    const liveBadge = $("jfLiveBadge");
    const transmitterName = active
      ? String(transmitter.name || "DJ ao vivo").slice(0, 24)
      : "Mascote Junto.fm";
    // O mascote permanece no player; o selo vermelho só aparece durante uma transmissão.
    miniDj.hidden = false;
    liveBadge.hidden = !active;
    jfCurrentTransmitter=active?transmitter:null;
    jfUpdateAudioRecoveryUI();
    $("jfTransmitterName").textContent = transmitterName;
    $("role").textContent=active
      ?(isSender?"Você está transmitindo ao vivo.":"Ouvindo a transmissão de "+transmitterName+".")
      :(joined?"Aguardando o DJ começar a música.":"Entre na sala para começar.");
    jfNotifyTransmitterAppearance();
    miniDj.setAttribute("aria-label", active
      ? "Mascote ao lado do player. Ao vivo: " + transmitterName
      : "Mascote 3D do Junto.fm ao lado do player");
  }
  let jfLyricsTrackKey="",jfLyricsData=null,jfLyricsFetchId=0;
  function jfRenderLyrics(data){
    const content=$("jfLyricsContent"),mode=$("jfLyricsMode");content.replaceChildren();content.dataset.synced="false";content.dataset.lines="[]";
    if(!data||!data.found||!data.lyrics){const p=document.createElement("p");p.className="small";p.textContent=data&&data.error?data.error:"Não encontrei letras disponíveis para esta faixa.";content.appendChild(p);mode.textContent="Letra indisponível";return;}
    mode.textContent=data.synced?"Letra sincronizada":"Letra sem sincronização";
    if(data.synced){const lines=data.lyrics.split("\n").map(line=>{const m=line.match(/^\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]\s*(.*)$/);return m?{time:Number(m[1])*60+Number(m[2])+Number("0."+(m[3]||"0")),text:m[4]}:null;}).filter(Boolean);
      if(lines.length){content.dataset.synced="true";content.dataset.lines=JSON.stringify(lines);lines.forEach((line,i)=>{const p=document.createElement("p");p.className="jf-lyrics-line";p.dataset.index=String(i);p.textContent=line.text||"♪";content.appendChild(p);});return;}}
    const p=document.createElement("p");p.className="jf-lyrics-line";p.textContent=data.lyrics;content.appendChild(p);
  }
  async function jfLoadLyrics(track){
    const title=String(track&&track.name||"").trim(),artist=String(track&&track.artists||"").trim();
    if(!title){jfLyricsTrackKey="";jfLyricsData=null;jfRenderLyrics(null);return;}
    const key=(title+"|"+artist).toLocaleLowerCase();if(key===jfLyricsTrackKey)return;
    jfLyricsTrackKey=key;jfLyricsData=null;const id=++jfLyricsFetchId;$("jfLyricsContent").textContent="Buscando letra…";$("jfLyricsMode").textContent="Consultando catálogo";
    try{const response=await fetch("/api/lyrics?track="+encodeURIComponent(title)+"&artist="+encodeURIComponent(artist),{cache:"no-store"});const data=await response.json();if(id!==jfLyricsFetchId)return;jfLyricsData=data;jfRenderLyrics(data);}catch(_){if(id===jfLyricsFetchId)jfRenderLyrics({error:"Não foi possível carregar a letra agora."});}
  }
  function jfUpdateSyncedLyrics(){
    const content=$("jfLyricsContent");if(content.dataset.synced!=="true"||!jfLyricsData||!currentTrack)return;
    const elapsed=Math.max(0,(Number(currentTrack.progress_ms)||0)+(currentTrack.is_playing?Date.now()-trackBaseTime:0))/1000;const lines=JSON.parse(content.dataset.lines||"[]");let active=-1;
    for(let i=0;i<lines.length;i++){if(lines[i].time<=elapsed)active=i;else break;}
    content.querySelectorAll(".jf-lyrics-line").forEach((line,i)=>{line.classList.toggle("active",i===active);if(i===active&&line.dataset.scrolled!=="true"){line.dataset.scrolled="true";const lineTop=line.offsetTop-content.offsetTop;const target=Math.max(0,lineTop-content.clientHeight/2+line.offsetHeight/2);content.scrollTo({top:target,behavior:"smooth"});}else if(i!==active)line.dataset.scrolled="false";});
  }
  function renderTrack(track, fromRoom = false) {
    if (!track || !track.name) {
      currentTrack = null;
      jfLoadLyrics(null);
      $("spotifyFavorite").textContent = "♡ Favoritar música";
      $("spotifyFavoriteStatus").textContent = "";
      $("trackTitle").textContent = "Sem música no momento";
      $("trackArtist").textContent = "Conecte o Spotify para mostrar a faixa atual";
      $("trackAlbum").textContent = "JUNTO.FM · Y2K RADIO";
      $("trackArt").hidden = true; $("trackArt").removeAttribute("src"); $("trackPlaceholder").hidden = false;
      $("trackProgressFill").style.width = "0%"; $("trackElapsed").textContent = "0:00"; $("trackDuration").textContent = "0:00";
      $("trackKicker").textContent = "✦ NOW PLAYING";
      $("trackProgress").setAttribute("aria-valuenow", "0");
      jfUpdateFavoriteButton();
      return;
    }
    const nextTrackUri = String(track.uri || "");
    if (!currentTrack || String(currentTrack.uri || "") !== nextTrackUri) {
      $("spotifyFavorite").textContent = "♡ Favoritar música";
      $("spotifyFavoriteStatus").textContent = "";
    }
    currentTrack = { ...track };
    jfLoadLyrics(track);
    trackBaseTime = Date.now();
    $("trackTitle").textContent = track.name;
    $("trackArtist").textContent = track.artists || "Artista desconhecido";
    $("trackAlbum").textContent = track.album || "Spotify · Junto.fm";
    if (track.image) { $("trackArt").src = track.image; $("trackArt").hidden = false; $("trackPlaceholder").hidden = true; }
    else { $("trackArt").hidden = true; $("trackPlaceholder").hidden = false; }
    $("trackKicker").textContent = track.is_playing ? "✦ NOW PLAYING · LIVE" : "✦ PAUSED / NOT PLAYING";
    jfUpdateFavoriteButton();
    updateTrackProgress();
  }
  function updateTrackProgress() {
    jfUpdateSyncedLyrics();
    if (!currentTrack) return;
    const elapsed = Math.min(currentTrack.duration_ms || 0, Math.max(0, (Number(currentTrack.progress_ms) || 0) + (currentTrack.is_playing ? Date.now() - trackBaseTime : 0)));
    const duration = Number(currentTrack.duration_ms) || 0;
    const percent = duration ? Math.min(100, elapsed / duration * 100) : 0;
    $("trackProgressFill").style.width = `${percent}%`;
    $("trackElapsed").textContent = formatTime(elapsed);
    $("trackDuration").textContent = formatTime(duration);
    $("trackProgress").setAttribute("aria-valuenow", String(Math.round(percent)));
  }
  let jfSavingFavorite = false;
  async function jfFavoriteCurrentTrack(){
    if(jfSavingFavorite||!currentTrack||!currentTrack.uri)return;
    if(!spotifyConnected){$("spotifyFavoriteStatus").textContent="Conecte sua conta do Spotify primeiro.";return;}
    jfSavingFavorite=true;jfUpdateFavoriteButton();$("spotifyFavoriteStatus").textContent="Salvando na sua biblioteca do Spotify…";
    try{
      const response=await fetch("/api/spotify/save-track",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({uri:currentTrack.uri})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"Não foi possível favoritar a música.");
      $("spotifyFavorite").textContent="♥ Salva no Spotify";
      $("spotifyFavoriteStatus").textContent="Adicionada à sua biblioteca do Spotify!";
    }catch(error){
      $("spotifyFavoriteStatus").textContent=error.message||"Falha ao salvar. Tente reconectar o Spotify.";
    }finally{jfSavingFavorite=false;jfUpdateFavoriteButton();}
  }
  $("spotifyFavorite").addEventListener("click",jfFavoriteCurrentTrack);
  $("spotifyConnect").addEventListener("click",event=>{
    event.preventDefault();
    const returnTo=location.pathname+location.search+location.hash;
    location.assign("/spotify/login?returnTo="+encodeURIComponent(returnTo));
  });
  async function refreshSpotifyStatus() {
    try {
      const response = await fetch('/api/spotify/status');
      const status = await response.json();
      spotifyConnected = Boolean(status.connected);
      $("spotifyConnect").hidden = spotifyConnected;
      $("spotifyDisconnect").hidden = !spotifyConnected;
      jfUpdateFavoriteButton();
      $("spotifyConnect").style.pointerEvents = status.configured ? 'auto' : 'none';
      $("spotifyConnect").style.opacity = status.configured ? '1' : '.45';
      if (!status.configured) $("spotifyStatus").textContent = 'O servidor precisa de um Spotify Client ID para ativar esta integração.';
      else $("spotifyStatus").textContent = spotifyConnected ? 'Spotify conectado nesta sessão.' : 'Spotify ainda não conectado neste aparelho.';
      if (spotifyConnected && joined && jfRoomOwner) startSpotifyPolling();
      if (!spotifyConnected) {
        if (spotifyPollTimer) clearInterval(spotifyPollTimer);
        spotifyPollTimer = null;
      }
      const returnParams=new URLSearchParams(location.search);
      const spotifyResult=returnParams.get("spotify");
      if(spotifyResult){
        returnParams.delete("spotify");
        const remainingQuery=returnParams.toString();
        history.replaceState(history.state,"",location.pathname+(remainingQuery?"?"+remainingQuery:"")+location.hash);
        if(spotifyResult==="connected"){
          $("spotifyStatus").textContent="Spotify conectado! Deixe uma música tocando para mostrar a faixa no player.";
          const restoreSpotifyRoom=()=>{
            let returnRoom="",returnPassword="";
            try{returnRoom=sessionStorage.getItem("jfSpotifyReturnRoom")||"";returnPassword=sessionStorage.getItem("jfSpotifyReturnPassword")||"";}catch(_){}
            if(returnRoom&&!joined&&socket.connected&&!hasRoomDeepLink){
              try{sessionStorage.removeItem("jfSpotifyReturnRoom");sessionStorage.removeItem("jfSpotifyReturnPassword");}catch(_){}
              joinRoom(returnRoom,returnPassword);
            }
          };
          if(socket.connected)restoreSpotifyRoom();
          else socket.once("connect",restoreSpotifyRoom);
        }else if(spotifyResult==="denied"){
          $("spotifyStatus").textContent="Conexão com o Spotify cancelada. Sua sala continua aberta.";
        }
      }
    } catch (_) { $("spotifyStatus").textContent = 'Não foi possível verificar a conexão com o Spotify.'; }
  }
  function invalidateSpotifyPoll() {
    spotifyPollGeneration++;
    spotifyPollInFlight = false;
  }
  async function pollSpotifyTrack() {
    if (!joined || !jfRoomOwner || !spotifyConnected || spotifyPollInFlight) return;
    const requestedRoom = room;
    const requestGeneration = ++spotifyPollGeneration;
    spotifyPollInFlight = true;
    const isCurrentRequest = () => requestGeneration === spotifyPollGeneration && joined && room === requestedRoom && jfRoomOwner && spotifyConnected;
    try {
      const response = await fetch('/api/spotify/now-playing', { cache: 'no-store' });
      const data = await response.json();
      if (!isCurrentRequest()) return;
      if (!response.ok) { $("spotifyStatus").textContent = data.error || 'Erro ao consultar Spotify.'; return; }
      if (!data.item) {
        if (currentTrack) {
          renderTrack(null);
          socket.emit('clear-track', { room: requestedRoom });
        }
        $("spotifyStatus").textContent = 'Spotify conectado; nenhuma música ativa detectada.';
        return;
      }
      const track = {
        id: data.item.id, uri: data.item.uri,
        name: data.item.name, artists: data.item.artists.join(', '), album: data.item.album,
        image: data.item.image, duration_ms: data.item.duration_ms, progress_ms: data.progress_ms,
        is_playing: data.is_playing
      };
      if (!isCurrentRequest()) return;
      renderTrack(track);
      socket.emit('track-update', { room: requestedRoom, track });
      $("spotifyStatus").textContent = 'Metadados sincronizados para a sala.';
    } catch (_) {
      if (isCurrentRequest()) $("spotifyStatus").textContent = 'Falha ao atualizar a música atual.';
    } finally {
      if (requestGeneration === spotifyPollGeneration) spotifyPollInFlight = false;
    }
  }
  function startSpotifyPolling() {
    if (spotifyPollTimer) clearInterval(spotifyPollTimer);
    if (!joined || !jfRoomOwner || !spotifyConnected) { spotifyPollTimer = null; return; }
    pollSpotifyTrack();
    spotifyPollTimer = setInterval(() => { updateTrackProgress(); pollSpotifyTrack(); }, 5000);
  }
  function enableControls() {
    jfUpdateRoomView();
    // Só o dono da sala vê a vinculação opcional do Spotify.
    const djSpotifyVisible=joined&&jfRoomOwner;
    $("jfDjSpotifyOptions").hidden=!djSpotifyVisible;
    $("join").disabled = !socket.connected;
    $("createRoom").disabled = !socket.connected;
    $("start").disabled = !joined || !jfRoomOwner || isSender;
    $("stop").disabled = !joined || !isSender;
    const monitorBtn=$("jfCableMonitorToggle");
    if(monitorBtn)monitorBtn.disabled=!joined||!isSender||$("jfAudioSource").value!=="system";
    $("pauseCmd").disabled = !joined;
    $("nextCmd").disabled = !joined;
  }
  function sendSignal(to, data) { socket.emit("signal", { room, to, data }); }

  function closePeer(id) {
    const peer = peers.get(id);
    if (peer) {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
      peers.delete(id);
    }
    pendingCandidates.delete(id);
  }
  function closeAllPeers() {
    for (const id of [...peers.keys()]) closePeer(id);
  }
  function stopLocalStream() {
    jfStopCableMonitor();
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }
  }
  function resetSession({ stopLocal = true } = {}) {
    closeAllPeers();
    if (stopLocal) stopLocalStream();
    isSender = false;
    // Liberar fonte e dispositivo após parar, sair da sala ou desconectar.
    const sourceSelect=$("jfAudioSource"),cableSelect=$("jfCableDevice"),cableDetect=$("jfCableDetect");
    if(sourceSelect)sourceSelect.disabled=false;
    if(cableDetect)cableDetect.disabled=false;
    if(cableSelect)cableSelect.disabled=!cableSelect.value;
    if(typeof jfUpdateSuggestionControls==="function")jfUpdateSuggestionControls();
    $("remoteAudio").pause();
    $("remoteAudio").srcObject = null;
    jfUpdateAudioRecoveryUI();
    enableControls();
  }

  function makePeer(id) {
    closePeer(id);
    const peer = new RTCPeerConnection(config);
    peers.set(id, peer);
    peer.onicecandidate = event => {
      if (event.candidate && peers.get(id) === peer) sendSignal(id, { type: "candidate", candidate: event.candidate });
    };
        peer.ontrack = event => {
      if (peers.get(id) !== peer || isSender) return;
      const stream=event.streams?.[0]||(event.track?.kind==="audio"?new MediaStream([event.track]):null);
      if(stream){$("remoteAudio").srcObject=stream;jfUpdateAudioRecoveryUI();}

      let previousStats = null;

      const timer = setInterval(async () => {
        if (peers.get(id) !== peer) {
          clearInterval(timer);
          return;
        }

        try {
          const report = await peer.getStats();
          let audio = null;

          report.forEach(stat => {
            if (
              stat.type === "inbound-rtp" &&
              (stat.kind === "audio" || stat.mediaType === "audio") &&
              !stat.isRemote
            ) {
              audio = stat;
            }
          });

          const panel = $("audioDiagnostics");
          if (!panel || !audio) return;

          let bitrate = "calculando...";

          if (previousStats && audio.timestamp > previousStats.timestamp) {
            const bits = (audio.bytesReceived - previousStats.bytes) * 8;
            bitrate = Math.round(
              bits / (audio.timestamp - previousStats.timestamp)
            ) + " kbps";
          }

          const lost = audio.packetsLost || 0;
          const received = audio.packetsReceived || 0;
          const loss = received + lost > 0
            ? (lost / (received + lost) * 100).toFixed(2)
            : "0.00";

          const jitter = audio.jitter != null
            ? (audio.jitter * 1000).toFixed(1) + " ms"
            : "indisponível";

          panel.textContent =
            `Bitrate: ${bitrate} | Jitter: ${jitter} | Pacotes perdidos: ${lost} (${loss}%)`;

          previousStats = {
            bytes: audio.bytesReceived,
            timestamp: audio.timestamp
          };
        } catch (error) {
          console.warn("Erro ao medir áudio:", error);
        }
      }, 5000);

      if(stream)$("remoteAudio").play()
        .then(()=>{setStatus("Áudio recebido e reproduzindo.",true);jfUpdateAudioRecoveryUI();})
        .catch(error=>{
          console.info("Autoplay bloqueado ao entrar/atualizar a página:",error?.name||error);
          setStatus("Áudio conectado. Clique em Ativar áudio para ouvir.",true);
          jfUpdateAudioRecoveryUI();
        });
    };
    peer.onconnectionstatechange = () => {
      if (peers.get(id) !== peer) return;
      if (peer.connectionState === "connected") setStatus(isSender ? "Transmissão conectada a um ouvinte." : "Áudio conectado.", true);
      else if (peer.connectionState === "disconnected") setStatus("Conexão instável; tentando recuperar o áudio.");
      else if (peer.connectionState === "failed") setStatus("A conexão falhou. Use Reconectar áudio para tentar novamente.");
      jfUpdateAudioRecoveryUI();
    };
    return peer;
  }
  async function applyPendingCandidates(id, peer) {
    const list = pendingCandidates.get(id) || [];
    pendingCandidates.delete(id);
    for (const candidate of list) {
      try { if (peers.get(id) === peer && peer.remoteDescription) await peer.addIceCandidate(candidate); }
      catch (error) { console.warn("Candidato ICE ignorado:", error); }
    }
  }
  function optimizeMusicSdp(sdp) {
    const lines = sdp.split(/\r?\n/), payloads = new Set();
    for (const line of lines) { const m = line.match(/^a=rtpmap:(\d+)\s+opus\/48000(?:\/2)?\s*$/i); if (m) payloads.add(m[1]); }
    return lines.map(line => {
      const m = line.match(/^a=fmtp:(\d+)\s*(.*)$/i); if (!m || !payloads.has(m[1])) return line;
      const params = new Map();
      for (const item of m[2].split(';')) { const pair = item.trim().match(/^([^=]+)=(.*)$/); if (pair) params.set(pair[1].trim().toLowerCase(), pair[2].trim()); }
      for (const [k,v] of Object.entries({stereo:'1','sprop-stereo':'1',maxaveragebitrate:'256000',useinbandfec:'1',usedtx:'0'})) params.set(k,v);
      return `a=fmtp:${m[1]} ${Array.from(params, ([k,v]) => `${k}=${v}`).join(';')}`;
    }).join('\r\n');
  }
  async function tuneAudioSender(peer) {
    for (const sender of peer.getSenders()) {
      if (!sender.track || sender.track.kind !== 'audio') continue;
      try { sender.track.contentHint = 'music'; } catch (_) {}
      try { const params = sender.getParameters(); params.encodings = params.encodings?.length ? params.encodings : [{}]; params.encodings[0].maxBitrate = 256000; await sender.setParameters(params); }
      catch (error) { console.warn('Bitrate personalizado indisponível:', error); }
    }
  }
  async function createSenderOffer(id) {
    if (!isSender || !localStream || !joined) return;
    try {
      await turnConfigReady;
      const peer = makePeer(id);
      localStream.getAudioTracks().forEach(track => peer.addTrack(track, localStream));
      await tuneAudioSender(peer);
      const offer = await peer.createOffer();
      // offer.sdp = optimizeMusicSdp(offer.sdp);
      if (peers.get(id) !== peer) return;
      await peer.setLocalDescription(offer);
      sendSignal(id, { type: 'offer', sdp: peer.localDescription });
      setStatus(`Transmitindo áudio; conexões ativas: ${peers.size}.`, true);
    } catch (error) { console.error('Falha ao criar oferta:', error); setStatus('Não foi possível conectar um ouvinte. Tente novamente.'); }
  }
  function cleanRoomName(value) { return String(value || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40); }
  let pendingCreatePassword = "";
  function joinRoom(name, suppliedPassword) {
    const cleaned = cleanRoomName(name);
    if (!cleaned) { setStatus('Digite um nome de sala válido.'); return; }
    if (!socket.connected) { setStatus('Sem conexão com o servidor. Aguarde e tente novamente.'); return; }
    if (joined && room === cleaned) { setStatus('Você já está nesta sala.', true); return; }
    setStatus('Entrando na sala…');
    const password = suppliedPassword || "";
    try { sessionStorage.setItem("jfSpotifyReturnRoom", cleaned); sessionStorage.setItem("jfSpotifyReturnPassword", password); } catch (_) {}
    socket.emit('join-room', { room: cleaned, password });
  }
  const createModal = $("jfCreateRoomModal");
  const joinModal = $("jfJoinRoomModal");
  function openJoinRoomModal() {
    $("jfExistingRoomName").value = "";
    $("jfExistingRoomPassword").value = "";
    $("jfJoinRoomError").textContent = "";
    $("jfConfirmJoinRoom").disabled = false;
    joinModal.hidden = false;
    document.body.style.overflow = "hidden";
    $("jfExistingRoomName").focus();
  }
  function closeJoinRoomModal() {
    joinModal.hidden = true;
    if (document.querySelector(".jf-modal-backdrop:not([hidden])")) return;
    document.body.style.overflow = "";
  }
  function openCreateRoomModal() {
    const existing = cleanRoomName($("room").value);
    $("jfNewRoomName").value = existing && existing !== "noite" ? existing : `sala-${Math.random().toString(36).slice(2, 8)}`;
    $("jfRoomPasswordEnabled").checked = false;
    $("jfNewRoomPassword").value = "";
    $("jfRoomPasswordFields").hidden = true;
    $("jfCreateRoomError").textContent = "";
    createModal.hidden = false;
    document.body.style.overflow = "hidden";
    $("jfNewRoomName").focus();
  }
  function closeCreateRoomModal() {
    createModal.hidden = true;
    document.body.style.overflow = "";
  }
  $("join").onclick = openJoinRoomModal;
  $("createRoom").onclick = openCreateRoomModal;
  // Feed CTA opens the listening-room creation dialog, not the personal-room page.
  if (new URLSearchParams(location.search).get("action") === "create-room") {
    openCreateRoomModal();
    history.replaceState(null, "", location.pathname);
  }
  $("jfCloseJoinRoom").onclick = closeJoinRoomModal;
  $("jfCancelJoinRoom").onclick = closeJoinRoomModal;
  joinModal.addEventListener("click", event => { if (event.target === joinModal) closeJoinRoomModal(); });
  $("jfJoinRoomForm").addEventListener("submit", event => {
    event.preventDefault();
    const name = cleanRoomName($("jfExistingRoomName").value);
    const password = $("jfExistingRoomPassword").value;
    if (!name) { $("jfJoinRoomError").textContent = "Digite um nome válido (letras, números, hífen ou underline)."; return; }
    if (!socket.connected) { $("jfJoinRoomError").textContent = "Sem conexão com o servidor. Tente novamente em instantes."; return; }
    $("jfConfirmJoinRoom").disabled = true;
    $("jfJoinRoomError").textContent = "Procurando a sala…";
    joinRoom(name, password);
  });
  $("jfCloseCreateRoom").onclick = closeCreateRoomModal;
  $("jfCancelCreateRoom").onclick = closeCreateRoomModal;
  createModal.addEventListener("click", event => { if (event.target === createModal) closeCreateRoomModal(); });
  $("jfRoomPasswordEnabled").addEventListener("change", () => {
    const enabled = $("jfRoomPasswordEnabled").checked;
    $("jfRoomPasswordFields").hidden = !enabled;
    if (enabled) $("jfNewRoomPassword").focus();
  });
  $("jfCreateRoomForm").addEventListener("submit", event => {
    event.preventDefault();
    const name = cleanRoomName($("jfNewRoomName").value);
    const wantsPassword = $("jfRoomPasswordEnabled").checked;
    const password = wantsPassword ? $("jfNewRoomPassword").value : "";
    if (!name) { $("jfCreateRoomError").textContent = "Digite um nome de sala válido (letras, números, hífen ou underline)."; return; }
    if (wantsPassword && password.length < 4) { $("jfCreateRoomError").textContent = "Use uma senha com pelo menos 4 caracteres."; $("jfNewRoomPassword").focus(); return; }
    if (!socket.connected) { $("jfCreateRoomError").textContent = "Sem conexão com o servidor. Tente novamente em instantes."; return; }
    pendingCreatePassword = password;
    $("jfConfirmCreateRoom").disabled = true;
    $("jfCreateRoomError").textContent = "Criando sua sala…";
    socket.emit("create-room", { room: name, password });
  });
  socket.on("room-created", ({room: createdRoom}) => {
    $("jfConfirmCreateRoom").disabled = false;
    closeCreateRoomModal();
    joinRoom(createdRoom, pendingCreatePassword);
    pendingCreatePassword = "";
  });
  socket.on("create-room-error", ({message}) => {
    $("jfConfirmCreateRoom").disabled = false;
    $("jfCreateRoomError").textContent = message || "Não foi possível criar a sala.";
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !createModal.hidden) closeCreateRoomModal();
    if (event.key === "Escape" && !joinModal.hidden) closeJoinRoomModal();
  });

  socket.on('connect', () => {
    setStatus(jfInitialOAuthStatusMessage||'Conectado ao servidor. Entre ou crie uma sala.', true);
    jfInitialOAuthStatusMessage="";
    handleDeepLink();
    $("help").textContent='Use o mesmo nome da sala em todos os aparelhos. Para criar uma sala nova, use “Criar sala” e compartilhe o nome.';
    enableControls();
  });
  if(socket.connected&&jfInitialOAuthStatusMessage){setStatus(jfInitialOAuthStatusMessage,true);jfInitialOAuthStatusMessage="";}
  if(socket.connected)handleDeepLink();
  socket.on('connect_error', error => { joined = false; jfUpdateRoomView(); resetSession(); enableControls(); setStatus('Não foi possível conectar ao servidor.'); $("help").textContent = 'Confira a hospedagem/servidor e abra a aplicação por HTTP/HTTPS, não pelo arquivo HTML. ' + (error?.message || ''); });
  socket.on('disconnect', () => { invalidateSpotifyPoll(); shareWrap.hidden=true; window.dispatchEvent(new Event("jf-dance-room-left")); jfRoomOwnerId=null; jfRoomOwner=false; joined = false; jfUpdateRoomView(); jfRenderMiniDj(null); resetSession(); $("roomCount").textContent = 'Desconectado do servidor.'; enableControls(); setStatus('Conexão perdida. Reconecte e entre na sala novamente.'); });
  socket.on('join-error', ({message}) => {
    const errorMessage = message || 'Não foi possível entrar na sala.';
    if(pendingDeepLinkAutoJoin){
      const retryRoom=pendingDeepLinkAutoJoin;
      pendingDeepLinkAutoJoin="";
      try{sessionStorage.removeItem("jfSpotifyReturnPassword");}catch(_){}
      openJoinRoomModal();
      $("jfExistingRoomName").value=retryRoom;
      $("jfExistingRoomPassword").value="";
      $("jfJoinRoomError").textContent=errorMessage+" Digite a senha novamente.";
      $("jfConfirmJoinRoom").disabled=false;
    }else if (!joinModal.hidden) {
      $("jfJoinRoomError").textContent = errorMessage;
      $("jfConfirmJoinRoom").disabled = false;
    }
    setStatus(errorMessage);
    enableControls();
  });
  socket.on('joined-room', async ({ room: joinedRoom, peers: existingPeers = [], track = null, transmitter = null,ownerId=null }) => {
    invalidateSpotifyPoll();
    // If this landing page is inside the Junto.TV subpage iframe, promote the newly joined room to the top-level app.
    if(window.parent!==window){try{window.parent.postMessage({type:"jf-tv-child-room-joined",room:joinedRoom},location.origin);}catch(_){}}
    if (joined && room !== joinedRoom) resetSession();
    pendingDeepLinkAutoJoin="";
    joined = true; room = joinedRoom; shareWrap.hidden=false; if(location.pathname!=="/"+encodeURIComponent(joinedRoom))history.pushState({jfRoom:joinedRoom}, "", "/"+encodeURIComponent(joinedRoom)); jfRoomOwnerId=ownerId; jfSyncRoomOwnership(); try { sessionStorage.setItem("jfSpotifyReturnRoom", joinedRoom); } catch (_) {} jfUpdateRoomView(); $("room").value = room; $("jfExistingRoomPassword").value = ""; $("jfConfirmJoinRoom").disabled = false; closeJoinRoomModal(); socket.emit("suggestion-settings",{room,enabled:jfSuggestionEnabled}); jfUpdateSuggestionControls();
    setStatus(`Você entrou na sala “${room}”. Compartilhe o nome com os ouvintes.`, true);
    $("roomCount").textContent = `Sala: ${room} · participantes conectados: ${existingPeers.length + 1}`;
    enableControls();
    if (spotifyConnected && jfRoomOwner) startSpotifyPolling();
    if (track) renderTrack(track, true); else renderTrack(null);
    jfRenderMiniDj(transmitter);
    if(isSender&&localStream)for(const id of existingPeers)await createSenderOffer(id);
    jfUpdateAudioRecoveryUI();
    setTimeout(()=>{
      if(!joined||room!==joinedRoom||isSender)return;
      jfUpdateAudioRecoveryUI();
      // Se o F5 interrompeu a negociação inicial, tentar recuperá-la só uma vez.
      if(jfCurrentTransmitter?.id&&!$("remoteAudio").srcObject)jfRequestFreshAudioOffer();
    },9000);
  });
  socket.on('transmitter-update', transmitter => jfRenderMiniDj(transmitter));
  socket.on("audio-recovery-request",async({listenerId}={})=>{
    if(!joined||!isSender||!localStream?.getAudioTracks().some(t=>t.readyState==="live"))return;
    if(typeof listenerId!=="string"||!listenerId||listenerId===socket.id)return;
    await createSenderOffer(listenerId);
  });
  socket.on("room-owner-update", ({ownerId} = {}) => {
    jfRoomOwnerId = ownerId || null;
    if (!jfRoomOwner) invalidateSpotifyPoll();
    jfSyncRoomOwnership();
    jfRenderPeople();
    enableControls();
    if (jfRoomOwner && spotifyConnected) startSpotifyPolling();
    else if (spotifyPollTimer) {
      clearInterval(spotifyPollTimer);
      spotifyPollTimer = null;
    }
  });
  socket.on("transmission-denied",({message}={})=>{
    if(isSender){resetSession();if(spotifyPollTimer)clearInterval(spotifyPollTimer);}
    setStatus(message||"Somente o dono da sala pode transmitir.");
    enableControls();
  });
  socket.on('track-update', track => renderTrack(track, true));
  socket.on('track-clear', () => renderTrack(null));
  socket.on('room-count', ({count}) => { $("roomCount").textContent = joined ? `Sala: ${room} · participantes conectados: ${count}` : `Participantes na sala: ${count}`; });
  socket.on('peer-joined', async ({id}) => {
    setStatus('Uma pessoa entrou na sala.', true);
    if (isSender && localStream) await createSenderOffer(id);
  });
  socket.on('peer-left', ({id}) => {
    closePeer(id);
    if (!isSender && peers.size === 0) { $("remoteAudio").pause(); $("remoteAudio").srcObject = null; }
    jfUpdateAudioRecoveryUI();
    setStatus(isSender ? `Um participante saiu. A transmissão continua; ouvintes conectados: ${peers.size}.` : 'Um participante saiu da sala.');
  });
  socket.on('signal', async ({from, data}) => {
    if (!from || !data || !joined) return;
    try {
      if (data.type === 'offer' && !isSender) {
        await turnConfigReady;
        if (!joined) return;
        const peer = makePeer(from);
        await peer.setRemoteDescription(data.sdp);
        await applyPendingCandidates(from, peer);
        const answer = await peer.createAnswer();
        if (peers.get(from) !== peer) return;
        await peer.setLocalDescription(answer);
        sendSignal(from, { type: 'answer', sdp: peer.localDescription });
      } else if (data.type === 'answer' && isSender) {
        const peer = peers.get(from);
        if (peer) { await peer.setRemoteDescription(data.sdp); await applyPendingCandidates(from, peer); }
      } else if (data.type === 'candidate' && data.candidate) {
        const peer = peers.get(from);
        if (peer?.remoteDescription) await peer.addIceCandidate(data.candidate);
        else { const list = pendingCandidates.get(from) || []; list.push(data.candidate); pendingCandidates.set(from, list); }
      } else if (data.type === 'transmission-stopped' && !isSender) {
        closePeer(from);
        if (peers.size === 0) { $("remoteAudio").pause(); $("remoteAudio").srcObject = null; }
        jfUpdateAudioRecoveryUI();
        setStatus('O transmissor encerrou o áudio.');
      }
    } catch (error) { console.error('Falha na sinalização WebRTC:', error); setStatus('Falha ao conectar o áudio. Tente entrar novamente na sala.'); }
  });

  // VB-CABLE aparece como dispositivo de ENTRADA ("CABLE Output").
  // Nunca substituir automaticamente por um microfone comum.
  const jfCableSelect=$("jfCableDevice");
  const jfCableHint=$("jfCableHelp");
  const jfAudioMode=$("jfAudioSource");
  const jfIsCableName=name=>/VB[\s-]?Audio|VB[\s-]?CABLE|CABLE\s*(?:Output|[-AB]\s*Output)|Virtual\s*(?:Audio\s*)?Cable/i.test(name||"");
  async function jfDetectCable(requestPermission=false){
    if(!navigator.mediaDevices?.getUserMedia||!navigator.mediaDevices?.enumerateDevices){
      jfCableHint.textContent="Este navegador não oferece seleção de dispositivos de áudio. Use Chrome/Edge por HTTPS ou localhost.";
      return false;
    }
    if(requestPermission){
      const probe=await navigator.mediaDevices.getUserMedia({video:false,audio:true});
      probe.getTracks().forEach(track=>track.stop());
    }
    const devices=await navigator.mediaDevices.enumerateDevices();
    const cables=devices.filter(d=>d.kind==="audioinput"&&d.deviceId&&jfIsCableName(d.label));
    const previous=jfCableSelect.value;
    jfCableSelect.replaceChildren();
    if(!cables.length){
      jfCableSelect.add(new Option("VB-CABLE não encontrado",""));
      jfCableSelect.disabled=true;
      jfCableHint.textContent="Não encontrei CABLE Output. Instale o VB-CABLE, reinicie o navegador e permita acesso ao microfone.";
      return false;
    }
    for(const device of cables)jfCableSelect.add(new Option(device.label,device.deviceId));
    jfCableSelect.value=cables.some(d=>d.deviceId===previous)?previous:cables[0].deviceId;
    jfCableSelect.disabled=isSender;
    jfCableHint.textContent="Entrada virtual detectada! Configure Spotifast → CABLE Input no Mixer de volume do Windows e transmita usando CABLE Output.";
    jfRefreshMonitorOutputs().catch(error=>console.info("Não foi possível listar saídas de áudio:",error));
    return true;
  }
  $("jfCableDetect").addEventListener("click",async()=>{
    const button=$("jfCableDetect");
    button.disabled=true;
    jfCableHint.textContent="Buscando VB-CABLE. Autorize o acesso ao microfone quando solicitado.";
    try{await jfDetectCable(true);}
    catch(error){
      jfCableHint.textContent=error?.name==="NotAllowedError"?"Permissão negada. Libere o microfone para este site.":"Falha ao detectar o dispositivo ("+(error?.name||"erro desconhecido")+").";
    }finally{button.disabled=isSender;}
  });
  let jfCableMonitorActive=false;
  const jfMonitorAudio=$("jfCableMonitorAudio");
  const jfMonitorButton=$("jfCableMonitorToggle");
  const jfMonitorStatus=$("jfCableMonitorStatus");
  const jfMonitorSelect=$("jfCableMonitorDevice");
  const jfMonitorVolume=$("jfCableMonitorVolume");
  function jfStopCableMonitor(){
    jfMonitorAudio.pause();
    jfMonitorAudio.srcObject=null;
    jfCableMonitorActive=false;
    jfMonitorButton.textContent="🎧 Ouvir no meu fone";
    if(jfMonitorStatus)jfMonitorStatus.textContent="Retorno desligado. Você pode continuar transmitindo.";
  }
  async function jfRefreshMonitorOutputs(){
    if(!navigator.mediaDevices?.enumerateDevices)return;
    const outputs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="audiooutput"&&d.deviceId);
    const previous=jfMonitorSelect.value;
    jfMonitorSelect.replaceChildren(new Option("Saída padrão do Windows",""));
    for(const d of outputs){
      if(d.deviceId==="default")continue;
      jfMonitorSelect.add(new Option(d.label||"Saída de áudio "+(jfMonitorSelect.options.length),d.deviceId));
    }
    if([...jfMonitorSelect.options].some(option=>option.value===previous))jfMonitorSelect.value=previous;
  }
  async function jfMonitorSelectOutput(){
    const id=jfMonitorSelect.value;
    if(typeof jfMonitorAudio.setSinkId==="function"){
      await jfMonitorAudio.setSinkId(id);
    }else if(id){
      throw new Error("Seu navegador não permite escolher essa saída. Selecione Saída padrão do Windows.");
    }
  }
  jfMonitorVolume.addEventListener("input",()=>{
    jfMonitorAudio.volume=Math.max(0,Math.min(1,(Number(jfMonitorVolume.value)||0)/100));
  });
  jfMonitorSelect.addEventListener("change",async()=>{
    if(!jfCableMonitorActive)return;
    try{
      await jfMonitorSelectOutput();
      jfMonitorStatus.textContent="Saída do retorno alterada.";
    }catch(error){
      console.warn("Falha ao escolher saída do retorno:",error);
      jfStopCableMonitor();
      jfMonitorStatus.textContent="Não foi possível usar essa saída. Selecione o fone como padrão do Windows ou escolha outra saída.";
    }
  });
  jfMonitorButton.addEventListener("click",async()=>{
    if(jfCableMonitorActive){jfStopCableMonitor();return;}
    if(!isSender||jfAudioMode.value!=="system"||!localStream?.getAudioTracks().length){
      jfMonitorStatus.textContent="Comece a transmissão pelo VB-CABLE antes de ativar o retorno.";
      return;
    }
    try{
      jfMonitorAudio.srcObject=localStream;
      jfMonitorAudio.volume=Math.max(0,Math.min(1,(Number(jfMonitorVolume.value)||0)/100));
      await jfMonitorSelectOutput();
      await jfMonitorAudio.play();
      jfCableMonitorActive=true;
      jfMonitorButton.textContent="🔇 Parar de ouvir";
      jfMonitorStatus.textContent="Retorno ativo. Desmarque Escutar este dispositivo no Windows para evitar áudio duplicado e estalos.";
    }catch(error){
      console.warn("Retorno local indisponível:",error);
      jfStopCableMonitor();
      jfMonitorStatus.textContent="Não consegui reproduzir no fone ("+(error?.message||"erro desconhecido")+"). Confira a saída de áudio.";
    }
  });
  jfAudioMode.addEventListener("change",()=>{
    const external=jfAudioMode.value==="system";
    $("jfCablePicker").hidden=!external;
    $("start").textContent=external?"Transmitir áudio de app externo":"Transmitir áudio da aba (web)";
    if(external)jfDetectCable(false).catch(error=>console.warn("Falha ao listar VB-CABLE:",error));
  });
  $("start").onclick = async () => {
    try {
      if (!joined) { setStatus('Entre ou crie uma sala antes de transmitir.'); return; }
      if (!jfRoomOwner) { setStatus('Somente o dono da sala pode transmitir áudio.'); return; }
      const external=jfAudioMode.value==="system";
      if(external&&!navigator.mediaDevices?.getUserMedia){setStatus("O VB-CABLE exige acesso ao microfone em HTTPS/localhost.");return;}
      if(!external&&!navigator.mediaDevices?.getDisplayMedia){setStatus("A captura da aba exige Chrome/Edge em HTTPS/localhost.");return;}
      // Música capturada da aba deve permanecer estéreo, sem tratamento de voz.
      // Alguns navegadores ignoram estas preferências na captura de tela.
      const musicAudio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 } };
      let selectedId=null;
      if(external){
        selectedId=jfCableSelect.value;
        if(!selectedId){setStatus("Antes de transmitir, clique em Detectar VB-CABLE e selecione CABLE Output.");return;}
        const available=await navigator.mediaDevices.enumerateDevices();
        if(!available.some(d=>d.kind==="audioinput"&&d.deviceId===selectedId&&jfIsCableName(d.label))){
          setStatus("CABLE Output não está disponível. Clique em Detectar VB-CABLE novamente.");return;
        }
      }
      // O modo web preserva a captura funcional. O modo externo captura
      // somente o dispositivo virtual explicitamente escolhido.
      const captured=external
        ? await navigator.mediaDevices.getUserMedia({video:false,audio:{...musicAudio,deviceId:{exact:selectedId}}})
        : await navigator.mediaDevices.getDisplayMedia({video:true,audio:musicAudio});
      const audioTracks = captured.getAudioTracks();
      if (!audioTracks.length) { captured.getTracks().forEach(t => t.stop()); setStatus(external?'CABLE Output não retornou nenhuma faixa de áudio. Verifique a instalação e as permissões.':'Sem áudio da aba: escolha Aba do Chrome/Edge e marque Compartilhar áudio da aba.'); return; }
      for (const track of audioTracks) {
        try { track.contentHint = 'music'; } catch (_) {}
        // applyConstraints é best-effort: não interrompe a transmissão caso falhe.
        try { await track.applyConstraints({ echoCancellation: false, noiseSuppression: false, autoGainControl: false }); }
        catch (error) { console.info('Captura não aceita todas as preferências de música:', error); }
      }
      // Somente áudio é encaminhado pelo WebRTC. O VB-CABLE nem gera vídeo.
      if(!external)captured.getVideoTracks().forEach(track=>track.stop());
      resetSession();
      localStream = captured; isSender = true;
      jfMonitorButton.disabled=!external;
      jfAudioMode.disabled=true;jfCableSelect.disabled=true;$("jfCableDetect").disabled=true;
      socket.emit("transmission-started", { room }); socket.emit("suggestion-settings", { room, enabled: jfSuggestionEnabled }); jfUpdateSuggestionControls();
      // Os participantes presentes recebem uma conexão individual. Novos participantes
      // serão conectados pelo evento peer-joined do servidor.
      enableControls();
      // Se ouvintes já estavam na sala, IDs são guardados no conjunto abaixo.
      for (const id of knownPeers) await createSenderOffer(id);
      audioTracks[0].addEventListener('ended', stopTransmission, { once: true });
      audioTracks[0].addEventListener('mute', ()=>{
        if(isSender)setStatus(external?'VB-CABLE sem sinal. Confirme Spotifast → CABLE Input no Mixer de volume do Windows.':'A aba foi silenciada pelo navegador. Verifique a aba escolhida.');
      });
      setStatus(external?'Capturando CABLE Output. Confira a música em outro dispositivo.':'Áudio da aba capturado. Conectando ouvintes…', true);
      if (spotifyConnected) startSpotifyPolling();
    } catch (error) {
      console.error('Captura cancelada ou bloqueada:', error);
      if(isSender){socket.emit("transmission-stopped",{room});socket.emit("clear-track",{room});}
      resetSession();
      jfAudioMode.disabled=false;$("jfCableDetect").disabled=false;jfCableSelect.disabled=!jfCableSelect.value;
      const reason=error?.name==="NotAllowedError"?(jfAudioMode.value==="system"?"Acesso ao VB-CABLE negado. Permita o microfone no navegador.":"Permissão de compartilhamento negada ou cancelada."):error?.name==="OverconstrainedError"||error?.name==="NotFoundError"?(jfAudioMode.value==="system"?"VB-CABLE indisponível. Clique em Detectar VB-CABLE novamente.":"Nenhuma fonte de compartilhamento disponível."):error?.name==="NotReadableError"?"Dispositivo de áudio ocupado ou inacessível.":error?.name==="NotSupportedError"?"Este navegador não oferece esse modo de captura.":"Não foi possível iniciar a captura ("+(error?.name||"erro desconhecido")+").";
      setStatus(reason);
    }
  };
  async function stopTransmission() {
    // Notifica cada ouvinte de forma direcionada.
    for (const id of [...peers.keys()]) sendSignal(id, { type: 'transmission-stopped' });
    socket.emit('transmission-stopped', { room });
    socket.emit('clear-track', { room });
    jfRenderMiniDj(null);
    resetSession(); if (spotifyPollTimer) clearInterval(spotifyPollTimer); setStatus('Transmissão encerrada.');
  }
  $("stop").onclick = stopTransmission;
  function jfLeaveCurrentRoom({notifyServer=true,reason=""}={}){
    if(!joined)return;
    const leavingRoom=room;
    invalidateSpotifyPoll();
    if(isSender){
      if(notifyServer)stopTransmission();
      else{resetSession();if(spotifyPollTimer)clearInterval(spotifyPollTimer);}
    }else resetSession();
    if(notifyServer)socket.emit("leave-room",{room:leavingRoom});
    window.dispatchEvent(new Event("jf-dance-room-left"));
    joined=false;room="";shareWrap.hidden=true;if(location.pathname!=="/")history.replaceState({}, "", "/");
    try{sessionStorage.removeItem("jfSpotifyReturnRoom");sessionStorage.removeItem("jfSpotifyReturnPassword");}catch(_){}jfRoomOwnerId=null;jfRoomOwner=false;
    $("room").value="";
    $("remoteAudio").pause();$("remoteAudio").srcObject=null;
    jfRenderMiniDj(null);renderTrack(null);
    $("roomCount").textContent="Ainda não entrou em uma sala.";
    $("role").textContent="Entre na sala para começar.";
    $("jfChatWindow").hidden=true;$("jfChatLauncher").classList.remove("has-unread");
    jfPeerProfiles.clear();jfPeerSkins.clear();
    jfRenderPeople();jfRenderChat([]);
    jfUpdateRoomView();jfSyncRoomOwnership();jfUpdateChatControls();jfUpdateSuggestionControls();
    setStatus(reason||(socket.connected?"Você saiu da sala. Crie ou entre em outra sala.":"Desconectado do servidor."));
  }
  $("jfLeaveRoom").onclick=()=>jfLeaveCurrentRoom();
  // Browser Back changes the viewed page; it must not silently leave the listening room.
  // Leaving is an explicit action (or a server kick), not a side effect of navigation.
  window.addEventListener("popstate",()=>{if(joined)jfUpdateRoomView();});
  socket.on("room-kicked",({room:kickedRoom,message}={})=>{
    if(joined&&room===kickedRoom)jfLeaveCurrentRoom({notifyServer:false,reason:message||"Você foi removido desta sala."});
  });
  socket.on("room-kick-result",({ok,message}={})=>{
    setStatus(message||(ok?"Participante expulso.":"Não foi possível expulsar."));
  });
  $("spotifyDisconnect").onclick = async () => {
    invalidateSpotifyPoll();
    try { await fetch('/api/spotify/logout', { method: 'POST' }); } catch (_) {}
    spotifyConnected = false; $("spotifyConnect").hidden = false; $("spotifyDisconnect").hidden = true;
    $("spotifyStatus").textContent = 'Spotify desconectado.';
    if (spotifyPollTimer) clearInterval(spotifyPollTimer);
    spotifyPollTimer = null;
    renderTrack(null);
    if (joined && jfRoomOwner) socket.emit('clear-track', { room });
  };
  $("pauseCmd").onclick = () => socket.emit('room-command', { room, command: 'pause' });
  $("nextCmd").onclick = () => socket.emit('room-command', { room, command: 'next' });
  socket.on('room-command', ({command}) => {
    $("commandStatus").textContent = command === 'pause' ? 'O transmissor pediu para pausar a música.' : 'O transmissor pediu para passar à próxima música.';
    setStatus('Comando recebido. O controle da música ainda é manual neste protótipo.', true);
  });
  let jfSuggestionEnabled=true,jfSelectedSong=null,jfSongSearchTimer=null,jfSongSearchSeq=0,jfSongPending=false;
  function jfSongStatus(message){$("jfSuggestionStatus").textContent=message;}
  function jfUpdateSuggestionControls(){
    $("jfSendSuggestion").disabled=!joined||jfSongPending||$("jfSuggestionText").value.trim().length<2;
    $("jfConfirmSong").disabled=!joined||jfSongPending||!jfSelectedSong;
    if(!joined)jfSongStatus("Entre na sala para sugerir uma música.");
  }
  function jfSelectSong(song){
    jfSelectedSong=song;
    $("jfSongResults").replaceChildren();
    $("jfSongConfirmation").hidden=false;
    $("jfSongChosen").textContent=song.title+" — "+song.artist;
    jfSongStatus("Confira a música e clique em Confirmar pedido.");
    jfUpdateSuggestionControls();
  }
  async function jfSearchSongs(){
    const q=$("jfSuggestionText").value.trim();
    const seq=++jfSongSearchSeq;
    jfSelectedSong=null;
    $("jfSongConfirmation").hidden=true;
    const results=$("jfSongResults");results.replaceChildren();
    if(!joined||q.length<2){jfUpdateSuggestionControls();return;}
    jfSongStatus("Procurando músicas no catálogo...");
    try{
      const response=await fetch("/api/music/search?q="+encodeURIComponent(q),{cache:"no-store"});
      const body=await response.json();
      if(seq!==jfSongSearchSeq)return;
      if(!response.ok)throw Error(body.error||"Busca indisponível.");
      const tracks=Array.isArray(body.tracks)?body.tracks:[];
      if(!tracks.length){jfSongStatus("Nenhuma faixa encontrada. Tente o nome do artista e da música.");return;}
      jfSongStatus("Selecione a música desejada:");
      for(const song of tracks){
        const button=document.createElement("button");button.type="button";button.className="jf-song-result";
        if(song.artwork&&/^https:\/\//.test(song.artwork)){
          const img=document.createElement("img");img.src=song.artwork;img.alt="Capa do álbum";img.loading="lazy";button.append(img);
        }
        const names=document.createElement("span"),title=document.createElement("strong"),artist=document.createElement("small");
        title.textContent=song.title;artist.textContent=song.artist;
        names.append(title,artist);button.append(names);
        button.addEventListener("click",()=>jfSelectSong(song));results.append(button);
      }
    }catch(error){if(seq===jfSongSearchSeq)jfSongStatus(error.message||"Falha na busca.");}
  }
  $("jfReceiveSuggestions").addEventListener("change",()=>{
    jfSuggestionEnabled=$("jfReceiveSuggestions").checked;
    socket.emit("suggestion-settings",{room,enabled:jfSuggestionEnabled});
    jfSongStatus(jfSuggestionEnabled?"Solicitando ativação da fila automática...":"Fila automática desativada.");
  });
  $("jfSuggestionText").addEventListener("input",()=>{
    clearTimeout(jfSongSearchTimer);++jfSongSearchSeq;
    jfSelectedSong=null;$("jfSongConfirmation").hidden=true;$("jfSongResults").replaceChildren();
    if(!jfSongPending && joined)jfSongStatus("Pesquise e selecione uma música do catálogo.");
    jfUpdateSuggestionControls();
    if(joined&&$("jfSuggestionText").value.trim().length>=2)jfSongSearchTimer=setTimeout(jfSearchSongs,350);
  });
  $("jfSuggestionText").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();jfSearchSongs();}});
  $("jfSendSuggestion").addEventListener("click",jfSearchSongs);
  $("jfCancelSong").addEventListener("click",()=>{
    jfSelectedSong=null;$("jfSongConfirmation").hidden=true;
    jfSongStatus("Escolha outra música para sugerir.");
    jfSearchSongs();
  });
  $("jfConfirmSong").addEventListener("click",()=>{
    if(!joined||jfSongPending||!jfSelectedSong)return;
    const suggestion=(jfSelectedSong.title+" — "+jfSelectedSong.artist).slice(0,180);
    jfSongPending=true;jfUpdateSuggestionControls();
    socket.emit("music-suggestion",{room,suggestion});
    jfSongStatus("Pedido confirmado. Aguardando o Spotify do DJ adicionar à fila...");
    $("jfSongConfirmation").hidden=true;$("jfSongResults").replaceChildren();
  });
  socket.on("music-queued",({title,artist,fromName}={})=>{
    const description=String(title||"Música")+" — "+String(artist||"");
    jfSongPending=false;jfSelectedSong=null;jfUpdateSuggestionControls();
    jfSongStatus("✓ Música adicionada à fila do Spotify: "+description);
    if(isSender){
      $("jfPopupSong").textContent=description.slice(0,180);
      $("jfPopupFrom").textContent="Adicionada automaticamente · Pedido de "+String(fromName||"Ouvinte").slice(0,24);
      $("jfSuggestionPopup").hidden=false;
    }
  });
  socket.on("suggestion-settings-result",({enabled,error}={})=>{
    // O servidor informa o estado efetivo; não desmarca uma preferência do DJ
    // quando ele ainda não começou a transmitir.
    $("jfReceiveSuggestions").checked=jfSuggestionEnabled;
    if(error)jfSongStatus(error);
    else if(enabled)jfSongStatus("Fila automática ativada: pedidos entram no Spotify do DJ.");
    else if(!jfSuggestionEnabled)jfSongStatus("Fila de pedidos desativada.");
  });
  socket.on("music-suggestion-error",({error}={})=>{
    jfSongPending=false;jfUpdateSuggestionControls();
    jfSongStatus(String(error||"Não foi possível adicionar a música à fila."));
  });
  // Ambos os controles dispensam somente o aviso, sem mexer na fila Spotify.
  const jfDismissSongNotice=()=>{$("jfSuggestionPopup").hidden=true;};
  $("jfSuggestionDone")?.addEventListener("click",jfDismissSongNotice);
  $("jfCloseSuggestion")?.addEventListener("click",jfDismissSongNotice);
  // IDs dos participantes da sala são mantidos mesmo antes de começar a transmissão.
  const knownPeers = new Set();
  socket.on('joined-room', ({peers: ids = []}) => { knownPeers.clear(); ids.forEach(id => knownPeers.add(id)); });
  socket.on('peer-joined', ({id}) => knownPeers.add(id));
  socket.on('peer-left', ({id}) => knownPeers.delete(id));
  socket.on('disconnect', () => knownPeers.clear());

  // Perfil local e temas visuais: mudanças isoladas nesta branch de teste.
  const jfThemes={y2k:["#ff78d2","#70f4ff","#5656a8"],pastel:["#F4B8D8","#B8E8E0","#8B80B8"],lavender:["#DCCBFF","#B9D5FF","#8272B8"],peach:["#FFC9B9","#FFE2A9","#B86E72"],mint:["#BDEFD9","#D5F4C7","#5B9C88"],"baby-pink":["#F8C8DC","#FFE3EE","#B86D91"],ocean:["#65cfff","#8fffe0","#245b9b"],sunset:["#ff986b","#ffd166","#9a3d7a"],lime:["#c4ff5e","#62ffd3","#416b68"],mono:["#f0f0f0","#aeb8c7","#626c7b"],aero:["#36c9e4","#b1fff0","#087fb5"],classic:["#316ac5","#d6e8f8","#7ba6d8"],kodoku:["#ffffff","#d8d8d8","#777777"],tsimiomi:["#ff3324","#d7d7d7","#7d0505"]};
  let jfProfile={name:"Ouvinte",avatar:"",motto:"",bubbleStyle:"classic",wardrobe:{hat:"nenhum",glasses:"nenhum",headphones:"nenhum",outfit:"padrao"}};
  const jfPeerProfiles=new Map();
  const jfPeerClientIds=new Map();
  const jfPeerRegistered=new Map();
  const jfPeerSkins=new Map();
  window.jfDanceBridge={
    socket,
    getRoom:()=>joined?room:null,
    getProfile:()=>jfProfile,
    getPeerProfile:id=>jfPeerProfiles.get(id),
    getPeerIds:()=>[...jfPeerProfiles.keys()],
    getPeerClientId:id=>jfPeerClientIds.get(id)||null,
    getSkin:()=>jfMySkin(),
    getPeerSkin:id=>jfPeerSkins.get(id)||"default"
  };
  let jfLocalHeroPreview=false;
  function jfMySkin(){return jfLocalHeroPreview||document.getElementById("jfMiniDj")?.classList.contains("jf-homelander")?"capitao-patria":"default";}
  function jfPublishOwnSkin(){
    if(joined&&!jfLocalHeroPreview)socket.emit("avatar-skin-set",{skin:jfMySkin()});
    jfRenderPeople();
  }
  window.addEventListener("jf-admin-skin-changed",jfPublishOwnSkin);
  window.addEventListener("jf-local-skin-preview",event=>{
    jfLocalHeroPreview=Boolean(event.detail?.enabled);
    jfRenderPeople();
  });
  socket.on("avatar-skin-update",({id,skin}={})=>{
    if(!id)return;
    jfPeerSkins.set(id,skin==="capitao-patria"?"capitao-patria":"default");
    jfRenderPeople();
  });
  socket.on("avatar-skin-error",({message}={})=>setStatus(message||"Skin não autorizada."));
  try{const saved=JSON.parse(localStorage.getItem("junto_profile")||"{}");jfProfile.name=String(saved.name||"Ouvinte").slice(0,24);jfProfile.avatar=typeof saved.avatar==="string"?saved.avatar:"";jfProfile.motto=String(saved.motto||"").slice(0,90);jfProfile.bubbleStyle=["classic","pink","blue","green","dark"].includes(saved.bubbleStyle)?saved.bubbleStyle:"classic";if(saved.wardrobe)jfProfile.wardrobe=saved.wardrobe;}catch(_){}
  let jfAccountLoaded=false;
  let jfPendingWardrobeSave=false;
  let jfProfileSaveQueue=Promise.resolve();
  window.addEventListener("jf-wardrobe-save",event=>{
    if(!jfAccountLoaded)jfPendingWardrobeSave=true;
    jfProfile.wardrobe=event.detail?.wardrobe||{hat:"nenhum",glasses:"nenhum",headphones:"nenhum",outfit:"padrao"};
    try{localStorage.setItem("junto_profile",JSON.stringify(jfProfile));}catch(_){}
    if(joined)socket.emit("profile-update",{profile:jfProfile});
    if(jfCanUseFriends())jfPersistAccountProfile();
    jfNotifyTransmitterAppearance();
    jfRenderPeople();
  });
  function jfPersistAccountProfile(){
    if(!jfCanUseFriends())return Promise.resolve();
    const body=JSON.stringify({profile:jfProfile});
    // Serializar gravações: uma resposta lenta não pode restaurar um traje antigo.
    jfProfileSaveQueue=jfProfileSaveQueue.then(async()=>{
    try{
      const response=await fetch("/api/account/profile",{
        method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},
        body
      });
      if(!response.ok)throw Error("Não foi possível salvar sua conta.");
      const data=await response.json();
      jfAccount=data.profile;
      const status=document.getElementById("jfProfileStatus");
      if(status)status.textContent="Perfil salvo na sua conta.";
    }catch(error){
      const status=document.getElementById("jfProfileStatus");
      if(status)status.textContent="Falha ao salvar na conta. Tente novamente.";
      setStatus("Não foi possível salvar o traje/perfil na conta. Abra Trajes e salve novamente.");
    }
    });
    return jfProfileSaveQueue;
  }
  function jfUpdateFavoriteButton(){
    const button=$("spotifyFavorite");
    if(!button)return;
    button.hidden=!spotifyConnected||!currentTrack||!/^spotify:track:[A-Za-z0-9]{22}$/.test(String(currentTrack.uri||""));
    button.disabled=Boolean(jfSavingFavorite);
  }
  function jfApplyTheme(name,color){
    let t=jfThemes[name]||jfThemes.classic;
    if(name==="custom"){
      const hex=/^#[0-9a-f]{6}$/i.test(color||"")?color:"#ff78d2";
      t=[hex,hex,"#252447"];
    }
    document.documentElement.dataset.jfTheme=name;document.documentElement.dataset.jfKodokuPoster=$("jfKodokuPoster")?.checked?"on":"off";document.documentElement.style.setProperty("--jf-primary",t[0]);document.documentElement.style.setProperty("--jf-secondary",t[1]);document.documentElement.style.setProperty("--jf-glow",t[2]);
    document.documentElement.style.setProperty("--pink",t[0]);document.documentElement.style.setProperty("--cyan",t[1]);document.documentElement.style.setProperty("--jf-aero-blur",$("jfAeroBlur")?.checked?"5px":"0px");
    window.JFThemeBridge?.apply({name,color,blur:$("jfAeroBlur")?.checked||false,kodokuPoster:$("jfKodokuPoster")?.checked||false});
  }
  function jfSaveTheme(){
    const name=$("jfTheme").value,color=$("jfColor").value;jfApplyTheme(name,color);
    try{localStorage.setItem("junto_theme",JSON.stringify({name,color,blur:$("jfAeroBlur")?.checked||false,kodokuPoster:$("jfKodokuPoster")?.checked||false}));}catch(_){}
  }
  function jfRenderAvatar(){
    $("jfAvatarPreview").hidden=!jfProfile.avatar;$("jfAvatarPlaceholder").hidden=!!jfProfile.avatar;
    if(jfProfile.avatar)$("jfAvatarPreview").src=jfProfile.avatar;
    const topAvatar=$("jfTopAvatar"),topPlaceholder=$("jfTopAvatarPlaceholder");topAvatar.hidden=!jfProfile.avatar;topPlaceholder.hidden=!!jfProfile.avatar;if(jfProfile.avatar)topAvatar.src=jfProfile.avatar;
  }
  let jfAccount=null;
  let jfAccountConfigured=false;
  let jfIncomingRequests=[];
  let jfFriends=[];
  const jfRegisteredPeers=new Map();
  function jfCanUseFriends(){return Boolean(jfAccount?.id);}
  function jfUpdateUsernamePreview(){
    const input=$("jfUsername"),preview=$("jfUsernamePreview");if(!input||!preview)return;
    const value=String(input.value||"").trim().replace(/^@/,"").toLowerCase();
    preview.textContent=/^[a-z0-9_]{3,24}$/.test(value)?"Seu perfil público ficará em /u/"+value:"Use de 3 a 24 letras, números ou _ para formar seu link público.";
  }
  async function jfFetchAccount(){
    try{
      const res=await fetch("/api/account/status",{credentials:"same-origin",cache:"no-store"});
      const data=await res.json();
      jfAccountConfigured=Boolean(data.configured);
      jfAccount=data.loggedIn?data.profile:null;
      $("jfGoogleLogin").hidden=!Boolean(data.googleConfigured)||!!jfAccount;
      $("jfGoogleLogout").hidden=!jfAccount;
      $("jfEntryAccountLoggedIn").hidden=!jfAccount;
      $("jfEntryAccountHint").hidden=!!jfAccount;
      // Se já está autenticado, nenhuma opção de login fica visível.
      // Ao sair da conta, o reload volta à primeira janela com o botão.
      if(jfAccount){
        jfProfile.name=jfAccount.name||"Macaco";
        jfProfile.avatar=jfAccount.avatar||"";
        jfProfile.motto=jfAccount.motto||"";
        // Uma escolha feita durante o carregamento da conta tem prioridade.
        if(!jfPendingWardrobeSave)jfProfile.wardrobe=jfAccount.wardrobe||jfProfile.wardrobe;
        try{localStorage.setItem("junto_profile",JSON.stringify(jfProfile));}catch(_){}
        window.dispatchEvent(new CustomEvent("jf-local-profile-updated",{detail:{wardrobe:jfProfile.wardrobe}}));
        $("jfName").value=jfProfile.name;$("jfMotto").value=jfProfile.motto;
        $("jfUsernameEditor").hidden=false;$("jfUsername").value=jfAccount.username||"";jfUpdateUsernamePreview();
        jfRenderAvatar();
        if(joined)socket.emit("profile-update",{profile:jfProfile});
        socket.emit("friends-list");
      }
    }catch(e){
      jfAccount=null;jfAccountConfigured=false;
      $("jfGoogleLogin").hidden=true;
      $("jfGoogleLogout").hidden=true;
      $("jfEntryAccountLoggedIn").hidden=true;
      $("jfEntryAccountHint").hidden=false;
      $("jfUsernameEditor").hidden=true;
    }
    jfAccountLoaded=true;
    if(jfPendingWardrobeSave&&jfCanUseFriends()){
      jfPendingWardrobeSave=false;
      void jfPersistAccountProfile();
    }
    jfRenderPeople();jfRenderFriends();
  }
  $("jfGoogleLogout").addEventListener("click",async()=>{
    await fetch("/api/account/logout",{method:"POST"});
    location.reload();
  });
  function jfIsFriendOnline(friend){return Boolean(friend.room);}
  function jfFriendPhoto(person){
    const box=document.createElement("div");box.className="jf-friend-photo";
    // Nunca buscar ou mostrar a foto do Google.
    if(person.avatar&&/^data:image\/(png|jpeg|webp);base64,/i.test(person.avatar)){
      const img=document.createElement("img");img.src=person.avatar;img.alt="";box.appendChild(img);
    }else box.textContent=String(person.name||"?").slice(0,1).toUpperCase();
    return box;
  }
  function jfRenderPeople(){
    window.dispatchEvent(new Event("jf-room-people-update"));
    const list=$("jfPeople");list.replaceChildren();
    if(!joined){const p=document.createElement("p");p.className="small";p.textContent="Entre em uma sala para ver os participantes.";list.appendChild(p);return;}
    // Render a single entry for each browser tab, not each transient Socket.IO ID.
    // Keep separate people who happen to choose the same nickname.
    const active=new Map();
    const all=[...jfPeerProfiles.entries(),...(socket.id?[[socket.id,jfProfile]]:[])];
    for(const [id,p] of all){
      if(id===socket.id)continue;
      const clientId=jfPeerClientIds.get(id);
      active.set(clientId?"client:"+clientId:"socket:"+id,[id,p]);
    }
    if(socket.id)active.set("client:"+jfClientId,[socket.id,jfProfile]);
    const unique=[...active.values()];
    if(!unique.length){const p=document.createElement("p");p.className="small";p.textContent="Você está na sala.";list.appendChild(p);return;}
    for(const [id,p] of unique){
      const card=document.createElement("div");card.className="jf-person";
      card.dataset.jfMonkey="true";
      card.dataset.wardrobe=JSON.stringify(p.wardrobe||{});
    card.dataset.skin=id===socket.id?jfMySkin():(jfPeerSkins.get(id)||"default");
      const monkey=document.createElement("div");monkey.className="jf-member-monkey";card.appendChild(monkey);
      /* A identidade visual principal do participante é sempre seu macaco 3D. */
      const details=document.createElement("div");details.className="jf-person-details";const label=document.createElement("strong");label.textContent=(p.name||"Ouvinte")+(id===socket.id?" (você)":"")+(id===jfRoomOwnerId?" 👑":"");details.appendChild(label);
      if(p.motto){const motto=document.createElement("span");motto.className="jf-motto";motto.textContent=p.motto;details.appendChild(motto);}
      const status=document.createElement("span");status.className="jf-friend-status online";status.innerHTML="<i></i> Online na sala";details.appendChild(status);card.appendChild(details);
      if(id!==socket.id){
        const actions=document.createElement("div");actions.className="jf-person-actions";
        const request=document.createElement("button");request.type="button";request.className="btn secondary jf-friend-request";request.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="7" r="4"></circle><path d="M2.5 20v-2a6.5 6.5 0 0 1 13 0v2"></path><path d="M19 8v8M15 12h8"></path></svg>';request.title="Enviar solicitação de amizade";request.setAttribute("aria-label","Enviar solicitação de amizade para "+(p.name||"Ouvinte"));
        const sameName=false; // Nomes públicos não são identidades.
        const already=false; // Amizades reais são verificadas pelo servidor.
        const pending=jfOutgoingRequests.has(id);
        if(!jfCanUseFriends()||!jfPeerRegistered.get(id)){request.disabled=true;request.title=!jfCanUseFriends()?"Entre com Google para adicionar amigos":"O participante está como visitante";}
        else if(already){request.textContent="✓";request.disabled=true;request.title="Já está na sua lista de amigos";}
        else if(pending){request.disabled=true;request.title="Solicitação já enviada ou recebida";}
        request.addEventListener("click",()=>{if(!joined||!room||!jfCanUseFriends()||!jfPeerRegistered.get(id))return;jfOutgoingRequests.add(id);socket.emit("friend-request",{targetId:id});jfRenderPeople();});
        actions.appendChild(request);
        if(jfRoomOwner){
          const kick=document.createElement("button");
          kick.type="button";
          kick.className="btn secondary jf-room-kick";
          kick.textContent="✕";
          kick.title="Expulsar este participante da sala";
          kick.setAttribute("aria-label","Expulsar "+String(p.name||"Ouvinte"));
          kick.addEventListener("click",()=>{
            if(!joined||!jfRoomOwner||id===socket.id)return;
            if(confirm("Expulsar "+String(p.name||"Ouvinte")+" desta sala?")){
              socket.emit("room-kick",{targetId:id});
            }
          });
          actions.appendChild(kick);
        }
        card.appendChild(actions);
      }
      card.tabIndex=0;list.appendChild(card);
    }
  }
  let jfOutgoingRequests=new Set();
  function jfFriendCard(person,{request=false,drawer=false}={}){
    const row=document.createElement("div");row.className="jf-friend-compact";
    row.appendChild(jfFriendPhoto(person));
    const name=document.createElement("span");name.className="jf-friend-name";name.textContent=person.name||"Macaco";
    row.appendChild(name);
    if(request){
      const accept=document.createElement("button");accept.className="btn";accept.textContent="✓";accept.title="Aceitar";
      accept.onclick=()=>socket.emit("friend-request-response",{fromAccountId:person.id,accepted:true});
      const refuse=document.createElement("button");refuse.className="btn secondary";refuse.textContent="✕";refuse.title="Recusar";
      refuse.onclick=()=>socket.emit("friend-request-response",{fromAccountId:person.id,accepted:false});
      row.append(accept,refuse);
    }else{
      if(person.username){
        const profile=document.createElement("a");profile.className="btn secondary";profile.textContent="Perfil";profile.href="/u/"+encodeURIComponent(person.username);profile.title="Ver perfil público de @"+person.username;
        row.appendChild(profile);
      }
      const follow=document.createElement("button");follow.className="btn";follow.textContent="Seguir";
      follow.disabled=!person.room;
      follow.title=person.room?"Seguir para a sala":"Amigo offline";
      follow.onclick=()=>{
        if(!person.room)return;
        if(!drawer)closeFriendsModal();
        else {$("jfFriendsDrawer").hidden=true;$("jfFriendsLauncher").setAttribute("aria-expanded","false");}
        openJoinRoomModal();$("jfExistingRoomName").value=person.room;
        $("jfExistingRoomPassword").value="";
      };
      const remove=document.createElement("button");remove.className="btn secondary";remove.textContent="×";
      remove.title="Remover amigo";remove.setAttribute("aria-label","Remover "+person.name);
      remove.onclick=()=>{if(confirm("Remover "+person.name+" dos amigos?"))socket.emit("friend-remove",{accountId:person.id});};
      row.append(follow,remove);
    }
    return row;
  }
  function jfRenderIncomingRequests(){
    const count=jfCanUseFriends()?jfIncomingRequests.length:0;
    for(const id of ["jfRequestCount","jfDrawerRequestCount"]){const el=$(id);el.textContent=String(count);el.hidden=!count;}
    $("jfFriendsUnread").style.display=count?"block":"none";
    for(const id of ["jfIncomingRequests","jfDrawerRequestsList"]){
      const list=$(id);list.replaceChildren();
      if(!jfCanUseFriends()){const msg=document.createElement("p");msg.className="small";msg.textContent="Entre com Google para receber solicitações.";list.appendChild(msg);continue;}
      if(!count){const msg=document.createElement("p");msg.className="small";msg.textContent="Nenhuma solicitação pendente.";list.appendChild(msg);}
      else for(const req of jfIncomingRequests)list.appendChild(jfFriendCard(req,{request:true}));
    }
  }
  function jfRenderFriends(){
    $("jfFriendsGuest").hidden=jfCanUseFriends();
    const googleGuestLink=$("jfFriendsGuest").querySelector("a");
    googleGuestLink.hidden=!jfAccountConfigured;
    $("jfFriendsStatus").textContent=!jfCanUseFriends()?(jfAccountConfigured?"Faça login para desbloquear as amizades.":"Cadastro em preparação: Google e banco de dados ainda não configurados."):"Suas amizades ficam salvas na conta.";
    const list=$("jfFriendsList");list.replaceChildren();
    if(!jfCanUseFriends()){const p=document.createElement("p");p.className="small";p.textContent="Visitantes não podem usar amizades.";list.appendChild(p);}
    else if(!jfFriends.length){const p=document.createElement("p");p.className="small";p.textContent="Nenhum amigo ainda. Envie uma solicitação na lista de participantes.";list.appendChild(p);}
    else for(const f of jfFriends)list.appendChild(jfFriendCard(f));
    jfRenderIncomingRequests();
    jfRenderDrawerFriends();
  }
  function jfRenderDrawerFriends(){
    const list=$("jfDrawerFriendsList");if(!list)return;list.replaceChildren();
    if(!jfCanUseFriends()||!jfFriends.length){
      const p=document.createElement("p");p.className="small";
      p.textContent=jfCanUseFriends()?"Sua lista está vazia.":"Entre com Google para usar Amigos.";list.appendChild(p);
    }else for(const f of jfFriends)list.appendChild(jfFriendCard(f,{drawer:true}));
  }
  function jfSetFriendsTab(requests,drawer=false){
    const ids=drawer?["jfDrawerFriendsTab","jfDrawerRequestsTab"]:["jfFriendsTabList","jfRequestsTab"];
    const panes=drawer?["jfDrawerFriendsList","jfDrawerRequestsList"]:["jfFriendsPane","jfRequestsPane"];
    $(ids[0]).classList.toggle("active",!requests);$(ids[0]).setAttribute("aria-selected",String(!requests));
    $(ids[1]).classList.toggle("active",requests);$(ids[1]).setAttribute("aria-selected",String(requests));
    $(panes[0]).hidden=requests;$(panes[1]).hidden=!requests;
    if(requests)jfRenderIncomingRequests();else jfRenderDrawerFriends();
  }
  function closeFriendsModal(){$("jfFriendsModal").hidden=true;if(!document.querySelector(".jf-modal-backdrop:not([hidden])"))document.body.style.overflow="";}
  socket.on("friends-state",({friends=[],requests=[]}={})=>{
    if(!jfCanUseFriends())return;
    jfFriends=Array.isArray(friends)?friends:[];
    jfIncomingRequests=Array.isArray(requests)?requests:[];
    jfOutgoingRequests.clear();
    jfRenderFriends();
  });
  socket.on("friends-error",({message}={})=>{
    jfOutgoingRequests.clear();jfRenderPeople();
    $("jfFriendsStatus").textContent=message||"Falha no serviço de amizades.";
    setStatus(message||"Falha em amizades.");
  });
  socket.on("friends-notice",({message}={})=>{$("jfFriendsStatus").textContent=message||"Solicitação enviada.";});
  function jfInit(){
    $("jfName").value=jfProfile.name;$("jfMotto").value=jfProfile.motto||"";$("jfBubbleStyle").value=jfProfile.bubbleStyle||"classic";jfRenderAvatar();
    const openModal=id=>{const modal=$(id);if(modal){modal.hidden=false;document.body.style.overflow="hidden";const first=modal.querySelector("input,select,button");if(first)first.focus();}};
    const closeModal=id=>{const modal=$(id);if(modal)modal.hidden=true;if(!document.querySelector(".jf-modal-backdrop:not([hidden])"))document.body.style.overflow="";};
    $("jfOpenTheme").addEventListener("click",()=>openModal("jfThemeModal"));
    $("jfOpenFriends").addEventListener("click",()=>{jfRenderFriends();openModal("jfFriendsModal");});
    $("jfHomeSocial").addEventListener("click",()=>{jfRenderFriends();openModal("jfFriendsModal");});
    $("jfFriendsTabList").addEventListener("click",()=>jfSetFriendsTab(false));
    $("jfRequestsTab").addEventListener("click",()=>jfSetFriendsTab(true));
    $("jfFriendsLauncher").addEventListener("click",()=>{const open=$("jfFriendsDrawer").hidden;$("jfFriendsDrawer").hidden=!open;$("jfFriendsLauncher").setAttribute("aria-expanded",String(open));if(open){$("jfChatWindow").hidden=true;$("jfChatLauncher").setAttribute("aria-expanded","false");jfRenderDrawerFriends();}});
    $("jfFriendsDrawerClose").addEventListener("click",()=>{$("jfFriendsDrawer").hidden=true;$("jfFriendsLauncher").setAttribute("aria-expanded","false");});
    $("jfDrawerFriendsTab").addEventListener("click",()=>jfSetFriendsTab(false,true));
    $("jfDrawerRequestsTab").addEventListener("click",()=>jfSetFriendsTab(true,true));
    $("jfManageFriends").addEventListener("click",()=>{ $("jfFriendsDrawer").hidden=true; $("jfFriendsLauncher").setAttribute("aria-expanded","false");jfRenderFriends();openModal("jfFriendsModal");});

    $("jfOpenProfile").addEventListener("click",()=>openModal("jfProfileModal"));
    $("jfOpenOptions").addEventListener("click",()=>openModal("jfOptionsModal"));
    document.querySelectorAll("[data-close-modal]").forEach(button=>button.addEventListener("click",()=>closeModal(button.dataset.closeModal)));
    document.querySelectorAll(".jf-modal-backdrop").forEach(modal=>modal.addEventListener("click",event=>{if(event.target===modal)closeModal(modal.id);}));
    document.addEventListener("keydown",event=>{if(event.key==="Escape"){document.querySelectorAll(".jf-modal-backdrop:not([hidden])").forEach(modal=>closeModal(modal.id));}});
    let t={};try{t=JSON.parse(localStorage.getItem("junto_theme")||"{}");}catch(_){}
    $("jfTheme").value=(jfThemes[t.name]||t.name==="custom")?t.name:"classic";
    if(jfThemes[t.name])$("jfTheme").value=t.name;
    if(t.name==="custom")$("jfTheme").value="custom";
    if(/^#[0-9a-f]{6}$/i.test(t.color||""))$("jfColor").value=t.color;
    $("jfKodokuPoster").checked=Boolean(t.kodokuPoster);
    $("jfAeroBlur").checked=Boolean(t.blur);document.documentElement.style.setProperty("--jf-aero-blur",t.blur?"5px":"0px");
    jfApplyTheme($("jfTheme").value,$("jfColor").value);
    let options={};try{options=JSON.parse(localStorage.getItem("junto_options")||"{}");}catch(_){}
    const savedVolume=Number.isFinite(Number(options.volume))?Math.max(0,Math.min(100,Number(options.volume))):100;
    $("jfVolume").value=String(savedVolume);$("jfVolumeValue").textContent=`${savedVolume}%`;$("remoteAudio").volume=savedVolume/100;
    const allowedFonts=["Trebuchet MS","Arial","Verdana","Georgia","Courier New","Tahoma","system-ui"];
    const savedFont=allowedFonts.includes(options.font)?options.font:"Trebuchet MS";$("jfFont").value=savedFont;document.documentElement.style.setProperty("--jf-font-family",`"${savedFont}"`);
    $("jfAeroBlurOption").hidden=$("jfTheme").value!=="aero";
    $("jfKodokuPosterOption").hidden=$("jfTheme").value!=="kodoku";
    $("jfTheme").addEventListener("change",()=>{ $("jfAeroBlurOption").hidden=$("jfTheme").value!=="aero"; $("jfKodokuPosterOption").hidden=$("jfTheme").value!=="kodoku"; jfSaveTheme(); });$("jfColor").addEventListener("input",()=>{$("jfTheme").value="custom";$("jfAeroBlurOption").hidden=true;$("jfKodokuPosterOption").hidden=true;jfSaveTheme();});
    $("jfKodokuPoster").addEventListener("change",jfSaveTheme);
    $("jfAeroBlur").addEventListener("change",()=>{document.documentElement.style.setProperty("--jf-aero-blur",$("jfAeroBlur").checked?"5px":"0px");try{localStorage.setItem("junto_theme",JSON.stringify({name:$("jfTheme").value,color:$("jfColor").value,blur:$("jfAeroBlur").checked,kodokuPoster:$("jfKodokuPoster").checked}));}catch(_){} });
    $("jfVolume").addEventListener("input",()=>{const volume=Math.max(0,Math.min(100,Number($("jfVolume").value)||0));$("remoteAudio").volume=volume/100;$("jfVolumeValue").textContent=`${volume}%`;try{localStorage.setItem("junto_options",JSON.stringify({volume,font:$("jfFont").value}));}catch(_){} });
    $("jfFont").addEventListener("change",()=>{const font=$("jfFont").value;document.documentElement.style.setProperty("--jf-font-family",`"${font}"`);try{localStorage.setItem("junto_options",JSON.stringify({volume:Number($("jfVolume").value),font}));}catch(_){} });
    $("jfAvatarFile").addEventListener("change",()=>{
      const file=$("jfAvatarFile").files&&$("jfAvatarFile").files[0];if(!file)return;
      if(!file.type.startsWith("image/")||file.size>8*1024*1024){$("jfProfileStatus").textContent="Escolha uma imagem de até 8 MB.";return;}
      const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const c=document.createElement("canvas"),scale=Math.min(1,256/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));c.getContext("2d").drawImage(img,0,0,c.width,c.height);jfProfile.avatar=c.toDataURL("image/jpeg",.76);jfRenderAvatar();$("jfProfileStatus").textContent="Prévia pronta. Salve para aplicar.";};img.onerror=()=>{$("jfProfileStatus").textContent="Não foi possível ler essa imagem.";};img.src=String(reader.result||"");};reader.readAsDataURL(file);
    });
    $("jfUsername").addEventListener("input",jfUpdateUsernamePreview);
    $("jfSaveUsername").addEventListener("click",async()=>{
      const input=$("jfUsername"),button=$("jfSaveUsername"),status=$("jfUsernameStatus");
      const username=String(input.value||"").trim().replace(/^@/,"").toLowerCase();
      if(!jfCanUseFriends()){status.textContent="Entre na sua conta para alterar seu @.";return;}
      if(!/^[a-z0-9_]{3,24}$/.test(username)){status.textContent="Use de 3 a 24 letras, números ou _.";input.focus();return;}
      const previous=String(jfAccount.username||"");
      if(username===previous){status.textContent="Esse já é seu @ atual.";return;}
      button.disabled=true;status.textContent="Salvando seu novo @...";
      try{
        const response=await fetch("/api/account/username",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({username})});
        const data=await response.json();
        if(!response.ok)throw Error(data.error||"Não foi possível alterar seu @.");
        jfAccount=data.profile;
        input.value=jfAccount.username;jfUpdateUsernamePreview();
        status.textContent="Seu @ foi atualizado! Compartilhe /u/"+jfAccount.username;
        window.dispatchEvent(new CustomEvent("jf-account-username-updated",{detail:{username:jfAccount.username,previous}}));
        let currentPathUsername="";
        const routeParts=location.pathname.split("/");
        if(routeParts.length===3&&routeParts[1]==="u"){try{currentPathUsername=decodeURIComponent(routeParts[2]);}catch(_){}}
        if(currentPathUsername&&currentPathUsername.toLowerCase()===previous.toLowerCase())location.assign("/u/"+encodeURIComponent(jfAccount.username));
      }catch(error){status.textContent=error.message;}
      finally{button.disabled=false;}
    });
    $("jfSaveProfile").addEventListener("click",()=>{jfProfile.name=$("jfName").value.trim().replace(/\s+/g," ").slice(0,24)||"Ouvinte";jfProfile.motto=$("jfMotto").value.trim().replace(/\s+/g," ").slice(0,90);jfProfile.bubbleStyle=$("jfBubbleStyle").value;$("jfName").value=jfProfile.name;$("jfMotto").value=jfProfile.motto;try{localStorage.setItem("junto_profile",JSON.stringify(jfProfile));}catch(_){}if(joined){socket.emit("profile-update",{profile:jfProfile});}jfRenderPeople();$("jfProfileStatus").textContent=joined?"Perfil salvo e enviado à sala.":"Perfil salvo neste navegador.";if(jfCanUseFriends())jfPersistAccountProfile();});
  }
  socket.on("profile-update",({id,profile})=>{
    if(!id||id===socket.id||!profile)return;
    jfPeerProfiles.set(id,profile);
    jfRenderPeople();jfRenderFriends();jfNotifyTransmitterAppearance();
  });
  socket.on("peer-joined",({id,clientId,registered=false}={})=>{
    if(!id||id===socket.id)return;
    if(clientId)jfPeerClientIds.set(id,clientId);
    jfPeerRegistered.set(id,Boolean(registered));
    jfPeerProfiles.set(id,{name:"Ouvinte",avatar:"",motto:""});
    jfPresenceSound("enter");
    jfRenderPeople();jfRenderFriends();
  });
  socket.on("peer-left",({id})=>{jfPeerProfiles.delete(id);jfPeerClientIds.delete(id);jfPeerRegistered.delete(id);jfPeerSkins.delete(id);jfPresenceSound("leave");jfRenderPeople();jfRenderFriends();jfNotifyTransmitterAppearance();});
  socket.on("joined-room",({profiles={},avatarSkins={},clientIds={},registeredPeers={}})=>{
    jfPeerProfiles.clear();jfPeerSkins.clear();jfPeerClientIds.clear();jfPeerRegistered.clear();
    for(const [id,value] of Object.entries(registeredPeers))jfPeerRegistered.set(id,Boolean(value));
    for(const [id,p] of Object.entries(profiles))if(id!==socket.id)jfPeerProfiles.set(id,p);
    for(const [id,clientId] of Object.entries(clientIds))if(id!==socket.id&&clientId)jfPeerClientIds.set(id,clientId);
    for(const [id,skin] of Object.entries(avatarSkins))jfPeerSkins.set(id,skin==="capitao-patria"?"capitao-patria":"default");
    jfRenderPeople();jfRenderFriends();socket.emit("profile-update",{profile:jfProfile});
    if(!jfLocalHeroPreview)socket.emit("avatar-skin-set",{skin:jfMySkin()});
    jfNotifyTransmitterAppearance();
  });
  socket.on("disconnect",()=>{jfPeerProfiles.clear();jfPeerRegistered.clear();jfPeerClientIds.clear();jfPeerSkins.clear();jfRenderPeople();jfRenderChat([]);jfUpdateChatControls();});

  // Chat em tempo real da sala; textContent impede interpretar mensagens como HTML.
  function jfSetChatOpen(open){
    const windowEl=$("jfChatWindow"),launcher=$("jfChatLauncher");
    windowEl.hidden=!open;launcher.setAttribute("aria-expanded",String(open));if(open){$("jfFriendsDrawer").hidden=true;$("jfFriendsLauncher").setAttribute("aria-expanded","false");}
    launcher.setAttribute("aria-label",open?"Fechar chat da sala":"Abrir chat da sala");
    launcher.title=open?"Fechar chat da sala":"Abrir chat da sala";
    if(open){launcher.classList.remove("has-unread");$("jfChatUnread").removeAttribute("title");$("jfChatInput").focus();const log=$("jfChatLog");log.scrollTop=log.scrollHeight;}
  }
  $("jfChatLauncher").addEventListener("click",()=>jfSetChatOpen($("jfChatWindow").hidden));
  $("jfDanceChat")?.addEventListener("click",()=>{
    jfSetChatOpen($("jfChatWindow").hidden);
    if(!$("jfChatWindow").hidden)$("jfChatInput").focus();
  });
  $("jfChatClose").addEventListener("click",()=>jfSetChatOpen(false));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("jfChatWindow").hidden)jfSetChatOpen(false);});

  function jfRenderChat(messages){
    const log=$("jfChatLog");log.replaceChildren();
    if(!messages.length){const empty=document.createElement("p");empty.className="jf-chat-empty";empty.textContent=joined?"Nenhuma mensagem ainda. Que tal dar oi? ✦":"Entre em uma sala para começar a conversar ✦";log.appendChild(empty);return;}
    for(const message of messages) jfAppendChatMessage(message,false);
    log.scrollTop=log.scrollHeight;
  }
  function jfAppendChatMessage(message,scroll=true){
    const log=$("jfChatLog"),empty=log.querySelector(".jf-chat-empty");if(empty)empty.remove();
    const item=document.createElement("div");item.className="jf-chat-message";
    if(message.avatar){const avatar=document.createElement("img");avatar.className="jf-chat-avatar";avatar.src=message.avatar;avatar.alt="";item.appendChild(avatar);}
    else{const avatar=document.createElement("div");avatar.className="jf-chat-avatar";avatar.textContent="☺";item.appendChild(avatar);}
    const bubble=document.createElement("div");bubble.className="jf-chat-bubble";
    const meta=document.createElement("div");meta.className="jf-chat-meta";
    const name=document.createElement("strong");name.textContent=String(message.name||"Ouvinte").slice(0,24);meta.appendChild(name);
    const time=document.createElement("time");const date=new Date(Number(message.time)||Date.now());time.dateTime=date.toISOString();time.textContent=date.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});meta.appendChild(time);
    const body=document.createElement("p");body.className="jf-chat-text";body.textContent=String(message.text||"").slice(0,500);
    bubble.append(meta,body);item.appendChild(bubble);log.appendChild(item);
    while(log.children.length>50)log.firstElementChild.remove();
    if(scroll)log.scrollTop=log.scrollHeight;
  }
  function jfUpdateChatControls(){
    $("jfChatInput").disabled=!joined;$("jfChatSend").disabled=!joined||!$("jfChatInput").value.trim();
    $("jfChatStatus").textContent=joined?"Mensagens visíveis para as pessoas nesta sala.":"Entre em uma sala para enviar mensagens.";
  }
  const jfEmojiTray=$("jfChatEmojiTray"),jfEmojiToggle=$("jfChatEmojiToggle");
  jfEmojiToggle.addEventListener("click",()=>{
    const open=jfEmojiTray.hidden;
    jfEmojiTray.hidden=!open;
    jfEmojiToggle.setAttribute("aria-expanded",String(open));
    if(open) $("jfChatInput").focus();
  });
  jfEmojiTray.querySelectorAll("[data-emoji]").forEach(button=>button.addEventListener("click",()=>{
    const input=$("jfChatInput"),emoji=button.dataset.emoji;
    if(input.disabled)return;
    const start=input.selectionStart??input.value.length,end=input.selectionEnd??input.value.length;
    const next=input.value.slice(0,start)+emoji+input.value.slice(end);
    if(next.length>500)return;
    input.value=next;input.focus();
    const cursor=start+emoji.length;input.setSelectionRange(cursor,cursor);
    jfUpdateChatControls();
  }));
  $("jfChatInput").addEventListener("input",jfUpdateChatControls);
  $("jfChatForm").addEventListener("submit",event=>{
    event.preventDefault();const text=$("jfChatInput").value.trim().slice(0,500);if(!joined||!text)return;
    socket.emit("chat-send",{text});$("jfChatInput").value="";jfUpdateChatControls();$("jfChatInput").focus();
  });
  socket.on("chat-history",({messages=[]}={})=>jfRenderChat(Array.isArray(messages)?messages.slice(-50):[]));
  socket.on("chat-rate-limit",()=>{$("jfChatStatus").textContent="Você está enviando mensagens rápido demais. Aguarde alguns segundos.";});
  // Som de mensagem enviado pelo usuário (Habbo). O navegador pode exigir
  // uma interação anterior para permitir reprodução, por política de autoplay.
  const jfChatSound=new Audio("/habbo-message-mp.mp3");
  jfChatSound.preload="auto";
  jfChatSound.volume=.65;
  let lastChatSound=0;
  function jfChatNotificationSound(){
    if(Date.now()-lastChatSound<650)return;
    lastChatSound=Date.now();
    try{
      jfChatSound.pause();
      jfChatSound.currentTime=0;
      jfChatSound.play().catch(error=>console.debug("Som de mensagem bloqueado pelo navegador:",error));
    }catch(error){console.debug("Falha ao reproduzir notificação:",error);}
  }

  // Efeitos curtos de presença, sintetizados localmente (sem baixar arquivos).
  // O AudioContext é desbloqueado na primeira interação do usuário por política do navegador.
  let jfPresenceAudio=null;
  function jfUnlockPresenceAudio(){
    try{
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass)return;
      if(!jfPresenceAudio)jfPresenceAudio=new AudioContextClass();
      if(jfPresenceAudio.state==="suspended")void jfPresenceAudio.resume().catch(()=>{});
    }catch(error){console.debug("Áudio de presença indisponível:",error);}
  }
  document.addEventListener("pointerdown",jfUnlockPresenceAudio,{passive:true});
  document.addEventListener("keydown",jfUnlockPresenceAudio);
  let jfLastPresenceSound=0;
  function jfPresenceSound(kind){
    const now=Date.now();
    if(now-jfLastPresenceSound<180)return;
    jfLastPresenceSound=now;
    jfUnlockPresenceAudio();
    const ctx=jfPresenceAudio;
    if(!ctx)return;
    const play=()=>{
      if(ctx.state!=="running")return;
      const entering=kind==="enter";
      const notes=entering?[660,880]:[520,370];
      const start=ctx.currentTime+.015;
      notes.forEach((frequency,index)=>{
        const oscillator=ctx.createOscillator(),gain=ctx.createGain();
        oscillator.type="sine";
        oscillator.frequency.setValueAtTime(frequency,start+index*.105);
        gain.gain.setValueAtTime(.0001,start+index*.105);
        gain.gain.exponentialRampToValueAtTime(.075,start+index*.105+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,start+index*.105+.105);
        oscillator.connect(gain);gain.connect(ctx.destination);
        oscillator.start(start+index*.105);oscillator.stop(start+index*.105+.12);
      });
    };
    if(ctx.state==="running")play();
    else void ctx.resume().then(play).catch(()=>{});
  }
  socket.on("chat-message",message=>{
    if(joined&&message&&message.room===room){
      jfAppendChatMessage(message);
      if($("jfChatWindow").hidden){
        $("jfChatLauncher").classList.add("has-unread");
        $("jfChatUnread").title="Novas mensagens";
        if(message.senderId!==socket.id){
          jfChatNotificationSound();
        }
      }
    }
  });
  socket.on("joined-room",()=>jfUpdateChatControls());

  jfInit();jfRenderPeople();jfUpdateSuggestionControls();jfUpdateChatControls();jfFetchAccount();
  enableControls();
  refreshSpotifyStatus();
  setInterval(updateTrackProgress, 1000);
})();
