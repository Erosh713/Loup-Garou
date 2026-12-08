/* Loup-Garou — Décor animé : ciel, lune, nuages, village vu de haut, intro et ambiance nuit/jour.
   Fichier chargé dans l'ordre par index.html : base → décor → meneur → joueur → village → démarrage. */
/* ---------------- DÉCOR ANIMÉ ---------------- */
const scene=document.getElementById("scene");
const REDUCE=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
const scn={mode:null,lobby:false,introDone:false,cine:null,queued:null};
let VHOUSES=[];
(function buildScene(){
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
  const R=(a,b)=>a+rnd()*(b-a);
  // Étoiles
  let st="";for(let i=0;i<70;i++)st+=`<i style="left:${R(0,100).toFixed(1)}%;top:${R(0,62).toFixed(1)}%;opacity:${R(.2,.9).toFixed(2)};animation-delay:-${R(0,4).toFixed(1)}s;${rnd()<.15?"width:3px;height:3px;":""}"></i>`;
  scene.querySelector(".stars").innerHTML=st;
  // Nuages
  const cloud=(n)=>{let c="";for(let i=0;i<n;i++){const x=R(30,170),y=R(42,62),r=R(16,34);c+=`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}"/>`}
    return `<svg viewBox="0 0 200 100"><g filter="url(#cloudy)" opacity=".9">${c}<rect x="35" y="58" width="130" height="18" rx="9"/></g></svg>`};
  const C=[
    ["-30%","52%","95%",34,""],["48%","40%","90%",41,""],["-20%","68%","80%",29,""],["40%","74%","85%",37,""],["10%","28%","55%",46,""],
    ["-48%","8%","120%",31,"fl"],["38%","14%","120%",36,"fr"],["-15%","30%","130%",28,"fm"],["-55%","60%","120%",33,"fl"],["45%","58%","120%",38,"fr"]
  ];
  scene.querySelector("#clouds").innerHTML=C.map(([x,y,w,d,k])=>`<div class="cl ${k}" style="--x:${x};--y:${y};--w:${w};--d:${d}s">${cloud(6)}</div>`).join("");
  // Village vu de haut
  const W=400,Ht=860,cx=200,cy=440;let g="";
  const tree=(x,y,r,dark)=>`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${dark?"#0c140f":"#13201a"}" stroke="rgba(225,232,210,.22)" stroke-width="1.2"/><circle cx="${(x-r*.3).toFixed(0)}" cy="${(y-r*.3).toFixed(0)}" r="${(r*.4).toFixed(1)}" fill="rgba(160,190,150,.08)"/>`;
  g+=`<rect width="${W}" height="${Ht}" fill="#161b17"/>`;
  // Champs
  const field=(x,y,w,h,a)=>{let l="";for(let i=6;i<w;i+=7)l+=`<line x1="${i}" y1="3" x2="${i}" y2="${h-3}"/>`;return `<g transform="translate(${x} ${y}) rotate(${a})"><rect width="${w}" height="${h}" fill="#1e231b" stroke="rgba(225,225,205,.2)"/><g stroke="rgba(200,195,160,.13)" stroke-width="1.4">${l}</g></g>`};
  g+=field(40,120,90,70,-8)+field(270,140,95,80,6)+field(30,640,100,75,5)+field(268,650,92,70,-7);
  // Chemins
  const paths=["M200 -20 C 190 160, 230 300, 200 440 S 180 700, 210 880","M-20 470 C 90 450, 140 430, 200 440 S 320 410, 420 380","M200 440 C 250 520, 300 560, 380 640"];
  g+=`<g fill="none" stroke-linecap="round" filter="url(#chalk)">${paths.map(d=>`<path d="${d}" stroke="rgba(228,222,200,.24)" stroke-width="30"/>`).join("")}${paths.map(d=>`<path d="${d}" stroke="#2a2822" stroke-width="25"/>`).join("")}</g>`;
  // Place du village et puits
  g+=`<g filter="url(#chalk)"><circle cx="${cx}" cy="${cy}" r="62" fill="#2a2822" stroke="rgba(228,222,200,.4)" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="13" fill="#0d0e10" stroke="rgba(236,234,226,.7)" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="7" fill="#05070a"/></g>`;
  // Maisons
  const roofs=[["#3e2a24","#33221d"],["#2f3139","#272930"],["#463527","#3a2b20"],["#35262b","#2c2024"]];
  const house=(x,y,a,s)=>{const [ra,rb]=roofs[Math.floor(rnd()*roofs.length)],w=36*s,h=26*s;
    return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${a.toFixed(0)})"><rect x="${-w/2+5}" y="${-h/2+5}" width="${w}" height="${h}" fill="rgba(0,0,0,.45)"/><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h/2}" fill="${ra}"/><rect x="${-w/2}" y="0" width="${w}" height="${h/2}" fill="${rb}"/><g filter="url(#chalk)" fill="none" stroke="rgba(236,234,226,.6)" stroke-width="1.5"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><line x1="${-w/2}" y1="0" x2="${w/2}" y2="0"/></g><rect x="${w/2-12*s}" y="${-h/2+3}" width="${6*s}" height="${6*s}" fill="#141414" stroke="rgba(236,234,226,.4)"/></g>`};
  const spots=[];
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2+R(-.12,.12),d=R(98,128);spots.push([cx+Math.cos(a)*d,cy+Math.sin(a)*d*1.15,a*180/Math.PI+90,R(.9,1.15)])}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.3,d=R(175,200);spots.push([cx+Math.cos(a)*d*.85,cy+Math.sin(a)*d*1.25,a*180/Math.PI+90,R(.8,1)])}
  spots.forEach(([x,y,a,s])=>{g+=house(x,y,a,s)});
  // Arbres dans le village
  for(let i=0;i<26;i++){const a=R(0,Math.PI*2),d=R(150,250);g+=tree(cx+Math.cos(a)*d*.9,cy+Math.sin(a)*d*1.3,R(6,11))}
  // Forêt sur les bords
  for(let i=0;i<150;i++){let x,y;const side=rnd();
    if(side<.3){x=R(-20,W+20);y=R(-20,95)}else if(side<.6){x=R(-20,W+20);y=R(Ht-110,Ht+20)}else if(side<.8){x=R(-20,42);y=R(0,Ht)}else{x=R(W-42,W+20);y=R(0,Ht)}
    g+=tree(x,y,R(12,26),true)}
  // Lanternes
  let lan="";[[cx-48,cy-30],[cx+46,cy+34],[cx+30,cy-50],[cx-40,cy+48],[cx,cy-150],[cx+8,cy+170]].forEach(([x,y],i)=>{lan+=`<circle cx="${x}" cy="${y}" r="9" fill="rgba(255,180,90,.25)" style="animation:tw ${(1.6+i*.3).toFixed(1)}s ease-in-out infinite alternate"/><circle cx="${x}" cy="${y}" r="2.4" fill="#ffd38a"/>`});
  g+=`<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .06 0"/></filter><rect width="${W}" height="${Ht}" filter="url(#grain)"/>`;
  const defs=`<defs><filter id="chalk" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
  const src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Ht}" width="${W*2}" height="${Ht*2}" preserveAspectRatio="xMidYMid slice">${defs}${g}</svg>`);
  const vb=`viewBox="0 0 ${W} ${Ht}" preserveAspectRatio="xMidYMid slice"`;
  scene.querySelector("#village").innerHTML=`<div class="vz"><div class="vw"><img alt="" src="${src}" decoding="async"><svg ${vb}>${lan}</svg><svg id="vhit" ${vb}></svg></div></div><div class="tint"></div><div class="dayl"></div>`;
  VHOUSES=spots.map(([x,y,a,s])=>({x,y,a,s}));
})();

const themeMeta=document.querySelector('meta[name="theme-color"]');
function finishIntro(){
  if(scn.introDone)return;scn.introDone=true;
  scene.classList.remove("far");document.body.classList.remove("intro");
  if(scn.queued){const q=scn.queued;scn.queued=null;bloodNow(q)}
}
function playIntro(){
  if(REDUCE){scene.classList.add("instant");finishIntro();requestAnimationFrame(()=>scene.classList.remove("instant"));return}
  document.body.classList.add("intro");
  requestAnimationFrame(()=>requestAnimationFrame(()=>scene.classList.remove("far")));
  setTimeout(finishIntro,1700);
}
function endCine(){
  if(!scn.cine)return;scn.cine.forEach(clearTimeout);scn.cine=null;
  scene.classList.add("red","village");document.body.classList.remove("cine");
}
function bloodNow(play){
  themeMeta&&themeMeta.setAttribute("content","#1a0303");
  if(!play){scene.classList.add("instant","red","village");requestAnimationFrame(()=>requestAnimationFrame(()=>scene.classList.remove("instant")));return}
  document.body.classList.add("cine");
  scene.classList.add("red");
  scn.cine=[setTimeout(()=>scene.classList.add("village"),1700),setTimeout(endCine,4600)];
  if(navigator.vibrate)try{navigator.vibrate([60,80,120])}catch(e){}
}
function setDay(on){
  on=!!on&&scn.mode==="blood";
  if(scene.classList.contains("day")===on)return;
  scene.classList.toggle("day",on);
  themeMeta&&themeMeta.setAttribute("content",on?"#2a2410":scn.mode==="blood"?"#1a0303":"#04050b");
}
function setScene(mode,key,lobby){
  if(mode!=="blood"){
    if(scn.mode==="blood"){endCine();scene.classList.remove("village","red","day");themeMeta&&themeMeta.setAttribute("content","#04050b")}
    scn.mode="sky";scn.lobby=!!lobby;return;
  }
  if(scn.mode==="blood")return;
  const play=!REDUCE&&(scn.lobby||load("lg-anim")!==key);
  scn.mode="blood";scn.lobby=false;store("lg-anim",key);
  if(!scn.introDone)scn.queued=play;else bloodNow(play);
}
document.addEventListener("pointerdown",()=>{if(!scn.introDone)finishIntro();else if(scn.cine)endCine()},true);
playIntro();

