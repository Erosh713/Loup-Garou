/* Loup-Garou — Démarrage de l'application et reconnexion au retour sur la page.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)return;
  nets.forEach(c=>{if(!c.connected){try{c.reconnect()}catch(e){}}});
  if(P&&P.key&&!P.over)pHello();
});
let onlineSig="";
setInterval(()=>{if(!H)return;const sig=H.players.map(p=>online(p.id)?1:0).join("");if(sig!==onlineSig){onlineSig=sig;renderHost()}},5000);

(function boot(){
  if(!window.mqtt||!window.crypto||!crypto.subtle){app.innerHTML=`<h1>🐺 Loup-Garou</h1><div class="card">Impossible de charger le module de connexion. Vérifie ta connexion Internet puis recharge la page.</div>`;return}
  const code=(new URLSearchParams(location.search).get("p")||"").toUpperCase();
  if(/^[A-Z0-9]{4}$/.test(code))joinScreen(code,true);else home();
})();
