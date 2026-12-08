/* Loup-Garou — Vue du village pour les joueurs : bouton Village, maisons des morts.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
/* ---------------- VUE DU VILLAGE (joueurs) ---------------- */
const vbtn=document.getElementById("vbtn"),vinfo=document.getElementById("vinfo");
const VHINT="Touche une maison barrée d'une croix rouge pour voir qui y vivait.";
function viewOff(){document.body.classList.remove("canview","vview");vbtn.textContent="🏘️ Village";vbtn.setAttribute("aria-pressed","false")}
vbtn.addEventListener("click",()=>{
  const on=!document.body.classList.contains("vview");
  document.body.classList.toggle("vview",on);
  vbtn.textContent=on?"✕ Retour":"🏘️ Village";vbtn.setAttribute("aria-pressed",String(on));
  if(on){const n=document.querySelectorAll("#vhit .hs").length;vinfo.innerHTML=n?esc(VHINT):"Personne n'est encore mort : aucune maison n'est marquée."}
});
function renderVillage(s){
  const hit=document.getElementById("vhit");if(!hit)return;
  const dead={};(s.deaths||[]).forEach(d=>dead[d.name]=d);
  let g="";
  (s.houses||[]).forEach((name,i)=>{
    const h=VHOUSES[i],d=dead[name];if(!h||!d)return;
    g+=`<g class="hs" data-n="${esc(name)}" transform="translate(${h.x.toFixed(0)} ${h.y.toFixed(0)})"><circle r="26" fill="transparent"/><circle class="mk" r="17" fill="rgba(255,60,40,.28)"/><g filter="url(#chalk)" fill="none" stroke="#ff3b2b" stroke-linecap="round"><path d="M-14 -12 Q-2 0 14 13" stroke-width="4.6"/><path d="M13 -13 Q3 -2 -13 13" stroke-width="4.6"/><path d="M-12 -9 Q0 2 12 15" stroke-width="1.8" opacity=".6"/><path d="M15 -11 Q4 0 -11 15" stroke-width="1.8" opacity=".6"/></g></g>`;
  });
  hit.innerHTML=g;
  if(document.body.classList.contains("vview")&&!g)vinfo.textContent="Personne n'est encore mort : aucune maison n'est marquée.";
}
document.getElementById("vhit")&&document.getElementById("vhit").addEventListener("click",e=>{
  const h=e.target.closest(".hs");if(!h||!P||!P.state)return;
  const d=(P.state.deaths||[]).find(x=>x.name===h.dataset.n);if(!d)return;
  const r=ROLES[d.role],how=d.by==="vote"?"éliminé par le village":d.by==="chagrin"?"mort de chagrin":d.by==="chasseur"?"abattu par le Chasseur":"mort";
  vinfo.innerHTML=`🪦 Maison de <b>${esc(d.name)}</b>${d.me?" (toi)":""}<br>${how} · c'était ${r.e} <b>${r.n}</b>`;
});
function seenIds(){const x=load("lg-seen");return x&&x.code===P.code?x.ids:[]}
function showPopup(s){
  const seen=seenIds();
  const evs=(s.deaths||[]).map(d=>({id:d.id,d}));
  if(s.result)evs.push({id:s.result.id,r:s.result});
  const cur=document.querySelector(".popup");
  if(cur){if(evs.some(e=>e.id===cur.dataset.id))return;cur.remove()}
  const ev=evs.find(e=>!seen.includes(e.id));if(!ev)return;
  let html;
  if(ev.d){const d=ev.d,r=ROLES[d.role];
    html=`<div class="pbox lose"><div class="mut">${d.by==="vote"?"Le village a voté":d.by==="chasseur"?"Tir du Chasseur":"Annonce du meneur"}</div><div class="big">${r.e}</div>
      <h2>${d.me?"Tu es mort":esc(d.name)+(d.by==="vote"?" a été éliminé":d.by==="chagrin"?" est mort de chagrin":d.by==="chasseur"?" a été abattu par le Chasseur":" est mort")}</h2>
      <p style="font-size:18px;margin:0">${d.me?"Tu étais":"C'était"} <b>${r.n}</b></p>
      ${d.me?`<p class="mut">Garde le silence jusqu'à la fin de la partie.</p>`:""}`;
  }else{const r=ev.r,w=WIN[r.w];
    html=`<div class="pbox ${r.win?"win":"lose"}"><div class="mut">Fin de la partie</div><div class="big">${r.win?"🎉":"😞"}</div>
      <h2>${r.win?"Vous avez gagné !":"Vous avez perdu"}</h2><p style="font-size:16px;margin:0">${w.e} ${w.t}</p>`;
  }
  const z=document.createElement("div");z.className="popup";z.dataset.id=ev.id;
  z.innerHTML=html+`<button class="pri full" style="margin-top:18px">OK</button></div>`;
  document.body.appendChild(z);
  if(navigator.vibrate)try{navigator.vibrate(ev.r?[200,100,200,100,400]:[250])}catch(e){}
  z.querySelector("button").addEventListener("click",()=>{
    const ids=seenIds();ids.push(ev.id);store("lg-seen",{code:P.code,ids:ids.slice(-200)});
    z.remove();if(P&&P.state)showPopup(P.state);
  });
}
actions.leave=()=>{
  if(P&&!P.over&&!confirm("Quitter la partie ?"))return;
  const s=load("lg-player");if(s){delete s.code;store("lg-player",s)}
  killPeer();history.replaceState(null,"",baseUrl());home();
};

