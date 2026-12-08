/* Loup-Garou — Rôles, outils, chiffrement, connexion au relais de messages et écran d'accueil.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
const ROLES={
  loup:{n:"Loup-Garou",e:"🐺",d:"Chaque nuit, avec les autres loups, choisis une victime. Le jour, fais-toi passer pour un villageois."},
  voyante:{n:"Voyante",e:"🔮",d:"Chaque nuit, tu découvres le rôle d'un joueur."},
  sorciere:{n:"Sorcière",e:"🧪",d:"Tu as une potion de vie (sauver la victime des loups, toi comprise) et une potion de mort, une seule fois chacune dans la partie."},
  chasseur:{n:"Chasseur",e:"🏹",d:"Quand tu meurs (la nuit ou par le vote), tu tires immédiatement sur un joueur de ton choix, qui meurt avec toi. Une seule fois."},
  cupidon:{n:"Cupidon",e:"💘",d:"La première nuit, tu désignes deux amoureux. Si l'un meurt, l'autre meurt de chagrin."},
  petitefille:{n:"Petite Fille",e:"👧",d:"La nuit, tu peux entrouvrir les yeux pour espionner les loups. Ne te fais pas prendre !"},
  salvateur:{n:"Salvateur",e:"🛡️",d:"Chaque nuit, tu protèges un joueur (toi compris) de l'attaque des loups. Jamais le même deux nuits de suite."},
  ancien:{n:"Ancien",e:"🧓",d:"Les loups doivent t'attaquer deux fois pour te tuer. Mais le vote, le poison ou le tir du Chasseur te tuent d'un coup, et les villageois perdent alors leurs pouvoirs."},
  idiot:{n:"Idiot du village",e:"🤪",d:"Si le village vote contre toi, ton rôle est révélé et tu restes en vie, mais tu ne votes plus."},
  corbeau:{n:"Corbeau",e:"🐦",d:"Chaque nuit, tu peux désigner un joueur : il aura 2 voix contre lui au prochain vote."},
  renard:{n:"Renard",e:"🦊",d:"Chaque nuit, tu désignes un joueur : le meneur t'indique s'il y a au moins un loup parmi lui et ses deux voisins. Si oui, tu gardes ton flair. Sinon, tu le perds pour le reste de la partie."},
  villageois:{n:"Villageois",e:"🧑‍🌾",d:"Pas de pouvoir : trouve les loups et vote bien."}
};
const ORDER=["loup","voyante","sorciere","chasseur","cupidon","petitefille","salvateur","ancien","idiot","corbeau","renard","villageois"];
const MAIRE={n:"Maire",e:"🎖️",d:"Élu par le village le premier jour. Sa voix compte double, il tranche les égalités, et à sa mort il désigne son successeur."};
let infoOpen=null;
const ibtn=k=>`<button class="sm i" data-a="info" data-k="${esc(k)}" aria-label="À quoi sert ce rôle ?">ⓘ</button>`;
const iline=(k,txt)=>infoOpen===k?`<li class="info">${txt}</li>`:"";
const fmt=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")};
const newTimer=d=>({dur:d||180000,left:d||180000,running:false,endsAt:0});
const BROKERS=["wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt","wss://test.mosquitto.org:8081/mqtt"];
const TOPIC=code=>"lgthiercelieux/v2/"+code;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=buf=>{const a=new Uint8Array(buf);let s="";for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ECDH={name:"ECDH",namedCurve:"P-256"};
const genKeys=()=>crypto.subtle.generateKey(ECDH,true,["deriveKey"]);
const exportPub=async k=>b64(await crypto.subtle.exportKey("raw",k.publicKey));
async function derive(priv,pubB64){const pub=await crypto.subtle.importKey("raw",unb64(pubB64),ECDH,false,[]);return crypto.subtle.deriveKey({name:"ECDH",public:pub},priv,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function seal(key,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(obj)));return {iv:b64(iv),ct:b64(ct)}}
async function unseal(key,box){return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(box.iv)},key,unb64(box.ct))))}
const app=document.getElementById("app");
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36);
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const unstore=k=>{try{localStorage.removeItem(k)}catch(e){}};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const total=c=>ORDER.reduce((s,k)=>s+(c[k]||0),0);
const baseUrl=()=>location.href.split(/[?#]/)[0];
const joinUrl=code=>baseUrl()+"?p="+code;
function newCode(){const a="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let s="";for(let i=0;i<4;i++)s+=a[Math.floor(Math.random()*a.length)];return s}
function suggest(n){
  const c={};ORDER.forEach(k=>c[k]=0);
  if(n<1)return c;
  c.loup=n<=5?1:n<=11?2:n<=17?3:4;
  let left=n-c.loup;
  for(const [k,min] of [["voyante",4],["sorciere",6],["chasseur",7],["cupidon",8],["petitefille",10],["salvateur",12],["corbeau",14],["ancien",16],["renard",18]]){
    if(n>=min&&left>0){c[k]=1;left--}
  }
  c.villageois=Math.max(0,left);
  return c;
}

let nets=[],timer=null,pingT=null;
function schedule(fn,ms){clearTimeout(timer);timer=setTimeout(fn,ms)}
function killPeer(){clearTimeout(timer);clearInterval(pingT);pingT=null;nets.forEach(c=>{try{c.end(true)}catch(e){}});nets=[]}
function mq(url,onConnect,onMsg,onState){
  const c=mqtt.connect(url,{clientId:"lg"+rid().slice(0,14),clean:true,reconnectPeriod:2000,connectTimeout:8000,keepalive:20,protocolVersion:4});
  c.on("connect",()=>onConnect(c));
  c.on("message",(t,pl)=>onMsg(t,typeof pl==="string"?pl:dec.decode(pl)));
  ["offline","close","reconnect"].forEach(e=>c.on(e,()=>onState()));
  c.on("error",()=>{});
  return c;
}

const actions={};
actions.info=d=>{infoOpen=infoOpen===d.k?null:d.k;if(H)renderHost();else if(P)renderPlayer()};
app.addEventListener("click",e=>{
  const b=e.target.closest("[data-a]");if(!b)return;
  const f=actions[b.dataset.a];if(f)f(b.dataset,b);
});
app.addEventListener("change",e=>{
  const s=e.target.closest("select[data-pending]");
  if(s&&H)pending[s.dataset.pending]=s.value;
});

let homeJoin=false;
function home(msg){
  H=null;P=null;setScene("sky");viewOff();
  const h=load("lg-host"),j=homeJoin||!!msg;
  app.innerHTML=`
  <div class="title"><div class="t">Loup<br>Garou</div><div class="s">la nuit tombe sur le village</div></div>
  <div class="menu">
    ${h?`<button class="pri full" data-a="resume">Reprendre la partie ${esc(h.code)}</button><p class="mut c">${h.players.length} joueur${h.players.length>1?"s":""} · tu es le meneur</p>`:""}
    <button class="${h||j?"":"pri "}full" data-a="create">Nouvelle partie</button>
    <button class="full" data-a="showjoin">Rejoindre une partie</button>
    ${j?`<div class="joinbox"><input id="code" placeholder="Code" maxlength="4" autocapitalize="characters" autocomplete="off" aria-label="Code à 4 caractères donné par le meneur">
    <button class="pri full" data-a="joincode">Entrer</button></div>`:""}
    <div class="err" id="err">${msg?esc(msg):""}</div>
  </div>
  <details class="legal"><summary>Projet de fan non officiel · mentions</summary>
    <p>Ce site est un projet personnel, gratuit et sans but commercial, réalisé pour un portfolio. Il n'est ni affilié, ni approuvé, ni soutenu par Asmodee, Zygomatic ou les éditions Lui-même.</p>
    <p>« Les Loups-Garous de Thiercelieux », ses personnages et ses illustrations appartiennent à leurs ayants droit. Le jeu de société a été créé par Philippe des Pallières et Hervé Marly. Pour jouer à la version officielle, procurez-vous le jeu ou son application.</p>
    <p>Code, design et décors de ce site : © 2026 Erosh713. Tous droits réservés. Polices Cabin Sketch et Patrick Hand sous licence SIL Open Font License ; bibliothèques MQTT.js et QRCode.js sous licence MIT.</p>
  </details>`;
  const c=$("#code");if(c)c.addEventListener("keydown",e=>{if(e.key==="Enter")actions.joincode()});
}
actions.showjoin=()=>{homeJoin=!homeJoin;home();const c=$("#code");if(c)c.focus()};
actions.create=()=>{const h=load("lg-host");if(h&&!confirm("Remplacer la partie en cours ?"))return;unstore("lg-host");startHost(null)};
actions.resume=()=>startHost(load("lg-host"));
actions.joincode=()=>{
  const c=($("#code").value||"").trim().toUpperCase();
  if(!/^[A-Z0-9]{4}$/.test(c)){$("#err").textContent="Entre le code à 4 caractères donné par le meneur.";return}
  joinScreen(c,false);
};

