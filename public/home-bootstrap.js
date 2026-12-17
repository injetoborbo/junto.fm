
(()=>{if(location.pathname!=="/")return;const q=new URLSearchParams(location.search);
if(q.has("room")||q.get("action")==="create-room"||["login","register"].includes(q.get("feed"))||q.has("account")||q.has("admin")||q.has("email_verified")||q.has("spotify"))return;
if(window.matchMedia&&window.matchMedia("(max-width: 760px)").matches)location.replace("/feed");})();

// Keep the tomato fallback working without an inline onerror attribute.
document.addEventListener("error",event=>{const image=event.target;if(!(image instanceof HTMLImageElement)||image.id!=="jfClubTomato"&&image.closest("#jfClubTomato")===null)return;image.hidden=true;const fallback=image.nextElementSibling;if(fallback)fallback.hidden=false;},true);
