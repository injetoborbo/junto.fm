(() => {
  "use strict";
  // TV via LiveKit Cloud. Música continua usando seu transporte independente.
  const socket = window.jfSocialSocket;
  const dance = document.getElementById("jfOpenDance");
  if (!socket || !dance) return;
  // Bitrate de publicação global, não um custo por espectador.
  const VIDEO_MAX_HEIGHT = 1080;
  const VIDEO_MAX_FPS = 30; // captura de tela
  const VIDEO_LOCAL_MAX_FPS = 30; // 30 FPS reduz carga do encoder e tende a estabilizar a transmissão
  const VIDEO_SCREEN_BITRATE = 5000000; // mais detalhe em 1080p, mantendo um teto moderado
  const VIDEO_LOCAL_BITRATE = 5000000; // 1080p30 com menor pressão de upload que 8 Mbps/60 FPS

  const style = document.createElement("style");
  style.textContent = [
    "#jfTvLaunch.jf-tv-live img{filter:drop-shadow(0 0 6px #ff83c9) drop-shadow(0 2px 3px #0009)!important}",
    "body:not(.jf-in-room) #jfTvLaunch{display:none!important}",
    "#jfTvOverlay[hidden],#jfTvOverlay [hidden]{display:none!important}",
    "#jfTvOverlay{position:fixed;inset:0;z-index:12050;display:grid;place-items:center;padding:16px;background:#040514ae;backdrop-filter:blur(5px)}",
    "#jfTvOverlay .jf-tv-window{width:min(920px,100%);max-height:min(93dvh,900px);overflow:auto;border-radius:14px;border:2px solid var(--jf-secondary,#a2b5ff);background:linear-gradient(155deg,color-mix(in srgb,var(--jf-primary,#282e66) 40%,#111425),color-mix(in srgb,var(--jf-glow,#151935) 24%,#090d1b));box-shadow:0 24px 75px #000b,inset 0 1px #ffffff35;color:#f6f8ff;font-family:Tahoma,Verdana,Arial,sans-serif}",
    "#jfTvOverlay .jf-tv-head{background:linear-gradient(180deg,color-mix(in srgb,var(--jf-secondary,#8bbdfd) 75%,#fff),var(--jf-primary,#3562b0) 55%,color-mix(in srgb,var(--jf-primary,#20477f) 70%,#090d1b));padding:11px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:11px 11px 0 0;color:#fff}",
    "#jfTvOverlay .jf-tv-head strong{font-size:15px;text-shadow:0 1px 2px #122c70}",
    "#jfTvOverlay .jf-tv-close{background:#c73b58;border:1px solid #ffc3d4;border-radius:5px;color:#fff;font-weight:bold;font-size:15px;min-width:34px;min-height:30px;cursor:pointer}",
    "#jfTvOverlay .jf-tv-inner{padding:14px;display:grid;gap:11px}",
    "#jfTvOverlay .jf-tv-tabs{display:flex;gap:7px;flex-wrap:wrap}",
    "#jfTvOverlay .jf-tv-tabs button{flex:1;min-width:100px;background:color-mix(in srgb,var(--jf-primary,#252d56) 32%,#111527);border:1px solid var(--jf-secondary,#7c8bbf);color:#f5f7ff;border-radius:8px;padding:10px 8px;cursor:pointer;font-size:12px;font-weight:bold}",
    "#jfTvOverlay .jf-tv-tabs button[aria-selected=true]{background:var(--jf-primary,#4779c8);color:#fff;border-color:var(--jf-secondary,#a6d1ff)}",
    "#jfTvOverlay .jf-tv-screen{aspect-ratio:16/9;background:#070914;border-radius:9px;border:1px solid #55608c;display:grid;place-items:center;position:relative;min-height:185px;overflow:hidden}",
    "#jfTvOverlay .jf-tv-screen video,#jfTvOverlay .jf-tv-screen iframe,#jfTvOverlay #jfTvYoutubeWrapper{width:100%;height:100%;display:block;object-fit:contain}",
    "#jfTvOverlay #jfTvYoutubeWrapper iframe{pointer-events:none!important}",
    "#jfTvOverlay .jf-tv-youtube-shield{position:absolute;inset:0;z-index:3;display:grid;place-items:center;pointer-events:auto;background:linear-gradient(180deg,#0d123cdd,#090c26e9);color:#fff;text-align:center;font-size:15px;font-weight:bold;letter-spacing:.3px}",
    "#jfTvOverlay .jf-tv-youtube-shield span{border:1px solid #6679ae;border-radius:10px;background:#171d47ed;padding:14px 22px;box-shadow:0 8px 24px #0007}",
    "#jfTvOverlay .jf-tv-empty{text-align:center;display:grid;gap:7px;justify-items:center;padding:18px;color:#cbd3ec;font-size:13px}",
    "#jfTvOverlay .jf-tv-empty span{font-size:34px}",
    "#jfTvOverlay .jf-tv-tools{display:grid;gap:10px}",
    "#jfTvOverlay .jf-tv-tools label{display:grid;gap:5px;font-size:12px;font-weight:700}",
    "#jfTvOverlay .jf-tv-tools label.jf-tv-audio-choice{display:flex;align-items:center;gap:8px;font-weight:700}",
    "#jfTvOverlay .jf-tv-youtube-extras{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    "#jfTvOverlay .jf-tv-youtube-extras button{border:1px solid #8dafe3;border-radius:7px;background:#27477e;color:white;padding:8px 12px;cursor:pointer}",
    "#jfTvOverlay .jf-tv-recent{display:grid;gap:5px;margin-top:5px}",
    "#jfTvOverlay .jf-tv-request-panel{display:grid;gap:8px;border:1px solid #536c9c;border-radius:8px;padding:10px;background:color-mix(in srgb,var(--jf-primary,#101b3b) 40%,var(--jf-glow,#101b3b));color:var(--ink,#fff)}",
    "#jfTvOverlay .jf-tv-request-panel input{width:100%;min-width:0;padding:9px;border-radius:6px;border:1px solid #6979bc;background:#080f28;color:white}",
    "#jfTvOverlay .jf-tv-queue-item{display:flex;gap:7px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-bottom:1px solid #465b82;padding:7px 0;font-size:12px}",
    "#jfTvOverlay .jf-tv-queue-item button,#jfTvOverlay .jf-tv-request-panel>button{padding:7px 10px;border-radius:6px;background:var(--jf-primary,#3563a4);color:var(--ink,#fff);border:1px solid var(--jf-secondary,#87a9e2);cursor:pointer}",

    "#jfTvOverlay .jf-tv-recent button{width:100%;text-align:left;border:1px solid #536c9c;border-radius:6px;background:#172a55;color:white;padding:7px;cursor:pointer}",

    "#jfTvOverlay .jf-tv-audio-choice input{width:17px;height:17px;accent-color:#80b9ff}",
    "#jfTvOverlay input[type=url],#jfTvOverlay input[type=file]{width:100%;background:#090f2d;border:1px solid #6979bc;border-radius:7px;color:#fff;padding:10px;min-width:0;font-size:13px}",
    "#jfTvOverlay .jf-tv-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}",
    "#jfTvOverlay .jf-tv-actions button{border:1px solid var(--jf-secondary,#8dafe3);border-radius:7px;background:var(--jf-primary,#33589a);color:#fff;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;min-height:36px}",
    "#jfTvOverlay .jf-tv-actions button:disabled{opacity:.45;cursor:default}",
    "#jfTvOverlay .jf-tv-actions button.jf-tv-danger{background:#6b3156;border-color:#be7fa0}",
    "#jfTvOverlay .jf-tv-actions input[type=range]{flex:1 1 120px;min-width:90px;max-width:350px}",
    "#jfTvOverlay .jf-tv-note{font-size:11px;line-height:1.55;color:#bdc8e8;margin:0}",
    "#jfTvOverlay .jf-tv-status{padding:9px 10px;background:color-mix(in srgb,var(--jf-primary,#0b1735) 25%,#090d1b);border:1px solid var(--jf-secondary,#445c9a);border-radius:8px;color:#cfdef9;font-size:12px;line-height:1.5}",
    "#jfTvOverlay .jf-tv-people{display:grid;gap:9px;padding:10px 12px;border:1px solid color-mix(in srgb,var(--jf-secondary,#7c8bbf) 75%,#fff);border-radius:9px;background:linear-gradient(145deg,#121b38dd,#202b50aa);box-shadow:inset 0 1px #ffffff18}",
    "#jfTvOverlay .jf-tv-people-head{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#fff;font-size:12px;font-weight:800;letter-spacing:.3px}",
    "#jfTvOverlay .jf-tv-people-count{padding:3px 8px;border-radius:20px;background:#344b78;color:#dff7ff;font-size:11px}",
    "#jfTvOverlay .jf-tv-people-list{display:flex;flex-wrap:wrap;gap:7px}",
    "#jfTvOverlay .jf-tv-person{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%;padding:5px 9px 5px 6px;border:1px solid #6579a9;border-radius:20px;background:linear-gradient(180deg,#304a78,#1b2b50);color:#f3f7ff;font-size:11px;box-shadow:0 2px 0 #0a1227}",
    "#jfTvOverlay .jf-tv-person-avatar{display:grid;place-items:center;flex:0 0 23px;width:23px;height:23px;border-radius:50%;background:linear-gradient(145deg,#f7d36c,#df8eae);color:#30233f;font-weight:900;font-size:11px}",
    "#jfTvOverlay .jf-tv-person-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#jfTvOverlay .jf-tv-person-you{border-color:#f4d16e;box-shadow:0 0 0 1px #f4d16e55,0 2px 0 #0a1227}",
    "#jfTvOverlay .jf-tv-people-empty{margin:0;color:#bdc8e8;font-size:11px}",

    "#jfTvOverlay #jfChatLauncher{z-index:25!important;visibility:visible!important;pointer-events:auto!important}",
    "#jfTvOverlay #jfChatWindow{z-index:24!important;visibility:visible!important;pointer-events:auto!important}",
    "#jfTvOverlay .jf-tv-live-badge[hidden]{display:none!important}",
    "#jfTvOverlay .jf-tv-live-badge{display:inline-flex;align-items:center;background:#c51f34;color:#fff;border-radius:5px;padding:4px 7px;font:800 11px/1 Tahoma,Arial,sans-serif;letter-spacing:.6px;white-space:nowrap;box-shadow:0 1px 5px #0005}",
    "@media(max-width:540px){#jfTvOverlay{padding:5px}#jfTvOverlay .jf-tv-window{max-height:97dvh;border-radius:9px}#jfTvOverlay .jf-tv-inner{padding:9px;gap:8px}#jfTvOverlay .jf-tv-tabs button{min-width:70px;font-size:11px;padding:8px 4px}#jfTvOverlay .jf-tv-screen{min-height:165px}.jf-tv-dock #jfOpenDance,.jf-tv-dock #jfTvLaunch{font-size:11px}}"
  ].join("\n");
  style.textContent += "\n" + "#jfTvOverlay{padding:10px!important;background:#0006!important;backdrop-filter:none!important}\n#jfTvOverlay .jf-tv-window{width:min(1050px,100%);max-height:96dvh;border:2px solid #1b5eb6;border-radius:3px!important;background:#ece9d8!important;color:#1b2b22!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899,0 10px 30px #0008!important;font-family:Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-head{padding:5px 7px!important;min-height:31px;border-radius:0!important;background:linear-gradient(180deg,#3b80d5,#1b5eb6 55%,#154e9d)!important;color:#fff!important;border-bottom:1px solid #083c85!important}\n#jfTvOverlay .jf-tv-head strong{font:700 13px Tahoma,Verdana,Arial,sans-serif!important;text-shadow:0 1px 1px #123b72!important;color:#fff!important}\n#jfTvOverlay .jf-tv-close{min-width:23px!important;width:23px!important;height:21px!important;min-height:21px!important;padding:0!important;border:1px solid #fff!important;border-radius:2px!important;background:linear-gradient(#e98c84,#c63a2d 55%,#a8241b)!important;color:#fff!important;box-shadow:inset 1px 1px #ffc5b7,inset -1px -1px #7b170e!important;font:700 13px Tahoma!important}\n#jfTvOverlay .jf-tv-menu{display:flex;align-items:center;gap:0;padding:3px 8px;min-height:25px;background:#ece9d8;border-bottom:1px solid #aca899;color:#1b2b22;font:12px Tahoma,Verdana,Arial,sans-serif}\n#jfTvOverlay .jf-tv-menu span{padding:2px 11px;white-space:nowrap}\n#jfTvOverlay .jf-tv-inner{padding:8px!important;gap:7px!important;background:#ece9d8!important}\n#jfTvOverlay .jf-tv-tabs{gap:4px!important;padding:3px 0 6px;border-bottom:1px solid #c6c3b5}\n#jfTvOverlay .jf-tv-tabs button{flex:0 1 auto;min-width:0!important;padding:6px 11px!important;border:1px solid #7f9db9!important;border-radius:2px!important;background:linear-gradient(#fff,#f0f0e8 48%,#d9d9cd 50%,#ece9d8)!important;color:#1f2f44!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899!important;font:12px Tahoma,Verdana,Arial,sans-serif!important;text-shadow:none!important}\n#jfTvOverlay .jf-tv-tabs button[aria-selected=true]{background:#dce8f7!important;border-color:#316ac5!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #7f9db9!important;color:#123f79!important}\n#jfTvOverlay .jf-tv-screen{aspect-ratio:16/9;min-height:185px;border:2px solid #7f9db9!important;border-radius:0!important;background:#000!important;box-shadow:inset 1px 1px #333,inset -1px -1px #fff!important}\n#jfTvOverlay .jf-tv-empty{color:#e6e6e6!important;font:12px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-people{padding:7px 9px!important;gap:6px!important;border:1px solid #b6b4a5!important;border-radius:2px!important;background:#f7f6ed!important;box-shadow:inset 1px 1px #fff!important}\n#jfTvOverlay .jf-tv-people-head{color:#1b2b22!important;font:700 11px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-people-count{border-radius:2px!important;background:#dce8f7!important;color:#174b8f!important;border:1px solid #7f9db9!important}\n#jfTvOverlay .jf-tv-person{border:1px solid #7f9db9!important;border-radius:2px!important;background:linear-gradient(#fff,#e7e7dc)!important;color:#1b2b22!important;box-shadow:inset 1px 1px #fff!important;font:11px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-person-avatar{border-radius:2px!important;background:#dce8f7!important;color:#174b8f!important}\n#jfTvOverlay .jf-tv-tools{gap:7px!important}\n#jfTvOverlay .jf-tv-tools label{color:#1b2b22!important;font:700 11px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay input[type=url],#jfTvOverlay input[type=file],#jfTvOverlay .jf-tv-request-panel input{border:1px solid #7f9db9!important;border-radius:2px!important;background:#fff!important;color:#1b2b22!important;box-shadow:inset 1px 1px #aca899!important;font:12px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-actions button,#jfTvOverlay .jf-tv-queue-item button,#jfTvOverlay .jf-tv-request-panel>button,#jfTvOverlay .jf-tv-youtube-extras button{border:1px solid #7f9db9!important;border-radius:2px!important;background:linear-gradient(#fff,#f0f0e8 48%,#d9d9cd 50%,#ece9d8)!important;color:#1f2f44!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899!important;font:12px Tahoma,Verdana,Arial,sans-serif!important;text-shadow:none!important}\n#jfTvOverlay .jf-tv-actions button:active{background:#d8d8ca!important;box-shadow:inset 1px 1px #aca899,inset -1px -1px #fff!important}\n#jfTvOverlay .jf-tv-status{padding:5px 7px!important;border:1px solid #b6b4a5!important;border-radius:2px!important;background:#f7f6ed!important;color:#334b36!important;font:11px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-note,#jfTvOverlay .jf-tv-people-empty{color:#4f6350!important;font:11px Tahoma,Verdana,Arial,sans-serif!important}\n#jfTvOverlay .jf-tv-live-badge{border-radius:2px!important;background:#c51f34!important;font:800 10px Tahoma,Verdana,Arial,sans-serif!important;box-shadow:none!important}\n@media(max-width:540px){#jfTvOverlay .jf-tv-menu span{padding:2px 5px;font-size:10px}#jfTvOverlay .jf-tv-tabs button{padding:6px 7px!important}#jfTvOverlay .jf-tv-window{max-height:98dvh}}
#jfTvOverlay .jf-tv-window{display:grid!important;grid-template-columns:220px minmax(0,1fr) 300px;grid-template-rows:auto auto auto minmax(0,1fr);width:min(1580px,99vw)!important;max-height:97dvh!important;overflow:hidden!important}
#jfTvOverlay .jf-tv-head{grid-column:1/-1;grid-row:1}
#jfTvOverlay .jf-tv-menu{grid-column:1/-1;grid-row:2}
#jfTvOverlay .jf-tv-toolbar{grid-column:1/-1;grid-row:3;display:flex;align-items:center;gap:0;min-height:42px;padding:4px 8px;border-bottom:1px solid #7f9db9;background:linear-gradient(#fff,#e4e4dc);font:12px Tahoma,Verdana,Arial,sans-serif;overflow-x:auto}
#jfTvOverlay .jf-tv-toolbar a,#jfTvOverlay .jf-tv-toolbar-current{display:flex;align-items:center;gap:5px;padding:7px 10px;white-space:nowrap;border:1px solid transparent;color:#1f2f44;text-decoration:none}
#jfTvOverlay .jf-tv-toolbar a:hover{border-color:#7f9db9;background:#dce8f7}
#jfTvOverlay .jf-tv-toolbar-current{border:1px solid #7f9db9;border-radius:2px;background:linear-gradient(#fff,#dce8f7);font-weight:700}
#jfTvOverlay .jf-tv-left{grid-column:1;grid-row:4;display:flex;flex-direction:column;gap:10px;padding:10px 8px;background:linear-gradient(#dce8f7,#b9cfe9);border-right:1px solid #7f9db9;overflow:auto;font:12px Tahoma,Verdana,Arial,sans-serif;color:#1b2b22}
#jfTvOverlay .jf-tv-brand{display:grid;gap:2px;padding:6px 8px;border-bottom:1px solid #7f9db9;color:#174b8f}
#jfTvOverlay .jf-tv-brand strong{font-size:20px}
#jfTvOverlay .jf-tv-brand small,#jfTvOverlay .jf-tv-profile small{font-size:10px;color:#4f6350}
#jfTvOverlay .jf-tv-profile{display:grid;grid-template-columns:34px 1fr;align-items:center;gap:2px 6px;padding:7px;border-bottom:1px solid #7f9db9}
#jfTvOverlay .jf-tv-profile>span{grid-row:span 2;font-size:27px}
#jfTvOverlay .jf-tv-profile small{grid-column:2}
#jfTvOverlay .jf-tv-left nav{display:grid;gap:3px}
#jfTvOverlay .jf-tv-left nav a{padding:8px 9px;border:1px solid transparent;border-radius:2px;color:#1b2b22;text-decoration:none;font-size:13px}
#jfTvOverlay .jf-tv-left nav a:hover,#jfTvOverlay .jf-tv-left nav a[href="/quartos"]{border-color:#7f9db9;background:linear-gradient(#dce8f7,#9dbfe8);color:#174b8f;font-weight:700}
#jfTvOverlay .jf-tv-inner{grid-column:2;grid-row:4;min-width:0;max-height:calc(97dvh - 105px);overflow:auto}
#jfTvOverlay .jf-tv-chat-side{grid-column:3;grid-row:4;min-width:0;display:flex;flex-direction:column;gap:6px;padding:8px;border-left:1px solid #7f9db9;background:linear-gradient(#dce8f7,#b9cfe9);overflow:hidden}
#jfTvOverlay .jf-tv-chat-caption{flex:0 0 auto;padding:6px 8px;border:1px solid #1b5eb6;background:linear-gradient(#3b80d5,#1b5eb6);color:#fff;font:700 12px Tahoma,Verdana,Arial,sans-serif;box-shadow:inset 1px 1px #ffffff80}
#jfTvOverlay #jfChatWindow{position:relative!important;inset:auto!important;display:flex!important;flex:1 1 auto!important;width:100%!important;max-width:none!important;height:auto!important;min-height:250px!important;max-height:none!important;margin:0!important;border:1px solid #7f9db9!important;border-radius:2px!important;background:#ece9d8!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899!important;transform:none!important}
#jfTvOverlay #jfChatLauncher{display:none!important}
#jfTvOverlay #jfChatWindow .jf-chat-header{border-radius:0!important;background:linear-gradient(#3b80d5,#1b5eb6)!important;color:#fff!important}
#jfTvOverlay #jfChatWindow .jf-chat-log{background:#fff!important;color:#1b2b22!important}
#jfTvOverlay #jfChatWindow .jf-chat-form{background:#ece9d8!important;border-top:1px solid #aca899!important}
#jfTvOverlay #jfChatWindow .jf-chat-bubble{border:1px solid #c3c3c3!important;border-radius:2px!important;background:#fff!important;color:#1b2b22!important}
#jfTvOverlay .jf-tv-screen{min-height:0!important}
#jfTvOverlay .jf-tv-actions{gap:4px!important}
#jfTvOverlay .jf-tv-live-badge{margin-left:auto;margin-right:6px}
@media(max-width:850px){#jfTvOverlay .jf-tv-window{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto auto auto minmax(0,1fr) auto!important;width:min(100%,760px)!important;overflow:auto!important}#jfTvOverlay .jf-tv-toolbar{grid-row:3}#jfTvOverlay .jf-tv-left{grid-column:1;grid-row:4;display:flex;flex-direction:row;align-items:center;gap:6px;max-height:60px;overflow-x:auto;padding:4px 6px;border-right:0;border-bottom:1px solid #7f9db9}#jfTvOverlay .jf-tv-brand,#jfTvOverlay .jf-tv-profile{display:none}#jfTvOverlay .jf-tv-left nav{display:flex;gap:3px;white-space:nowrap}#jfTvOverlay .jf-tv-left nav a{padding:7px 8px}#jfTvOverlay .jf-tv-inner{grid-column:1;grid-row:5;max-height:none;overflow:visible}#jfTvOverlay .jf-tv-chat-side{grid-column:1;grid-row:6;border-left:0;border-top:1px solid #7f9db9;max-height:40dvh}#jfTvOverlay #jfChatWindow{min-height:200px!important}#jfTvOverlay .jf-tv-screen{min-height:200px!important}}
@media(max-width:520px){#jfTvOverlay .jf-tv-window{width:100%!important;max-height:100dvh!important;border:0!important}#jfTvOverlay .jf-tv-inner{padding:6px!important}#jfTvOverlay .jf-tv-menu span{padding:2px 5px!important;font-size:10px}}";
  document.head.appendChild(style);

  // Botão estático ao lado do tomate, banana 3D e disco no dock do player.
  // Não deslocar a pista para a lateral, nem adicionar botões à lista de pessoas.
  const launch=document.getElementById("jfTvLaunch");
  if(!launch)return;

  const overlay=document.createElement("div");
  overlay.id="jfTvOverlay";overlay.hidden=true;
  overlay.innerHTML=[
    '<section class="jf-tv-window" role="dialog" aria-modal="true" aria-labelledby="jfTvTitle">',
      '<header class="jf-tv-head"><strong id="jfTvTitle">📺 Junto.TV - Visualizador de mídia</strong><span id="jfTvLiveBadge" class="jf-tv-live-badge" hidden>AO VIVO</span><button type="button" class="jf-tv-close" id="jfTvClose" aria-label="Fechar TV">✕</button></header>',
      '<div class="jf-tv-menu"><span>Arquivo</span><span>Reprodução</span><span>Exibir</span><span>Favoritos</span><span>Ajuda</span></div>',
      '<nav class="jf-tv-toolbar" aria-label="Navegação Junto.fm"><a href="/">🏠 Início</a><a href="/feed">📰 Feed</a><a href="/quartos">🧊 Salas</a><a href="/mural">🎨 Mural</a><span class="jf-tv-toolbar-current">📺 Junto.TV</span></nav>',
      '<aside class="jf-tv-left"><div class="jf-tv-brand"><strong>junto.fm</strong><small>OUVIR JUNTO</small></div><div class="jf-tv-profile"><span>🐒</span><strong>Comunidade</strong><small>Seu ponto de encontro</small></div><nav aria-label="Atalhos"><a href="/">⌂ Início</a><a href="/quartos">▣ Salas</a><a href="/feed">♫ Player e Feed</a><a href="/mural">🎨 Mural</a></nav></aside>',
      '<div class="jf-tv-inner">',
        '<div class="jf-tv-tabs" id="jfTvTabs" role="tablist" aria-label="Tipo de vídeo">',
          '<button type="button" data-tv-tab="youtube" role="tab" aria-selected="true">▶ YouTube</button>',
          '<button type="button" data-tv-tab="link" role="tab" aria-selected="false">🔗 Link de vídeo</button>',
          '<button type="button" data-tv-tab="local" role="tab" aria-selected="false">📁 Vídeo local</button>',
          '<button type="button" data-tv-tab="screen" role="tab" aria-selected="false">🖥️ Transmissão de tela</button>',
        '</div>',
        '<div class="jf-tv-screen">',
          '<div class="jf-tv-empty" id="jfTvEmpty"><span>📺</span><strong>Nada na telinha ainda</strong><small>O administrador escolhe o que assistir.</small></div>',
          '<div id="jfTvYoutubeWrapper" hidden><div id="jfTvYoutubeFrame"></div></div>',
          '<div id="jfTvYoutubeShield" class="jf-tv-youtube-shield" hidden><span>⏸ Pausado pelo administrador</span></div>',
          '<div id="jfTvLinkStage" hidden></div>',
          '<video id="jfTvStreamVideo" autoplay playsinline hidden></video>',
        '</div>',
        '<section class="jf-tv-people" aria-label="Participantes da sala"><div class="jf-tv-people-head"><span>👥 QUEM ESTÁ ASSISTINDO</span><span id="jfTvPeopleCount" class="jf-tv-people-count">0 pessoas</span></div><div id="jfTvPeopleList" class="jf-tv-people-list" aria-live="polite"><p class="jf-tv-people-empty">Entre em uma sala para ver quem está aqui.</p></div></section>',
        '<div id="jfTvLinkControls" hidden></div>',
        '<div id="jfTvStreamControls" class="jf-tv-actions" hidden><span id="jfTvStreamAudio" class="jf-tv-actions"><button type="button" id="jfTvStreamMute" aria-label="Silenciar meu áudio" aria-pressed="false">🔊</button><label for="jfTvStreamVolume">Meu volume</label><input id="jfTvStreamVolume" type="range" min="0" max="1" step="0.01" value="1"></span><button type="button" id="jfTvStreamFullscreen">⛶ Tela cheia</button><span id="jfTvLocalState" role="status"></span></div>',
        '<div class="jf-tv-tools" id="jfTvAdminTools" hidden>',
          '<section id="jfTvYoutubeTools" class="jf-tv-tools" hidden>',
            '<label>Link do YouTube<input type="url" id="jfTvYoutubeUrl" placeholder="https://youtu.be/..." autocomplete="off"></label>',
            '<div class="jf-tv-actions"><button type="button" id="jfTvLoad">Carregar vídeo</button><button type="button" id="jfTvPlay">▶ Play</button><button type="button" id="jfTvPause">Ⅱ Pausar</button></div>',
             '<div id="jfTvYoutubeRecent" class="jf-tv-recent" aria-label="Vídeos reproduzidos recentemente"></div>',
            '<label>Posição do vídeo <span id="jfTvTime">0:00</span><input type="range" id="jfTvSeek" min="0" max="100" value="0" step="1"></label>',
          '</section>',
          '<section id="jfTvLinkTools" class="jf-tv-tools" hidden></section>',
          '<section id="jfTvLocalTools" class="jf-tv-tools" hidden>',
            '<label>Vídeo do seu computador (não será enviado ao Render)<input type="file" id="jfTvFile" accept="video/*,.mkv,.avi,.mov,.mpg,.mpeg"></label>',
            '<div class="jf-tv-actions"><button type="button" id="jfTvStartLocal">Transmitir arquivo</button></div>',
            '<div id="jfTvLocalControls" class="jf-tv-actions" hidden><button type="button" id="jfTvLocalBack">−10s</button><button type="button" id="jfTvLocalPlay">Ⅱ Pausar</button><button type="button" id="jfTvLocalForward">+10s</button><label for="jfTvLocalSeek">Posição</label><input id="jfTvLocalSeek" type="range" min="0" max="1" step="0.1" value="0"><span id="jfTvLocalTime">0:00 / 0:00</span></div>',
            '<p class="jf-tv-note">O arquivo fica no seu PC. A transmissão local usa até 1080p/60 FPS e 8 Mbps no LiveKit (dependendo do vídeo e da conexão). A taxa de quadros não supera o FPS original do arquivo. Só o ADM pausa e avança; o volume é individual.</p>',
          '</section>',
          '<section id="jfTvGameTools" class="jf-tv-tools" hidden>',
            '<label class="jf-tv-audio-choice"><input id="jfTvCaptureAudio" type="checkbox" checked> 🔊 Transmitir áudio da tela/aba</label>',
            '<div class="jf-tv-actions"><button type="button" id="jfTvStartGame">🖥️ Compartilhar tela ou janela</button></div>',
            '<p class="jf-tv-note">Escolha <strong>aba, janela ou tela inteira</strong>. Para transmitir som, marque também <strong>Compartilhar áudio</strong> no seletor do navegador (se disponível). O Chrome/Edge costuma oferecer áudio de abas e, no Windows, pode oferecer áudio do sistema ou de janelas. Nem toda janela/navegador permite captura de som. Até 1080p / 30 FPS / 3 Mbps por ouvinte. Se a música já estiver sendo transmitida separadamente, evite capturá-la outra vez.</p>',
          '</section>',
          '<div class="jf-tv-actions"><button type="button" class="jf-tv-danger" id="jfTvStop">■ Encerrar TV</button></div>',
        '</div>',
        '<div class="jf-tv-actions" id="jfTvViewerTools" hidden><button type="button" id="jfTvWatch">▶ Assistir ao vídeo</button><button type="button" id="jfTvSound">🔊 Ativar reprodução/som</button></div>',
        '<section id="jfTvRequests" class="jf-tv-request-panel" hidden>',
           '<strong>📺 Sugestões do YouTube <span id="jfTvQueueCount"></span></strong>',
           '<label>Enviar vídeo para a fila<input id="jfTvRequestUrl" type="text" placeholder="Cole o link do YouTube" maxlength="240"></label>',
           '<button type="button" id="jfTvRequestAdd">Enviar sugestão</button>',
           '<button type="button" id="jfTvQueueToggle" aria-expanded="false">📋 Abrir fila de vídeos</button>',
           '<div id="jfTvQueueList" hidden></div>',
         '</section>',
         '<div class="jf-tv-status" role="status" aria-live="polite" id="jfTvStatus">Entre em uma sala para usar a TV.</div>',
        '<p class="jf-tv-note">🔗 Links: cada pessoa recebe o vídeo da origem, com controles sincronizados. YouTube: cada pessoa assiste pelo YouTube. Tela (vídeo e áudio) e arquivos: LiveKit Cloud para tela e arquivos, sem enviar o arquivo ao Render. A música continua independente.</p>',
      '</div>',
      '<aside class="jf-tv-chat-side"><div class="jf-tv-chat-caption">💬 Chat da Junto.TV</div></aside>',
    '</section>'
  ].join("");
  document.body.appendChild(overlay);
  // Chat dentro da camada da TV: z-index externo não atravessa todos os contextos
  // de empilhamento dos temas. Mover os mesmos nós mantém listeners e histórico.
  const tvChatNodes=["jfChatLauncher","jfChatWindow"].map(id=>document.getElementById(id)).filter(Boolean);
  const tvChatAnchors=new Map();
  for(const node of tvChatNodes){
    const anchor=document.createComment("jf-tv-chat-original-position");
    node.parentNode.insertBefore(anchor,node);
    tvChatAnchors.set(node,anchor);
  }
  function placeChatInTv(){
    // Mantém o chat real ao lado do vídeo no layout desktop, sem recriar seus listeners.
    const side=overlay.querySelector(".jf-tv-chat-side");
    for(const node of tvChatNodes)side.appendChild(node);
  }
  function restoreChatFromTv(){
    for(const [node,anchor] of tvChatAnchors){
      if(anchor.parentNode)anchor.parentNode.insertBefore(node,anchor);
    }
  }
    const $=id=>document.getElementById(id);
  const stage=$("jfTvStreamVideo"), frame=$("jfTvYoutubeFrame"), ytWrapper=$("jfTvYoutubeWrapper"), pauseShield=$("jfTvYoutubeShield");
  const roomPath=decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop()||"");
  // A TV script is loaded with defer after the room socket may already have emitted joined-room.
  // Treat a /sala-* route as an active room so the launch control cannot remain disabled forever.
  let joined=document.body.classList.contains("jf-in-room")||/^sala(?:-|\/)/i.test(roomPath), room="", ownerId=null, state=null, currentTab="youtube";
  let player=null, playerReady=false, loadedId="", ytLoading=null, opened=false;
  let stateReceivedAt=Date.now(), syncAttempt=0, lastAdminSyncAt=0;
  // Abrir a TV é uma interação do usuário: tentar áudio audível desde o início.
  // Só usar o botão manual quando o próprio navegador bloquear autoplay com som.
  let youtubeHardStopped=false, viewerAudioEnabled=true, viewerAudioBlocked=false, pauseRetryCount=0;
  let sourceStream=null, localVideo=null, localUrl="", localAudioContext=null, localMonitor=null, viewerRequested=false;
  let streamVolume=1, streamMuted=false, localScrubbing=false, lastLocalStateSignature="";
  let captureRequest=0;
  let lkRoom=null, lkLoadPromise=null, lkGeneration=0;
  const livekitAudio=new Set();
  const mobileLayout=window.JfTvMobile?.create(overlay);

  const linkPlayer=window.JfTvLinkPlayer?.create({
    socket, overlay, isAdmin:()=>isAdmin(), status,
    targetTime:()=>targetTime(), getState:()=>state,
    isOpen:()=>opened, stopOther:()=>stopLocal(), youtubeId,
    loadYoutube:id=>socket.emit("tv:set-youtube",{videoId:id})
  });
  function isAdmin(){return joined && socket.id===ownerId;}
  function status(message){$("jfTvStatus").textContent=message;}
  function renderTvPeople(){
    const list=$("jfTvPeopleList"),count=$("jfTvPeopleCount");
    if(!list||!count)return;
    list.replaceChildren();
    if(!joined){
      count.textContent="0 pessoas";
      const empty=document.createElement("p");empty.className="jf-tv-people-empty";empty.textContent="Entre em uma sala para ver quem está aqui.";list.appendChild(empty);return;
    }
    const bridge=window.jfDanceBridge;
    const people=[];
    const seen=new Set();
    const peerIds=bridge?.getPeerIds?.()||[];
    for(const id of peerIds){
      const profile=bridge?.getPeerProfile?.(id)||{};
      const clientId=bridge?.getPeerClientId?.(id);
      const key=clientId?"client:"+clientId:"socket:"+id;
      if(seen.has(key))continue;
      seen.add(key);
      people.push({id,name:String(profile.name||"Ouvinte").slice(0,24),you:false});
    }
    const own=bridge?.getProfile?.()||{};
    people.push({id:socket.id,name:String(own.name||"Você").slice(0,24),you:true});
    count.textContent=people.length+" "+(people.length===1?"pessoa":"pessoas");
    if(!people.length){
      const empty=document.createElement("p");empty.className="jf-tv-people-empty";empty.textContent="Ninguém na sala ainda.";list.appendChild(empty);return;
    }
    for(const person of people){
      const chip=document.createElement("div");
      chip.className="jf-tv-person"+(person.you?" jf-tv-person-you":"");
      const avatar=document.createElement("span");avatar.className="jf-tv-person-avatar";
      avatar.textContent=(person.name.trim()[0]||"?").toLocaleUpperCase("pt-BR");
      const name=document.createElement("span");name.className="jf-tv-person-name";
      name.textContent=person.name+(person.you?" (você)":"")+(person.id===ownerId?" 👑":"");
      chip.appendChild(avatar);chip.appendChild(name);list.appendChild(chip);
    }
  }
  function fmt(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");}
  function streamAudioUi(){
    const volume=streamMuted?0:streamVolume;
    for(const audio of livekitAudio)audio.volume=volume;
    // Monitoring gain is separate from the captured audio sent to the room.
    // If Web Audio is unavailable, keep the local element's own volume usable.
    if(localMonitor)localMonitor.gain.value=volume;
    else if(localVideo)localVideo.volume=volume;
    $("jfTvStreamMute").textContent=volume===0?"🔇":"🔊";
    $("jfTvStreamMute").setAttribute("aria-pressed",String(streamMuted||streamVolume===0));
  }
  $("jfTvStreamVolume").oninput=()=>{streamVolume=Number($("jfTvStreamVolume").value);streamMuted=false;streamAudioUi();};
  $("jfTvStreamMute").onclick=()=>{streamMuted=!streamMuted;streamAudioUi();};
  $("jfTvStreamFullscreen").onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await overlay.querySelector(".jf-tv-window").requestFullscreen();}
    catch(_){status("Tela cheia indisponível neste navegador.");}
  };
  function renderLocal(){
    const video=localVideo,enabled=isAdmin()&&state?.mode==="local"&&!!video;
    $("jfTvLocalControls").hidden=!enabled;
    $("jfTvLocalState").textContent=state?.mode==="local"?(state.playing?"▶ Arquivo em reprodução":"Ⅱ Pausado pelo ADM"):"";
    if(!enabled)return;
    const finite=Number.isFinite(video.duration)&&video.duration>0;
    $("jfTvLocalPlay").textContent=video.paused?"▶ Reproduzir":"Ⅱ Pausar";
    $("jfTvLocalSeek").max=String(finite?video.duration:1);
    $("jfTvLocalSeek").disabled=$("jfTvLocalBack").disabled=$("jfTvLocalForward").disabled=!finite;
    if(!localScrubbing)$("jfTvLocalSeek").value=String(video.currentTime||0);
    $("jfTvLocalTime").textContent=fmt(video.currentTime)+" / "+(finite?fmt(video.duration):"—:—");
  }
  function localState(){
    renderLocal();
    if(!isAdmin()||state?.mode!=="local"||!sourceStream||!localVideo||!Number.isFinite(localVideo.duration))return;
    const payload={playing:!localVideo.paused&&!localVideo.ended,seconds:localVideo.currentTime,duration:localVideo.duration};
    // Pause/playing podem disparar junto com o clique. Enviar só uma fotografia
    // de estado por alteração evita duplicatas e preserva o limite do servidor.
    const signature=[payload.playing,Math.round(payload.seconds*10),Math.round(payload.duration*10)].join(":");
    if(signature===lastLocalStateSignature)return;
    lastLocalStateSignature=signature;
    socket.emit("tv:local-state",payload);
  }
  $("jfTvLocalPlay").onclick=async()=>{
    if(!isAdmin()||state?.mode!=="local"||!localVideo)return;
    try{
      if(localVideo.paused)await Promise.all([localAudioContext?.resume(),localVideo.play()]);
      else localVideo.pause();
      // Garante envio também em navegadores que não disparam os eventos simulados;
      // se "playing"/"pause" já enviaram, a assinatura impede a duplicação.
      localState();
    }catch(_){status("Não foi possível retomar o arquivo. Tente novamente.");}
  };
  function seekLocal(seconds){
    if(!isAdmin()||state?.mode!=="local"||!localVideo||!Number.isFinite(localVideo.duration))return;
    const video=localVideo;
    const target=Math.max(0,Math.min(video.duration,seconds));
    if(Math.abs(video.currentTime-target)<0.05){localState();return;}
    const finishSeek=()=>{
      video.removeEventListener("seeked",finishSeek);
      if(localVideo===video){localScrubbing=false;localState();}
    };
    video.addEventListener("seeked",finishSeek);
    try{video.currentTime=target;}
    catch(error){
      video.removeEventListener("seeked",finishSeek);
      status("Não foi possível alterar a posição deste arquivo.");
    }
  }
  $("jfTvLocalBack").onclick=()=>seekLocal((localVideo?.currentTime||0)-10);
  $("jfTvLocalForward").onclick=()=>seekLocal((localVideo?.currentTime||0)+10);
  $("jfTvLocalSeek").oninput=()=>{localScrubbing=true;};
  $("jfTvLocalSeek").onchange=()=>{localScrubbing=false;seekLocal(Number($("jfTvLocalSeek").value));};
  function youtubeId(raw){
    try {
      const u=new URL(raw.trim());
      const h=u.hostname.toLowerCase();
      if (h==="youtu.be"||h==="www.youtu.be") return u.pathname.slice(1).split("/")[0];
      if (["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com"].includes(h))
        return u.searchParams.get("v")||(/^\/(shorts|live|embed)\//.test(u.pathname)?u.pathname.split("/")[2]:"");
    }catch(_){}
    return "";
  }
  function showTab(mode){
    currentTab=mode;
    for(const button of overlay.querySelectorAll("[data-tv-tab]")) button.setAttribute("aria-selected",String(button.dataset.tvTab===mode));
    $("jfTvYoutubeTools").hidden=mode!=="youtube";
    $("jfTvLinkTools").hidden=mode!=="link";
    $("jfTvLocalTools").hidden=mode!=="local";
    $("jfTvGameTools").hidden=mode!=="screen";
  }
  function releasePeers(){
    ++lkGeneration;
    if(lkRoom){const old=lkRoom;lkRoom=null;void old.disconnect().catch(()=>{});}
    for(const el of livekitAudio){el.pause();el.remove();}
    livekitAudio.clear();
    stage.srcObject=null;
  }
  function stopLocal(){
    ++captureRequest;
    if(sourceStream){for(const track of sourceStream.getTracks())track.stop();sourceStream=null;}
    if(localVideo){
      const oldVideo=localVideo;
      localVideo=null;
      oldVideo.pause();
      oldVideo.removeAttribute("src");
      oldVideo.load();
      oldVideo.remove?.();
    }
    if(localUrl){URL.revokeObjectURL(localUrl);localUrl="";}
    if(localAudioContext){localAudioContext.close().catch(()=>{});localAudioContext=null;}
    localMonitor=null;localScrubbing=false;lastLocalStateSignature="";renderLocal();
    releasePeers();
  }
  function stopBroadcast(){
    if(joined&&isAdmin()&&sourceStream)socket.emit("tv:stop");
    stopLocal();
  }
  function closeTv(){
    mobileLayout?.close();
    ++captureRequest;
    if(state?.mode==="link")linkPlayer?.close();
    restoreChatFromTv();overlay.hidden=true;opened=false;
    if(isAdmin()&&(sourceStream||localVideo)) stopBroadcast(); // encerra também arquivo ainda carregando
    if(!isAdmin() && viewerRequested){socket.emit("tv:unwatch");viewerRequested=false;releasePeers();}
    if(playerReady && state?.mode==="youtube")try{player.pauseVideo()}catch(_){}
    pauseShield.hidden=true;
  }
  $("jfTvClose").onclick=closeTv;
  overlay.addEventListener("click",event=>{if(event.target===overlay)closeTv();});
  launch.onclick=()=>{
    if(!joined)return;
    opened=true;overlay.hidden=false;placeChatInTv();mobileLayout?.open();renderTvPeople();updateUi();
    socket.emit("tv:request-state");
    if(state?.mode==="youtube")void ensureYoutube();
    if(state?.mode==="link")linkPlayer?.apply(state);
    $("jfTvClose").focus();
  };
  overlay.querySelectorAll("[data-tv-tab]").forEach(button=>button.addEventListener("click",()=>{if(isAdmin())showTab(button.dataset.tvTab);}));

  async function loadYoutubeApi(){
    if(window.YT?.Player)return window.YT;
    if(ytLoading)return ytLoading;
    ytLoading=new Promise((resolve,reject)=>{
      const old=window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady=()=>{if(typeof old==="function")old();resolve(window.YT);};
      const script=document.createElement("script");
      script.src="https://www.youtube.com/iframe_api";
      script.onerror=()=>reject(new Error("Não foi possível carregar o YouTube."));
      document.head.appendChild(script);
    });
    return ytLoading;
  }
  function targetTime(){
    if(!state)return 0;
    // Usar relógio relativo à recepção para evitar diferenças de fuso/relógio entre PCs.
    const baseline=(Number(state.seconds)||0)+
      (state.playing?Math.max(0,((Number(state.serverNow)||Number(state.updatedAt))-(Number(state.updatedAt)||0))/1000*(state.rate||1)):0);
    return Math.max(0, baseline+(state.playing?Math.max(0,(Date.now()-stateReceivedAt)/1000*(state.rate||1)):0));
  }
  // Fila compartilhada; apenas o proprietário pode aprovar/reproduzir/remover.
  let youtubeQueue=[];
  let queueOpen=false;
  function renderYoutubeQueue(){
    $("jfTvQueueCount").textContent="("+youtubeQueue.length+")";
    $("jfTvQueueToggle").textContent=(queueOpen?"▾ Fechar":"▸ Abrir")+" fila de vídeos";
    $("jfTvQueueToggle").setAttribute("aria-expanded",String(queueOpen));
    const list=$("jfTvQueueList");list.hidden=!queueOpen;
    list.replaceChildren();
    if(!youtubeQueue.length){const empty=document.createElement("small");empty.textContent="Nenhum pedido ainda.";list.appendChild(empty);return;}
    for(const item of youtubeQueue){
      const row=document.createElement("div");row.className="jf-tv-queue-item";
      const label=document.createElement("span");
      label.textContent="▶ "+item.videoId+" — pedido por "+item.from;
      row.appendChild(label);
      if(isAdmin()){
        const play=document.createElement("button");play.textContent="▶ Reproduzir";
        play.onclick=()=>socket.emit("tv:queue-play",{id:item.id});
        const remove=document.createElement("button");remove.textContent="✕";
        remove.title="Remover pedido";remove.onclick=()=>socket.emit("tv:queue-remove",{id:item.id});
        row.append(play,remove);
      }
      list.appendChild(row);
    }
  }
  $("jfTvQueueToggle").onclick=()=>{queueOpen=!queueOpen;renderYoutubeQueue()};
  $("jfTvRequestAdd").onclick=()=>{
    if(!joined)return;
    const id=youtubeId($("jfTvRequestUrl").value);
    if(!/^[A-Za-z0-9_-]{11}$/.test(id))return status("Cole um link válido do YouTube para sugerir.");
    socket.emit("tv:queue-add",{videoId:id});
    $("jfTvRequestUrl").value="";
    status("Sugestão enviada para a fila.");
  };
  socket.on("tv:queue",items=>{youtubeQueue=Array.isArray(items)?items:[];renderYoutubeQueue()});
  // Melhor esforço: track não é uma opção garantida pela API pública do YouTube.
  // cc_load_policy=0 sozinho não força desligamento das preferências do usuário.
  function applyYoutubeCaptions(){
    if(!playerReady||!player)return;
    try{player.setOption("captions","track",{});}catch(_){}
  }
  const jfRecentYoutubeKey="jf-tv-youtube-recentes-v1";
  function getYoutubeRecents(){try{return JSON.parse(localStorage.getItem(jfRecentYoutubeKey)||"[]").filter(x=>/^[a-zA-Z0-9_-]{11}$/.test(x)).slice(0,8)}catch(_){return []}}
  function renderYoutubeRecents(){
    const el=$("jfTvYoutubeRecent");
    el.replaceChildren();
    const ids=getYoutubeRecents();
    if(!ids.length)return;
    const heading=document.createElement("small");heading.textContent="Reproduzidos recentemente (neste navegador):";el.appendChild(heading);
    for(const id of ids){
      const button=document.createElement("button");button.type="button";
      button.textContent="▶ youtube.com/watch?v="+id;
      button.onclick=()=>{$("jfTvYoutubeUrl").value="https://www.youtube.com/watch?v="+id;};
      el.appendChild(button);
    }
  }
  renderYoutubeRecents();
  function updateYoutubePauseShield(){
    pauseShield.hidden=!opened||state?.mode!=="youtube"||Boolean(state.playing);
  }
  function hardStopYoutubeIfNecessary(expectedRevision){
    if(!playerReady||!opened||state?.mode!=="youtube"||state.playing||state.revision!==expectedRevision)return;
    try{
      // Fallback para players que continuam avançando apesar do pauseVideo.
      // stopVideo descarrega a execução, mas preservamos o ID/tempo para restaurar no PLAY.
      if(player.getPlayerState()===1){
        player.stopVideo();
        youtubeHardStopped=true;
        status("⏸ Pausa forçada: o YouTube não interrompeu na primeira tentativa.");
      }
    }catch(_){}
  }
  function syncYoutube(force=false){
    if(!playerReady||state?.mode!=="youtube"||!opened)return;
    const paused=!state.playing;
    const wanted=targetTime();
    try{
      const changed=loadedId!==state.videoId;
      if(paused){
        // Sem seek enquanto pausado: alguns players recomeçam ao buscar posição.
        // Não mutar: o som deve permanecer habilitado para a próxima retomada.
        player.pauseVideo();
        if(changed){
          loadedId=state.videoId;
          player.cueVideoById({videoId:loadedId,startSeconds:wanted});
        }
        player.pauseVideo();
      }else{
        // Prioridade ao som automático. Somente caso onAutoplayBlocked dispare,
        // recorrer à reprodução mutada e oferecer o botão de desbloqueio.
        if(!isAdmin()&&viewerAudioEnabled)player.unMute();
        else if(!isAdmin())player.mute();
        if(changed||youtubeHardStopped){
          loadedId=state.videoId;
          youtubeHardStopped=false;
          player.loadVideoById({videoId:loadedId,startSeconds:wanted});
        }else{
          const current=player.getCurrentTime();
          if(Math.abs(current-wanted)>1.25)player.seekTo(wanted,true);
          if(force||player.getPlayerState()!==1)player.playVideo();
        }
      }
      $("jfTvSeek").max=String(Math.max(1,Math.floor(player.getDuration()||100)));
      $("jfTvSeek").value=String(Math.min(Number($("jfTvSeek").max),Math.floor(wanted)));
      $("jfTvTime").textContent=fmt(wanted);
    }catch(error){console.debug("Junto.TV: player ainda não pronto",error);}
    updateYoutubePauseShield();
  }
  function retryYoutubePlayback(){
    const rev=state?.revision,vid=state?.videoId,token=++syncAttempt;
    [120,350,850].forEach(wait=>setTimeout(()=>{
      if(token!==syncAttempt||!opened||state?.revision!==rev||state?.videoId!==vid||!state?.playing)return;
      syncYoutube(false);
    },wait));
  }
  function enforceYoutubePause(){
    const rev=state?.revision,vid=state?.videoId,token=++syncAttempt;
    pauseRetryCount=0;
    // Reforçar pause no YouTube IFrame via postMessage. Reproduções externas
    // (cliques, buffer e seek tardio) são capturadas também por onStateChange.
    [80,220,500,950].forEach(wait=>setTimeout(()=>{
      if(token!==syncAttempt||!opened||state?.revision!==rev||state?.videoId!==vid||state?.playing!==false)return;
      syncYoutube(false);
      if(wait===950)hardStopYoutubeIfNecessary(rev);
    },wait));
  }
  function onYoutubePlayerState(event){
    // Mesmo ocultando controles, onStateChange fecha a brecha quando o iframe
    // muda para PLAYING independentemente de uma ordem do servidor.
    if(!state||state.mode!=="youtube"||!opened)return;
    const next=Number(event?.data);
    if(next===1||next===5)applyYoutubeCaptions();
    if(!state.playing && (next===1||next===3)){
      try{
        // Pausar não deve desligar o som permanentemente do ouvinte.
        player.pauseVideo();
        if(++pauseRetryCount>3)hardStopYoutubeIfNecessary(state.revision);
      }catch(_){}
      updateYoutubePauseShield();
    }
  }

  function onYoutubeAutoplayBlocked(){
    if(isAdmin()||!opened||state?.mode!=="youtube"||!state.playing)return;
    viewerAudioEnabled=false;
    viewerAudioBlocked=true;
    updateViewerAudioButton();
    status("🔊 Seu navegador bloqueou o som automático. Clique em Ativar som uma vez.");
    try{
      // Manter o vídeo sincronizado, mesmo se áudio com autoplay for bloqueado.
      player.mute();
      player.playVideo();
    }catch(_){}
  }
  function updateViewerAudioButton(){
    const manual=Boolean(!isAdmin()&&state?.mode==="youtube"&&viewerAudioBlocked);
    $("jfTvSound").hidden=!manual && state?.mode==="youtube";
    if(manual)$("jfTvSound").textContent="🔊 Ativar som";
  }
  async function ensureYoutube(){
    if(!opened||state?.mode!=="youtube")return;
    ytWrapper.hidden=false;
    try{
      const YT=await loadYoutubeApi();
      if(!opened||state?.mode!=="youtube")return;
      if(!player){
        player=new YT.Player(frame,{height:"360",width:"640",videoId:state.videoId,
          playerVars:{playsinline:1,controls:0,disablekb:1,fs:0,rel:0,autoplay:0,cc_load_policy:0},
          events:{onReady:()=>{
              playerReady=true;loadedId="";youtubeHardStopped=false;
              applyYoutubeCaptions();
              try{player.getIframe()?.setAttribute("tabindex","-1");}catch(_){}
              if(!isAdmin()&&viewerAudioEnabled)try{player.unMute();}catch(_){}
              syncYoutube(true);
              if(state?.playing)retryYoutubePlayback();
              else if(state?.mode==="youtube")enforceYoutubePause();
            },
            onStateChange:onYoutubePlayerState,
            onApiChange:applyYoutubeCaptions,
            onAutoplayBlocked:onYoutubeAutoplayBlocked,
            onError:()=>status("Este vídeo não permite reprodução incorporada ou não está disponível.")}});
      }else syncYoutube();
    }catch(e){status(e.message||"Não foi possível abrir o YouTube.");}
  }
  $("jfTvLoad").onclick=()=>{
    if(!isAdmin())return;
    const id=youtubeId($("jfTvYoutubeUrl").value);
    if(!/^[a-zA-Z0-9_-]{11}$/.test(id)){status("Cole um link válido do YouTube.");return;}
    try{localStorage.setItem(jfRecentYoutubeKey,JSON.stringify([id,...getYoutubeRecents().filter(x=>x!==id)].slice(0,8)));}catch(_){}
    renderYoutubeRecents();
    stopLocal();socket.emit("tv:set-youtube",{videoId:id});
    status("Carregando vídeo para a sala...");
  };
  function sendYoutubeControl(action,seconds){
    if(!isAdmin()||state?.mode!=="youtube")return;
    const exact=Number.isFinite(seconds)?seconds:(playerReady&&loadedId===state.videoId?Number(player.getCurrentTime()):NaN);
    if(action==="pause"){
      ++syncAttempt;
      if(playerReady)try{player.pauseVideo();}catch(_){}
    }else if(action==="play"){
      if(playerReady)try{player.playVideo();}catch(_){}
    }
    socket.emit("tv:control",{action,...(Number.isFinite(exact)?{seconds:exact}:{})});
  }
  $("jfTvPlay").onclick=()=>sendYoutubeControl("play");
  $("jfTvPause").onclick=()=>sendYoutubeControl("pause");
  $("jfTvSeek").addEventListener("change",()=>sendYoutubeControl("seek",Number($("jfTvSeek").value)));

  async function loadLivekit(){
    if(window.LivekitClient)return window.LivekitClient;
    if(!lkLoadPromise)lkLoadPromise=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/livekit-client@2.15.0/dist/livekit-client.umd.js";
      script.onload=()=>{
        if(window.LivekitClient?.Room&&window.LivekitClient?.Track&&window.LivekitClient?.RoomEvent)
          resolve(window.LivekitClient);
        else reject(new Error("O CDN carregou um bundle LiveKit incompatível ou incompleto."));
      };
      script.onerror=()=>reject(new Error("Falha ao baixar biblioteca LiveKit."));
      document.head.appendChild(script);
    }).catch(error=>{lkLoadPromise=null;throw error;});
    return lkLoadPromise;
  }
  function getLivekitToken(publish){
    return new Promise((resolve,reject)=>{
      socket.timeout(9000).emit("tv:livekit-token",{publish},(error,response)=>{
        if(error)return reject(new Error("Servidor não respondeu à autorização LiveKit."));
        if(!response?.ok)return reject(new Error(response?.error||"LiveKit indisponível."));
        resolve(response);
      });
    });
  }
  async function connectLivekit(publish,stream){
    const generation=++lkGeneration;
    if(lkRoom){const old=lkRoom;lkRoom=null;await old.disconnect().catch(()=>{});}
    const Client=await loadLivekit();
    const auth=await getLivekitToken(publish);
    if(generation!==lkGeneration||!joined||(publish&&!isAdmin()))return false;
    const roomInstance=new Client.Room({adaptiveStream:true,dynacast:true});
    lkRoom=roomInstance;
    roomInstance.on(Client.RoomEvent.Disconnected,()=>{
      if(lkRoom!==roomInstance||generation!==lkGeneration)return;
      if(!publish){
        socket.emit("tv:unwatch");viewerRequested=false;releasePeers();updateUi();
        status("Conexão encerrada. Clique em Assistir ao vídeo para reconectar.");
      }else {stopBroadcast();status("Transmissão desconectada. Inicie novamente para a sala.");}
    });
    if(Client.RoomEvent.Reconnecting)roomInstance.on(Client.RoomEvent.Reconnecting,()=>{
      if(lkRoom===roomInstance)status("Reconectando à transmissão…");
    });
    if(Client.RoomEvent.Reconnected)roomInstance.on(Client.RoomEvent.Reconnected,()=>{
      if(lkRoom===roomInstance)status("🟢 Transmissão reconectada.");
    });
    if(!publish){
      roomInstance.on(Client.RoomEvent.TrackSubscribed,(track,publication,participant)=>{
        if(lkRoom!==roomInstance||generation!==lkGeneration)return;
        if(track.kind===Client.Track.Kind.Video){
          track.attach(stage);
          stage.muted=false;stage.hidden=false;
          stage.play().catch(()=>status("Clique em Ativar reprodução/som."));
        }else if(track.kind===Client.Track.Kind.Audio){
          const audio=track.attach();
          audio.autoplay=true;
          audio.style.display="none";
          overlay.appendChild(audio);
          livekitAudio.add(audio);
          streamAudioUi();
          audio.play().catch(()=>status("O navegador bloqueou o som. Clique em Ativar reprodução/som."));
        }
      });
      roomInstance.on(Client.RoomEvent.TrackUnsubscribed,track=>{
        for(const el of track.detach()){
          if(livekitAudio.has(el)){livekitAudio.delete(el);el.remove();}
        }
      });
    }
    await roomInstance.connect(auth.url,auth.token,{autoSubscribe:!publish});
    if(generation!==lkGeneration){await roomInstance.disconnect();return false;}
    if(publish){
      if(!stream||sourceStream!==stream){await roomInstance.disconnect();return false;}
      for(const track of stream.getTracks()){
        if(generation!==lkGeneration||sourceStream!==stream){await roomInstance.disconnect();return false;}
        const options=track.kind==="video"?
          {name:"junto-tv-video",source:Client.Track.Source.ScreenShare,
            videoEncoding:{maxBitrate:state?.mode==="local"?VIDEO_LOCAL_BITRATE:VIDEO_SCREEN_BITRATE,maxFramerate:state?.mode==="local"?VIDEO_LOCAL_MAX_FPS:VIDEO_MAX_FPS},simulcast:false}:
          {name:"junto-tv-audio",source:Client.Track.Source.ScreenShareAudio};
        await roomInstance.localParticipant.publishTrack(track,options);
      }
      status("🟢 TV ao vivo pelo LiveKit, com qualidade adaptativa.");
    }else status("🟢 Conectado ao vídeo pelo LiveKit.");
    return true;
  }
  socket.on("tv:viewer-joined",()=>{});
  socket.on("tv:viewer-left",()=>{});
  $("jfTvWatch").onclick=async()=>{
    if(isAdmin()||!joined||!state||["youtube","link"].includes(state.mode)||viewerRequested)return;
    viewerRequested=true;releasePeers();
    socket.emit("tv:watch");
    $("jfTvWatch").disabled=true;
    status("Conectando à transmissão LiveKit...");
    const attempt=lkGeneration+1;
    try{await connectLivekit(false);}
    catch(error){if(lkGeneration!==attempt)return;socket.emit("tv:unwatch");viewerRequested=false;releasePeers();updateUi();status("Falha ao assistir: "+error.message);}
  };
  $("jfTvSound").onclick=()=>{
    if(state?.mode==="youtube"){
      if(!playerReady)return status("Aguarde o player do YouTube carregar.");
      viewerAudioEnabled=true;
      viewerAudioBlocked=false;
      updateViewerAudioButton();
      try{
        player.unMute();
        if(state.playing){
          player.playVideo();
          status("Som habilitado. Agora segue o play/pause do ADM.");
        }else{
          // Nunca iniciar vídeo pausado só para liberar áudio.
          player.pauseVideo();
          status("Som liberado para a próxima reprodução do ADM.");
        }
      }catch(_){
        viewerAudioBlocked=true;
        updateViewerAudioButton();
        status("O navegador ainda bloqueou o som. Toque de novo para liberar.");
      }
    }else if(state?.mode==="link"){
      $("jfTvLinkUnlock").onclick();
    }else {
      lkRoom?.startAudio?.().catch(()=>status("Não foi possível liberar o áudio. Toque novamente."));
      stage.play().catch(()=>status("Não foi possível iniciar a reprodução."));
      for(const audio of livekitAudio)audio.play().catch(()=>status("Não foi possível liberar o áudio."));
    }
  };
  async function publishStream(stream,mode){
    if(!isAdmin()){stream.getTracks().forEach(t=>t.stop());return;}
    if(mode==="local"){
      // Já limpamos a sessão anterior antes de selecionar o arquivo.
      // Não fechar o AudioContext/URL do NOVO arquivo aqui.
      releasePeers();
    }else stopLocal();
    sourceStream=stream;
    for(const track of stream.getVideoTracks()){
      track.contentHint=mode==="screen"?"detail":"motion";
      track.onended=()=>{if(sourceStream===stream){stopBroadcast();status("Compartilhamento encerrado.");}};
    }
    stage.hidden=false;
    stage.muted=true;stage.srcObject=stream;
    stage.play().catch(()=>{});
    socket.emit("tv:start-stream",{mode});
    try{
      const connected=await connectLivekit(true,stream);
      if(!connected){
        if(sourceStream===stream){stopBroadcast();status("A conexão LiveKit foi cancelada antes da publicação.");}
        return false;
      }
      return true;
    }catch(error){
      if(sourceStream===stream){stopBroadcast();status("Falha ao publicar no LiveKit: "+(error?.message||String(error)));}
      return false;
    }
  }
  $("jfTvStartGame").onclick=async()=>{
    if(!isAdmin()||!navigator.mediaDevices?.getDisplayMedia)return status("Seu navegador não suporta compartilhar janela.");
    const request=++captureRequest;
    try{
      // A pessoa escolhe tela inteira, aba ou janela no diálogo do navegador.
      // "ideal" não força upscale se a fonte não tiver resolução Full HD.
      const wantAudio=$("jfTvCaptureAudio").checked;
      const stream=await navigator.mediaDevices.getDisplayMedia({
        video:{frameRate:{ideal:VIDEO_MAX_FPS,max:VIDEO_MAX_FPS},
          width:{ideal:1920},height:{ideal:VIDEO_MAX_HEIGHT}},
        // Sem permissão para capturar áudio se o ADM desativar esta opção.
        // Com som ligado, o navegador ainda exige "Compartilhar áudio" no seletor.
        audio:wantAudio,
        systemAudio:wantAudio?"include":"exclude",
        windowAudio:wantAudio?"window":"exclude"
      });
      if(request!==captureRequest||!opened||!isAdmin()){stream.getTracks().forEach(t=>t.stop());return;}
      const hasAudio=stream.getAudioTracks().some(track=>track.readyState!=="ended");
      if(!await publishStream(stream,"screen"))return;
      if(wantAudio && hasAudio){
        status("🟢 Tela + áudio transmitidos pelo LiveKit para os participantes que clicarem em Assistir.");
      }else if(wantAudio){
        status("⚠️ Tela transmitindo SEM áudio: o navegador não forneceu faixa de som. Compartilhe uma aba com 'Compartilhar áudio' marcado ou selecione áudio do sistema, se disponível, e reinicie a transmissão.");
      }else{
        status("🖥️ Tela transmitindo sem áudio por escolha do administrador (LiveKit).");
      }
    }catch(e){if(e.name!=="NotAllowedError")status("Não foi possível capturar a tela: "+e.message);}
  };
  function localMediaError(video,file){
    const code=video.error?.code;
    const detail={
      1:"leitura do arquivo cancelada",
      2:"erro ao ler o arquivo",
      3:"codec de vídeo/áudio incompatível ou arquivo corrompido",
      4:"formato/container não suportado pelo navegador"
    }[code]||"o navegador não conseguiu decodificar o arquivo";
    return new Error("Não foi possível abrir "+(file.name||"o vídeo")+": "+detail+". Teste um MP4 H.264 com áudio AAC ou um WebM compatível.");
  }
  function waitForLocalVideo(video,file){
    if(video.readyState>=2)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let finished=false;
      let timer;
      const cleanup=()=>{
        clearTimeout(timer);
        video.removeEventListener("loadeddata",ready);
        video.removeEventListener("canplay",ready);
        video.removeEventListener("error",failed);
      };
      const done=(error)=>{
        if(finished)return;
        finished=true;cleanup();
        if(error)reject(error);else resolve();
      };
      const ready=()=>{if(video.readyState>=2)done();};
      const failed=()=>done(localMediaError(video,file));
      timer=setTimeout(()=>done(new Error("O vídeo demorou demais para carregar. Confira se o arquivo não está corrompido e tente novamente.")),20000);
      video.addEventListener("loadeddata",ready);
      video.addEventListener("canplay",ready);
      video.addEventListener("error",failed);
      ready();
    });
  }
  $("jfTvStartLocal").onclick=async()=>{
    if(!isAdmin())return;
    const startButton=$("jfTvStartLocal");
    if(startButton.disabled)return;
    const file=$("jfTvFile").files?.[0];
    const knownVideoType=String(file?.type||"").toLowerCase().startsWith("video/");
    const knownVideoExtension=/\.(mp4|m4v|webm|mov|mkv|avi|ogv|mpeg|mpg)$/i.test(file?.name||"");
    if(!file||(!knownVideoType&&!knownVideoExtension)||file.size===0)
      return status("Selecione um arquivo de vídeo válido (MP4, WebM, MOV, MKV ou AVI).");
    stopLocal();
    startButton.disabled=true;
    status("Abrindo "+file.name+" no seu navegador…");
    const video=document.createElement("video");
    localVideo=video;
    video.playsInline=true;
    video.autoplay=true;
    video.controls=false;
    video.muted=false;
    video.volume=1;
    video.preload="auto";
    video.setAttribute("aria-hidden","true");
    // Manter o elemento conectado ao DOM evita diferenças de decodificação
    // em navegadores que suspendem mídias de elementos completamente destacados.
    Object.assign(video.style,{
      position:"fixed",left:"-10000px",top:"0",width:"1px",height:"1px",
      opacity:"0",pointerEvents:"none"
    });
    overlay.appendChild(video);
    video.onended=()=>{if(localVideo===video)localState();};
    video.addEventListener("timeupdate",renderLocal);
    video.addEventListener("loadedmetadata",renderLocal);
    video.addEventListener("pause",()=>{if(localVideo===video)localState();});
    video.addEventListener("playing",()=>{if(localVideo===video)localState();});

    try{
      localUrl=URL.createObjectURL(file);
      video.src=localUrl;
      video.load();

      // Preferir Web Audio para enviar o som em uma faixa independente e
      // permitir que o ADM ajuste sua monitoração sem silenciar os ouvintes.
      let audioStream=null;
      let audioReady=Promise.resolve();
      let audioMode="captura nativa";
      const AudioEngine=window.AudioContext||window.webkitAudioContext;
      if(AudioEngine){
        try{
          localAudioContext=new AudioEngine();
          const sourceNode=localAudioContext.createMediaElementSource(video);
          const destination=localAudioContext.createMediaStreamDestination();
          sourceNode.connect(destination);
          localMonitor=localAudioContext.createGain();
          sourceNode.connect(localMonitor);
          localMonitor.connect(localAudioContext.destination);
          audioStream=destination.stream;
          audioReady=localAudioContext.resume();
          audioMode="Web Audio";
        }catch(audioError){
          console.warn("[Junto.TV] Web Audio indisponível; tentando áudio nativo do arquivo.",audioError);
          localAudioContext?.close?.().catch?.(()=>{});
          localAudioContext=null;
          localMonitor=null;
          audioStream=null;
          video.muted=false;
        }
      }

      // Iniciar play/resume no mesmo gesto do botão e esperar o primeiro frame
      // decodificado; assim não publicamos um MediaStream ainda vazio.
      const playPromise=video.play();
      await Promise.all([audioReady,playPromise,waitForLocalVideo(video,file)]);
      if(localVideo!==video||!opened||!isAdmin())return;

      const capture=video.captureStream||video.mozCaptureStream;
      if(typeof capture!=="function")
        throw new Error("Seu navegador não oferece captura de vídeo local. Use Chrome ou Firefox atualizado.");
      if(typeof MediaStream!=="function")
        throw new Error("Este navegador não oferece MediaStream para transmitir o arquivo.");

      const direct=capture.call(video);
      const videoTracks=direct.getVideoTracks().filter(track=>track.readyState!=="ended");
      const webAudioTracks=audioStream?.getAudioTracks?.().filter(track=>track.readyState!=="ended")||[];
      const nativeAudioTracks=direct.getAudioTracks().filter(track=>track.readyState!=="ended");
      // Alguns navegadores/contextos podem criar a saída Web Audio sem uma
      // faixa pronta; nesse caso usar o áudio capturado nativamente pelo vídeo.
      const audioTracks=webAudioTracks.length?webAudioTracks:nativeAudioTracks;
      const captured=new MediaStream([...videoTracks,...audioTracks]);
      if(!videoTracks.length)throw new Error("O navegador abriu o arquivo, mas não entregou uma faixa de vídeo para transmissão.");
      if(!await publishStream(captured,"local"))return;
      if(localVideo!==video||!sourceStream)return;
      localState();
      stage.muted=true;
      status(audioTracks.length
        ?"🟢 Arquivo transmitido pelo LiveKit com áudio ("+audioMode+"). O arquivo continua no seu PC."
        :"🟡 Vídeo transmitido pelo LiveKit, mas o navegador não forneceu áudio. Tente outro formato/container.");
    }catch(error){
      const message=error?.name==="NotAllowedError"
        ?"O navegador bloqueou a reprodução. Clique em transmitir novamente e permita a reprodução de mídia."
        :error?.name==="NotSupportedError"
          ?localMediaError(video,file).message
          :(error?.message||"erro desconhecido ao iniciar o arquivo");
      console.error("[Junto.TV] Falha ao iniciar arquivo local:",error);
      status("Falha no vídeo local: "+message);
      if(localVideo===video)stopLocal();
    }finally{
      startButton.disabled=false;
    }
  };
  $("jfTvStop").onclick=()=>{
    if(!isAdmin())return;
    stopLocal();socket.emit("tv:stop");status("TV encerrada para todos.");
  };
  function updateLiveIndicator(){
    const onAir=Boolean(state&&(state.mode==="screen"||state.playing));
    launch.disabled=!joined;launch.classList.toggle("jf-tv-live",onAir);
    launch.title=onAir?"Abrir Junto.TV (no ar)":"Abrir Junto.TV";
    $("jfTvLiveBadge").hidden=!onAir;
  }
  function updateUi(){
    updateLiveIndicator();
    const admin=isAdmin();
    $("jfTvTabs").hidden=!admin;
    $("jfTvAdminTools").hidden=!admin;
    const isStream=state&&!["youtube","link"].includes(state.mode);
    $("jfTvViewerTools").hidden=!joined||admin||!state||state.mode==="link";
    $("jfTvWatch").hidden=!isStream;
    $("jfTvWatch").disabled=viewerRequested;
    $("jfTvSound").hidden=!state||state.mode==="youtube"&&!viewerAudioBlocked;
    const showYoutube=state?.mode==="youtube"&&opened;
    $("jfTvRequests").hidden=!joined||!opened;
    renderYoutubeQueue();
    ytWrapper.hidden=!showYoutube;
    updateYoutubePauseShield();
    stage.hidden=!isStream||!opened;
    $("jfTvStreamControls").hidden=!isStream||!opened;
    $("jfTvStreamAudio").hidden=admin&&!localMonitor;
    $("jfTvStreamFullscreen").hidden=!overlay.querySelector(".jf-tv-window").requestFullscreen;
    renderLocal();
    $("jfTvEmpty").hidden=!!state;
    linkPlayer?.render();
    if(!state){status(joined?(admin?"Escolha YouTube, link de vídeo, arquivo local ou tela para começar.":"Aguardando o administrador abrir a TV."):"Entre em uma sala para usar a TV.");}
    else if(state.mode==="link"){ /* O player informa carregamento, erros e sincronização. */ }
    else if(state.mode==="youtube"){status("YouTube sincronizado. Apenas o ADM controla o vídeo; tráfego do vídeo fora da Metered.ca.");}
    else status(admin?"Vídeo LiveKit. Fechar a janela encerra a captura.":viewerRequested?"Aguardando conexão LiveKit...":"Clique em Assistir para receber a transmissão.");
    if(admin)showTab(currentTab);
    if(isAdmin()&&sourceStream&&isStream&&state.hostId===socket.id && stage.srcObject!==sourceStream)stage.srcObject=sourceStream;
    if(showYoutube)void ensureYoutube();
  }
  function receiveTvState(incoming,immediate=false){
    const prior=state;
    if(["youtube","link"].includes(incoming?.mode) && prior?.mode===incoming.mode &&
        (incoming.mode==="link"?prior.url===incoming.url:prior.videoId===incoming.videoId) &&
        Number.isFinite(incoming.revision) && Number.isFinite(prior.revision) &&
        incoming.revision<=prior.revision)return; // inclusive duplicação TV PLAYBACK / TV STATE
    state=incoming||null;
    stateReceivedAt=Date.now();
    ++syncAttempt;
    if(state?.mode==="link") {
      if(playerReady)try{player.pauseVideo();}catch(_){}
      pauseShield.hidden=true;
      if(prior?.mode!=="link"){
        if(viewerRequested)socket.emit("tv:unwatch");
        viewerRequested=false;stopLocal();
        if(isAdmin())showTab("link");
      }
      updateUi();linkPlayer?.apply(state);
      return;
    }
    if(prior?.mode==="link")linkPlayer?.destroySource();
    // Aplicar o comando de mídia ANTES de atualizar toda a interface.
    // A notificação rápida do servidor ignora o caminho mais pesado de UI.
    if(immediate && state?.mode==="youtube"){
      updateLiveIndicator();
      if(opened){
        syncYoutube(true);
        if(state.playing)retryYoutubePlayback();
        else enforceYoutubePause();
      }
      if(!isAdmin())status(state.playing?"▶ Reprodução recebida do administrador.":"⏸ Pausa recebida do administrador.");
      return;
    }
    if(!state||state.mode!=="youtube"){
      if(playerReady)try{player.pauseVideo()}catch(_){}
      viewerAudioBlocked=false;
      viewerAudioEnabled=true;
      pauseShield.hidden=true;
    }
    if(!state||state.mode==="youtube"||prior?.mode!==state.mode||prior?.hostId!==state.hostId){
      if(prior?.mode!=="youtube" && viewerRequested){socket.emit("tv:unwatch");}
      if((!state||state.mode==="youtube"||prior?.hostId!==state.hostId) && !(isAdmin()&&sourceStream&&state?.hostId===socket.id)){
        viewerRequested=false;releasePeers();
      }
    }
    if(isAdmin()&&sourceStream && (!state||state.hostId!==socket.id||state.mode==="youtube"))stopLocal();
    if(state?.mode==="youtube"&&prior?.videoId!==state.videoId){loadedId="";if(isAdmin())showTab("youtube");}
    updateUi();
    syncYoutube(true);
    if(state?.mode==="youtube"){
      if(state.playing)retryYoutubePlayback();
      else enforceYoutubePause();
    }
  }
  socket.on("tv:playback",incoming=>receiveTvState(incoming,true));
  socket.on("tv:state",incoming=>receiveTvState(incoming,false));
  socket.on("tv:control-result",result=>{
    if(result?.ok){
      status(result.action==="pause"?"✓ Pausa confirmada pelo servidor e enviada à sala."
        :result.action==="play"?"✓ Reprodução confirmada pelo servidor.":"✓ Posição sincronizada.");
    }else{
      status(result?.message||"O servidor recusou o comando da TV.");
      console.warn("Junto.TV: controle recusado",result?.message);
    }
  });
  socket.on("tv:error",data=>{status(data?.message||"Falha na TV.");});
  socket.on("joined-room",data=>{joined=true;room=data.room;ownerId=data.ownerId||null;state=null;viewerRequested=false;youtubeQueue=[];updateUi();});
  socket.on("peer-joined",renderTvPeople);
  socket.on("peer-left",renderTvPeople);
  socket.on("profile-update",renderTvPeople);
  window.addEventListener?.("jf-room-people-update",renderTvPeople);
  socket.on("room-owner-update",data=>{ownerId=data?.ownerId||null;renderTvPeople();updateUi();});
  function reset(){
    mobileLayout?.close();
    linkPlayer?.destroySource();
    joined=false;room="";ownerId=null;state=null;viewerRequested=false;renderTvPeople();
    viewerAudioEnabled=true;viewerAudioBlocked=false;
    if(sourceStream||localVideo)stopLocal();else releasePeers();
    restoreChatFromTv();overlay.hidden=true;opened=false;updateUi();
  }
  socket.on("left-room",reset);socket.on("room-kicked",reset);socket.on("disconnect",reset);
  setInterval(()=>{
    if(opened&&state?.mode==="link"){linkPlayer?.tick();return;}
    if(!opened||!state||state.mode!=="youtube"||!playerReady)return;
    // Leitura de segurança a cada segundo, mesmo pausado.
    if(!state.playing){
      if(player.getPlayerState()===1||player.getPlayerState()===3)syncYoutube(false);
      return;
    }
    if(isAdmin()){
      if(Date.now()-lastAdminSyncAt<15000||player.getPlayerState()!==1)return;
      lastAdminSyncAt=Date.now();
      try{socket.emit("tv:sync",{seconds:player.getCurrentTime(),playing:true,revision:state.revision});}catch(_){}
    }else syncYoutube(false);
  },1000);
  updateUi();
})();


#jfTvOverlay .jf-tv-window{display:grid!important;grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:auto auto minmax(0,1fr);width:min(1450px,98vw)!important;max-height:96dvh!important;overflow:hidden!important}
#jfTvOverlay .jf-tv-head{grid-column:1/-1;grid-row:1}
#jfTvOverlay .jf-tv-menu{grid-column:1/-1;grid-row:2}
#jfTvOverlay .jf-tv-inner{grid-column:1;grid-row:3;min-width:0;max-height:calc(96dvh - 65px);overflow:auto}
#jfTvOverlay .jf-tv-chat-side{grid-column:2;grid-row:3;min-width:0;display:flex;flex-direction:column;gap:6px;padding:8px;border-left:1px solid #7f9db9;background:linear-gradient(#dce8f7,#b9cfe9);overflow:hidden}
#jfTvOverlay .jf-tv-chat-caption{flex:0 0 auto;padding:6px 8px;border:1px solid #1b5eb6;background:linear-gradient(#3b80d5,#1b5eb6);color:#fff;font:700 12px Tahoma,Verdana,Arial,sans-serif;box-shadow:inset 1px 1px #ffffff80}
#jfTvOverlay #jfChatWindow{position:relative!important;inset:auto!important;display:flex!important;flex:1 1 auto!important;width:100%!important;max-width:none!important;height:auto!important;min-height:250px!important;max-height:none!important;margin:0!important;border:1px solid #7f9db9!important;border-radius:2px!important;background:#ece9d8!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899!important;transform:none!important}
#jfTvOverlay #jfChatLauncher{display:none!important}
#jfTvOverlay #jfChatWindow .jf-chat-header{border-radius:0!important;background:linear-gradient(#3b80d5,#1b5eb6)!important;color:#fff!important}
#jfTvOverlay #jfChatWindow .jf-chat-log{background:#fff!important;color:#1b2b22!important}
#jfTvOverlay #jfChatWindow .jf-chat-form{background:#ece9d8!important;border-top:1px solid #aca899!important}
#jfTvOverlay #jfChatWindow .jf-chat-bubble{border:1px solid #c3c3c3!important;border-radius:2px!important;background:#fff!important;color:#1b2b22!important}
#jfTvOverlay .jf-tv-screen{min-height:0!important}
#jfTvOverlay .jf-tv-actions{gap:4px!important}
#jfTvOverlay .jf-tv-live-badge{margin-left:auto;margin-right:6px}
@media(max-width:850px){#jfTvOverlay .jf-tv-window{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto minmax(0,1fr) auto!important;width:min(100%,760px)!important;overflow:auto!important}#jfTvOverlay .jf-tv-inner{grid-column:1;grid-row:3;max-height:none;overflow:visible}#jfTvOverlay .jf-tv-chat-side{grid-column:1;grid-row:4;border-left:0;border-top:1px solid #7f9db9;max-height:40dvh}#jfTvOverlay #jfChatWindow{min-height:200px!important}#jfTvOverlay .jf-tv-screen{min-height:200px!important}}
@media(max-width:520px){#jfTvOverlay .jf-tv-window{width:100%!important;max-height:100dvh!important;border:0!important}#jfTvOverlay .jf-tv-inner{padding:6px!important}#jfTvOverlay .jf-tv-menu span{padding:2px 5px!important;font-size:10px}}

