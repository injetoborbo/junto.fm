(() => {
  "use strict";

  const root = document.documentElement;
  const palettes = {
    y2k: ["#ff78d2", "#70f4ff", "#5656a8"],
    pastel: ["#F4B8D8", "#B8E8E0", "#8B80B8"],
    lavender: ["#DCCBFF", "#B9D5FF", "#8272B8"],
    peach: ["#FFC9B9", "#FFE2A9", "#B86E72"],
    mint: ["#BDEFD9", "#D5F4C7", "#5B9C88"],
    "baby-pink": ["#F8C8DC", "#FFE3EE", "#B86D91"],
    ocean: ["#65cfff", "#8fffe0", "#245b9b"],
    sunset: ["#ff986b", "#ffd166", "#9a3d7a"],
    lime: ["#c4ff5e", "#62ffd3", "#416b68"],
    mono: ["#f0f0f0", "#aeb8c7", "#626c7b"],
    aero: ["#36c9e4", "#b1fff0", "#087fb5"],
    classic: ["#316ac5", "#d6e8c5", "#7ba6d8"],
    kodoku: ["#ffffff", "#d8d8d8", "#777777"],
    tsimiomi: ["#ff3324", "#d7d7d7", "#7d0505"]
  };
  const fonts = ["Trebuchet MS", "Arial", "Verdana", "Georgia", "Courier New", "Tahoma", "system-ui"];

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || "{}"); }
    catch (_) { return {}; }
  }

  function apply(settings) {
    const saved = settings && typeof settings === "object" ? settings : read("junto_theme");
    const name = Object.prototype.hasOwnProperty.call(palettes, saved.name) || saved.name === "custom"
      ? saved.name
      : "classic";
    let colors = palettes[name] || palettes.classic;
    if (name === "custom") {
      const custom = /^#[0-9a-f]{6}$/i.test(saved.color || "") ? saved.color : "#ff78d2";
      colors = [custom, custom, "#252447"];
    }

    const options = read("junto_options");
    const font = fonts.includes(options.font) ? options.font : "Trebuchet MS";
    let page, panel, surface, soft, text, muted, border, buttonText, scene;

    if (name === "classic") {
      page = "#c4d5b3"; panel = "#ece9d8"; surface = "#ffffff"; soft = "#dce8c9"; text = "#1b2b22"; muted = "#4f6350"; border = "#7f9db9"; buttonText = "#1f2f44";
      scene = "radial-gradient(ellipse at 50% 48%, #f7f8e8 0%, #dce8c9 58%, #b8cda8 100%)";
    } else if (name === "aero") {
      page = "#06334f";
      panel = "#073e60";
      surface = "#0a4b6d";
      soft = "#0a3858";
      text = "#f1ffff";
      muted = "#b9e7f2";
      border = "#62dced";
      buttonText = "#064267";
      scene = "radial-gradient(ellipse at 50% 48%, #1b82a3 0%, #075274 62%, #042a49 100%)";
    } else if (name === "kodoku") {
      page = "#101010";
      panel = "#202020";
      surface = "#292929";
      soft = "#181818";
      text = "#f2f2f2";
      muted = "#b9b9b9";
      border = "#777777";
      buttonText = "#171717";
      scene = "radial-gradient(ellipse at 50% 48%, #444 0%, #202020 68%, #0b0b0b 100%)";
    } else if (name === "mono") {
      page = "#171b22";
      panel = "#242a34";
      surface = "#303844";
      soft = "#202630";
      text = "#f1f3f6";
      muted = "#b7c0cb";
      border = "#8995a5";
      buttonText = "#252a32";
      scene = "radial-gradient(ellipse at 50% 48%, #555f6d 0%, #303844 68%, #171b22 100%)";
    } else if (name === "tsimiomi") {
      page = "#260907";
      panel = "#3a100e";
      surface = "#501512";
      soft = "#2e0b09";
      text = "#fff0ed";
      muted = "#e0b8b3";
      border = "#c34438";
      buttonText = "#260907";
      scene = "radial-gradient(ellipse at 50% 48%, #7b2019 0%, #3d100d 68%, #190605 100%)";
    } else {
      page = "color-mix(in srgb, " + colors[2] + " 38%, #090a20)";
      panel = "color-mix(in srgb, " + colors[2] + " 34%, #17162f)";
      surface = "color-mix(in srgb, " + colors[2] + " 25%, #23213e)";
      soft = "color-mix(in srgb, " + colors[2] + " 20%, #17172f)";
      text = "#f7f4ff";
      muted = "color-mix(in srgb, " + colors[1] + " 50%, #c8c6e7)";
      border = "color-mix(in srgb, " + colors[1] + " 52%, " + colors[2] + ")";
      buttonText = "#20172d";
      scene = "radial-gradient(ellipse at 50% 48%, color-mix(in srgb, " + colors[2] + " 70%, #34305e), color-mix(in srgb, " + colors[2] + " 36%, #17152f) 70%, #090a20 100%)";
    }

    root.dataset.jfTheme = name;
    root.style.colorScheme = name === "classic" ? "light" : "dark";
    root.dataset.jfKodokuPoster = saved.kodokuPoster ? "on" : "off";
    root.style.setProperty("--jf-primary", colors[0]);
    root.style.setProperty("--jf-secondary", colors[1]);
    root.style.setProperty("--jf-glow", colors[2]);
    root.style.setProperty("--pink", colors[0]);
    root.style.setProperty("--cyan", colors[1]);
    root.style.setProperty("--jf-aero-blur", saved.blur ? "5px" : "0px");
    root.style.setProperty("--jf-font-family", JSON.stringify(font));
    root.style.setProperty("--jf-ui-page", page);
    root.style.setProperty("--jf-ui-panel", panel);
    root.style.setProperty("--jf-ui-surface", surface);
    root.style.setProperty("--jf-ui-soft", soft);
    root.style.setProperty("--jf-ui-text", text);
    root.style.setProperty("--jf-ui-muted", muted);
    root.style.setProperty("--jf-ui-border", border);
    root.style.setProperty("--jf-ui-button-text", buttonText);
    root.style.setProperty("--jf-ui-scene", scene);
    root.style.setProperty("--jf-ui-button", "linear-gradient(180deg, color-mix(in srgb, " + colors[0] + " 72%, white), " + colors[0] + " 52%, color-mix(in srgb, " + colors[0] + " 68%, " + colors[2] + "))");
    root.style.setProperty("--jf-ui-button-border", colors[1]);
    return { name, colors };
  }

  const classicStyle=document.createElement("style");classicStyle.textContent="html[data-jf-theme=\"classic\"]{color-scheme:light!important;--ink:#1b2b22;--muted:#4f6350;--jf-primary:#316ac5;--jf-secondary:#d6e8c5;--jf-glow:#7ba6d8;font-family:Tahoma,Verdana,Arial,sans-serif!important}\nhtml[data-jf-theme=\"classic\"] body{background:#c4d5b3!important;color:#1b2b22!important;font-family:Tahoma,Verdana,Arial,sans-serif!important}\nhtml[data-jf-theme=\"classic\"] body:before,html[data-jf-theme=\"classic\"] body:after{display:none!important}\nhtml[data-jf-theme=\"classic\"] main{max-width:1100px}\nhtml[data-jf-theme=\"classic\"] .brand,html[data-jf-theme=\"classic\"] h1,html[data-jf-theme=\"classic\"] h2,html[data-jf-theme=\"classic\"] h3{color:#1b2b22!important;text-shadow:none!important}\nhtml[data-jf-theme=\"classic\"] .panel,html[data-jf-theme=\"classic\"] .jf-home-social-hub,html[data-jf-theme=\"classic\"] .jf-chat-window,html[data-jf-theme=\"classic\"] .jf-modal,html[data-jf-theme=\"classic\"] .jf-room-modal{border:1px solid #7f9db9!important;border-radius:3px!important;background:#ece9d8!important;color:#1b2b22!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899,0 2px 4px #0003!important;backdrop-filter:none!important}\nhtml[data-jf-theme=\"classic\"] .btn,html[data-jf-theme=\"classic\"] button{border:1px solid #7f9db9;border-radius:3px;color:#1f2f44;background:linear-gradient(#fff,#f0f0e8 48%,#d9d9cd 50%,#ece9d8);box-shadow:inset 1px 1px #fff,inset -1px -1px #aca899,1px 1px #fff;text-shadow:none;font-family:Tahoma,Verdana,Arial,sans-serif}\nhtml[data-jf-theme=\"classic\"] .btn:active,html[data-jf-theme=\"classic\"] button:active{background:#d8d8ca;box-shadow:inset 1px 1px #aca899,inset -1px -1px #fff;transform:none}\nhtml[data-jf-theme=\"classic\"] input,html[data-jf-theme=\"classic\"] select,html[data-jf-theme=\"classic\"] textarea{border:1px solid #7f9db9;border-radius:2px;background:#fff;color:#1b2b22;box-shadow:inset 1px 1px #aca899;font-family:Tahoma,Verdana,Arial,sans-serif}\nhtml[data-jf-theme=\"classic\"] .jf-topbar,html[data-jf-theme=\"classic\"] header{background:linear-gradient(180deg,#3b80d5,#1b5eb6 55%,#154e9d);color:#fff;border:1px solid #083c85;border-radius:2px}\nhtml[data-jf-theme=\"classic\"] .jf-topbar a,html[data-jf-theme=\"classic\"] header a{color:#fff}\nhtml[data-jf-theme=\"classic\"] .small,html[data-jf-theme=\"classic\"] p,html[data-jf-theme=\"classic\"] label{color:#334b36}\nhtml[data-jf-theme=\"classic\"] .jf-chat-bubble{background:#fff;border:1px solid #7f9db9;border-radius:3px;color:#1b2b22}\nhtml[data-jf-theme=\"classic\"] .jf-chat-meta strong{color:#174b8f}\nhtml[data-jf-theme=\"classic\"] .jf-home-welcome-card{background:#f7f6ed;border:1px solid #b6b4a5;border-radius:3px;box-shadow:inset 1px 1px #fff}\nhtml[data-jf-theme=\"classic\"] .jf-home-explore-links{border-color:#b6b4a5}\nhtml[data-jf-theme=\"classic\"] .jf-home-explore-links a,html[data-jf-theme=\"classic\"] .jf-home-explore-links button{color:#174b8f}\nhtml[data-jf-theme=\"classic\"] .jf-chat-header{background:linear-gradient(180deg,#3b80d5,#1b5eb6);color:#fff;border-bottom:1px solid #083c85}\nhtml[data-jf-theme=\"classic\"] .jf-chat-heading{color:#fff}\nhtml[data-jf-theme=\"classic\"] .jf-chat-form{background:#ece9d8;border-color:#b6b4a5}\nhtml[data-jf-theme=\"classic\"] .jf-chat-log{background:#f7f6ed}\nhtml[data-jf-theme=\"classic\"] .jf-chat-launcher{border-radius:3px;background:linear-gradient(#fff,#d9d9cd);color:#174b8f;border:1px solid #7f9db9}\nhtml[data-jf-theme=\"classic\"] .jf-modal-backdrop{backdrop-filter:none!important;background:#0006}\nhtml[data-jf-theme=\"classic\"] footer{color:#4f6350;text-shadow:none}";document.head.appendChild(classicStyle);
  document.addEventListener("DOMContentLoaded",()=>document.head.appendChild(classicStyle));
  window.JFThemeBridge = { apply, palettes };
  apply(read("junto_theme"));
  window.addEventListener("jf-theme-updated", event => apply(event.detail));
  window.addEventListener("storage", event => {
    if (event.key === "junto_theme" || event.key === "junto_options") apply(read("junto_theme"));
  });
})();