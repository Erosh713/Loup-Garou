/* Loup-Garou — Écran du joueur : connexion, carte du rôle, vote, notifications.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
/* ---------------- JOUEUR ---------------- */
let P=null;
function joinScreen(code,auto){
  H=null;setScene("sky");
  const saved=load("lg-player")||{};
  if(auto&&saved.code===code&&saved.name)return startPlayer(code,saved.name);
  history.replaceState(null,"",baseUrl()+"?p="+code);
  app.innerHTML=`<h1>🐺 Rejoindre</h1><p class="mut">Partie <b>${esc(code)}</b></p>
  <div class="card"><input id="name" placeholder="Ton prénom" maxlength="20" autocomplete="off" value="${esc(saved.name||"")}">
  <div style="height:10px"></div><button class="pri full" data-a="go" data-code="${esc(code)}">Entrer dans la partie</button><div class="err" id="err"></div></div>
  <p><button class="sm" data-a="leave">← Accueil</button></p>`;
  const i=$("#name");i.focus();i.addEventListener("keydown",e=>{if(e.key==="Enter")actions.go({code})});
}
actions.go=d=>{
  const name=($("#name").value||"").trim();
  if(!name){$("#err").textContent="Entre ton prénom pour que le meneur te reconnaisse.";return}
  startPlayer(d.code,name);
};
async function startPlayer(code,name){
  killPeer();
  const saved=load("lg-player")||{};
  const id=saved.id||rid();
  store("lg-player",{id,name,code});
  history.replaceState(null,"",baseUrl()+"?p="+code);
  const me={code,name,id,state:null,status:"Étape 1/2 : connexion au serveur…",over:"",t0:Date.now(),pid:rid(),key:null,hostPub:"",lastQ:0,sess:""};
  P=me;renderPlayer();
  me.keys=await genKeys();me.pub=await exportPub(me.keys);
  if(P!==me)return;
  const T=TOPIC(code);let chosen=null;
  const onState=()=>{if(P!==me||me.over)return;if(!nets.some(c=>c.connected)&&me.state&&!me.status){me.status="Connexion perdue, reconnexion…";me.t0=Date.now();renderPlayer()}};
  nets=BROKERS.map(u=>mq(u,c=>{
    if(P!==me)return;
    if(!chosen){chosen=c;nets.filter(x=>x!==c).forEach(x=>{try{x.end(true)}catch(e){}});nets=[c]}
    if(c!==chosen)return;
    c.subscribe([T+"/host",T+"/out/"+me.pid],{qos:1});
    if(!me.state){me.status="Étape 2/2 : recherche de la partie…";renderPlayer()}
    clearTimeout(me.lostT);
    me.lostT=setTimeout(()=>{if(P===me&&!me.state&&!me.over){me.status="Partie introuvable pour l'instant. Vérifie le code et que le meneur a l'app ouverte. J'attends…";renderPlayer()}},8000);
    if(me.key)pHello();
  },(t,txt)=>onPlayerRaw(me,t,txt),onState));
  clearInterval(pingT);pingT=setInterval(()=>{if(P===me&&me.key)pSendRaw({t:"ping"})},10000);
}
async function onPlayerRaw(me,t,txt){
  if(P!==me||me.over)return;
  const T=TOPIC(me.code);
  if(t===T+"/host"){
    if(!txt)return;
    let h;try{h=JSON.parse(txt)}catch(e){return}
    if(!h||typeof h.pub!=="string")return;
    if(h.pub!==me.hostPub){me.hostPub=h.pub;me.key=derive(me.keys.privateKey,h.pub)}
    pHello();return;
  }
  if(!me.key)return;
  let m;try{m=await unseal(await me.key,JSON.parse(txt))}catch(e){return}
  if(P!==me||!m)return;
  if(m.s!==me.sess){me.sess=m.s;me.lastQ=0}
  if(m.q<=me.lastQ)return;me.lastQ=m.q;
  if(m.t==="state"){clearTimeout(me.lostT);m._recv=Date.now();me.state=m;me.name=m.name;me.status="";me.t0=0;renderPlayer()}
  else if(m.t==="kicked"){me.over="Le meneur t'a retiré de la partie.";killPeer();renderPlayer()}
  else if(m.t==="ended"){me.over="La partie est terminée. Merci d'avoir joué !";killPeer();renderPlayer()}
}
function pHello(){pSendRaw({t:"hello",name:P.name})}
async function pSendRaw(m){
  const me=P;if(!me||!me.key)return;
  const c=nets.find(x=>x.connected);if(!c)return;
  try{const box=await seal(await me.key,{...m,id:me.id});box.pid=me.pid;box.pub=me.pub;c.publish(TOPIC(me.code)+"/in",JSON.stringify(box),{qos:1})}catch(e){}
}
function playerBody(s){
  if(!s.role)return `<div class="card"><p style="margin-top:0">Tu es dans la partie 👋</p><p class="mut" style="margin-bottom:0">${s.phase==="lobby"?"Attends que le meneur distribue les rôles.":"La partie a déjà commencé : le meneur va te donner un rôle."} ${s.count} joueur${s.count>1?"s":""} dans la partie.</p></div>`;
  const r=ROLES[s.role],t=s.timer,v=s.vote;
  let day="";
  if(t&&(t.running||t.remaining<t.dur)){
    const end=t.running?(s._recv||Date.now())+t.remaining:"";
    day+=`<div class="card" style="text-align:center"><div class="mut">⏱ Débat du jour${t.running?"":t.remaining>0?" (en pause)":""}</div>
      <div class="code ${!t.running&&t.remaining<=0?"bad":""}" data-end="${end}">${t.remaining>0?fmt(t.remaining):"Temps écoulé"}</div></div>`;
  }
  if(v&&v.open){
    if(v.canVote)day+=`<div class="card"><p style="margin-top:0"><b>${v.kind==="mayor"?"🎖️ Élection du Maire":"☠️ Vote d'élimination"}</b><br><span class="mut">Ton vote est anonyme. Tu peux changer d'avis ou annuler ton vote jusqu'à ce que le meneur clôture.</span></p>
      <ul class="list">${v.options.map(n=>`<li><button class="full ${v.mine===n?"pri":""}" data-a="vote" data-name="${esc(n)}">${v.mine===n?"✓ ":""}${esc(n)}${n===s.name?" (toi)":""}${n===s.mayor&&v.kind!=="mayor"?" 🎖️":""}</button></li>`).join("")}</ul>
      ${v.mine?`<button class="full danger" style="margin-top:10px" data-a="unvote">✕ Annuler mon vote pour ${esc(v.mine)}</button>`:""}
      <p class="mut" style="margin-bottom:0">${v.mine?"Vote enregistré.":"Tu n'as pas encore voté."} ${v.count} / ${v.total} ont voté.</p></div>`;
    else day+=`<div class="card"><b>${v.kind==="mayor"?"🎖️ Élection du Maire":"☠️ Vote d'élimination"}</b><p class="mut" style="margin-bottom:0">${s.alive?"Ton rôle a été révélé : tu ne votes plus.":"Les morts ne votent pas."} ${v.count} / ${v.total} ont voté.</p></div>`;
  } else if(v&&v.closed){
    day+=`<div class="card"><b>${v.kind==="mayor"?"🎖️ Élection terminée":"☠️ Vote d'élimination terminé"}</b><p class="mut" style="margin-bottom:0">Le meneur dépouille les votes et va confirmer le résultat…</p></div>`;
  } else if(s.last){const L=s.last;
    day+=`<div class="card"><b>${L.kind==="mayor"?"🎖️ Résultat de l'élection du Maire":"☠️ Résultat du vote d'élimination"}</b><p class="mut" style="margin:4px 0 0">${L.none?(L.kind==="mayor"?"Égalité : pas de Maire élu.":"Égalité : personne n'est éliminé."):`Confirmé par le meneur : ${esc(L.out)} `+(L.kind==="mayor"?"est élu Maire":L.idiot?"est désigné, mais c'était l'Idiot du village : il reste en vie":"est éliminé")+"."}</p>${L.list.length?`<ul class="list">${L.list.map(x=>`<li><span class="grow">${esc(x.name)}${x.crow?" 🐦":""}</span><b>${x.n} voix</b></li>`).join("")}</ul>`:`<p class="mut">Personne n'a voté.</p>`}</div>`;
  }
  if(s.tie)day+=`<div class="card" style="border-color:var(--acc)"><b>🎖️ Égalité : c'est toi qui tranches</b><p class="mut">En tant que Maire, choisis qui est éliminé.</p>
    <div class="btns">${s.tie.map(n=>`<button class="${v&&v.tieChoice===n?"pri":""}" data-a="tiebreak" data-name="${esc(n)}">${v&&v.tieChoice===n?"✓ ":""}${esc(n)}</button>`).join("")}</div></div>`;
  if(s.hunting&&!s.hunt)day=`<div class="note">🏹 Le Chasseur choisit sur qui il tire…</div>`+day;
  if(s.hunt)day=`<div class="card" style="border-color:var(--acc)"><b>🏹 Tu es le Chasseur : tire !</b><p class="mut">Avant de mourir, choisis le joueur que tu emportes avec toi. Ce choix est définitif.</p>
    <div class="btns">${s.hunt.map(n=>`<button data-a="shoot" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div></div>`+day;
  if(s.succ)day=`<div class="card" style="border-color:var(--acc)"><b>🎖️ Désigne ton successeur</b><p class="mut">Tu étais Maire : choisis qui reprend ton titre.</p>
    <div class="btns">${s.succ.map(n=>`<button data-a="succ" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div></div>`+day;
  if(s.mayor&&!s.isMayor)day=`<p class="mut" style="margin:0 0 4px">🎖️ Maire : <b>${esc(s.mayor)}</b></p>`+day;
  if(s.deaths&&s.deaths.length)day+=`<details class="card"><summary><b>🪦 Morts (${s.deaths.length})</b></summary><ul class="list" style="margin-top:8px">${s.deaths.map(d=>`<li><span class="grow">${esc(d.name)}${d.me?" (toi)":""}</span><span>${ROLES[d.role].e} ${ROLES[d.role].n}</span></li>`).join("")}</ul></details>`;
  if(s.result){const w=WIN[s.result.w];day=`<div class="note ${s.result.win?"win":""}" style="text-align:center;font-size:17px">${s.result.win?"🎉 <b>Vous avez gagné !</b>":"😞 <b>Vous avez perdu</b>"}<br><span style="font-size:14px">${w.e} ${w.t}</span></div>`+day}
  const rolesInfo=s.roles&&s.roles.length?`<details class="card"><summary><b>📖 Rôles de cette partie</b></summary><ul class="list" style="margin-top:8px">${[...s.roles.map(k=>ROLES[k]),MAIRE].map(x=>`<li style="display:block"><b>${x.e} ${x.n}</b><br><span class="mut">${x.d}</span></li>`).join("")}</ul></details>`:"";
  return `${s.alive?"":`<div class="note">☠️ Tu es mort. Garde le silence jusqu'à la fin de la partie !</div>`}
    ${s.revealed?`<div class="note">🤪 Ton rôle d'Idiot du village a été révélé : tu restes en vie mais tu ne votes plus.</div>`:""}
    ${s.foxLost?`<div class="note">🦊 Tu n'as flairé aucun loup : tu as perdu ton pouvoir de Renard.</div>`:""}
    ${s.isMayor?`<div class="note">🎖️ Tu es le Maire : ta voix compte double et tu tranches les égalités.</div>`:""}
    ${day}
    <div class="card reveal" id="rv">
      <div class="h"><div class="big">🂠</div><p style="font-size:18px;margin:10px 0 4px">Maintiens appuyé pour voir ton rôle</p><p class="mut" style="margin:0">Cache bien ton écran.</p></div>
      <div class="s"><div class="big">${r.e}</div><div class="rname">${r.n}</div><p class="mut" style="margin:0 8px">${r.d}</p>
        ${s.mates&&s.mates.length?`<p style="margin:12px 0 0">Les autres loups : <b>${s.mates.map(esc).join(", ")}</b></p>`:""}
        ${s.lover&&s.lover.length?`<p style="margin:12px 0 0">💘 Tu es amoureux de <b>${s.lover.map(esc).join(", ")}</b>. Si l'un de vous meurt, l'autre aussi.</p>`:""}
      </div>
    </div>${rolesInfo}`;
}
function attachReveal(){
  const rv=$("#rv");
  if(rv){
    const on=e=>{e.preventDefault();rv.classList.add("show")},off=()=>rv.classList.remove("show");
    rv.addEventListener("pointerdown",on);
    ["pointerup","pointercancel","pointerleave"].forEach(t=>rv.addEventListener(t,off));
    rv.addEventListener("contextmenu",e=>e.preventDefault());
  }
}
function renderPlayer(){
  if(!P)return;
  const s=P.state;let body="";
  setScene(s&&s.role&&!P.over?"blood":"sky",P.code,!!(s&&!s.role&&!P.over));
  setDay(s&&s.role&&!P.over&&s.day);
  if(P.over)body=`<div class="card">${esc(P.over)}</div>`;
  else if(!s)body=`<div class="card mut">${esc(P.status||"Connexion…")} <span data-since="${P.t0||""}"></span></div>`;
  else body=playerBody(s);
  app.innerHTML=`<h1>🐺 ${esc(P.name)}</h1><p class="mut">Partie ${esc(P.code)}</p>
  ${P.status&&s&&!P.over?`<div class="status">${esc(P.status)}</div>`:""}
  ${body}
  <p style="margin-top:24px"><button class="sm" data-a="leave">${P.over?"← Accueil":"Quitter la partie"}</button></p>`;
  attachReveal();
  const can=!!(s&&s.role&&!P.over);
  document.body.classList.toggle("canview",can);
  if(can)renderVillage(s);else viewOff();
  if(s&&!P.over)showPopup(s);
}
