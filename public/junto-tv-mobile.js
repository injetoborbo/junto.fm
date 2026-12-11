/* Mobile Junto.TV adapts the existing shell without moving the live video,
   iframe, player or chat nodes. This keeps playback, listeners and room history intact. */
(() => {
  "use strict";
  window.JfTvMobile = {create(overlay) {
    const media=window.matchMedia("(max-width: 700px), (max-height: 520px) and (pointer: coarse)");
    let active=false;
    function clearViewport(){
      overlay.style.removeProperty("--jf-tv-visible-height");
      overlay.style.removeProperty("--jf-tv-visible-top");
    }
    function viewport(){
      if(!active||!media.matches)return;
      const view=window.visualViewport;
      // Do not fight pinch zoom; otherwise track the visible area above the keyboard.
      if(view&&Math.abs(view.scale-1)>0.05)return;
      overlay.style.setProperty("--jf-tv-visible-height",(view?.height||window.innerHeight)+"px");
      overlay.style.setProperty("--jf-tv-visible-top",(view?.offsetTop||0)+"px");
    }
    function update(){
      if(!active||!media.matches){
        overlay.classList.remove("jf-tv-mobile");
        clearViewport();
        return;
      }
      overlay.classList.add("jf-tv-mobile");
      viewport();
    }
    media.addEventListener?.("change",update);
    window.visualViewport?.addEventListener?.("resize",viewport);
    window.visualViewport?.addEventListener?.("scroll",viewport);
    window.addEventListener?.("resize",viewport);
    return {
      open(){active=true;update();},
      close(){active=false;update();}
    };
  }};
})();
