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
    "#jfTvOverlay .jf-tv-window{width:min(1500px,96vw);max-height:96dvh;border-radius:4px;overflow:auto}",
    "#jfTvOverlay .jf-tv-workspace{display:grid;grid-template-columns:185px minmax(0,1fr) 290px;gap:8px;align-items:stretch;min-width:0}",
    "#jfTvOverlay .jf-tv-main-window{display:flex;flex-direction:column;min-width:0;overflow:auto}",
    "#jfTvOverlay .jf-tv-chat-side{display:flex;flex-direction:column;gap:9px;min-width:0;max-height:calc(100dvh - 210px);overflow:auto;padding:8px;background:#e4e9d9;border-left:1px solid #8a9db4;color:#24354c}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatLauncher{position:static!important;inset:auto!important;display:flex!important;align-items:center;justify-content:center;width:100%!important;height:38px!important;min-height:38px!important;margin:0!important;border-radius:4px!important;background:linear-gradient(#fff,#dceaf6)!important;color:#245887!important;border:1px solid #8098b5!important;box-shadow:inset 1px 1px #fff!important}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatLauncher::after{content:\"Abrir chat\";margin-left:7px;font:700 12px Tahoma,Arial,sans-serif}",
    "#jfTvOverlay .jf-tv-chat-side:has(#jfChatWindow:not([hidden])) #jfChatLauncher{display:none!important}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatWindow{position:static!important;inset:auto!important;transform:none!important;display:flex!important;visibility:visible!important;width:100%!important;height:min(430px,46dvh)!important;min-height:260px!important;max-width:none!important;max-height:none!important;margin:0!important;border:1px solid #8098b5!important;border-radius:0!important;box-shadow:0 2px 4px #24456b30!important;z-index:auto!important;background:#f4f5ee!important;color:#20334b!important}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatWindow[hidden]{display:none!important}",
    "#jfTvOverlay .jf-tv-chat-side .jf-lyrics{margin:0;max-height:30dvh;overflow:auto;border-radius:0}",
    "#jfTvOverlay .jf-tv-bottom-player{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;max-height:38dvh;overflow:auto;padding:8px;background:#e4e9d9;border-top:1px solid #8298b1;color:#20334b}",
    "#jfTvOverlay .jf-tv-player-ident,#jfTvOverlay .jf-tv-bottom-status{display:none!important}",
    "#jfTvOverlay .jf-tv-music-dock{min-width:0;width:100%}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel{width:100%;min-width:0;margin:0!important;padding:10px!important;border:1px solid #8098b5!important;border-radius:0!important;background:#f4f5ee!important;color:#20334b!important;box-shadow:inset 1px 1px #fff,0 2px 4px #24456b30!important}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel .track-card{grid-template-columns:92px minmax(0,1fr);gap:10px;margin-top:8px;padding:8px;border-radius:0}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel .track-art{width:92px}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel .jf-lyrics{display:none!important}",
    "#jfTvOverlay .jf-tv-left{min-width:0;overflow:auto}",
    "@media(max-width:900px){#jfTvOverlay .jf-tv-workspace{grid-template-columns:155px minmax(0,1fr)}#jfTvOverlay .jf-tv-chat-side{grid-column:1/-1;max-height:none;overflow:visible;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}#jfTvOverlay .jf-tv-chat-side #jfChatWindow{height:330px!important;min-height:220px!important}#jfTvOverlay .jf-tv-bottom-player{max-height:42dvh}}",
    "@media(max-width:540px){#jfTvOverlay .jf-tv-workspace{display:flex;flex-direction:column}#jfTvOverlay .jf-tv-left{display:none}#jfTvOverlay .jf-tv-chat-side{display:flex;max-height:none;overflow:visible}#jfTvOverlay .jf-tv-chat-side #jfChatWindow{height:300px!important;min-height:220px!important}#jfTvOverlay .jf-tv-bottom-player{max-height:42dvh}}",
    "#jfTvOverlay .jf-tv-live-badge[hidden]{display:none!important}",
    "#jfTvOverlay .jf-tv-live-badge{display:inline-flex;align-items:center;background:#c51f34;color:#fff;border-radius:5px;padding:4px 7px;font:800 11px/1 Tahoma,Arial,sans-serif;letter-spacing:.6px;white-space:nowrap;box-shadow:0 1px 5px #0005}",
    "@media(max-width:540px){#jfTvOverlay{padding:5px}#jfTvOverlay .jf-tv-window{max-height:97dvh;border-radius:9px}#jfTvOverlay .jf-tv-inner{padding:9px;gap:8px}#jfTvOverlay .jf-tv-tabs button{min-width:70px;font-size:11px;padding:8px 4px}#jfTvOverlay .jf-tv-screen{min-height:165px}.jf-tv-dock #jfOpenDance,.jf-tv-dock #jfTvLaunch{font-size:11px}}",
    "#jfTvOverlay .jf-tv-window{position:relative!important;background:linear-gradient(155deg,var(--jf-ui-panel,#201d4b),var(--jf-ui-page,#101020))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink,#f6f8ff))!important}",
    "#jfTvOverlay .jf-tv-head,#jfTvOverlay .jf-app-titlebar{background:var(--jf-ui-button,var(--jf-primary))!important;border-color:var(--jf-ui-button-border,var(--jf-ui-border))!important;color:var(--jf-ui-button-text,#fff)!important}",
    "#jfTvOverlay .jf-tv-toolbar,#jfTvOverlay .jf-tv-left{background:var(--jf-ui-panel,var(--jf-ui-page))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-toolbar a,#jfTvOverlay .jf-tv-toolbar button,#jfTvOverlay .jf-tv-side-nav a,#jfTvOverlay .jf-tv-side-nav button{background:var(--jf-ui-surface,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-toolbar a:hover,#jfTvOverlay .jf-tv-toolbar button:hover,#jfTvOverlay .jf-tv-side-nav a:hover,#jfTvOverlay .jf-tv-side-nav button:hover{background:var(--jf-ui-soft,var(--jf-ui-panel))!important;filter:brightness(1.08)}",
    "#jfTvOverlay .jf-tv-side-nav .is-active,#jfTvOverlay .jf-tv-toolbar .jf-tv-toolbar-current{background:var(--jf-ui-button,var(--jf-primary))!important;color:var(--jf-ui-button-text,#fff)!important;border-color:var(--jf-ui-button-border,var(--jf-ui-border))!important}",
    "#jfTvOverlay .jf-tv-chat-side,#jfTvOverlay .jf-tv-bottom-player,#jfTvOverlay .jf-tv-chat-side #jfChatWindow,#jfTvOverlay .jf-tv-music-dock>.jf-player-panel{background:var(--jf-ui-panel,var(--jf-ui-page))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-header,#jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-tools,#jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-form{background:var(--jf-ui-soft,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-log,#jfTvOverlay .jf-tv-music-dock .track-card,#jfTvOverlay .jf-tv-music-dock .jf-lyrics{background:var(--jf-ui-surface,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-tabs button,#jfTvOverlay .jf-tv-actions button,#jfTvOverlay .jf-tv-request-panel>button,#jfTvOverlay .jf-tv-queue-item button{background:var(--jf-ui-button,var(--jf-primary))!important;border-color:var(--jf-ui-button-border,var(--jf-ui-border))!important;color:var(--jf-ui-button-text,#fff)!important}",
    "#jfTvOverlay .jf-tv-tabs button[aria-selected=true]{box-shadow:inset 0 1px #ffffff55,0 0 0 1px var(--jf-ui-border)!important;filter:brightness(1.05)}",
    "#jfTvOverlay input,#jfTvOverlay select,#jfTvOverlay textarea{background:var(--jf-ui-surface,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay input::placeholder,#jfTvOverlay .jf-tv-note,#jfTvOverlay .jf-tv-status,#jfTvOverlay .jf-tv-empty{color:var(--jf-ui-muted,var(--muted))!important}",
    "#jfTvOverlay .jf-tv-status,#jfTvOverlay .jf-tv-request-panel,#jfTvOverlay .jf-tv-people{background:var(--jf-ui-soft,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-person{background:var(--jf-ui-surface,var(--jf-ui-panel))!important;border-color:var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important}",
    "#jfTvOverlay .jf-tv-subpage{position:absolute;inset:84px 0 0;z-index:40;display:flex;flex-direction:column;min-height:0;background:var(--jf-ui-page,#101020);color:var(--jf-ui-text,var(--ink))!important;border-top:1px solid var(--jf-ui-border,var(--jf-secondary))}",
    "#jfTvOverlay .jf-tv-subpage[hidden]{display:none!important}",
    "#jfTvOverlay .jf-tv-subpage-head{display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--jf-ui-panel,var(--jf-ui-page));border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary))}",
    "#jfTvOverlay .jf-tv-subpage-head button{background:var(--jf-ui-button,var(--jf-primary));color:var(--jf-ui-button-text,#fff);border:1px solid var(--jf-ui-button-border,var(--jf-ui-border));padding:8px 12px;border-radius:4px;font-weight:bold;cursor:pointer}",
    "#jfTvOverlay .jf-tv-subpage-head strong{color:var(--jf-ui-text,var(--ink));font-size:12px}",
    "#jfTvOverlay .jf-tv-spotify-controls{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-width:0;padding:8px 10px;border:1px solid var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-surface,var(--jf-ui-panel));color:var(--jf-ui-text,var(--ink))}",
    "#jfTvOverlay .jf-tv-spotify-controls:has(#jfDjSpotifyOptions[hidden]){display:none!important}",
    "#jfTvOverlay .jf-tv-spotify-heading{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;min-width:0;font:700 12px Tahoma,Verdana,Arial,sans-serif}",
    "#jfTvOverlay .jf-tv-spotify-heading small{font-size:10px;font-weight:400;color:var(--jf-ui-muted,var(--muted))}",
    "#jfTvOverlay #jfTvSpotifyControls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}",
    "#jfTvOverlay #jfDjSpotifyOptions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0!important;padding:0!important;border:0!important}",
    "#jfTvOverlay #jfDjSpotifyOptions[hidden]{display:none!important}",
    "#jfTvOverlay #jfDjSpotifyOptions .small{flex:1 1 100%;font-size:10px;line-height:1.35;color:var(--jf-ui-muted,var(--muted))}",
    "#jfTvOverlay #jfDjSpotifyOptions .btn{min-height:30px;padding:6px 10px;border-radius:3px}",
    "#jfTvOverlay .jf-tv-subpage iframe{display:block;flex:1;width:100%;min-height:0;border:0;background:var(--jf-ui-page,#101020)}",
    "#jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-toolbar,#jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-workspace,#jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-bottom-player{display:none!important}",
    "@media(max-width:540px){#jfTvOverlay .jf-tv-subpage{inset:70px 0 0}#jfTvOverlay .jf-tv-subpage-head{padding:6px}#jfTvOverlay .jf-tv-subpage iframe{min-height:55dvh}}",
    "#jfTvOverlay .jf-tv-spotify-controls{display:none!important}",
    "#jfTvOverlay .jf-tv-bottom-player{display:grid!important;grid-template-columns:minmax(260px,1.05fr) minmax(150px,.95fr) minmax(230px,auto)!important;grid-template-rows:1fr!important;gap:12px!important;align-items:center!important;max-height:79px!important;min-height:79px!important;overflow:visible!important;padding:6px 12px!important;background:linear-gradient(#fff,#e6eef5)!important;border-top:2px solid #9eb0b2!important;color:#203b55!important}",
    "#jfTvOverlay .jf-tv-bottom-player .jf-tv-player-ident{grid-column:1;display:grid!important;grid-template-columns:48px minmax(0,1fr) 58px!important;align-items:center!important;gap:10px!important;min-width:0!important}",
    "#jfTvOverlay .jf-tv-player-meta{display:grid!important;gap:2px!important;min-width:0!important;overflow:hidden}",
    "#jfTvOverlay .jf-tv-player-meta>strong{color:#1d3856!important;font:700 13px Tahoma,Verdana,Arial,sans-serif!important;white-space:nowrap}",
    "#jfTvOverlay #jfTvNowPlaying{display:block;min-width:0;overflow:hidden}",
    "#jfTvOverlay #jfTvNowPlaying #trackTitle{display:block!important;max-width:100%;margin:0!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#1d3856!important;font:700 12px Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay #jfTvNowArtist #trackArtist{display:block!important;max-width:100%;margin:0!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#627d98!important;font:10px Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-dj-dock{display:grid;place-items:center;width:58px;height:58px;min-width:58px;overflow:visible}",
    "#jfTvOverlay #jfTvDjDock #jfMiniDj[hidden]{display:none!important}",
    "#jfTvOverlay #jfTvDjDock #jfMiniDj:not([hidden]){display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;width:58px!important;height:58px!important;min-width:58px!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;overflow:visible!important}",
    "#jfTvOverlay #jfTvDjDock .jf-dj-stage{width:56px!important;height:56px!important;min-height:56px!important;flex:0 0 56px!important;overflow:visible!important}",
    "#jfTvOverlay #jfTvDjDock .jf-dj-stage:before{display:none!important}",
    "#jfTvOverlay #jfTvDjDock .jf-dj-caption{display:none!important}",
    "#jfTvOverlay .jf-tv-music-dock{grid-column:2;display:flex!important;align-items:center!important;min-width:0!important;width:100%!important;max-height:70px!important;overflow:visible!important}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px!important;width:100%!important;min-width:0!important;max-height:70px!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:#203b55!important;box-shadow:none!important;overflow:visible!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-card{display:flex!important;flex:1 1 auto!important;align-items:center!important;min-width:0!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-art,#jfTvOverlay .jf-tv-music-dock #trackPlaceholder{display:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-track-content{display:block!important;flex:1 1 auto!important;min-width:0!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-track-info{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:3px!important;min-width:0!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-kicker,#jfTvOverlay .jf-tv-music-dock .track-album{display:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .progress-wrap{height:7px!important;margin:0!important;border:1px solid #9eafbd!important;border-radius:4px!important;background:#fff!important;box-shadow:inset 1px 1px #d9e3eb!important}",
    "#jfTvOverlay .jf-tv-music-dock .progress-fill{background:linear-gradient(90deg,#75a9df,#3b79bd)!important;box-shadow:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-times{display:flex!important;justify-content:space-between!important;margin:0!important;color:#637e99!important;font:9px Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-spotify-dock{grid-column:3;display:flex!important;align-items:center!important;justify-content:flex-end!important;min-width:0!important;width:100%!important;max-width:310px!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:6px!important;flex-wrap:wrap!important;min-width:0!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions[hidden]{display:none!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 1 auto!important;min-width:0!important;min-height:29px!important;padding:5px 8px!important;border:1px solid #7f9db9!important;border-radius:3px!important;background:linear-gradient(#fff,#e5edf5)!important;color:#1e3a56!important;box-shadow:inset 1px 1px #fff,0 1px 2px #0002!important;text-shadow:none!important;font:700 10px Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .small{flex:1 1 100%!important;min-width:0!important;margin:0!important;color:#5d7892!important;font:9px/1.25 Tahoma,Verdana,Arial,sans-serif!important;text-align:right!important}",
    "#jfTvOverlay .jf-tv-audio-details{position:relative!important;flex:0 0 auto!important;align-self:center!important;z-index:12!important}",
    "#jfTvOverlay .jf-tv-audio-details>summary{display:block!important;list-style:none!important;padding:6px 8px!important;border:1px solid #8da6ba!important;border-radius:3px!important;background:linear-gradient(#fff,#e5edf5)!important;color:#315675!important;box-shadow:inset 1px 1px #fff,0 1px 2px #0002!important;font:700 10px Tahoma,Verdana,Arial,sans-serif!important;white-space:nowrap!important;cursor:pointer!important}",
    "#jfTvOverlay .jf-tv-audio-details>summary::-webkit-details-marker{display:none}",
    "#jfTvOverlay .jf-tv-audio-details-content{display:none}",
    "#jfTvOverlay .jf-tv-audio-details[open] .jf-tv-audio-details-content{position:absolute!important;display:grid!important;gap:8px!important;bottom:calc(100% + 8px)!important;left:0!important;width:min(540px,82vw)!important;max-height:58dvh!important;overflow:auto!important;padding:12px!important;border:1px solid #829db3!important;border-radius:4px!important;background:#f8fbff!important;color:#294765!important;box-shadow:0 8px 24px #0005!important}",
    "#jfTvOverlay .jf-tv-audio-details-content .jf-mobile-fun-bar{position:relative!important;inset:auto!important;display:flex!important;align-items:center!important;gap:8px!important;width:auto!important;margin:0!important;padding:0!important;z-index:auto!important}",
    "#jfTvOverlay .jf-tv-audio-details-content .jf-mobile-fun-bar button{position:relative!important;inset:auto!important;flex:0 0 auto!important}",
    "#jfTvOverlay .jf-tv-audio-details-content .player{display:none!important}",
    "#jfTvOverlay .jf-tv-audio-details-content #jfRoomOwnerStatus{display:none!important}",
    "#jfTvOverlay .jf-tv-user-data small i{background:#8eb5dc!important;border-color:#608cb8!important;box-shadow:0 0 4px #8eb5dc!important}",
    "@media(max-width:850px){#jfTvOverlay .jf-tv-bottom-player{grid-template-columns:minmax(0,1fr) minmax(190px,42%)!important;grid-template-rows:1fr 9px!important;gap:3px 8px!important;padding:4px 7px!important}#jfTvOverlay .jf-tv-bottom-player .jf-tv-player-ident{grid-column:1;grid-row:1;grid-template-columns:38px minmax(0,1fr) 45px!important;gap:6px!important}#jfTvOverlay .jf-tv-equalizer{width:36px!important;height:38px!important;flex-basis:36px!important}#jfTvOverlay .jf-tv-dj-dock,#jfTvOverlay #jfTvDjDock #jfMiniDj:not([hidden]){width:44px!important;height:44px!important;min-width:44px!important}#jfTvOverlay #jfTvDjDock .jf-dj-stage{width:42px!important;height:42px!important;min-height:42px!important;flex-basis:42px!important}#jfTvOverlay .jf-tv-music-dock{grid-column:1;grid-row:2;max-height:9px!important}#jfTvOverlay .jf-tv-music-dock .track-times{display:none!important}#jfTvOverlay .jf-tv-spotify-dock{grid-column:2;grid-row:1/3;max-width:none!important}#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .small{font-size:8px!important}}",
    "@media(max-width:620px){#jfTvOverlay .jf-tv-bottom-player{grid-template-columns:minmax(0,1fr) minmax(150px,42%)!important;grid-template-rows:1fr 8px!important;padding:3px 5px!important;gap:2px 5px!important}#jfTvOverlay .jf-tv-player-meta>strong{font-size:10px!important}#jfTvOverlay #jfTvNowPlaying #trackTitle{font-size:10px!important}#jfTvOverlay #jfTvNowArtist #trackArtist{font-size:8px!important}#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions{gap:3px!important}#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .btn{min-height:24px!important;padding:3px 5px!important;font-size:8px!important}}",
    "body.jf-tv-open #jfOptionsModal{z-index:13050!important}",
    "body.jf-tv-open #jfArenaModal{z-index:13050!important}",
    "#jfTvOverlay .jf-tv-bottom-player{grid-template-columns:minmax(205px,250px) minmax(0,1fr) minmax(210px,285px)!important;grid-template-rows:1fr!important;gap:10px!important;align-items:center!important;min-height:88px!important;max-height:96px!important;overflow:visible!important;padding:7px 12px!important;background:var(--jf-ui-panel,var(--jf-ui-page))!important;border-top:2px solid var(--jf-ui-border,var(--jf-secondary))!important;color:var(--jf-ui-text,var(--ink))!important;box-shadow:inset 0 2px color-mix(in srgb,var(--jf-ui-text) 10%,transparent)!important}",
    "#jfTvOverlay .jf-tv-player-ident{display:grid!important;grid-template-columns:42px minmax(0,1fr) 58px!important;align-items:center!important;gap:8px!important;min-width:0!important}",
    "#jfTvOverlay .jf-tv-equalizer{background:var(--jf-ui-surface)!important;border-color:var(--jf-ui-border)!important;box-shadow:inset 1px 1px color-mix(in srgb,var(--jf-ui-text) 14%)!important}",
    "#jfTvOverlay .jf-tv-equalizer i{background:var(--jf-primary)!important;box-shadow:0 0 3px var(--jf-secondary)!important}",
    "#jfTvOverlay .jf-tv-player-meta>strong,#jfTvOverlay #jfTvNowPlaying #trackTitle{color:var(--jf-ui-text)!important}",
    "#jfTvOverlay #jfTvNowArtist #trackArtist{color:var(--jf-ui-muted)!important}",
    "#jfTvOverlay .jf-tv-music-dock{grid-column:2!important;display:flex!important;align-items:center!important;min-width:0!important;width:100%!important;max-height:82px!important;overflow:visible!important}",
    "#jfTvOverlay .jf-tv-music-dock>.jf-player-panel{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px!important;width:100%!important;min-width:0!important;max-height:82px!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:var(--jf-ui-text,var(--ink))!important;box-shadow:none!important;overflow:visible!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-card{display:flex!important;flex:1 1 auto!important;align-items:center!important;min-width:0!important;width:100%!important;margin:0!important;padding:3px 7px!important;border:1px solid var(--jf-ui-border)!important;border-radius:5px!important;background:var(--jf-ui-surface)!important;color:var(--jf-ui-text)!important;box-shadow:inset 0 1px color-mix(in srgb,var(--jf-ui-text) 9%)!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-track-content{display:block!important;flex:1 1 auto!important;min-width:0!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-track-info{display:grid!important;grid-template-columns:minmax(0,1fr) max-content!important;grid-template-rows:auto auto!important;align-items:center!important;gap:4px 10px!important;min-width:0!important;width:100%!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-kicker,#jfTvOverlay .jf-tv-music-dock .track-album{display:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .progress-wrap{grid-column:1;grid-row:1;height:7px!important;margin:0!important;border:1px solid var(--jf-ui-border)!important;border-radius:5px!important;background:var(--jf-ui-soft)!important;box-shadow:inset 1px 1px #0002!important}",
    "#jfTvOverlay .jf-tv-music-dock .progress-fill{background:var(--jf-ui-button)!important;box-shadow:none!important}",
    "#jfTvOverlay .jf-tv-music-dock .track-times{grid-column:1;grid-row:2;display:flex!important;justify-content:space-between!important;gap:8px!important;margin:0!important;color:var(--jf-ui-muted)!important;font:9px var(--jf-font-family,Tahoma),Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar{grid-column:2;grid-row:1/3;display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:7px!important;flex-wrap:nowrap!important;min-width:0!important;margin:0!important;padding:0!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar .btn{min-height:31px!important;padding:5px 9px!important;border:1px solid var(--jf-ui-button-border)!important;border-radius:5px!important;background:var(--jf-ui-button)!important;color:var(--jf-ui-button-text)!important;box-shadow:inset 0 1px #ffffff60,0 1px 2px #0002!important;font:700 11px var(--jf-font-family,Tahoma),Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar .small{flex:0 0 auto!important;min-width:44px!important;color:var(--jf-ui-muted)!important;font-size:10px!important;white-space:nowrap!important}",
    "#jfTvOverlay .jf-tv-spotify-dock{grid-column:3!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;min-width:0!important;width:100%!important;max-width:none!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:6px!important;flex-wrap:wrap!important;min-width:0!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 1 auto!important;min-width:0!important;min-height:29px!important;padding:5px 8px!important;border:1px solid var(--jf-ui-button-border)!important;border-radius:4px!important;background:var(--jf-ui-button)!important;color:var(--jf-ui-button-text)!important;box-shadow:inset 1px 1px #ffffff66,0 1px 2px #0002!important;text-shadow:none!important;font:700 10px var(--jf-font-family,Tahoma),Tahoma,Verdana,Arial,sans-serif!important}",
    "#jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions .small{flex:1 1 100%!important;min-width:0!important;margin:0!important;color:var(--jf-ui-muted)!important;font:9px/1.25 var(--jf-font-family,Tahoma),Tahoma,Verdana,Arial,sans-serif!important;text-align:right!important}",
    "@media(max-width:1000px){#jfTvOverlay .jf-tv-bottom-player{grid-template-columns:minmax(145px,220px) minmax(0,1fr) minmax(160px,220px)!important;gap:7px!important;padding:6px 8px!important}#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar{gap:5px!important}#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar .small{font-size:9px!important}}",
    "@media(max-width:700px){#jfTvOverlay .jf-tv-bottom-player{grid-template-columns:minmax(0,1fr) minmax(125px,42%)!important;grid-template-rows:1fr!important;gap:6px!important;min-height:76px!important;max-height:84px!important;padding:5px!important}#jfTvOverlay .jf-tv-player-ident{grid-column:1;grid-row:1;grid-template-columns:34px minmax(0,1fr) 42px!important;gap:5px!important}#jfTvOverlay .jf-tv-equalizer{width:32px!important;height:38px!important;flex-basis:32px!important}#jfTvOverlay .jf-tv-dj-dock,#jfTvOverlay #jfTvDjDock #jfMiniDj:not([hidden]){width:42px!important;height:42px!important;min-width:42px!important}#jfTvOverlay #jfTvDjDock .jf-dj-stage{width:40px!important;height:40px!important;min-height:40px!important;flex-basis:40px!important}#jfTvOverlay .jf-tv-music-dock{grid-column:2;grid-row:1;max-height:70px!important}#jfTvOverlay .jf-tv-music-dock .track-times{display:none!important}#jfTvOverlay .jf-tv-music-dock .jf-kodoku-skip-bar{grid-column:1/3;grid-row:2;justify-content:flex-start!important}#jfTvOverlay .jf-tv-spotify-dock{display:none!important}}"
  ].join("\n");
  style.textContent += `
/* Shared retro application shell for every non-Classic theme. All color surfaces
   read the active theme bridge tokens; the video image itself stays neutral. */
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window{
  display:grid!important;grid-template-rows:34px 0 40px minmax(0,1fr) 88px!important;
  width:min(1580px,98vw)!important;height:min(960px,96dvh)!important;max-height:96dvh!important;
  min-width:0!important;min-height:0!important;overflow:hidden!important;
  border:2px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:5px!important;
  background:var(--jf-ui-page,var(--jf-glow))!important;color:var(--jf-ui-text,var(--ink))!important;
  box-shadow:0 22px 65px #0009,inset 1px 1px #ffffff38!important;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-app-titlebar{
  grid-row:1;display:flex!important;align-items:center;gap:8px;min-width:0;min-height:0;
  padding:3px 7px!important;border-bottom:1px solid var(--jf-ui-button-border,var(--jf-ui-border))!important;
  background:var(--jf-ui-button,var(--jf-primary))!important;color:var(--jf-ui-button-text,#fff)!important;
  font:700 13px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif)!important;
  text-shadow:0 1px 2px #0005;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-app-titlebar>strong{
  flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-app-window-controls{display:flex;align-items:center;gap:3px;flex:0 0 auto}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-app-window-controls button,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-inner-window-controls button{
  display:grid;place-items:center;min-width:23px;width:23px;height:21px;min-height:21px;
  padding:0;border:1px solid var(--jf-ui-button-border,var(--jf-ui-border));border-radius:2px;
  background:var(--jf-ui-surface,var(--jf-ui-panel));color:var(--jf-ui-text,var(--ink));
  font:700 13px Tahoma,Verdana,Arial,sans-serif;cursor:pointer;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-app-window-controls .jf-tv-close,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay #jfTvWindowClose{background:var(--jf-ui-button);color:var(--jf-ui-button-text)}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar{
  grid-row:3;display:flex!important;align-items:center;gap:4px;min-width:0;overflow-x:auto;overflow-y:hidden;
  padding:4px 6px;border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary));
  background:var(--jf-ui-surface,var(--jf-ui-panel));scrollbar-width:thin;overscroll-behavior-x:contain;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar a,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar button,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar-current{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;flex:0 0 auto;min-height:30px;
  padding:5px 8px;border:1px solid transparent;border-radius:3px;background:transparent;
  color:var(--jf-ui-text,var(--ink));font:700 11px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);
  text-decoration:none;white-space:nowrap;cursor:pointer;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar a:hover,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar button:hover,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar-current{
  border-color:var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-soft,var(--jf-ui-panel));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-workspace{
  grid-row:4;display:grid!important;grid-template-columns:minmax(165px,205px) minmax(0,1fr) minmax(260px,315px)!important;
  grid-template-rows:minmax(0,1fr);gap:6px;min-width:0;min-height:0;height:100%;overflow:hidden;
  padding:6px;background:var(--jf-ui-page,var(--jf-glow));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-left,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side{
  min-width:0;min-height:0;overflow:hidden;border:1px solid var(--jf-ui-border,var(--jf-secondary));
  background:var(--jf-ui-panel,var(--jf-ui-page));color:var(--jf-ui-text,var(--ink));
  box-shadow:inset 1px 1px color-mix(in srgb,var(--jf-ui-text,var(--ink)) 12%);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-left{grid-column:1;grid-row:1;display:flex;flex-direction:column}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-card,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-banana-line{
  display:flex;align-items:center;gap:9px;min-width:0;padding:10px;border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary));
  background:var(--jf-ui-soft,var(--jf-ui-panel));color:var(--jf-ui-text,var(--ink));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-avatar{
  flex:0 0 46px;width:46px;height:46px;overflow:hidden;border:1px solid var(--jf-ui-border,var(--jf-secondary));
  border-radius:4px;background:var(--jf-ui-surface,var(--jf-ui-panel));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-avatar img{width:100%;height:100%;object-fit:cover}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-data{display:grid;gap:4px;min-width:0}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-data strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--jf-ui-text,var(--ink));font-size:13px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-data small{display:flex;align-items:center;gap:6px;color:var(--jf-ui-muted,var(--muted));font-size:10px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-user-data small i{width:8px;height:8px;flex:0 0 8px;border-radius:50%;background:#4aca73}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-banana-line{font-size:11px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav{display:grid;gap:2px;padding:7px;overflow:auto;min-height:0}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav a,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav button{
  display:flex;align-items:center;gap:7px;width:100%;min-width:0;min-height:32px;padding:6px 8px;
  border:1px solid transparent;border-radius:3px;background:transparent;color:var(--jf-ui-text,var(--ink));
  font:11px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);text-align:left;text-decoration:none;cursor:pointer;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav a:hover,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav button:hover,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-side-nav .is-active{
  border-color:var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-soft,var(--jf-ui-panel));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-sidebar-footer{
  margin-top:auto;padding:9px 6px;border-top:1px solid var(--jf-ui-border,var(--jf-secondary));
  color:var(--jf-ui-muted,var(--muted));font-size:9px;text-align:center;letter-spacing:1px;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window{
  grid-column:2;grid-row:1;display:grid!important;grid-template-rows:30px minmax(0,1fr);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-head{
  grid-row:1;display:flex;align-items:center;gap:7px;min-width:0;min-height:0;padding:3px 6px;
  border-bottom:1px solid var(--jf-ui-button-border,var(--jf-ui-border));
  background:var(--jf-ui-button,var(--jf-primary));color:var(--jf-ui-button-text,#fff);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-head>strong{
  flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font:700 12px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-inner{
  grid-row:2;display:grid!important;grid-template-rows:auto minmax(0,1fr) auto;gap:7px!important;
  min-width:0;min-height:0;height:100%;overflow:auto!important;padding:8px!important;
  background:var(--jf-ui-page,var(--jf-glow));color:var(--jf-ui-text,var(--ink));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-tabs{
  display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;padding:1px 0 6px;
  border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-tabs button{
  flex:1 1 110px;min-width:0;min-height:30px;padding:6px 8px;border:1px solid var(--jf-ui-border,var(--jf-secondary));
  border-radius:3px;background:var(--jf-ui-surface,var(--jf-ui-panel));color:var(--jf-ui-text,var(--ink));
  font:700 11px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);cursor:pointer;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-tabs button[aria-selected=true]{
  background:var(--jf-ui-button,var(--jf-primary));border-color:var(--jf-ui-button-border,var(--jf-ui-border));
  color:var(--jf-ui-button-text,#fff);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-screen{
  grid-row:2;min-width:0;min-height:160px;width:100%;height:100%;aspect-ratio:auto;
  border:2px solid var(--jf-ui-border,var(--jf-secondary));border-radius:2px;background:#080a12;
  overflow:hidden;box-shadow:inset 1px 1px #000;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-screen video,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-screen iframe,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-screen #jfTvYoutubeWrapper,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay #jfTvLinkStage{width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-people{
  display:flex;align-items:center;gap:8px;min-width:0;padding:5px 7px;
  border:1px solid var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-surface,var(--jf-ui-panel));
  color:var(--jf-ui-text,var(--ink));overflow:hidden;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-people-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:10px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-people-count{padding:2px 7px;border:1px solid var(--jf-ui-border,var(--jf-secondary));border-radius:10px;white-space:nowrap}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-people-list{display:none}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side{
  grid-column:3;grid-row:1;display:flex!important;flex-direction:column;gap:0;min-width:0;min-height:0;padding:0;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatLauncher{display:none!important}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow{
  position:relative!important;inset:auto!important;display:flex!important;flex:1 1 auto!important;flex-direction:column!important;
  width:100%!important;max-width:none!important;height:auto!important;min-height:0!important;max-height:none!important;
  margin:0!important;padding:0!important;overflow:hidden!important;border:0!important;border-radius:0!important;
  background:var(--jf-ui-panel,var(--jf-ui-page))!important;color:var(--jf-ui-text,var(--ink))!important;
  box-shadow:none!important;transform:none!important;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow[hidden]{display:none!important}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-header{
  display:flex;align-items:center;min-height:31px;padding:5px 7px;border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary));
  background:var(--jf-ui-button,var(--jf-primary));color:var(--jf-ui-button-text,#fff);
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-heading{color:var(--jf-ui-button-text,#fff)}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-log{
  flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:9px;background:var(--jf-ui-surface,var(--jf-ui-panel));
  color:var(--jf-ui-text,var(--ink));overflow-wrap:anywhere;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-bubble{
  max-width:100%;background:var(--jf-ui-soft,var(--jf-ui-panel));border:1px solid var(--jf-ui-border,var(--jf-secondary));
  color:var(--jf-ui-text,var(--ink));overflow-wrap:anywhere;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-form{
  display:flex;gap:6px;align-items:center;padding:7px;border-top:1px solid var(--jf-ui-border,var(--jf-secondary));
  background:var(--jf-ui-soft,var(--jf-ui-panel));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-form input{
  flex:1 1 auto;min-width:0;width:100%;min-height:38px;background:var(--jf-ui-surface,var(--jf-ui-panel));
  color:var(--jf-ui-text,var(--ink));border:1px solid var(--jf-ui-border,var(--jf-secondary));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-form button{flex:0 0 auto;min-width:38px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-bottom-player{
  grid-row:5;display:grid!important;grid-template-columns:minmax(185px,230px) minmax(0,1fr) minmax(180px,250px)!important;
  grid-template-rows:1fr!important;gap:9px!important;align-items:center!important;min-width:0;min-height:0;
  height:88px;max-height:88px;overflow:hidden;padding:6px 10px!important;
  border-top:2px solid var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-panel,var(--jf-ui-page));
  color:var(--jf-ui-text,var(--ink));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-ident{
  display:flex!important;align-items:center;gap:8px;min-width:0;overflow:hidden;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-ident>span:last-child{display:grid;gap:2px;min-width:0;overflow:hidden}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-ident strong{font-size:11px;color:var(--jf-ui-muted,var(--muted))}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-meta #jfTvNowPlaying,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-meta #jfTvNowArtist{
  min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-equalizer{flex:0 0 36px;width:36px;height:40px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock{min-width:0;width:100%;overflow:hidden}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock>.jf-player-panel{width:100%;min-width:0;margin:0;padding:0;border:0;background:transparent;box-shadow:none}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-card{
  display:flex;align-items:center;gap:8px;min-width:0;width:100%;margin:0;padding:3px 6px;
  border:1px solid var(--jf-ui-border,var(--jf-secondary));background:var(--jf-ui-surface,var(--jf-ui-panel));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-art{width:48px;height:48px;flex:0 0 48px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .jf-track-content{flex:1 1 auto;min-width:0}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .jf-track-info{display:grid;min-width:0;gap:3px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-title,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-artist{
  max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--jf-ui-text,var(--ink));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-album{display:none}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-spotify-dock{min-width:0;max-width:250px;overflow:hidden}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-spotify-dock #jfDjSpotifyOptions{display:flex;justify-content:flex-end;gap:5px;flex-wrap:wrap}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-spotify-dock .btn{min-width:0;min-height:28px;padding:5px 7px;font-size:10px}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-subpage{
  position:absolute;inset:84px 0 0;z-index:40;display:flex;flex-direction:column;min-height:0;
  background:var(--jf-ui-page,var(--jf-glow));color:var(--jf-ui-text,var(--ink));
  border-top:1px solid var(--jf-ui-border,var(--jf-secondary));
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-subpage[hidden]{display:none!important}
@media(max-width:1050px){
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-workspace{grid-template-columns:minmax(145px,180px) minmax(0,1fr)!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side{grid-column:1/-1;grid-row:2;min-height:250px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window{grid-column:2;grid-row:1}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-left{grid-column:1;grid-row:1}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-workspace{grid-template-rows:minmax(360px,1fr) 290px}
}
@media(max-width:700px){
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay{padding:0!important;place-items:stretch!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window{
    width:100vw!important;height:100dvh!important;max-height:100dvh!important;border:0!important;border-radius:0!important;
    grid-template-rows:32px 0 38px minmax(0,1fr) 82px!important;
  }
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar{grid-row:2;display:flex;min-height:38px;padding:3px 5px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar a,
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar button,
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-toolbar-current{min-height:31px;padding:4px 7px;font-size:10px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-workspace{
    grid-row:4;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(230px,1fr) minmax(185px,.82fr)!important;
    gap:4px;padding:4px;overflow:hidden;
  }
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-left{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window{grid-column:1;grid-row:1;grid-template-rows:29px minmax(0,1fr)}
    html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window .jf-tv-inner{grid-row:2;grid-template-rows:auto minmax(0,1fr) auto;padding:5px!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-screen{min-height:135px;aspect-ratio:16/9}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-tabs{gap:3px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-tabs button{flex:1 0 auto;min-width:max-content;padding:5px 7px;font-size:10px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-people{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side{grid-column:1;grid-row:2;min-height:0;padding:0}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-heading{font-size:11px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-subheading{display:none}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-log{padding:6px;gap:5px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-avatar{width:28px;height:28px;flex-basis:28px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side #jfChatWindow .jf-chat-text{font-size:11px;line-height:1.35}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-bottom-player{
    grid-row:5;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:27px minmax(0,1fr)!important;
    gap:2px!important;height:82px;min-height:82px;max-height:82px;padding:4px 7px!important;
  }
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-player-ident{grid-column:1;grid-row:1;gap:6px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-equalizer{width:24px;height:25px;flex-basis:24px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-dj-dock,
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-spotify-dock{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock{grid-column:1;grid-row:2;max-height:38px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-art{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-title{font-size:10px}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-music-dock .track-times{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-audio-details-content{max-width:calc(100vw - 20px)!important}
}
@media(max-height:520px) and (orientation:landscape){
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window{grid-template-rows:30px 0 34px minmax(0,1fr) 64px!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-workspace{grid-template-columns:minmax(0,1.35fr) minmax(190px,.9fr)!important;grid-template-rows:minmax(0,1fr)!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-left{display:none!important}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-main-window{grid-column:1;grid-row:1}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-chat-side{grid-column:2;grid-row:1}
  html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-bottom-player{grid-row:5;height:64px;min-height:64px;max-height:64px}
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-toolbar,
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-workspace,
html[data-jf-theme] #jfTvOverlay .jf-tv-window{
  grid-template-rows:34px 0 40px minmax(0,1fr) 0px!important;
}
html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window>.jf-tv-bottom-player,html[data-jf-theme="classic"] #jfTvOverlay .jf-tv-window>.jf-tv-bottom-player{display:none!important;height:0!important;min-height:0!important;max-height:0!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-inner{
  display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:7px!important;
  min-width:0!important;min-height:0!important;height:100%!important;overflow:auto!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-screen{
  order:1!important;flex:1 1 0!important;min-height:200px!important;min-width:0!important;
  width:100%!important;height:auto!important;aspect-ratio:16/9!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-people{
  order:2!important;display:flex!important;flex:0 0 auto!important;align-items:center!important;
  justify-content:space-between!important;gap:10px!important;min-width:0!important;min-height:42px!important;
  max-height:none!important;padding:6px 9px!important;overflow:visible!important;
  border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:3px!important;
  background:var(--jf-ui-panel,var(--jf-ui-page))!important;color:var(--jf-ui-text,var(--ink))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-copy{display:grid;gap:2px;flex:1 1 160px;min-width:0}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-copy strong{font:700 12px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);color:var(--jf-ui-text,var(--ink))}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-copy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:var(--jf-ui-muted,var(--muted))}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-viewers{flex:0 0 auto;color:var(--jf-ui-muted,var(--muted));font-size:11px;white-space:nowrap}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions{display:flex;align-items:center;justify-content:flex-end;gap:5px;flex:0 0 auto}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions button{
  min-height:30px;padding:5px 9px;border:1px solid var(--jf-ui-button-border,var(--jf-ui-border));
  border-radius:3px;background:var(--jf-ui-button,var(--jf-primary));color:var(--jf-ui-button-text,#fff);
  font:700 10px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif);white-space:nowrap;cursor:pointer;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions button:hover{filter:brightness(1.08)}
html[data-jf-theme] #jfTvOverlay .jf-tv-people-list{display:none!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-tabs{order:3!important;flex:0 0 auto!important;min-height:34px!important;padding-top:5px!important;border-top:1px solid var(--jf-ui-border,var(--jf-secondary))}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details{order:4!important;flex:0 0 auto!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-people-head{display:flex!important;align-items:center!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions button:focus-visible{outline:2px solid var(--jf-secondary);outline-offset:2px}
@media(max-width:700px){
  html[data-jf-theme] #jfTvOverlay .jf-tv-window{grid-template-rows:32px 0 38px minmax(0,1fr) 0!important}
  html[data-jf-theme] #jfTvOverlay .jf-tv-inner{gap:5px!important;padding:5px!important}
  html[data-jf-theme] #jfTvOverlay .jf-tv-screen{min-height:110px!important;aspect-ratio:16/9!important}
  html[data-jf-theme] #jfTvOverlay .jf-tv-people{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:5px 8px!important;min-height:0!important;padding:6px!important}
  html[data-jf-theme] #jfTvOverlay .jf-tv-session-copy{grid-column:1;grid-row:1}
  html[data-jf-theme] #jfTvOverlay .jf-tv-session-viewers{grid-column:2;grid-row:1}
  html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions{grid-column:1/-1;grid-row:2;justify-content:stretch}
  html[data-jf-theme] #jfTvOverlay .jf-tv-session-actions button{flex:1 1 0;min-width:0;padding:5px 4px;font-size:9px}
  html[data-jf-theme] #jfTvOverlay .jf-tv-tabs{min-height:30px!important}
}

html[data-jf-theme] #jfTvOverlay .jf-tv-inner{
  background:var(--jf-ui-page,var(--jf-glow))!important;
  color:var(--jf-ui-text,var(--ink))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details{
  display:block!important;width:100%!important;min-width:0!important;margin:2px 0 0!important;
  overflow:hidden;border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;
  border-radius:4px!important;background:var(--jf-ui-panel,var(--jf-ui-page))!important;
  color:var(--jf-ui-text,var(--ink))!important;box-shadow:inset 0 1px color-mix(in srgb,var(--jf-ui-text) 10%,transparent)!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-toggle{
  display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;
  width:100%!important;min-height:38px!important;padding:8px 11px!important;cursor:pointer!important;
  background:var(--jf-ui-button,var(--jf-primary))!important;color:var(--jf-ui-button-text,#fff)!important;
  border:0!important;border-radius:3px!important;text-align:left!important;
  font:700 12px var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif)!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-toggle::after{
  content:"＋";display:grid;place-items:center;flex:0 0 20px;width:20px;height:20px;
  border:1px solid color-mix(in srgb,var(--jf-ui-button-text,#fff) 40%,transparent);
  border-radius:3px;font-size:13px;line-height:1;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details.is-open>.jf-tv-advanced-toggle{
  border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details.is-open>.jf-tv-advanced-toggle::after{content:"−"}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content{
  display:grid!important;gap:9px!important;max-height:min(48dvh,480px)!important;
  overflow:auto!important;padding:10px!important;background:var(--jf-ui-panel,var(--jf-ui-page))!important;
  color:var(--jf-ui-text,var(--ink))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content[hidden]{display:none!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-toggle:focus-visible{
  outline:2px solid var(--jf-secondary,var(--jf-ui-border))!important;outline-offset:-3px!important;
}
/* The settings drawer lives outside the clipped video scroller.
   Its button stays anchored to the window while the panel floats above it. */
html[data-jf-theme] #jfTvOverlay .jf-tv-main-window{position:relative!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details{
  position:absolute!important;right:8px!important;bottom:8px!important;z-index:140!important;
  width:min(520px,calc(100% - 16px))!important;max-width:calc(100% - 16px)!important;
  margin:0!important;overflow:visible!important;pointer-events:auto!important;
  flex:0 0 auto!important;box-shadow:none!important;background:transparent!important;border:0!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-toggle{
  position:relative!important;z-index:2!important;width:100%!important;min-height:38px!important;
  box-shadow:0 3px 12px #0005!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content{
  position:absolute!important;left:0!important;right:0!important;bottom:calc(100% + 6px)!important;
  z-index:3!important;width:100%!important;max-height:min(55dvh,calc(100% - 72px),520px)!important;
  overflow:auto!important;overscroll-behavior:contain!important;
  border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:5px!important;
  box-shadow:0 10px 28px #0008!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content:not([hidden]){display:grid!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content[hidden]{display:none!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details.is-open .jf-tv-advanced-toggle{
  background:var(--jf-ui-button,var(--jf-primary))!important;color:var(--jf-ui-button-text,#fff)!important;
}
@media(max-width:700px){
  html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details{
    right:6px!important;bottom:6px!important;width:min(440px,calc(100% - 12px))!important;max-width:calc(100% - 12px)!important;
  }
  html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content{
    max-height:min(48dvh,calc(100% - 66px),420px)!important;padding:7px!important;
  }
}

html[data-jf-theme] #jfTvOverlay .jf-tv-tools{
  display:grid!important;gap:9px!important;min-width:0!important;padding:10px!important;
  border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:4px!important;
  background:var(--jf-ui-soft,var(--jf-ui-panel))!important;color:var(--jf-ui-text,var(--ink))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-tools[hidden],
html[data-jf-theme] #jfTvOverlay .jf-tv-actions[hidden],
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel[hidden]{display:none!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-tools label,
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel label{
  color:var(--jf-ui-text,var(--ink))!important;font:700 11px/1.4 var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif)!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel{
  border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:4px!important;
  background:var(--jf-ui-soft,var(--jf-ui-panel))!important;color:var(--jf-ui-text,var(--ink))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel>strong{color:var(--jf-ui-text,var(--ink))!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-recent button,
html[data-jf-theme] #jfTvOverlay .jf-tv-queue-item{
  background:var(--jf-ui-surface,var(--jf-ui-panel))!important;color:var(--jf-ui-text,var(--ink))!important;
  border-color:var(--jf-ui-border,var(--jf-secondary))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-note,
html[data-jf-theme] #jfTvOverlay .jf-tv-status,
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-hint{
  color:var(--jf-ui-muted,var(--muted))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-status{
  padding:6px 8px!important;border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;
  border-radius:3px!important;background:var(--jf-ui-soft,var(--jf-ui-panel))!important;
  font:11px/1.4 var(--jf-font-family,Tahoma,Verdana,Arial,sans-serif)!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-hint{
  margin:0!important;padding:3px 2px!important;font-size:10px!important;line-height:1.45!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-tools input::placeholder,
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel input::placeholder{color:var(--jf-ui-muted,var(--muted))!important;opacity:1!important}
html[data-jf-theme] #jfTvOverlay .jf-tv-tools input[type=url],
html[data-jf-theme] #jfTvOverlay .jf-tv-tools input[type=file],
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel input{
  background:var(--jf-ui-surface,var(--jf-ui-panel))!important;color:var(--jf-ui-text,var(--ink))!important;
  border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-actions button,
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel>button{
  background:var(--jf-ui-button,var(--jf-primary))!important;color:var(--jf-ui-button-text,#fff)!important;
  border:1px solid var(--jf-ui-button-border,var(--jf-ui-border))!important;
}
html[data-jf-theme] #jfTvOverlay .jf-tv-request-panel>button{font-weight:700!important}
@media(max-width:700px){
  html[data-jf-theme] #jfTvOverlay .jf-tv-advanced-details-content{max-height:44dvh!important;padding:7px!important}
  html[data-jf-theme] #jfTvOverlay .jf-tv-tools{padding:7px!important}
}

html[data-jf-theme]:not([data-jf-theme="classic"]) #jfTvOverlay .jf-tv-window.jf-tv-subpage-open .jf-tv-bottom-player{display:none!important}
`;
  document.head.appendChild(style);

  // Botão estático ao lado do tomate, banana 3D e disco no dock do player.
  // Não deslocar a pista para a lateral, nem adicionar botões à lista de pessoas.
  const launch=document.getElementById("jfTvLaunch");
  if(!launch)return;

  const overlay=document.createElement("div");
  overlay.id="jfTvOverlay";overlay.hidden=true;
  overlay.innerHTML=[
    '<section class="jf-tv-window" role="dialog" aria-modal="true" aria-labelledby="jfTvAppTitle">',
      '<header class="jf-app-titlebar"><span class="jf-app-icon" aria-hidden="true">🐒</span><strong id="jfTvAppTitle">Junto.fm - Música, salas e Junto.TV</strong><div class="jf-app-window-controls"><button type="button" id="jfTvMinimize" aria-label="Minimizar">−</button><button type="button" id="jfTvMaximize" aria-label="Alternar tamanho">□</button><button type="button" class="jf-tv-close" id="jfTvClose" aria-label="Fechar Junto.TV">×</button></div></header>',
      '<nav class="jf-tv-toolbar" aria-label="Navegação Junto.fm"><a href="/"> <span aria-hidden="true">🏠</span> Início</a><button type="button" data-jf-tv-action="music"><span aria-hidden="true">♫</span> Músicas</button><a href="/feed"><span aria-hidden="true">♧</span> Feed</a><a href="/quartos"><span aria-hidden="true">🧊</span> Salas</a><span class="jf-tv-toolbar-current"><span aria-hidden="true">📺</span> Junto.TV</span><button type="button" data-jf-tv-action="friends"><span aria-hidden="true">👥</span> Amigos</button><a href="/mural"><span aria-hidden="true">🎨</span> Mural</a><button type="button" data-jf-tv-action="achievements"><span aria-hidden="true">🏆</span> Conquistas</button><button type="button" data-jf-tv-action="arena">🥊 Arena</button></nav>',
      '<div class="jf-tv-workspace">',
        '<aside class="jf-tv-left" aria-label="Menu lateral"><div class="jf-tv-user-card"><div class="jf-tv-user-avatar"><img id="jfTvUserAvatar" alt="" hidden><span id="jfTvUserAvatarFallback" aria-hidden="true">🐒</span></div><div class="jf-tv-user-data"><strong id="jfTvUserName">Ouvinte</strong><small><i></i> Online</small></div></div><div class="jf-tv-banana-line"><span aria-hidden="true">🍌</span><strong>Ouvindo junto</strong></div><nav class="jf-tv-side-nav" aria-label="Atalhos"><a href="/">🏠 Início</a><a class="is-active" href="#jfTvOverlay" aria-current="page">📺 Junto.TV</a><a href="/quartos">🧊 Salas</a><button type="button" data-jf-tv-action="music">♫ Player</button><a href="/feed">♧ Feed</a><button type="button" data-jf-tv-action="friends">👥 Amigos</button><button type="button" data-jf-tv-action="messages">✉ Mensagens</button><a href="/mural">🎨 Mural</a><button type="button" data-jf-tv-action="achievements">🏆 Conquistas</button><button type="button" data-jf-tv-action="wardrobe">👕 Guarda-roupa</button><button type="button" data-jf-tv-action="settings">⚙ Configurações</button><button type="button" data-jf-tv-action="arena">🥊 Arena dos Macacos</button></nav><div class="jf-tv-sidebar-footer">JUNTO.FM <span>•</span> OUVIR JUNTO</div></aside>',
        '<section class="jf-tv-main-window" aria-label="Junto.TV">',
          '<header class="jf-tv-head"><strong id="jfTvTitle">📺 Junto.TV - AO VIVO</strong><span id="jfTvLiveBadge" class="jf-tv-live-badge" hidden>AO VIVO</span><div class="jf-tv-inner-window-controls"><button type="button" aria-label="Minimizar janela" data-jf-tv-minimize>−</button><button type="button" aria-label="Maximizar janela" data-jf-tv-maximize>□</button><button type="button" id="jfTvWindowClose" aria-label="Fechar janela">×</button></div></header>',
          '<div class="jf-tv-inner">',
            '<div class="jf-tv-tabs" id="jfTvTabs" role="tablist" aria-label="Tipo de vídeo"><button type="button" data-tv-tab="youtube" role="tab" aria-selected="true">▶ YouTube</button><button type="button" data-tv-tab="link" role="tab" aria-selected="false">🔗 Link de vídeo</button><button type="button" data-tv-tab="local" role="tab" aria-selected="false">📁 Vídeo local</button><button type="button" data-tv-tab="screen" role="tab" aria-selected="false">🖥️ Transmissão de tela</button></div>',
            '<section class="jf-tv-spotify-controls" aria-label="Controle do Spotify"><div class="jf-tv-spotify-heading"><strong>♫ Spotify</strong><small>Mostre a faixa atual no player da sala</small></div><div id="jfTvSpotifyControls"></div></section>',
            '<div class="jf-tv-screen"><div class="jf-tv-empty" id="jfTvEmpty"><span>📺</span><strong>Nada na telinha ainda</strong><small>O administrador escolhe o que assistir.</small></div><div id="jfTvYoutubeWrapper" hidden><div id="jfTvYoutubeFrame"></div></div><div id="jfTvYoutubeShield" class="jf-tv-youtube-shield" hidden><span>⏸ Pausado pelo administrador</span></div><div id="jfTvLinkStage" hidden></div><video id="jfTvStreamVideo" autoplay playsinline hidden></video></div>',
            '<section class="jf-tv-people jf-tv-session-bar" aria-label="Sessão Junto.TV"><div class="jf-tv-session-copy"><strong>Sessão Junto.TV</strong><span id="jfTvSessionDescription">Aguardando transmissão</span></div><div class="jf-tv-session-viewers">👀 <span id="jfTvPeopleCount" class="jf-tv-people-count">0 pessoas</span></div><div class="jf-tv-session-actions"><button type="button" id="jfTvPlaylist">＋ Playlist</button><button type="button" id="jfTvShare">↗ Compartilhar</button><button type="button" id="jfTvFullscreen">⛶ Tela cheia</button><button type="button" id="jfTvSettings" class="jf-tv-settings-trigger" aria-label="Configurações de vídeo" title="Configurações de vídeo">⚙</button></div><div id="jfTvPeopleList" class="jf-tv-people-list" aria-live="polite"><p class="jf-tv-people-empty">Entre em uma sala para ver quem está aqui.</p></div></section>',
            '<div id="jfTvLinkControls" hidden></div>',
            '<div id="jfTvStreamControls" class="jf-tv-actions" hidden><span id="jfTvStreamAudio" class="jf-tv-actions"><button type="button" id="jfTvStreamMute" aria-label="Silenciar meu áudio" aria-pressed="false">🔊</button><label for="jfTvStreamVolume">Meu volume</label><input id="jfTvStreamVolume" type="range" min="0" max="1" step="0.01" value="1"></span><button type="button" id="jfTvStreamFullscreen">⛶ Tela cheia</button><span id="jfTvLocalState" role="status"></span></div>',
            '<div class="jf-tv-tools" id="jfTvAdminTools" hidden><section id="jfTvYoutubeTools" class="jf-tv-tools" hidden><label>Link do YouTube<input type="url" id="jfTvYoutubeUrl" placeholder="https://youtu.be/..." autocomplete="off"></label><div class="jf-tv-actions"><button type="button" id="jfTvLoad">Carregar vídeo</button><button type="button" id="jfTvPlay">▶ Play</button><button type="button" id="jfTvPause">Ⅱ Pausar</button></div><div id="jfTvYoutubeRecent" class="jf-tv-recent" aria-label="Vídeos reproduzidos recentemente"></div><label>Posição do vídeo <span id="jfTvTime">0:00</span><input type="range" id="jfTvSeek" min="0" max="100" value="0" step="1"></label></section>',
              '<section id="jfTvLinkTools" class="jf-tv-tools" hidden></section><section id="jfTvLocalTools" class="jf-tv-tools" hidden><label>Vídeo do seu computador (não será enviado ao Render)<input type="file" id="jfTvFile" accept="video/*,.mkv,.avi,.mov,.mpg,.mpeg"></label><div class="jf-tv-actions"><button type="button" id="jfTvStartLocal">Transmitir arquivo</button></div><div id="jfTvLocalControls" class="jf-tv-actions" hidden><button type="button" id="jfTvLocalBack">−10s</button><button type="button" id="jfTvLocalPlay">Ⅱ Pausar</button><button type="button" id="jfTvLocalForward">+10s</button><label for="jfTvLocalSeek">Posição</label><input id="jfTvLocalSeek" type="range" min="0" max="1" step="0.1" value="0"><span id="jfTvLocalTime">0:00 / 0:00</span></div><p class="jf-tv-note">O arquivo fica no seu PC. A transmissão local usa até 1080p/30 FPS e 5 Mbps, conforme o vídeo e a conexão. Só o ADM pausa e avança; o volume é individual.</p></section>',
              '<section id="jfTvGameTools" class="jf-tv-tools" hidden><label class="jf-tv-audio-choice"><input id="jfTvCaptureAudio" type="checkbox" checked> 🔊 Transmitir áudio da tela/aba</label><div class="jf-tv-actions"><button type="button" id="jfTvStartGame">🖥️ Compartilhar tela ou janela</button></div><p class="jf-tv-note">Escolha aba, janela ou tela inteira. Para transmitir som, marque também Compartilhar áudio no seletor do navegador, se disponível. Evite capturar a música outra vez caso ela já esteja sendo transmitida separadamente.</p></section><div class="jf-tv-actions"><button type="button" class="jf-tv-danger" id="jfTvStop">■ Encerrar TV</button></div></div>',
            '<div class="jf-tv-actions" id="jfTvViewerTools" hidden><button type="button" id="jfTvWatch">▶ Assistir ao vídeo</button><button type="button" id="jfTvSound">🔊 Ativar reprodução/som</button></div>',
            '<section id="jfTvRequests" class="jf-tv-request-panel" hidden><strong>📺 Sugestões do YouTube <span id="jfTvQueueCount"></span></strong><label>Enviar vídeo para a fila<input id="jfTvRequestUrl" type="text" placeholder="Cole o link do YouTube" maxlength="240"></label><button type="button" id="jfTvRequestAdd">Enviar sugestão</button><button type="button" id="jfTvQueueToggle" aria-expanded="false">📋 Abrir fila de vídeos</button><div id="jfTvQueueList" hidden></div></section>',
            '<div class="jf-tv-status" role="status" aria-live="polite" id="jfTvStatus">Entre em uma sala para usar a TV.</div>',
          '</div>',
        '</section>',
        '<aside class="jf-tv-chat-side" aria-label="Chat da Junto.TV"></aside>',
      '</div>',
      '<footer class="jf-tv-bottom-player"><div class="jf-tv-player-ident"><span class="jf-tv-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="jf-tv-player-meta"><strong>Player Junto.fm</strong><span id="jfTvNowPlaying"></span><small id="jfTvNowArtist"></small></span><div id="jfTvDjDock" class="jf-tv-dj-dock" aria-label="Macaquinho DJ"></div></div><div id="jfTvMusicDock" class="jf-tv-music-dock"></div><div id="jfTvSpotifyDock" class="jf-tv-spotify-dock" aria-label="Spotify"></div></footer>',
      '<section class="jf-tv-subpage" id="jfTvSubpage" hidden aria-label="Tela interna da sala"><header class="jf-tv-subpage-head"><button type="button" id="jfTvSubpageBack">← Voltar à sala</button><strong id="jfTvSubpageTitle">Junto.fm</strong></header><iframe id="jfTvSubpageFrame" title="Página do Junto.fm" referrerpolicy="same-origin"></iframe></section>',
    '</section>'
  ].join("");
  document.body.appendChild(overlay);
  // Chat dentro da camada da TV: z-index externo não atravessa todos os contextos
  // de empilhamento dos temas. Mover os mesmos nós mantém listeners e histórico.
  const $=id=>document.getElementById(id);
  const tvWindow=overlay.querySelector(".jf-tv-window"),tvSubpage=$("jfTvSubpage"),tvSubpageFrame=$("jfTvSubpageFrame");
  const tvSubpageTitle=$("jfTvSubpageTitle");
  const tvAdvancedBody=document.createElement("div");
  tvAdvancedBody.id="jfTvAdvancedBody";
  tvAdvancedBody.className="jf-tv-settings-content";
  const tvSettingsModal=document.createElement("section");
  tvSettingsModal.className="jf-tv-settings-modal";
  tvSettingsModal.hidden=true;
  tvSettingsModal.setAttribute("role","presentation");
  tvSettingsModal.innerHTML='<div class="jf-tv-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="jfTvSettingsTitle" tabindex="-1"><header class="jf-tv-settings-head"><strong id="jfTvSettingsTitle">⚙ Configurações de Vídeo</strong><button type="button" class="jf-tv-settings-close" aria-label="Fechar configurações" title="Fechar">×</button></header><p class="jf-tv-settings-hint">YouTube e links são sincronizados para a sala. Vídeo local e compartilhamento de tela usam LiveKit. A música continua independente.</p><div class="jf-tv-settings-body"></div></div>';
  overlay.appendChild(tvSettingsModal);
  const tvSettingsDialog=tvSettingsModal.querySelector(".jf-tv-settings-dialog");
  const tvSettingsContent=tvSettingsModal.querySelector(".jf-tv-settings-body");
  const tvSettingsClose=tvSettingsModal.querySelector(".jf-tv-settings-close");
  const tvSettingsTrigger=$("jfTvSettings");
  const tvAdvancedNodes=["jfTvAdminTools","jfTvViewerTools","jfTvRequests","jfTvStatus"].map(id=>$(id)).filter(Boolean);
  const tvAdvancedAnchors=new Map();
  let tvAdvancedPlaced=false;
  function setTvAdvancedOpen(open){
    const expanded=Boolean(open);
    tvSettingsModal.hidden=!expanded;
    if(tvSettingsTrigger)tvSettingsTrigger.setAttribute("aria-expanded",String(expanded));
    if(expanded)requestAnimationFrame(()=>tvSettingsClose?.focus());
    else tvSettingsTrigger?.focus?.();
  }
  function placeAdvancedControls(){
    if(tvAdvancedPlaced||!tvSettingsContent)return;
    for(const node of tvAdvancedNodes){
      if(!node.parentNode||typeof node.parentNode.insertBefore!=="function")continue;
      const anchor=document.createComment("jf-tv-advanced-control-original-position");
      node.parentNode.insertBefore(anchor,node);
      tvAdvancedAnchors.set(node,anchor);
      tvSettingsContent.appendChild(node);
    }
    tvAdvancedPlaced=tvAdvancedAnchors.size>0;
  }
  function restoreAdvancedControls(){
    setTvAdvancedOpen(false);
    if(!tvAdvancedPlaced)return;
    for(const [node,anchor] of tvAdvancedAnchors){
      if(anchor.parentNode&&typeof anchor.parentNode.insertBefore==="function")anchor.parentNode.insertBefore(node,anchor);
      if(anchor.parentNode&&typeof anchor.parentNode.removeChild==="function")anchor.parentNode.removeChild(anchor);
    }
    tvAdvancedAnchors.clear();
    tvAdvancedPlaced=false;
  }
  tvSettingsTrigger?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();setTvAdvancedOpen(tvSettingsModal.hidden);});
  tvSettingsClose?.addEventListener("click",()=>setTvAdvancedOpen(false));
  tvSettingsModal.addEventListener("click",event=>{if(event.target===tvSettingsModal)setTvAdvancedOpen(false);});
  tvSettingsDialog?.addEventListener("click",event=>event.stopPropagation());
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!tvSettingsModal.hidden){event.preventDefault();setTvAdvancedOpen(false);}
  });
  const tvSettingsStyle=document.createElement("style");
  tvSettingsStyle.textContent=`
    #jfTvOverlay .jf-tv-session-actions #jfTvSettings{width:32px;min-width:32px;flex:0 0 32px;padding:0;font-size:17px;line-height:1}
    #jfTvOverlay .jf-tv-settings-modal[hidden]{display:none!important}
    #jfTvOverlay .jf-tv-settings-modal{position:fixed;inset:0;z-index:15000;display:grid;place-items:center;padding:18px;background:#050817c9;backdrop-filter:blur(5px)}
    #jfTvOverlay .jf-tv-settings-dialog{display:flex;flex-direction:column;gap:14px;width:min(620px,calc(100vw - 32px));max-height:min(82dvh,760px);overflow:hidden;border:2px solid var(--jf-ui-border,var(--jf-secondary,#8da9df));border-radius:7px;background:var(--jf-ui-panel,var(--jf-ui-page,#15182c));color:var(--jf-ui-text,var(--ink,#f6f8ff));box-shadow:0 22px 70px #000b, inset 0 1px #ffffff25}
    #jfTvOverlay .jf-tv-settings-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 15px;background:var(--jf-ui-button,var(--jf-primary,#304e91));color:var(--jf-ui-button-text,#fff);border-bottom:1px solid var(--jf-ui-border,var(--jf-secondary))}
    #jfTvOverlay .jf-tv-settings-head strong{font:700 14px Tahoma,Verdana,Arial,sans-serif}
    #jfTvOverlay .jf-tv-settings-close{width:32px;height:30px;flex:0 0 32px;border:1px solid #ffffff80;border-radius:4px;background:#b83350;color:#fff;font-size:23px;line-height:1;cursor:pointer}
    #jfTvOverlay .jf-tv-settings-hint{margin:0 15px;color:var(--jf-ui-muted,var(--muted,#aeb8d0));font:11px/1.5 Tahoma,Verdana,Arial,sans-serif}
    #jfTvOverlay .jf-tv-settings-body{display:grid;gap:12px;overflow:auto;overscroll-behavior:contain;padding:0 15px 16px;min-height:0}
    #jfTvOverlay .jf-tv-settings-body>.jf-tv-tools{display:grid!important;gap:11px!important;padding:12px!important;border:1px solid var(--jf-ui-border,var(--jf-secondary))!important;border-radius:5px!important;background:var(--jf-ui-soft,var(--jf-ui-page))!important}
    #jfTvOverlay .jf-tv-settings-body .jf-tv-status{white-space:normal;line-height:1.5}
    #jfTvOverlay .jf-tv-settings-body input[type=url],#jfTvOverlay .jf-tv-settings-body input[type=file]{max-width:100%;min-width:0}
    #jfTvOverlay .jf-tv-settings-body .jf-tv-actions{gap:8px}
    @media(max-width:600px){#jfTvOverlay .jf-tv-settings-modal{padding:9px}#jfTvOverlay .jf-tv-settings-dialog{width:calc(100vw - 18px);max-height:88dvh;gap:11px}#jfTvOverlay .jf-tv-settings-head{padding:10px 12px}#jfTvOverlay .jf-tv-settings-head strong{font-size:13px}#jfTvOverlay .jf-tv-settings-hint{margin:0 12px}#jfTvOverlay .jf-tv-settings-body{padding:0 10px 12px;gap:9px}#jfTvOverlay .jf-tv-settings-body>.jf-tv-tools{padding:9px!important}}
  `;
  document.head.appendChild(tvSettingsStyle);
  let tvSubpageHistoryOpen=false;
  function hideTvSubpage(){if(!tvSubpage||!tvWindow)return;tvSubpage.hidden=true;tvWindow.classList?.remove?.("jf-tv-subpage-open");if(tvSubpageFrame)tvSubpageFrame.src="about:blank";}
  function closeTvSubpage({restoreHistory=true}={}){if(!tvSubpage||tvSubpage.hidden)return;hideTvSubpage();if(restoreHistory&&tvSubpageHistoryOpen){tvSubpageHistoryOpen=false;try{history.back();}catch(_){}}else tvSubpageHistoryOpen=false;}
  function openTvSubpage(url,title){if(!tvSubpage||!tvSubpageFrame||!tvWindow)return;if(!tvSubpageHistoryOpen){try{history.pushState({...history.state,jfTvSubpage:true},"",location.href);tvSubpageHistoryOpen=true;}catch(_){}}if(tvSubpageTitle)tvSubpageTitle.textContent=title||url.pathname;tvSubpage.hidden=false;tvWindow.classList?.add?.("jf-tv-subpage-open");tvSubpageFrame.src=url.href;}
  function returnFromTvSubpage(){closeTvSubpage();}
  $("jfTvSubpageBack")?.addEventListener("click",returnFromTvSubpage);
  window.addEventListener?.("popstate",()=>{if(tvSubpageHistoryOpen){tvSubpageHistoryOpen=false;hideTvSubpage();}});
  function handleTvSubpageMessage(event){
    if(event.origin!==location.origin||event.source!==tvSubpageFrame?.contentWindow||!event.data)return;
    if(event.data.type==="jf-tv-return-to-room"){returnFromTvSubpage();return;}
    if(event.data.type==="jf-tv-child-room-joined"){
      const nextRoom=String(event.data.room||"");
      if(!/^[a-zA-Z0-9_-]{1,40}$/.test(nextRoom))return;
      // The destination room opens in the classic room screen; Junto.TV stays opt-in.
      closeTvSubpage({restoreHistory:false});
      location.replace("/"+encodeURIComponent(nextRoom));
    }
  }
  window.addEventListener?.("message",handleTvSubpageMessage);
  function bindTvSubpageNavigation(){
    try{
      const childWindow=tvSubpageFrame?.contentWindow,childDocument=childWindow?.document;
      if(!childDocument||childDocument.documentElement.dataset.jfTvNavigationBound==="1")return;
      childDocument.documentElement.dataset.jfTvNavigationBound="1";
      childDocument.addEventListener("click",event=>{
        const anchor=event.target?.closest?.("a[href]");if(!anchor||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        const target=String(anchor.getAttribute("target")||"").toLowerCase();if(target&&target!=="_self")return;
        let url;try{url=new URL(anchor.href,childWindow.location.href);}catch(_){return;}
        if(url.origin!==location.origin)return;
        if(url.pathname==="/"&&childWindow.location.pathname!=="/"){event.preventDefault();event.stopImmediatePropagation();returnFromTvSubpage();return;}
        // Keep internal browsing in the embedded view without creating a second browser-history stack.
        if(url.pathname!==childWindow.location.pathname||url.search!==childWindow.location.search||url.hash!==childWindow.location.hash){event.preventDefault();event.stopImmediatePropagation();childWindow.location.replace(url.href);}
      },true);
    }catch(_){/* Only same-origin pages can be enhanced; cross-origin links remain untouched. */}
  }
  tvSubpageFrame?.addEventListener?.("load",bindTvSubpageNavigation);
  const tvChatNodes=["jfChatLauncher","jfChatWindow"].map(id=>$(id)).filter(Boolean);
  const tvChatAnchors=new Map();
  const tvChatOriginalHidden=new Map(tvChatNodes.map(node=>[node,node.hidden]));
  const originalChatHeading=$("jfChatHeading")?.textContent||"Chat da sala";
  const originalChatSubheading=$("jfChatWindow")?.querySelector(".jf-chat-subheading")?.textContent||"Converse com quem está ouvindo";
  for(const node of tvChatNodes){const anchor=document.createComment("jf-tv-chat-original-position");node.parentNode.insertBefore(anchor,node);tvChatAnchors.set(node,anchor);}
  const tvMusicNode=typeof document.querySelector==="function"?document.querySelector(".jf-player-panel"):null;
  const tvLyricsNode=tvMusicNode?.querySelector(".jf-lyrics")||null;
  const tvMusicNodes=[tvMusicNode].filter(Boolean);
  const tvMusicAnchors=new Map();
  for(const node of tvMusicNodes){const anchor=document.createComment("jf-tv-music-original-position");node.parentNode.insertBefore(anchor,node);tvMusicAnchors.set(node,anchor);}
  const tvLyricsAnchor=tvLyricsNode?document.createComment("jf-tv-lyrics-original-position"):null;
  if(tvLyricsNode&&tvLyricsAnchor)tvLyricsNode.parentNode.insertBefore(tvLyricsAnchor,tvLyricsNode);
  const tvSpotifyNode=$("jfDjSpotifyOptions");
  const tvSpotifyAnchor=tvSpotifyNode?document.createComment("jf-tv-spotify-original-position"):null;
  if(tvSpotifyNode&&tvSpotifyAnchor)tvSpotifyNode.parentNode.insertBefore(tvSpotifyAnchor,tvSpotifyNode);
  const tvTrackTitle=$("trackTitle"),tvTrackArtist=$("trackArtist"),tvMiniDj=$("jfMiniDj");
  const tvTrackNodes=[tvTrackTitle,tvTrackArtist,tvMiniDj].filter(Boolean);
  const tvTrackAnchors=new Map();
  for(const node of tvTrackNodes){const anchor=document.createComment("jf-tv-track-original-position");node.parentNode.insertBefore(anchor,node);tvTrackAnchors.set(node,anchor);}
  const tvAudioDetails=document.createElement("details");tvAudioDetails.className="jf-tv-audio-details";
  const tvAudioSummary=document.createElement("summary");tvAudioSummary.textContent="⚙ Áudio e ações";
  const tvAudioDetailsBody=document.createElement("div");tvAudioDetailsBody.className="jf-tv-audio-details-content";
  tvAudioDetails.appendChild(tvAudioSummary);tvAudioDetails.appendChild(tvAudioDetailsBody);
  const tvAudioAnchors=new Map();let tvAudioDetailsActive=false;
  function placeAudioToolsInDetails(){
    if(!tvMusicNode||tvAudioDetailsActive)return;
    for(const node of Array.from(tvMusicNode.children)){
      if(node===tvLyricsNode||node===tvSpotifyNode||node.classList?.contains("track-card")||node.id==="jfCommunityPollModal")continue;
      const anchor=document.createComment("jf-tv-audio-control-original-position");
      node.parentNode.insertBefore(anchor,node);tvAudioAnchors.set(node,anchor);tvAudioDetailsBody.appendChild(node);
    }
    tvMusicNode.appendChild(tvAudioDetails);tvAudioDetailsActive=true;
  }
  function restoreAudioToolsFromDetails(){
    if(!tvAudioDetailsActive)return;
    for(const [node,anchor] of tvAudioAnchors){if(anchor.parentNode)anchor.parentNode.insertBefore(node,anchor);anchor.remove();}
    tvAudioAnchors.clear();tvAudioDetails.remove();tvAudioDetailsActive=false;
  }
  function syncTvProfile(){
    const displayName=$("jfName")?.value?.trim()||"Ouvinte";
    const name=$("jfTvUserName");if(name)name.textContent=displayName;
    const sources=[$("jfTopAvatar"),$("jfAvatarPreview")].filter(img=>img&&!img.hidden&&img.src);
    const avatar=$("jfTvUserAvatar"),fallback=$("jfTvUserAvatarFallback");
    if(avatar&&sources.length){avatar.src=sources[0].src;avatar.hidden=false;if(fallback)fallback.hidden=true;}
    else if(avatar){avatar.src="";avatar.hidden=true;if(fallback)fallback.hidden=false;}
  }
  function placeChatInTv(){
    const side=overlay.querySelector(".jf-tv-chat-side");
    const destination=side&&typeof side.appendChild==="function"?side:$("jfTvTitle")?.closest?.(".jf-tv-window");
    if(!destination||typeof destination.appendChild!=="function")return;
    const launcher=$("jfChatLauncher"),chat=$("jfChatWindow");
    if(launcher){destination.appendChild(launcher);launcher.hidden=false;launcher.setAttribute("aria-expanded","true");launcher.setAttribute("aria-label","Fechar chat da sala");launcher.title="Fechar chat da sala";}
    if(chat){destination.appendChild(chat);chat.hidden=false;}
    if($("jfChatHeading"))$("jfChatHeading").textContent="Chat da Junto.TV";
    const sub=chat?.querySelector(".jf-chat-subheading");if(sub)sub.textContent="Converse com quem está assistindo";
    if($("jfChatLog"))$("jfChatLog").scrollTop=$("jfChatLog").scrollHeight;
  }
  function restoreChatFromTv(){
    for(const [node,anchor] of tvChatAnchors){if(anchor.parentNode)anchor.parentNode.insertBefore(node,anchor);node.hidden=tvChatOriginalHidden.get(node)??node.hidden;}
    const launcher=$("jfChatLauncher"),chat=$("jfChatWindow");if(launcher){const open=Boolean(chat&&!chat.hidden);launcher.setAttribute("aria-expanded",String(open));launcher.setAttribute("aria-label",open?"Fechar chat da sala":"Abrir chat da sala");launcher.title=open?"Fechar chat da sala":"Abrir chat da sala";}
    if($("jfChatHeading"))$("jfChatHeading").textContent=originalChatHeading;
    const sub=$("jfChatWindow")?.querySelector(".jf-chat-subheading");if(sub)sub.textContent=originalChatSubheading;
  }
  function placeMusicInTv(){
    const dock=$("jfTvMusicDock"),side=overlay.querySelector(".jf-tv-chat-side"),spotifyDock=$("jfTvSpotifyDock");
    if(!dock)return;
    placeAudioToolsInDetails();
    for(const node of tvMusicNodes)dock.appendChild(node);
    if(tvTrackTitle&&$("jfTvNowPlaying"))$("jfTvNowPlaying").appendChild(tvTrackTitle);
    if(tvTrackArtist&&$("jfTvNowArtist"))$("jfTvNowArtist").appendChild(tvTrackArtist);
    if(tvMiniDj&&$("jfTvDjDock")){$("jfTvDjDock").appendChild(tvMiniDj);tvMiniDj.hidden=false;}
    if(tvSpotifyNode&&spotifyDock)spotifyDock.appendChild(tvSpotifyNode);
    if(tvLyricsNode&&side)side.appendChild(tvLyricsNode);
  }
  function restoreMusicFromTv(){
    restoreAudioToolsFromDetails();
    for(const [node,anchor] of tvTrackAnchors){if(anchor.parentNode)anchor.parentNode.insertBefore(node,anchor);}
    if(tvLyricsNode&&tvLyricsAnchor?.parentNode)tvLyricsAnchor.parentNode.insertBefore(tvLyricsNode,tvLyricsAnchor);
    for(const [node,anchor] of tvMusicAnchors){if(anchor.parentNode)anchor.parentNode.insertBefore(node,anchor);}
    if(tvSpotifyNode&&tvSpotifyAnchor?.parentNode)tvSpotifyAnchor.parentNode.insertBefore(tvSpotifyNode,tvSpotifyAnchor);
  }
  function suspendTvForShortcut(targetId){
    if(targetId==="music"){$("jfTvMusicDock")?.scrollIntoView({behavior:"smooth",block:"start"});return;}
    const target=$(targetId);if(!target)return;
    // Settings and Arena are modal overlays. Keep Junto.TV mounted underneath
    // them so closing either one returns to the same room instead of exposing
    // the legacy page behind the TV.
    if(targetId==="jfOpenOptions"||targetId==="jfOpenArena"){target.click();return;}
    mobileLayout?.close();restoreChatFromTv();restoreAdvancedControls();overlay.hidden=true;opened=false;document.body.classList?.remove?.("jf-tv-open");
    target.click();
  }
  const stage=$("jfTvStreamVideo"), frame=$("jfTvYoutubeFrame"), ytWrapper=$("jfTvYoutubeWrapper"), pauseShield=$("jfTvYoutubeShield");
  const roomPath=decodeURIComponent((window.location?.pathname||"").split("/").filter(Boolean).pop()||"");
  // A TV script is loaded with defer after the room socket may already have emitted joined-room.
  // Treat a /sala-* route as an active room so the launch control cannot remain disabled forever.
  let joined=Boolean(document.body?.classList?.contains?.("jf-in-room"))||/^sala(?:-|\/)/i.test(roomPath), room="", ownerId=null, state=null, currentTab="youtube";
  let player=null, playerReady=false, loadedId="", ytLoading=null, opened=false;
  let stateReceivedAt=Date.now(), syncAttempt=0, lastAdminSyncAt=0;
  // Abrir a TV é uma interação do usuário: tentar áudio audível desde o início.
  // Só usar o botão manual quando o próprio navegador bloquear autoplay com som.
  let youtubeHardStopped=false, viewerAudioEnabled=true, viewerAudioBlocked=false, pauseRetryCount=0;
  let sourceStream=null, localVideo=null, localUrl="", localAudioContext=null, localMonitor=null, viewerRequested=false;
  let streamVolume=1, streamMuted=false, localScrubbing=false, lastLocalStateSignature="";
  let captureRequest=0;
  let lkRoom=null, lkLoadPromise=null, lkGeneration=0, viewerConnectPromise=null;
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
    restoreChatFromTv();restoreAdvancedControls();overlay.hidden=true;opened=false;document.body.classList?.remove?.("jf-tv-open");
    if(isAdmin()&&(sourceStream||localVideo)) stopBroadcast(); // encerra também arquivo ainda carregando
    if(!isAdmin() && viewerRequested){socket.emit("tv:unwatch");viewerRequested=false;releasePeers();}
    if(playerReady && state?.mode==="youtube")try{player.pauseVideo()}catch(_){}
    pauseShield.hidden=true;
  }
  $("jfTvClose").onclick=closeTv;
  $("jfTvWindowClose").onclick=closeTv;
  $("jfTvPlaylist").onclick=()=>{const queue=$("jfTvQueueToggle"),requests=$("jfTvRequests");if(queue&&requests&&!requests.hidden)queue.click();else status("A playlist de sugestões ficará disponível quando a TV estiver ativa.");};
  $("jfTvShare").onclick=async()=>{const url=location.href;try{if(!navigator.clipboard?.writeText)throw new Error("clipboard unavailable");await navigator.clipboard.writeText(url);status("Link da sala copiado.");}catch(_){status("Copie o endereço da sala pela barra do navegador: "+url);}};
  $("jfTvFullscreen").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await tvWindow.requestFullscreen();}catch(_){status("O navegador não permitiu abrir a tela cheia.");}};

  window.addEventListener?.("jf-dance-room-left",()=>{if(opened)closeTv();});
  $("jfTvMinimize").onclick=()=>overlay.classList.toggle("jf-tv-minimized");
  const findTvControl=selector=>{const node=typeof overlay.querySelector==="function"?overlay.querySelector(selector):null;return node&&typeof node.addEventListener==="function"?node:null;};
  findTvControl("[data-jf-tv-minimize]")?.addEventListener("click",()=>overlay.classList.toggle("jf-tv-minimized"));
  const toggleWindowSize=()=>overlay.classList.toggle("jf-tv-windowed");
  $("jfTvMaximize").onclick=toggleWindowSize;
  findTvControl("[data-jf-tv-maximize]")?.addEventListener("click",toggleWindowSize);
  overlay.querySelectorAll("[data-jf-tv-action]").forEach(button=>button.addEventListener("click",()=>{
    const targets={friends:"jfFriendsLauncher",messages:"jfMessagesLauncher",achievements:"jfHomeAchievements",wardrobe:"jfOpenWardrobe",settings:"jfOpenOptions",arena:"jfOpenArena",music:"music"};
    suspendTvForShortcut(targets[button.dataset.jfTvAction]);
  }));
  overlay.querySelectorAll("a[href]").forEach(anchor=>anchor.addEventListener("click",event=>{
    const url=new URL(anchor.href,location.href);if(url.origin!==location.origin)return;
    if(["/","/quartos","/feed","/mural","/comunidades"].includes(url.pathname)){
      event.preventDefault();openTvSubpage(url,anchor.textContent.trim());return;
    }
  }));
  overlay.addEventListener("click",event=>{if(event.target===overlay)closeTv();});
  function openTv(){
    if(!joined)return;
    opened=true;overlay.hidden=false;overlay.classList?.toggle?.("jf-tv-minimized",false);overlay.classList?.toggle?.("jf-tv-windowed",false);document.body.classList?.add?.("jf-tv-open");setTvAdvancedOpen(false);placeAdvancedControls();placeChatInTv();syncTvProfile();mobileLayout?.open();renderTvPeople();updateUi();
    socket.emit("tv:request-state");
    if(state?.mode==="youtube")void ensureYoutube();
    if(state?.mode==="link")linkPlayer?.apply(state);
    $("jfTvClose").focus();
  }
  launch.onclick=openTv;
  // Atalhos para música levam ao player integrado, nunca ao feed social.
  overlay.querySelectorAll("[data-jf-tv-action]").forEach(button=>button.dataset.jfTvAction==="music"&&(button.type="button"));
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
          // A imagem inicia mesmo quando o navegador bloqueia áudio sem gesto.
          stage.muted=true;stage.hidden=false;
          stage.play().catch(()=>status("Clique em Ativar reprodução/som."));
        }else if(track.kind===Client.Track.Kind.Audio){
          const audio=track.attach();
          audio.autoplay=true;
          audio.playsInline=true;
          audio.style.display="none";
          overlay.appendChild(audio);
          livekitAudio.add(audio);
          streamAudioUi();
          audio.play().catch(()=>status("Imagem conectada. Toque em Ativar reprodução/som para liberar o áudio."));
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
            videoEncoding:{maxBitrate:state?.mode==="local"?VIDEO_LOCAL_BITRATE:VIDEO_SCREEN_BITRATE,maxFramerate:state?.mode==="local"?VIDEO_LOCAL_MAX_FPS:VIDEO_MAX_FPS},
            simulcast:false,degradationPreference:"maintain-framerate"}:
          {name:"junto-tv-audio",source:Client.Track.Source.ScreenShareAudio,forceStereo:true};
        const publication=await roomInstance.localParticipant.publishTrack(track,options);
        if(track.kind==="video"){
          try{
            const sender=publication?.track?.sender;
            const parameters=sender?.getParameters?.();
            if(sender&&parameters){
              parameters.degradationPreference="maintain-framerate";
              await sender.setParameters(parameters);
            }
          }catch(error){console.debug("[Junto.TV] degradationPreference indisponível:",error?.message||error);}
        }
      }
      status(modeStatus(sourceStream,state?.mode));
    }else status("🟢 Conectado ao vídeo pelo LiveKit.");
    return true;
  }
  function modeStatus(stream,mode){
    if(mode==="local"){
      const audio=stream?.getAudioTracks?.().some(track=>track.readyState!=="ended");
      return audio
        ?"🟢 Transmitindo arquivo local ao vivo via LiveKit (vídeo + áudio). O arquivo permanece no computador do ADM."
        :"🟡 Transmitindo arquivo local ao vivo via LiveKit (som não detectado).";
    }
    return "🟢 Tela ao vivo via LiveKit.";
  }
  async function watchLivekit(){
    if(isAdmin()||!joined||!state||!["local","screen"].includes(state.mode))return;
    if(viewerRequested)return viewerConnectPromise||undefined;
    viewerRequested=true;releasePeers();
    socket.emit("tv:watch");
    updateUi();
    status("Conectando à transmissão LiveKit e assinando vídeo/áudio…");
    const attempt=lkGeneration+1;
    viewerConnectPromise=(async()=>{
      try{await connectLivekit(false);}
      catch(error){
        if(lkGeneration!==attempt)return;
        socket.emit("tv:unwatch");viewerRequested=false;releasePeers();updateUi();
        status("Falha ao receber a transmissão LiveKit: "+(error?.message||String(error)));
      }finally{viewerConnectPromise=null;}
    })();
    await viewerConnectPromise;
  }
  socket.on("tv:viewer-joined",()=>{});
  socket.on("tv:viewer-left",()=>{});
  $("jfTvWatch").onclick=()=>watchLivekit();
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
      stage.muted=true;
      stage.play().catch(()=>status("Não foi possível iniciar a imagem."));
      for(const audio of livekitAudio)audio.play().catch(()=>status("Não foi possível liberar o áudio."));
    }
  };
  async function publishStream(stream,mode){
    if(!isAdmin()){stream.getTracks().forEach(t=>t.stop());return;}
    if(mode==="local"){
      // O ADM já está reproduzindo o arquivo original. Exibir esse mesmo
      // elemento evita decodificar uma segunda cópia do vídeo capturado.
      // A faixa capturada continua sendo publicada normalmente no LiveKit.
      releasePeers();
      stage.pause();
      stage.srcObject=null;
      stage.hidden=true;
      if(localVideo){
        const screen=stage.parentElement;
        if(screen&&localVideo.parentElement!==screen)screen.appendChild(localVideo);
        Object.assign(localVideo.style,{
          position:"absolute",inset:"0",left:"0",top:"0",width:"100%",height:"100%",
          opacity:"1",pointerEvents:"none",zIndex:"1",objectFit:"contain"
        });
        localVideo.removeAttribute("aria-hidden");
        localVideo.hidden=false;
      }
    }else{
      stopLocal();
      stage.hidden=false;
      stage.muted=true;
      stage.srcObject=stream;
      stage.play().catch(()=>{});
    }
    sourceStream=stream;
    for(const track of stream.getVideoTracks()){
      track.contentHint=mode==="screen"?"detail":"motion";
      track.onended=()=>{if(sourceStream===stream){stopBroadcast();status("Compartilhamento encerrado.");}};
    }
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
      opacity:"0",pointerEvents:"none",objectFit:"contain"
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
          destination.channelCount=2;
          destination.channelCountMode="explicit";
          destination.channelInterpretation="speakers";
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
        ?"🟢 Transmitindo arquivo local ao vivo via LiveKit (vídeo + áudio estéreo / "+audioMode+"). O arquivo continua no seu PC."
        :"🟡 Transmitindo arquivo local ao vivo via LiveKit, mas sem faixa de áudio. Verifique o codec de áudio/container.");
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
    const sessionDescription=$("jfTvSessionDescription");
    if(sessionDescription)sessionDescription.textContent=!state?"Aguardando o administrador escolher o que assistir":state.mode==="youtube"?"Agora: vídeo do YouTube":state.mode==="link"?"Agora: link de vídeo":state.mode==="local"?"Agora: vídeo local":"Agora: transmissão de tela";
    const showYoutube=state?.mode==="youtube"&&opened;
    $("jfTvRequests").hidden=!joined||!opened;
    renderYoutubeQueue();
    ytWrapper.hidden=!showYoutube;
    updateYoutubePauseShield();
    const showLocalHost=admin&&state?.mode==="local"&&opened&&!!localVideo;
    stage.hidden=!isStream||!opened||showLocalHost;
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
    // Ao abrir a TV durante uma transmissão, espectadores entram no SFU
    // automaticamente; não dependem do botão "Assistir ao vídeo".
    if(opened&&!admin&&state&&["local","screen"].includes(state.mode)&&!viewerRequested)void watchLivekit();
    // O host local já mostra o elemento-fonte; só a captura de tela precisa
    // ser ligada ao preview separado (evita decodificação duplicada no ADM).
    if(admin&&sourceStream&&isStream&&state.hostId===socket.id&&state.mode==="screen"&&stage.srcObject!==sourceStream)stage.srcObject=sourceStream;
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
    if(opened&&!isAdmin()&&state&&["local","screen"].includes(state.mode)&&!viewerRequested)void watchLivekit();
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
    restoreChatFromTv();restoreAdvancedControls();document.body.classList?.remove?.("jf-tv-open");
    linkPlayer?.destroySource();
    joined=false;room="";ownerId=null;state=null;viewerRequested=false;renderTvPeople();
    viewerAudioEnabled=true;viewerAudioBlocked=false;
    if(sourceStream||localVideo)stopLocal();else releasePeers();
    restoreChatFromTv();restoreMusicFromTv();overlay.hidden=true;opened=false;document.body.classList?.remove?.("jf-tv-open");updateUi();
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
