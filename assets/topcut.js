/* ===== "Che mazzo porto?": before a tournament, the chance of making the top cut with each deck you are thinking about.
   For every deck: how it does against each archetype of the field (online results of Limitless, data/lab.json, the same
   numbers as the Laboratorio) mixed with YOUR rounds with that deck (they count three times as much: they are you), each
   opponent met as often as it is played. Round by round that gives the chances of every final score, and the share of
   players who make the cut with each score comes from the same simulated Swiss tournaments of the live tournament plan
   (App.cutOdds). Regional: the day 2 is a number of points, not a top N. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const K = 12;          // virtual games at 50%: a few games do not make a 90% matchup
const MINE = 3;        // one of your rounds counts as three online games
const MAXD = 5;        // decks compared at once
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';
const key = s => App.archKey(App.archCanon(s||''));
const spr = n => `<span class="sprs">${DL.archSprites ? DL.archSprites(n) : ''}</span>`;
const PRESETS = {
  cup:  {label:'League Cup', n:32,  r:5, top:8},
  big:  {label:'Torneo grande', n:64, r:6, top:8},
  reg:  {label:'Regional', n:900, r:9, day2:19},
  free: {label:'Altro'},
};
const TOPS = [4,8,16,32,64];
let LAB = null, st = null;

async function data(){ if(LAB) return LAB; const r=await fetch('data/lab.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('lab'); LAB=await r.json(); return LAB; }
const idxOf = name => { const k=key(name); return LAB.decks.findIndex(d=>key(d.name)===k || d.id===k); };

// your rounds, by your archetype and the opponent's (closed tournaments only; BYE and ID are not a matchup)
function myRounds(){
  const out=new Map();
  (App.data.tournaments||[]).filter(t=>!t.ongoing && t.deckName).forEach(t=>{ const me=idxOf(t.deckName); if(me<0) return;
    (t.rounds||[]).forEach(x=>{ if(x.bye || x.id || !x.opp) return; const r=App.T.roundRes(x); if(!r) return; const o=idxOf(x.opp); if(o<0) return;
      const k=me+','+o, a=out.get(k)||{W:0,L:0,T:0}; a[r]++; out.set(k,a); }); });
  return out;
}
// win / tie / loss of deck i against deck j: online games + yours + a few virtual ones at 50%
function wtl(i, j, mine){
  if(i===j) return {w:.49, t:.02, l:.49, mirror:true};
  const r=LAB.mu[i+','+j]||[0,0,0], m=mine.get(i+','+j)||{W:0,L:0,T:0}, n=r[0]+r[1]+r[2]+MINE*(m.W+m.L+m.T)+K;
  const w=(r[0]+MINE*m.W+K*.49)/n, t=(r[2]+MINE*m.T+K*.02)/n; return {w, t, l:1-w-t, mine:m.W+m.L+m.T};
}
// the whole estimate for one deck
function estimate(i, cfg, mine){
  const field=LAB.decks.map((o,j)=>({o, j, s:o.share||0})).filter(x=>x.s>0), sum=field.reduce((a,x)=>a+x.s,0), rest=Math.max(0,1-sum);
  let w=0, t=0, own=0; const mus=[];
  field.forEach(x=>{ const m=wtl(i, x.j, mine); w+=x.s*m.w; t+=x.s*m.t; own+=m.mine||0; mus.push({o:x.o, s:x.s, ...m}); });
  w+=rest*.49; t+=rest*.02; const l=1-w-t;                     // the rest of the field: decks played too little to say
  // the chances of every final score after the Swiss rounds
  let dist=[1]; for(let r=0;r<cfg.r;r++){ const nx=new Array(dist.length+3).fill(0); dist.forEach((p,k)=>{ nx[k+3]+=p*w; nx[k+1]+=p*t; nx[k]+=p*l; }); dist=nx; }
  let cut=0;
  if(cfg.day2) dist.forEach((p,k)=>{ if(k>=cfg.day2) cut+=p; });
  else { const odds=App.cutOdds(cfg.n, cfg.r, cfg.top, 'bo3'); dist.forEach((p,k)=>{ cut+=p*(odds[Math.min(k,odds.length-1)]||0); }); }
  const risk=mus.filter(x=>!x.mirror && x.s>=.03).sort((a,b)=>(b.s*(.5-b.w))-(a.s*(.5-a.w)))[0];
  return {i, d:LAB.decks[i], cut, w, t, l, field:w+t/2, own, risk};
}

// the decks proposed at the start: the ones you play most in tournaments, then the most played of the meta
function startDecks(mine){
  const n=new Map(); (App.data.tournaments||[]).forEach(t=>{ const i=t.deckName?idxOf(t.deckName):-1; if(i>=0) n.set(i,(n.get(i)||0)+1); });
  const out=[...n.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,2);
  LAB.decks.forEach((d,i)=>{ if(out.length<4 && !out.includes(i)) out.push(i); });
  return out;
}

function cfgNow(){
  const P=PRESETS[st.preset]; if(st.preset!=='free') return {...P};
  const n=Math.max(4, +$('#tcN').value||0), r=Math.max(1, Math.min(15, +$('#tcR').value||0)), top=+$('#tcT').value||8;
  return {n, r, top};
}
function draw(){
  const box=$('#tcOut'); if(!box) return;
  const cfg=cfgNow(), mine=myRounds();
  if(!cfg.day2 && cfg.n<=cfg.top){ box.innerHTML='<p class="src">Siete pochi: entrano tutti nel top cut.</p>'; return; }
  const res=st.decks.map(i=>estimate(i, cfg, mine)).sort((a,b)=>b.cut-a.cut);
  const goal=cfg.day2 ? `al giorno 2 (${cfg.day2} punti)` : `al top ${cfg.top}`;
  box.innerHTML = `<p class="tc-goal">Probabilità di arrivare ${goal} con ${cfg.r} round${cfg.day2?'':` e ${cfg.n} giocatori`}</p>
    <div class="tc-list">${res.map((x,k)=>`<div class="tc-r${k===0&&res.length>1&&x.cut-res[1].cut>=.02?' best':''}">${spr(x.d.name)}
      <div class="tc-n"><b>${esc(x.d.name)}</b><small class="src">vince il ${pct(x.field)} dei round contro il meta${x.own?` · con i tuoi ${x.own} round`:''}</small>
        ${x.risk && x.risk.w<.47 ? `<small class="src tc-risk">Occhio a ${esc(x.risk.o.name)}: lo incontri nel ${pct(x.risk.s)} dei round e vinci il ${pct(x.risk.w+x.risk.t/2)}</small>`:''}</div>
      <div class="tc-p"><b class="num">${pct(x.cut)}</b><i style="--p:${Math.round(x.cut*100)}%"></i></div>
      <button type="button" class="xclose tc-del" data-del="${x.i}" aria-label="Togli ${esc(x.d.name)}">✕</button></div>`).join('')}</div>
    ${st.decks.length<MAXD?`<label class="tc-add"><span class="src">Aggiungi un mazzo</span><select id="tcAdd"><option value="">Scegli un archetipo…</option>${LAB.decks.map((d,i)=>st.decks.includes(i)?'':`<option value="${i}">${esc(d.name)} · ${pct(d.share,1)}</option>`).join('')}</select></label>`:''}
    <p class="src tc-foot">Stima: per ogni mazzo i risultati dei tornei online di Limitless (${esc((LAB.window||{}).from||'')} – ${esc((LAB.window||{}).to||'')}) contro ogni archetipo, pesati su quanto è giocato${mine.size?', più i tuoi round dei tornei registrati (contano di più: sono i tuoi)':''}. Il tuo modo di giocare e gli avversari più forti ai tavoli alti non si vedono: è un confronto tra mazzi, non una previsione esatta.</p>`;
  box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ if(st.decks.length<=1) return; st.decks=st.decks.filter(i=>i!==+b.dataset.del); draw(); });
  const add=$('#tcAdd'); if(add) add.onchange=()=>{ if(add.value!==''){ st.decks.push(+add.value); draw(); } };
}
function drawCfg(){
  const f=$('#tcFree'); if(f) f.hidden = st.preset!=='free';
  document.querySelectorAll('#tcPre [data-p]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.p===st.preset));
  draw();
}
async function open(){
  const d=$('#dlg2'), body=$('#dlg2Body');
  body.innerHTML = `<div class="dlg-h"><div><h2>Che mazzo porto?</h2><p class="hint" style="margin:2px 0 0">La probabilità di top cut di ogni mazzo, contro il meta di adesso.</p></div>
      <button class="xclose" type="button" id="tcClose" aria-label="Chiudi">✕</button></div>
    <div class="tc-body"><p class="src">Carico i dati del meta…</p></div>`;
  d.classList.add('sheet'); if(!d.open) d.showModal(); d.addEventListener('close',()=>d.classList.remove('sheet'),{once:true});
  $('#tcClose').onclick=()=>d.close();
  try{ await data(); }catch(_){ body.querySelector('.tc-body').innerHTML='<p class="src">Non riesco a caricare i dati del meta. Controlla la connessione e riprova.</p>'; return; }
  if(!st) st={preset:'cup', decks:startDecks()};
  st.decks=st.decks.filter(i=>i<LAB.decks.length);
  body.querySelector('.tc-body').innerHTML = `
    <div class="seg tc-pre" id="tcPre">${Object.entries(PRESETS).map(([k,p])=>`<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
    <p class="src tc-pdesc" id="tcDesc"></p>
    <div class="lp-ed tc-free" id="tcFree" hidden>
      <label>Giocatori<input id="tcN" type="number" min="4" inputmode="numeric" value="48"></label>
      <label>Round svizzeri<input id="tcR" type="number" min="1" max="15" inputmode="numeric" value="6"></label>
      <label>Top cut<select id="tcT">${TOPS.map(x=>`<option value="${x}" ${x===8?'selected':''}>Top ${x}</option>`).join('')}</select></label></div>
    <div id="tcOut"></div>`;
  const desc=()=>{ const p=PRESETS[st.preset]; $('#tcDesc').textContent = st.preset==='free' ? 'Scrivi i numeri annunciati dall’organizzatore.' : p.day2 ? `Circa ${p.n} giocatori, ${p.r} round, giorno 2 con ${p.day2} punti.` : `Circa ${p.n} giocatori, ${p.r} round, top ${p.top}.`; };
  body.querySelectorAll('#tcPre [data-p]').forEach(b=>b.onclick=()=>{ st.preset=b.dataset.p; desc(); drawCfg(); });
  ['#tcN','#tcR','#tcT'].forEach(s=>$(s).addEventListener('input',draw));
  desc(); drawCfg();
}

// the card on the page of your tournaments
function card(){
  const box=$('#tPick'); if(!box) return;
  box.innerHTML = `<button type="button" class="tc-card" id="tcOpen"><svg class="i"><use href="#i-chart"/></svg>
    <span><b>Che mazzo porto?</b><small>Prima del torneo: la probabilità di top cut di ogni mazzo contro il meta di adesso.</small></span><em>Calcola</em></button>`;
  $('#tcOpen').onclick=open;
}
card();
App.topCut = open;
})();
