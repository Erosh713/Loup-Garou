/* Loup-Garou — Écran et logique du meneur : salon, composition, nuits, minuteur, votes, morts, victoire.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
/* ---------------- MENEUR ---------------- */
let H=null,conns={},pending={},hostStatus="",hostErr="",hostNote="";
function startHost(restore){
  P=null;
  H=restore||{code:newCode(),phase:"lobby",players:[],comp:suggest(0),custom:false,night:0};
  H.showQR=H.phase==="lobby";
  H.timer=H.timer||newTimer();H.vote=H.vote||null;H.deaths=H.deaths||[];H.result=H.result||null;
  conns={};pending={};hostErr="";hostNote="";
  history.replaceState(null,"",baseUrl());
  openHostNet();
  renderHost();
}
function saveHost(){if(!H)return;const {showQR,preview,...rest}=H;store("lg-host",rest)}
let hostKeys=null,hostPub="",hostSess="",peerKeys={},hostEver=false,seq=0;
async function openHostNet(){
  killPeer();
  hostStatus="Connexion au serveur…";hostEver=false;peerKeys={};
  const me=H;
  hostKeys=await genKeys();hostPub=await exportPub(hostKeys);hostSess=rid();
  if(H!==me)return;
  const T=TOPIC(H.code);
  const onState=()=>{if(H!==me)return;const st=nets.some(c=>c.connected)?"":hostEver?"Connexion perdue, reconnexion…":"Connexion au serveur…";if(st!==hostStatus){hostStatus=st;renderHost()}};
  nets=BROKERS.map(u=>mq(u,c=>{
    if(H!==me)return;
    hostEver=true;
    c.subscribe(T+"/in",{qos:1});
    c.publish(T+"/host",JSON.stringify({pub:hostPub,s:hostSess}),{qos:1,retain:true});
    onState();saveHost();
  },(t,txt)=>onHostRaw(me,txt),onState));
}
async function onHostRaw(me,txt){
  if(!H||H!==me||!txt)return;
  let m;try{m=JSON.parse(txt)}catch(e){return}
  if(!m||typeof m.pid!=="string"||m.pid.length>40||typeof m.pub!=="string"||m.pub.length>200)return;
  let k=peerKeys[m.pid];
  if(!k||k.pub!==m.pub){k={pub:m.pub,key:derive(hostKeys.privateKey,m.pub)};peerKeys[m.pid]=k}
  let msg;try{msg=await unseal(await k.key,m)}catch(e){return}
  if(H!==me||!msg||typeof msg!=="object"||typeof msg.id!=="string"||msg.id.length>=64)return;
  if(msg.t==="hello"){
    let name=String(msg.name||"").trim().slice(0,20)||"Joueur";
    let p=H.players.find(x=>x.id===msg.id);
    const taken=n=>H.players.some(x=>x.id!==msg.id&&x.name.toLowerCase()===n.toLowerCase());
    if(taken(name)){let i=2;while(taken(name+" "+i))i++;name=name+" "+i}
    if(!p){p={id:msg.id,name,role:null,alive:true,lover:false};H.players.push(p)}
    else p.name=name;
    conns[msg.id]={pid:m.pid,key:k.key,seen:Date.now()};
    changed();return;
  }
  const c=conns[msg.id];if(!c||c.pid!==m.pid)return;
  const was=online(msg.id);c.seen=Date.now();
  if(msg.t==="ping"){if(!was)renderHost();return}
  playerAct(msg.id,msg);
}
function playerAct(id,m){
  if(m.t==="vote")castVote(id,m.target);
  if(m.t==="shoot"&&(H.hunts||[])[0]===id)doShoot(m.name);
  if(m.t==="tiebreak"&&id===H.mayor&&mayorAlive()){const tie=tieLeaders();if(tie&&tie.includes(m.name)){H.vote.tieChoice=m.name;changed()}}
  if(m.t==="succ"&&H.succ&&id===H.mayor&&inPlay().some(x=>x.name===m.name))setMayor(m.name);
}
function mayorAlive(){return !!(H.mayor&&!H.succ&&H.players.some(p=>p.id===H.mayor&&p.alive))}
const isMayor=p=>H.mayor===p.id&&!H.succ;
const mtag=p=>isMayor(p)?" 🎖️":"";
function setMayor(name){const p=H.players.find(x=>x.name===name&&x.alive);if(!p)return;H.mayor=p.id;H.succ=false;hostNote="🎖️ "+p.name+" est le nouveau Maire.";if(H.vote&&H.vote.kind==="mayor"){H.lastResult={kind:"mayor",list:tally(),out:p.name};H.vote=null}changed()}
function voteOptions(p){const o=H.vote&&H.vote.only;return inPlay().filter(x=>x.id!==p.id&&(!o||o.includes(x.name)))}
function tieLeaders(){const v=H.vote;if(!v||v.open||v.kind==="mayor")return null;const r=tally();if(r.length<2||r[0].n!==r[1].n)return null;return r.filter(x=>x.n===r[0].n).map(x=>x.name)}
function online(id){const c=conns[id];return !!(c&&Date.now()-c.seen<35000)}
const inPlay=()=>H.players.filter(p=>p.role&&p.alive);
const canVote=p=>p.role&&p.alive&&!p.revealed;
function castVote(voterId,target){
  const v=H.vote,p=H.players.find(x=>x.id===voterId);
  if(!v||!v.open||!p||!canVote(p))return;
  if(target===null||v.votes[voterId]===target){if(voterId in v.votes){delete v.votes[voterId];changed()}return}
  if(typeof target!=="string"||!voteOptions(p).some(x=>x.name===target))return;
  v.votes[voterId]=target;changed();
}
function tally(){
  const v=H.vote,t={};
  const elim=v.kind!=="mayor";
  Object.entries(v.votes).forEach(([id,n])=>t[n]=(t[n]||0)+(elim&&id===H.mayor&&mayorAlive()?2:1));
  if(elim&&v.crow&&inPlay().some(x=>x.name===v.crow))t[v.crow]=(t[v.crow]||0)+2;
  return Object.entries(t).map(([name,n])=>({name,n,crow:name===v.crow})).sort((a,b)=>b.n-a.n);
}
function timerLeft(){const t=H.timer;return t.running?Math.max(0,t.endsAt-Date.now()):t.left}
function stateFor(p){
  const inGame=H.phase==="game"&&p.role;
  const v=H.vote;
  return {t:"state",phase:H.phase,count:H.players.length,name:p.name,
    role:inGame?p.role:null,alive:p.alive||!!p.pending,revealed:!!p.revealed,foxLost:!!(inGame&&p.role==="renard"&&p.foxLost),
    hunt:inGame&&(H.hunts||[])[0]===p.id?inPlay().filter(x=>x.id!==p.id).map(x=>x.name):null,
    hunting:inGame&&(H.hunts||[]).length>0,
    deaths:H.phase==="game"?H.deaths.map(d=>({id:d.id,name:d.name,role:d.role,by:d.by,me:d.pid===p.id})):[],
    result:inGame&&H.result?{id:H.result.id,w:H.result.w,win:wins(H.result.w,p)}:null,
    lover:inGame&&p.lover?H.players.filter(x=>x.lover&&x.id!==p.id).map(x=>x.name):[],
    mates:inGame&&p.role==="loup"?H.players.filter(x=>x.role==="loup"&&x.id!==p.id).map(x=>x.name):[],
    timer:H.phase==="game"?{running:H.timer.running,remaining:timerLeft(),dur:H.timer.dur}:null,
    mayor:inGame&&H.mayor&&!H.succ?(H.players.find(x=>x.id===H.mayor)||{}).name||null:null,isMayor:!!(inGame&&isMayor(p)),
    succ:inGame&&H.succ&&H.mayor===p.id?inPlay().filter(x=>x.id!==p.id).map(x=>x.name):null,
    tie:inGame&&p.id===H.mayor&&mayorAlive()?tieLeaders():null,
    roles:inGame?[...new Set(H.players.filter(x=>x.role).map(x=>x.role))]:[],
    day:!!H.day,
    houses:inGame?H.players.filter(x=>x.role).map(x=>x.name):[],
    vote:inGame&&v?{kind:v.kind||"elim",tieChoice:v.tieChoice||null,open:v.open,options:v.open?voteOptions(p).map(x=>x.name):[],
      mine:v.votes[p.id]||null,canVote:canVote(p),count:Object.keys(v.votes).length,
      total:H.players.filter(canVote).length,closed:!v.open}:null,
    last:inGame&&!v&&H.lastResult?H.lastResult:null};
}
async function sendTo(id,msg){
  const c=conns[id];if(!c||!H)return;
  const T=TOPIC(H.code)+"/out/"+c.pid,targets=nets.slice();
  msg.q=++seq;msg.s=hostSess;
  try{const pl=JSON.stringify(await seal(await c.key,msg));targets.forEach(n=>{if(n.connected)n.publish(T,pl,{qos:1})})}catch(e){}
}
function broadcast(){H.players.forEach(p=>sendTo(p.id,stateFor(p)))}
const WIN={
  village:{e:"🏡",t:"Tous les loups-garous sont morts : le village a gagné."},
  loups:{e:"🐺",t:"Tous les villageois sont morts : les loups-garous ont gagné."},
  loupsSimple:{e:"🐺",t:"Les loups-garous sont aussi nombreux que les villageois : les loups-garous ont gagné."},
  amoureux:{e:"💘",t:"Les amoureux sont les derniers survivants : ils ont gagné."}
};
function verdictKey(){
  const al=H.players.filter(p=>p.alive&&p.role),w=al.filter(p=>p.role==="loup").length;
  if(!H.players.some(p=>p.role))return null;
  if(al.length===2&&al.every(p=>p.lover))return "amoureux";
  if(w===0)return "village";
  if(w===al.length)return "loups";
  if(H.simpleWin&&w>=al.length-w)return "loupsSimple";
  return null;
}
const wins=(k,p)=>k==="amoureux"?!!p.lover:k==="loups"||k==="loupsSimple"?p.role==="loup":p.role!=="loup";
function checkResult(){
  if(H.phase!=="game"){H.result=null;return}
  const k=verdictKey();
  if(!k){H.result=null;return}
  if(H.players.some(p=>p.pending)||(H.hunts||[]).length)return;
  if(!H.result||H.result.w!==k)H.result={id:rid(),w:k};
}
function announce(){
  H.hunts=H.hunts||[];
  H.players.filter(p=>p.pending).forEach(p=>{
    p.pending=false;H.deaths.push({id:rid(),pid:p.id,name:p.name,role:p.role,by:p.deathBy||""});
    if(p.role==="chasseur"&&!p.shot&&!H.hunts.includes(p.id))H.hunts.push(p.id);
  });
}
function doShoot(name){
  const hid=(H.hunts||[])[0],h=H.players.find(x=>x.id===hid),t=H.players.find(x=>x.name===name&&x.alive&&x.role);
  if(!h||!t||t.id===hid)return;
  h.shot=true;H.hunts.shift();
  hostNote="🏹 "+h.name+" (Chasseur) a tiré sur "+t.name+". "+kill(t,"chasseur");
  announce();changed();
}
function changed(){
  if(!H)return;
  H.hunts=(H.hunts||[]).filter(id=>H.players.some(p=>p.id===id&&!p.alive&&!p.shot));
  if(!H.custom)H.comp=suggest(H.players.length);
  checkResult();
  saveHost();renderHost();broadcast();
}

function renderHost(){
  if(!H)return;
  viewOff();
  setScene(H.phase==="lobby"?"sky":"blood",H.code,H.phase==="lobby");
  setDay(H.phase==="game"&&H.day);
  const n=H.players.length,url=joinUrl(H.code);
  let h=`<h1>🌙 Meneur</h1>
  ${hostStatus?`<div class="status">${esc(hostStatus)}</div>`:""}
  ${H.phase!=="lobby"?`<div class="nightbar${H.day?" isday":""}">${H.day?`☀️ Jour ${Math.max(H.night,1)}`:H.night?`🌙 Nuit ${H.night}`:"☀️ Avant la première nuit"}</div><div class="btns" style="margin-top:4px;justify-content:center"><button class="sm" data-a="daytoggle" style="flex:none">${H.day?"🌙 Ambiance de nuit":"☀️ Ambiance de jour"}</button></div>`:`<div class="card" style="text-align:center">
    <div class="mut">Code de la partie</div>
    <div class="code">${esc(H.code)}</div>
    <div class="mut" style="word-break:break-all">${esc(url)}</div>
    ${H.showQR?`<div id="qr" data-a="qrzoom" role="button" aria-label="Agrandir le QR code"></div><div class="mut" style="font-size:13px">Appuie sur le QR code pour l'agrandir</div>`:""}
    <div class="btns"><button class="sm" data-a="share">Partager le lien</button><button class="sm" data-a="qr">${H.showQR?"Masquer":"Afficher"} le QR code</button></div>
  </div>`}`;
  const pv=H.preview&&H.players.find(p=>p.id===H.preview);
  if(pv)h+=`<div class="card" style="border-color:var(--acc)">
    <div style="display:flex;align-items:center;gap:10px"><b class="grow">👁 Écran de ${esc(pv.name)}</b><button class="sm" data-a="unpeek">Fermer</button></div>
    <p class="mut" style="margin:4px 0 0">Aperçu de ce que voit ce joueur sur son téléphone.</p>
    ${playerBody(stateFor(pv))}</div>`;

  if(H.phase==="lobby"){
    const c=H.comp,t=total(c);
    h+=`<h2>Joueurs (${n})</h2><div class="card">${n?`<ul class="list">${H.players.map(p=>`
      <li>${dot(p)}<span class="grow">${esc(p.name)}</span>
      <button class="sm" data-a="peek" data-id="${esc(p.id)}" aria-label="Voir son écran">👁</button>
      <button class="sm danger" data-a="kick" data-id="${esc(p.id)}" aria-label="Retirer">✕</button></li>`).join("")}</ul>`
      :`<p class="mut" style="margin:0">Les joueurs apparaissent ici dès qu'ils rejoignent avec le code ou le QR code.</p>`}
      <div class="btns"><button class="sm" data-a="bot">🤖 Ajouter un joueur test</button>${H.players.some(p=>p.bot)?`<button class="sm danger" data-a="nobots">Retirer les tests</button>`:""}</div></div>
    <h2>Composition</h2><div class="card"><ul class="list">${ORDER.map(k=>`
      <li><span style="font-size:22px">${ROLES[k].e}</span><span class="grow">${ROLES[k].n}</span>${ibtn(k)}
      <button class="sm" data-a="dec" data-k="${k}" aria-label="Moins">−</button>
      <b style="width:26px;text-align:center">${c[k]||0}</b>
      <button class="sm" data-a="inc" data-k="${k}" aria-label="Plus">+</button></li>${iline(k,ROLES[k].d)}`).join("")}
      <li><span style="font-size:22px">${MAIRE.e}</span><span class="grow">Maire <span class="mut">(élu en jeu)</span></span>${ibtn("maire")}</li>${iline("maire",MAIRE.d)}</ul>
      <div class="tot ${t!==n?"bad":""}">${t} rôle(s) pour ${n} joueur(s)</div>
      ${H.custom?`<div class="btns"><button class="sm" data-a="auto">Revenir à la composition conseillée</button></div>`:`<div class="mut" style="margin-top:6px">Composition conseillée, elle s'adapte quand des joueurs arrivent.</div>`}
    </div>
    <h2>Victoire des loups</h2><div class="card">
      <div class="btns" style="margin-top:0"><button class="sm" data-a="winrule" data-v="0" ${H.simpleWin?"":'style="border-color:var(--acc)"'}>${H.simpleWin?"":"✓ "}Règle officielle</button><button class="sm" data-a="winrule" data-v="1" ${H.simpleWin?'style="border-color:var(--acc)"':""}>${H.simpleWin?"✓ ":""}Règle simplifiée</button></div>
      <p class="mut" style="margin:10px 0 0">${H.simpleWin?"Les loups gagnent dès qu'ils sont aussi nombreux que les villageois. Parties plus courtes, conseillé à moins de 8 joueurs.":"Les loups gagnent quand tous les villageois sont morts."}</p></div>
    <button class="pri full" data-a="deal">Distribuer les rôles</button>
    <div class="err">${esc(hostErr)}</div>`;
  } else {
    const al=H.players.filter(p=>p.alive&&p.role),w=al.filter(p=>p.role==="loup").length;
    const vk=verdictKey(),pend=H.players.filter(p=>p.pending);
    const late=H.players.filter(p=>!p.role);
    if(vk)h+=`<div class="note win">${WIN[vk].e} ${WIN[vk].t}<br><span style="font-size:14px">${H.result?"✅ Le résultat a été envoyé à tous les joueurs.":"Annonce les morts pour envoyer le résultat aux joueurs."}</span></div>`;
    if(hostNote)h+=`<div class="note">${esc(hostNote)}</div>`;
    if(pend.length)h+=`<div class="card" style="border-color:var(--acc)"><b>📢 Morts pas encore annoncées</b>
      <ul class="list">${pend.map(p=>`<li><span class="grow">${esc(p.name)}</span><span>${ROLES[p.role].e} ${ROLES[p.role].n}</span></li>`).join("")}</ul>
      <p class="mut" style="margin:4px 0 10px">Les joueurs ne sont pas encore prévenus. Annonce-les au réveil du village : chacun recevra le prénom et le rôle.</p>
      <button class="pri full" data-a="announce">📢 Annoncer aux joueurs</button></div>`;
    h+=`<h2 id="guide" style="scroll-margin-top:80px">${H.night?"Nuit "+H.night:"Guide du meneur"}</h2><div class="card">
      ${H.night?`<ol class="steps">${nightSteps().map(s=>`<li>${s}</li>`).join("")}</ol>`:`<p class="mut" style="margin-top:0">Quand tout le monde a vu son rôle, lance la première nuit : je t'affiche l'ordre des réveils.</p>`}
    </div>`;
    if(late.length)h+=`<h2>Nouveaux arrivants</h2><div class="card"><ul class="list">${late.map(p=>`
      <li>${dot(p)}<span class="grow">${esc(p.name)}</span>
      <select class="sm" data-pending="${esc(p.id)}">${ORDER.map(k=>`<option value="${k}" ${(pending[p.id]||"villageois")===k?"selected":""}>${ROLES[k].e} ${ROLES[k].n}</option>`).join("")}</select>
      <button class="sm" data-a="give" data-id="${esc(p.id)}">Donner</button>
      <button class="sm danger" data-a="kick" data-id="${esc(p.id)}" aria-label="Retirer">✕</button></li>`).join("")}</ul></div>`;
    h+=`<h2>Joueurs — ${al.length} en vie (${w} loup${w>1?"s":""})</h2><div class="card"><ul class="list">${H.players.filter(p=>p.role).map(p=>`
      <li class="${p.alive?"":"dead"}">${dot(p)}
      <span class="grow"><b>${esc(p.name)}</b>${mtag(p)} · ${ROLES[p.role].e} ${ROLES[p.role].n}${p.revealed?" (révélé)":""}${p.role==="renard"&&p.foxLost?" (flair perdu)":""}${p.pending?" · à annoncer":""}</span>${ibtn("p:"+p.id)}
      <button class="sm" data-a="peek" data-id="${esc(p.id)}" aria-label="Voir son écran">👁</button>
      <button class="sm" data-a="love" data-id="${esc(p.id)}" aria-label="Amoureux">${p.lover?"💘":"♡"}</button>
      <button class="sm" data-a="life" data-id="${esc(p.id)}">${p.alive?"☠️":"↩︎"}</button></li>${iline("p:"+p.id,ROLES[p.role].d+(isMayor(p)?" 🎖️ "+MAIRE.d:""))}`).join("")}</ul>
      <div class="mut" style="margin-top:8px">ⓘ rôle · 👁 son écran · ♡ amoureux · ☠️ éliminer · ↩︎ annuler</div></div>
    ${huntCard()}
    ${succCard()}
    ${timerCard()}
    ${mayorCard()}
    ${elimCard()}
    <div class="err">${esc(hostErr)}</div>
    <button class="pri full" style="margin-top:18px" data-a="night">🌙 Passer à la nuit ${H.night+1}</button>
    <div class="btns" style="margin-top:22px"><button class="danger" data-a="end">Terminer la partie</button></div>`;
  }
  h+=`<p style="margin-top:24px"><button class="sm" data-a="homeh">← Accueil</button></p>`;
  app.innerHTML=h;
  attachReveal();
  hostErr="";
  if(H.showQR&&window.QRCode&&$("#qr")){try{new QRCode($("#qr"),{text:url,width:180,height:180})}catch(e){}}
}
function nightSteps(){
  const has=r=>H.players.some(p=>p.alive&&p.role===r);
  const s=["Tout le village s'endort : tout le monde ferme les yeux."];
  if(H.night===1&&H.players.some(p=>p.role==="cupidon")){
    s.push("💘 Cupidon se réveille et désigne deux amoureux (marque-les avec ♡). Il se rendort.");
    s.push("Les amoureux se réveillent, se reconnaissent, puis se rendorment.");
  }
  if(has("voyante"))s.push("🔮 La Voyante se réveille et désigne un joueur : montre-lui son rôle. Elle se rendort.");
  const fox=H.players.find(p=>p.alive&&p.role==="renard");
  if(fox)s.push(fox.foxLost?"🦊 Le Renard a perdu son flair : ne le réveille plus. <button class=\"sm\" data-a=\"foxlost\">↩︎ Annuler</button>":"🦊 Le Renard se réveille et désigne un joueur. S'il y a au moins un loup parmi ce joueur et ses deux voisins, fais-lui un signe positif. Sinon, il perd son flair. Il se rendort.<div class=\"btns\"><button class=\"sm\" data-a=\"foxlost\">Aucun loup : il perd son flair</button></div>");
  if(has("salvateur"))s.push("🛡️ Le Salvateur se réveille et désigne un joueur à protéger cette nuit (pas le même que la nuit précédente). Il se rendort.");
  if(has("loup"))s.push("🐺 Les Loups-Garous se réveillent et choisissent ensemble une victime."+(has("petitefille")?" La Petite Fille peut espionner.":"")+" Ils se rendorment.");
  if(has("sorciere"))s.push("🧪 La Sorcière se réveille. Montre-lui la victime : veut-elle la sauver, ou tuer quelqu'un ? Elle se rendort.");
  if(has("corbeau"))s.push("🐦 Le Corbeau se réveille et peut désigner un joueur : retiens-le, il aura 2 voix contre lui au vote. Il se rendort.");
  s.push("☀️ Le village se réveille. Annonce les morts (☠️), lance le minuteur du débat, puis le vote."+(H.mayor?"":" Le premier jour, élisez d'abord le Maire (🎖️)."));
  return s;
}
function timerCard(){
  const t=H.timer,left=timerLeft();
  return `<h2>⏱ Débat du jour</h2><div class="card" style="text-align:center">
    <div class="code" data-end="${t.running?t.endsAt:""}" data-left="${left}">${fmt(left)}</div>
    ${t.running?"":`<div class="btns">${[1,2,3,5].map(m=>`<button class="sm" data-a="tset" data-m="${m}" ${t.dur===m*60000?'style="border-color:var(--acc)"':""}>${m} min</button>`).join("")}</div>`}
    <div class="btns">${t.running?`<button class="pri" data-a="tpause">⏸ Pause</button>`:`<button class="pri" data-a="tstart">▶ ${left<t.dur&&left>0?"Reprendre":"Démarrer"}</button>`}<button data-a="treset">↺ Remettre à zéro</button></div>
    <div class="mut" style="margin-top:8px">Le minuteur s'affiche aussi sur le téléphone des joueurs.</div></div>`;
}
function huntCard(){
  const hid=(H.hunts||[])[0];if(!hid)return "";
  const h=H.players.find(p=>p.id===hid);if(!h)return "";
  return `<h2>🏹 Le Chasseur tire</h2><div class="card" style="border-color:var(--acc)">
    <p style="margin-top:0">${esc(h.name)} était Chasseur : il choisit${h.bot?"":" sur son téléphone"} qui il emporte avec lui, ou tu le désignes ici.</p>
    <div class="btns">${inPlay().map(p=>`<button class="sm" data-a="shoot" data-host="1" data-name="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div></div>`;
}
function succCard(){
  if(!H.succ)return "";
  const m=H.players.find(p=>p.id===H.mayor);if(!m)return "";
  return `<h2>🎖️ Succession du Maire</h2><div class="card">
    <p style="margin-top:0">${esc(m.name)} était Maire : il désigne son successeur${m.bot?"":" sur son téléphone"}, ou tu le nommes ici.</p>
    <div class="btns">${inPlay().map(p=>`<button class="sm" data-a="mnom" data-name="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div></div>`;
}
function openVoteBlock(v){
  const voters=H.players.filter(canVote),n=Object.keys(v.votes).length,bots=voters.some(p=>p.bot&&!v.votes[p.id]);
  return `<div class="code" style="font-size:32px;letter-spacing:2px">${n} / ${voters.length}</div>
    <p class="mut" style="text-align:center;margin-top:0">joueurs ont voté${v.only?` · entre ${v.only.map(esc).join(" et ")}`:""}${v.crow?` · le Corbeau a désigné ${esc(v.crow)} (+2)`:""}</p>
    <div class="btns">${bots?`<button class="sm" data-a="vbots">🤖 Faire voter les tests</button>`:""}<button class="pri" data-a="vclose">🔒 Clore le vote</button><button class="sm danger" data-a="vcancel">Annuler</button></div>`;
}
const voteList=r=>r.length?`<ul class="list">${r.map(x=>`<li><span class="grow">${esc(x.name)}${x.crow?" 🐦":""}</span><b>${x.n} voix</b></li>`).join("")}</ul>`:`<p class="mut">Personne n'a voté.</p>`;
const onlyYou=`<p class="mut" style="margin-top:0">Toi seul vois ce résultat. Les joueurs le verront quand tu auras confirmé.</p>`;
function mayorCard(){
  const v=H.vote,act=v&&v.kind==="mayor",busy=v&&!act;
  const m=H.mayor&&!H.succ?H.players.find(p=>p.id===H.mayor):null;
  let b;
  if(act&&v.open)b=`<p style="margin-top:0"><b>Élection en cours</b> <span class="mut">· on ne peut pas voter pour soi</span></p>`+openVoteBlock(v);
  else if(act){
    const r=tally(),top=r.length?r[0].n:0,leaders=r.filter(x=>x.n===top);
    b=onlyYou+voteList(r)+(leaders.length>1?`<div class="note">Égalité : on revote entre les ex æquo. Si l'égalité persiste, il n'y a pas de Maire.</div>`:"")+
      `<div class="btns">${leaders.length>1?`<button class="pri" data-a="vrevote">Revoter entre ${leaders.map(x=>esc(x.name)).join(" et ")}</button>`:""}${leaders.map(x=>`<button class="pri" data-a="mnom" data-name="${esc(x.name)}">✅ Confirmer : ${esc(x.name)} Maire</button>`).join("")}${leaders.length>1&&v.only?`<button data-a="vnone">Pas de Maire</button>`:""}<button class="sm" data-a="vdone">Fermer</button></div>`;
  }
  else if(m)b=`<p style="margin:0">Maire : <b>${esc(m.name)}</b> 🎖️</p><p class="mut" style="margin:6px 0 0">Sa voix compte double et il tranche les égalités.</p>`;
  else if(H.succ)b=`<p class="mut" style="margin:0">Le Maire est mort : il désigne son successeur (voir plus haut).</p>`;
  else if(H.skipMayor)b=`<p class="mut" style="margin-top:0">Élection passée pour cette partie.</p><div class="btns"><button data-a="vmayor">🎖️ Élire le Maire quand même</button></div>`;
  else b=`<p class="mut" style="margin-top:0">À faire en premier, le premier jour : le village élit son Maire. Vote secret, on ne peut pas voter pour soi.</p>`+(busy?`<p class="mut" style="margin:0">Un vote d'élimination est en cours : termine-le d'abord.</p>`:`<div class="btns"><button class="pri" data-a="vmayor">🎖️ Lancer l'élection du Maire</button></div>`);
  const done=!!(m||H.succ);
  return `<h2>Étape 1 · 🎖️ Élection du Maire${done?" ✅":H.skipMayor?" (passée)":""}</h2><div class="card maire">${b}</div>`;
}
function elimCard(){
  const v=H.vote,act=v&&v.kind!=="mayor",busy=v&&!act,alive=inPlay();
  let b;
  if(act&&v.open)b=`<p style="margin-top:0"><b>Vote en cours</b>${mayorAlive()?` <span class="mut">· voix du Maire ×2</span>`:""}</p>`+openVoteBlock(v);
  else if(act){
    const r=tally(),top=r.length?r[0].n:0,leaders=r.filter(x=>x.n===top),tie=leaders.length>1,ma=mayorAlive(),mname=ma?H.players.find(p=>p.id===H.mayor).name:"";
    b=onlyYou+voteList(r)+(tie?`<div class="note">Égalité entre ${leaders.map(x=>esc(x.name)).join(" et ")}. ${ma?(v.tieChoice?`🎖️ Le Maire ${esc(mname)} a choisi : <b>${esc(v.tieChoice)}</b>.`:`🎖️ Le Maire ${esc(mname)} tranche sur son téléphone…`):v.only?"Toujours à égalité : personne n'est éliminé.":"Sans Maire, on revote entre les ex æquo. Si l'égalité persiste, personne n'est éliminé."}</div>`:"")+
      `<div class="btns">${tie&&!ma?(v.only?`<button class="pri" data-a="vnone">✅ Confirmer : personne n'est éliminé</button>`:`<button class="pri" data-a="vrevote">Revoter entre ${leaders.map(x=>esc(x.name)).join(" et ")}</button><button data-a="vnone">Personne n'est éliminé</button>`):""}${(tie?(ma?(v.tieChoice?[v.tieChoice]:leaders.map(x=>x.name)):[]):[leaders[0]&&leaders[0].name]).filter(Boolean).map(n=>`<button class="pri" data-a="vkill" data-name="${esc(n)}">✅ Confirmer : éliminer ${esc(n)}</button>`).join("")}<button data-a="vagain">Nouveau vote</button><button class="sm" data-a="vdone">Fermer</button></div>`;
  }
  else if(!H.night)b=`<p class="mut" style="margin:0">Le premier vote d'élimination aura lieu au réveil du village, après la première nuit.</p>`;
  else if(H.elimDone===H.night)b=`<p style="margin:0">✅ Le vote d'élimination de ce jour est terminé.</p><p class="mut" style="margin:6px 0 0">Le prochain vote se débloque après la nuit ${H.night+1}.</p>`;
  else if(!H.mayor&&!H.succ&&!H.skipMayor)b=`<p class="mut" style="margin-top:0">Commence par l'étape 1 : l'élection du Maire. Le vote d'élimination se débloque dès que le Maire est élu.</p>
      <div class="btns"><button class="sm" data-a="skipmayor">Jouer sans Maire</button></div>`;
  else{
    const crow=H.players.some(p=>p.role==="corbeau");
    b=`<p class="mut" style="margin-top:0">Chaque joueur vivant vote en secret pour éliminer quelqu'un. Personne, même pas toi, ne voit qui a voté pour qui.</p>
      ${crow?`<label class="mut">Joueur désigné par le Corbeau (+2 voix)</label><select id="crow" style="margin:6px 0 10px"><option value="">Personne</option>${alive.map(p=>`<option>${esc(p.name)}</option>`).join("")}</select>`:""}
      ${busy?`<p class="mut" style="margin:0">L'élection du Maire est en cours : termine-la d'abord.</p>`:`<div class="btns"><button class="pri" data-a="vopen">☠️ Lancer le vote d'élimination</button></div>`}
      ${mayorAlive()?`<div class="mut" style="margin-top:8px">🎖️ La voix du Maire compte double.</div>`:""}`;
  }
  return `<h2>Étape 2 · ☠️ Vote d'élimination${H.night&&H.elimDone===H.night&&!act?" ✅":""}</h2><div class="card elim">${b}</div>`;
}
actions.share=()=>{
  const url=joinUrl(H.code);
  if(navigator.share){navigator.share({title:"Loup-Garou",text:"Rejoins la partie "+H.code,url}).catch(()=>{});return}
  if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>{hostNote="Lien copié.";renderHost();hostNote=""}).catch(()=>{});
};
actions.qr=()=>{H.showQR=!H.showQR;renderHost()};
actions.qrzoom=()=>{
  if(!H||!window.QRCode||document.querySelector(".zoom"))return;
  const z=document.createElement("div");z.className="zoom";
  z.innerHTML=`<div id="qrbig"></div><div class="zc">${esc(H.code)}</div><div class="zh">Scanne pour rejoindre · touche l'écran pour fermer</div>`;
  document.body.appendChild(z);
  const size=Math.floor(Math.min(window.innerWidth*0.86,window.innerHeight*0.62,520));
  try{new QRCode(z.querySelector("#qrbig"),{text:joinUrl(H.code),width:size,height:size,correctLevel:QRCode.CorrectLevel.M})}catch(e){}
  const close=()=>{z.remove();document.removeEventListener("keydown",esc_)};
  const esc_=e=>{if(e.key==="Escape")close()};
  z.addEventListener("click",close);document.addEventListener("keydown",esc_);
};
actions.inc=d=>{H.custom=true;H.comp[d.k]=(H.comp[d.k]||0)+1;changed()};
actions.dec=d=>{H.custom=true;H.comp[d.k]=Math.max(0,(H.comp[d.k]||0)-1);changed()};
actions.auto=()=>{H.custom=false;changed()};
actions.kick=d=>{
  const p=H.players.find(x=>x.id===d.id);if(!p||(!p.bot&&!confirm("Retirer "+p.name+" de la partie ?")))return;
  sendTo(p.id,{t:"kicked"});
  delete conns[p.id];
  H.players=H.players.filter(x=>x.id!==p.id);changed();
};
actions.deal=()=>{
  const n=H.players.length,c=H.comp;
  if(n<3){hostErr="Il faut au moins 3 joueurs.";return renderHost()}
  if(total(c)!==n){hostErr="La composition doit avoir exactement "+n+" rôles (actuellement "+total(c)+").";return renderHost()}
  if(!c.loup){hostErr="Il faut au moins un Loup-Garou.";return renderHost()}
  const deck=shuffle(ORDER.flatMap(k=>Array(c[k]||0).fill(k)));
  H.players.forEach((p,i)=>{p.role=deck[i];p.alive=true;p.lover=false;p.revealed=false;p.pending=false;p.shot=false;p.ancienHit=false;p.foxLost=false});
  H.vote=null;H.timer=newTimer(H.timer.dur);H.mayor=null;H.succ=false;H.skipMayor=false;H.elimDone=-1;H.deaths=[];H.result=null;H.lastResult=null;H.hunts=[];
  H.phase="game";H.night=0;H.day=false;H.showQR=false;hostNote="";changed();
};
actions.give=d=>{
  const p=H.players.find(x=>x.id===d.id);if(!p)return;
  p.role=pending[p.id]||"villageois";p.alive=true;p.lover=false;p.revealed=false;p.pending=false;p.foxLost=false;delete pending[p.id];
  changed();
};
actions.love=d=>{
  const p=H.players.find(x=>x.id===d.id);if(!p)return;
  if(!p.lover&&H.players.filter(x=>x.lover).length>=2){hostErr="Il y a déjà deux amoureux. Retire d'abord un cœur.";return renderHost()}
  p.lover=!p.lover;hostNote="";changed();
};
function kill(p,how){
  const byVote=how===true||how==="vote",by=how===true?"vote":how||"";
  const notes=[];
  const one=(x,by)=>{
    x.alive=false;x.pending=true;x.deathBy=by;
    if(x.id===H.mayor&&!H.succ){H.succ=true;notes.push("🎖️ "+x.name+" était Maire : il désigne son successeur.")}
    if(x.role==="chasseur"&&!x.shot)notes.push("🏹 "+x.name+" était Chasseur : il tirera sur un joueur dès que sa mort sera annoncée.");
    if(x.role==="ancien")notes.push(byVote||by==="chasseur"?"🧓 L'Ancien a été tué par le village : les villageois perdent leurs pouvoirs.":"🧓 Si l'Ancien a été tué par le poison de la Sorcière, les villageois perdent leurs pouvoirs.");
  };
  one(p,by);
  if(p.lover){const o=H.players.find(x=>x.lover&&x.id!==p.id&&x.alive);if(o){one(o,"chagrin");notes.splice(0,0,"💘 "+o.name+" meurt de chagrin.")}}
  return notes.join(" ");
}
actions.life=d=>{
  const p=H.players.find(x=>x.id===d.id);if(!p)return;
  hostNote="";
  if(p.alive&&p.role==="ancien"&&!p.ancienHit&&confirm("L'Ancien est-il attaqué par les loups-garous ?\n\nOK : c'est leur 1re attaque, il survit.\nAnnuler : il meurt (poison, 2e attaque…).")){p.ancienHit=true;hostNote="🧓 L'Ancien survit à cette première attaque des loups. Personne n'est prévenu.";changed();return}
  if(p.alive)hostNote=kill(p,"");else{p.alive=true;p.pending=false;p.shot=false;H.deaths=H.deaths.filter(x=>x.pid!==p.id);if(H.succ&&H.mayor===p.id)H.succ=false}
  changed();
};
actions.tset=d=>{H.timer=newTimer(+d.m*60000);changed()};
actions.tstart=()=>{H.day=true;const t=H.timer;if(t.left<=0)t.left=t.dur;t.running=true;t.endsAt=Date.now()+t.left;changed()};
actions.tpause=()=>{const t=H.timer;t.left=timerLeft();t.running=false;changed()};
actions.treset=()=>{H.timer=newTimer(H.timer.dur);changed()};
actions.vmayor=()=>{
  if(H.vote)return;
  if(H.players.filter(canVote).length<2){hostErr="Il faut au moins 2 joueurs qui peuvent voter.";return renderHost()}
  H.vote={kind:"mayor",open:true,votes:{}};H.lastResult=null;hostNote="";changed();
};
actions.mnom=d=>setMayor(d.name);
actions.foxlost=()=>{const f=H.players.find(p=>p.alive&&p.role==="renard");if(!f)return;f.foxLost=!f.foxLost;hostNote=f.foxLost?"🦊 "+f.name+" (Renard) n'a flairé aucun loup : il perd son pouvoir.":"";changed()};
actions.winrule=d=>{H.simpleWin=d.v==="1";changed()};
actions.shoot=d=>{if(P||(H&&H.preview&&(H.hunts||[])[0]===H.preview&&!d.host))pSend({t:"shoot",name:d.name});else doShoot(d.name)};
actions.vopen=()=>{
  if(H.vote||!H.night||H.elimDone===H.night)return;
  const c=$("#crow");
  if(H.players.filter(canVote).length<2){hostErr="Il faut au moins 2 joueurs qui peuvent voter.";return renderHost()}
  H.vote={kind:"elim",open:true,votes:{},crow:c&&c.value?c.value:null};H.lastResult=null;hostNote="";changed();
};
actions.vbots=()=>{
  H.players.filter(p=>p.bot&&canVote(p)&&!H.vote.votes[p.id]).forEach(p=>{
    const opts=voteOptions(p);
    if(opts.length)H.vote.votes[p.id]=opts[Math.floor(Math.random()*opts.length)].name;
  });changed();
};
actions.vclose=()=>{H.vote.open=false;changed()};
actions.vcancel=()=>{H.vote=null;changed()};
actions.vagain=()=>{H.vote={kind:H.vote.kind,open:true,votes:{},crow:H.vote.crow};changed()};
actions.vrevote=()=>{const r=tally(),top=r.length?r[0].n:0;H.vote={kind:H.vote.kind,open:true,votes:{},crow:H.vote.crow,only:r.filter(x=>x.n===top).map(x=>x.name)};changed()};
actions.vnone=()=>{if(H.vote.kind!=="mayor")H.elimDone=H.night;H.lastResult={kind:H.vote.kind,list:tally(),out:null,none:true};H.vote=null;hostNote=H.lastResult.kind==="mayor"?"Pas de Maire élu.":"Égalité : personne n'est éliminé.";changed()};
actions.vdone=()=>{H.vote=null;changed()};
actions.vkill=d=>{
  const p=H.players.find(x=>x.name===d.name&&x.alive);if(!p)return;
  if(p.role==="idiot"&&!p.revealed){p.revealed=true;hostNote="🤪 "+p.name+" était l'Idiot du village : il reste en vie mais ne vote plus.";}
  else{hostNote="☠️ Le village a éliminé "+p.name+". "+kill(p,true);announce()}
  H.lastResult={kind:"elim",list:tally(),out:p.name,idiot:p.role==="idiot"&&p.alive};H.vote=null;H.elimDone=H.night;changed();
};
actions.announce=()=>{announce();hostNote="📢 Les morts ont été annoncés à tous les joueurs.";changed()
};
function pSend(m){
  if(P){pSendRaw(m);return}
  if(H&&H.preview)playerAct(H.preview,m);
}
actions.vote=d=>pSend({t:"vote",target:d.name});
actions.unvote=()=>pSend({t:"vote",target:null});
actions.tiebreak=d=>pSend({t:"tiebreak",name:d.name});
actions.succ=d=>pSend({t:"succ",name:d.name});
setInterval(()=>{
  document.querySelectorAll("[data-since]").forEach(el=>{const t=+el.dataset.since;el.textContent=t?"("+Math.floor((Date.now()-t)/1000)+" s)":""});
  document.querySelectorAll("[data-end]").forEach(el=>{
    const end=+el.dataset.end;if(!end)return;
    const left=end-Date.now();el.textContent=fmt(left);
    el.classList.toggle("bad",left<=10000);
  });
  if(H&&H.timer.running&&timerLeft()<=0){
    H.timer.running=false;H.timer.left=0;hostNote="⏱ Le temps du débat est écoulé : place au vote !";beep();changed();
  }
},250);
function beep(){try{const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.frequency.value=660;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.25,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+1.2);o.start();o.stop(a.currentTime+1.2)}catch(e){}if(navigator.vibrate)try{navigator.vibrate([300,150,300])}catch(e){}}
actions.night=()=>{H.night++;H.day=false;hostNote="";changed();window.scrollTo({top:0,behavior:"smooth"})};
actions.daytoggle=()=>{H.day=!H.day;changed()};
actions.skipmayor=()=>{H.skipMayor=true;changed()};
actions.again=()=>{
  if(!confirm("Relancer une partie avec les mêmes joueurs ?"))return;
  H.players.forEach(p=>{p.role=null;p.alive=true;p.lover=false;p.revealed=false;p.pending=false;p.shot=false;p.ancienHit=false;p.foxLost=false});
  H.vote=null;H.timer=newTimer(H.timer.dur);H.mayor=null;H.succ=false;H.skipMayor=false;H.elimDone=-1;H.deaths=[];H.result=null;H.lastResult=null;H.hunts=[];
  H.phase="lobby";H.night=0;H.showQR=true;hostNote="";changed();
};
actions.end=()=>{
  if(!confirm("Terminer la partie pour tout le monde ?"))return;
  H.players.forEach(p=>sendTo(p.id,{t:"ended"}));
  unstore("lg-host");
  const T=TOPIC(H.code);
  setTimeout(()=>{nets.forEach(c=>{if(c.connected)c.publish(T+"/host","",{qos:1,retain:true})});setTimeout(()=>{killPeer();home()},500)},400);
};
actions.homeh=()=>{killPeer();home()};
actions.bot=()=>{
  let k=1;while(H.players.some(p=>p.name==="Test "+k))k++;
  const p={id:"bot-"+rid(),name:"Test "+k,role:null,alive:true,lover:false,bot:true};
  if(H.phase==="game")pending[p.id]="villageois";
  H.players.push(p);changed();
};
actions.nobots=()=>{H.players=H.players.filter(p=>!p.bot);if(H.preview&&!H.players.some(p=>p.id===H.preview))H.preview=null;changed()};
actions.peek=d=>{H.preview=d.id;renderHost();window.scrollTo({top:0,behavior:"smooth"})};
actions.unpeek=()=>{H.preview=null;renderHost()};
function dot(p){return p.bot?`<span title="Joueur test" style="flex:none">🤖</span>`:`<span class="dot ${online(p.id)?"on":""}"></span>`}

