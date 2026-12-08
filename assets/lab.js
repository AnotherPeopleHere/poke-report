/* ===== Laboratorio del Prof. (deck builder): how the deck you are building does against the decks people play.
   Data: data/lab.json, made every night from the online tournaments of Limitless (scripts/analyze.py):
   each archetype's share of the field and the win-loss-tie of every pairing. Loaded only when the lab is opened.
   Phase 1: "Punti deboli". "Tech" and "Idee" come next. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const K = 12;                                     // virtual games at 50%: a few lucky games do not make a 90% matchup
let IDEAS = null, isub = 'weak', synMon = '';
let LAB = null, TECH = null, asId = '', sortBy = 'risk', tab = 'weak', targets = null;
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';

async function techData(){ if(TECH) return TECH; const r=await fetch('data/tech.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('tech'); TECH=await r.json(); return TECH; }
async function data(){ if(LAB) return LAB; const r=await fetch('data/lab.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('lab'); LAB=await r.json(); return LAB; }
const key = s => App.archKey(App.archCanon(s||''));
// the archetype of the deck in the editor (the same recognition used everywhere on the site)
/* what is analysed: an archetype of the meta (SRC 'arch': its typical list stands in for "your deck") or the deck open in
   the deck builder (SRC 'deck'). Everyone can use the first one, without an account. */
let SRC='arch';
const deckOn = () => SRC==='deck' && DL.getDeck().cards.length>0;
const cardsOf = () => deckOn() ? DL.getDeck().cards.map(k=>DL.BY_KEY.get(k)).filter(Boolean) : [];
function guess(L){ const d=DL.getDeck(); const n=DL.archOf ? DL.archOf(d.cards, d.name) : ''; if(!n) return '';
  const k=key(n), x=L.decks.find(x=>key(x.name)===k || x.id===k); return x ? x.id : ''; }
function rows(L, id){
  const i=L.decks.findIndex(d=>d.id===id); if(i<0) return null;
  const out=L.decks.map((o,j)=>{ const r=L.mu[i+','+j]||[0,0,0], g=r[0]+r[1]+r[2], raw=g?(r[0]+.5*r[2])/g:null, adj=(r[0]+.5*r[2]+K*.5)/(g+K);
    return {o, j, r, g, raw, adj, mirror:i===j, risk:o.share*(.5-adj)}; });
  // against the meta: each opponent weighted by how often you meet it (mirror counts as 50%)
  let sw=0, s=0, games=0; out.forEach(x=>{ const w=x.o.share; sw+=w; s+=w*(x.mirror?.5:x.adj); if(!x.mirror) games+=x.g; });
  return {me:L.decks[i], list:out, field: sw? s/sw : .5, games};
}
const tag = x => x.mirror ? ['mir','Mirror'] : x.g<20 ? ['few','Pochi dati'] : x.adj<.47 ? ['bad','Debole'] : x.adj>.53 ? ['good','Favorevole'] : ['even','Pari'];
const spr = n => `<span class="sprs">${DL.archSprites ? DL.archSprites(n) : ''}</span>`;

/* ---------- the group's own results, next to the online ones: the rounds of the tournaments your friends share (same group
   code, the database decides what is visible), yours included. Live tournaments still in progress, byes and IDs are left out. */
let GR = null, grBusy = false;
function groupRounds(){
  const p = App.Store && App.Store.profile;
  if(GR || grBusy || !App.Store.user || !p || !p.group_code) return GR;
  grBusy = true;
  App.Store.group().then(g => { const out = [];
    ((g && g.tournaments) || []).filter(t => !t.ongoing).forEach(t => (t.rounds || []).forEach(x => {
      if(x.bye || x.id || !x.opp || !t.deckName) return; const r = App.T.roundRes(x); if(!r) return;
      out.push({me:key(t.deckName), opp:key(x.opp), r}); }));
    GR = out; grBusy = false; if(App.page === 'lab' && tab === 'weak' && SRC !== 'card') drawWeak(); })
  .catch(() => { GR = []; grBusy = false; });
  return null;
}
App.on(w => { if(w === 'group' || w === 'data') GR = null; });   // a round saved or a new group: read again next time
function groupRec(me, opp){
  if(!GR) return null; const m = key(me), o = opp ? key(opp) : null, a = {W:0, L:0, T:0, n:0};
  GR.forEach(x => { if(x.me === m && (!o || x.opp === o)){ a[x.r]++; a.n++; } });
  return a.n ? a : null;
}
const gRate = a => (a.W + .5*a.T) / a.n;
const gCls = a => a.n < 3 ? '' : gRate(a) >= .55 ? 'good' : gRate(a) < .45 ? 'bad' : '';
const gTxt = (a, simple) => !a ? '' : ` · <span class="lr-grp ${gCls(a)}" title="Risultati del tuo gruppo con questo matchup">nel gruppo ${a.W}-${a.L}${a.T?'-'+a.T:''}${!simple && a.n>=3 ? ` (${pct(gRate(a))})` : ''}</span>`;

function draw(){ if(SRC==='card') return drawCard(); if(tab==='tech') return drawTech(); if(tab==='ideas') return drawIdeas(); drawWeak(); }
// "in parole semplici": the conclusion first (shown with the Semplice language; Esperto goes straight to the numbers)
const names = L => L.map(x=>`<b>${esc(x)}</b>`).join(L.length>2?', ':' e ').replace(/, ([^,]*)$/,' e $1');
function plainWeak(R, weak){
  const good=R.list.filter(x=>!x.mirror && x.g>=20 && x.adj>.55).sort((a,b)=>b.o.share*b.adj-a.o.share*a.adj).slice(0,2);
  const n=Math.round(R.field*100);
  return `<div class="lab-plain"><span class="lp-k">In parole semplici</span><p>Contro i mazzi che incontrerai più spesso, ${esc(R.me.name)} vince circa <b>${n} partite su 100</b>${n>=52?': è una buona scelta per il meta di adesso':n<48?': in questo momento fatica':': è nella media'}.
    ${weak.length?`Le partite più difficili sono contro ${names(weak.map(x=>x.o.name))}.`:'Non ha avversari davvero difficili.'}${good.length?` Va forte contro ${names(good.map(x=>x.o.name))}.`:''}
    ${weak.length?' Nella scheda <b>Tech</b> trovi le carte che aiutano contro i mazzi difficili.':''}</p></div>`;
}
const S = () => App.lang()==='simple';
// "Valuta come": the same archetype picker as the Meta page (sprites, share, search)
function labPick(){ const cur=LAB.decks.find(d=>d.id===asId);
  return `<div class="lab-as"><span>Valuta come</span><div class="adrop lab-drop"><button type="button" class="adrop-btn" aria-haspopup="listbox" aria-expanded="false">${cur?spr(cur.name):''}<span class="nm">${cur?esc(cur.name):'Scegli l’archetipo'}</span>${cur?`<span class="sh">${pct(cur.share,1)}</span>`:''}</button>
    <div class="adrop-menu" hidden><input type="search" class="adrop-q" placeholder="Cerca un archetipo…" aria-label="Cerca un archetipo">
      <ul role="listbox">${LAB.decks.map(d=>`<li role="option" tabindex="-1" data-as="${esc(d.id)}" data-q="${esc(d.name.toLowerCase())}" aria-selected="${d.id===asId}">${spr(d.name)}<span class="nm">${esc(d.name)}</span><span class="sh">${pct(d.share,1)}</span></li>`).join('')}</ul>
      <p class="adrop-none src" hidden>Nessun archetipo trovato.</p></div></div></div>`; }
const freq = sh => sh>=.05 ? 'lo incontri spesso' : sh>=.02 ? 'lo incontri ogni tanto' : 'lo incontri di rado';
const toExpert = '<p class="src lab-foot">Vuoi percentuali e numeri di partite? <button type="button" class="linkbtn" data-lang-set="expert">Passa a Esperto</button></p>';
/* prize trade against your weak spots, both ways: your attackers against their main Pokémon, and theirs against yours */
function myAttackers(){ const m=new Map();
  if(!deckOn()) ((IDEAS.mains||{})[asId]||[]).forEach(x=>{ const c=DL.byName(x.name); if(c && (ATT[c.name]||[]).some(a=>a[2]>=60)) m.set(c.name,c); });
  cardsOf().map(c=>c.key).forEach(k=>{ const c=DL.BY_KEY.get(k); if(c && c.sup==='P' && (ATT[c.name]||[]).some(a=>a[2]>=60)) m.set(c.name,c); }); return [...m.values()]; }
function tradeBox(weak){
  if(!IDEAS){ ideasData().then(()=>{ if(tab==='weak') drawWeak(); }).catch(()=>{}); return '<p class="src">Calcolo lo scambio premi…</p>'; }
  const mine=myAttackers(); if(!mine.length || !weak.length) return '';
  const rows=weak.map(x=>{ const mains=((IDEAS.mains||{})[x.o.id]||[]).map(m=>DL.byName(m.name)).filter(c=>c && c.hp); if(!mains.length) return null;
    // for each of their main Pokémon: your best answer, and how fast it knocks out that answer
    const kit=(IDEAS.kits||{})[x.o.id], myKit=deckOn() ? [...new Set(cardsOf().map(c=>c.name))] : ((IDEAS.kits||{})[asId]||[]);
    const myMain=mainMon()[0];
    const fights=mains.map((t,ti)=>{ let best=null; mine.forEach(a=>{ const h=hitVs(a,t,kit,ti===0,myKit,a.name===myMain); if(!h) return; const back=hitVs(t,a,myKit,a.name===myMain,kit,ti===0);
        const val=(prizesOf(t)/h.hits)/(prizesOf(a)/(back?back.hits:4))*h.sc; if(!best || val>best.val) best={a,h,back,val}; });
      return best && {t, ...best}; }).filter(Boolean);
    return fights.length ? {x, fights} : null; }).filter(Boolean);
  if(!rows.length) return '';
  const verdict = f => { const me=prizesOf(f.t)/f.h.hits, them=prizesOf(f.a)/(f.back?f.back.hits:4); return me>them*1.15?['good','a tuo favore']:me<them/1.15?['bad','a suo favore']:['even','alla pari']; };
  if(S()) return `<div class="lab-h"><h3>Come vincere lo scambio</h3><span class="src">contro i mazzi più difficili per te</span></div><div class="tw-list">${rows.map(({x,fights})=>{ const f=fights[0], [vc,vt]=verdict(f);
      return `<div class="tw">${spr(x.o.name)}<p>Contro <b>${esc(x.o.name)}</b> usa <b>${esc(f.a.name)}</b>: manda KO ${esc(f.t.name)} in ${f.h.hits===1?'un colpo':f.h.hits+' colpi'}${f.back?`, e a lui ne servono ${f.back.hits===1?'uno':f.back.hits} per mandarlo KO`:''}. Scambio <span class="sw-t ${vc}">${vt}</span></p></div>`; }).join('')}</div>`;
  return `<div class="lab-h"><h3>Scambio premi contro i tuoi punti deboli</h3><span class="src">il tuo attaccante migliore contro ogni loro Pokémon principale, e viceversa</span></div>
    <div class="tw-list">${rows.map(({x,fights})=>`<div class="tw tw-e"><div class="tw-h">${spr(x.o.name)}<b>${esc(x.o.name)}</b>${trainBtn(x.o.id)}</div>${fights.map(f=>{ const [vc,vt]=verdict(f);
      return `<div class="kv tw-r"><b>${esc(f.a.name)} → ${esc(f.t.name)}</b><i class="${f.h.hits===1?'ko':''}">${f.h.hits===1?'KO in 1':f.h.hits+' colpi'}</i><em>${f.back?`lui: ${f.back.hits===1?'KO in 1':f.back.hits+' colpi'} (${esc(f.back.nm)})`:'non ti manda KO'}${f.h.boost&&f.h.boost.length?` · tu: ${esc(f.h.boost.join(', '))}`:''}${f.h.notes&&f.h.notes.length?` · loro: ${esc(f.h.notes.join(', '))}`:''}${f.back&&f.back.notes&&f.back.notes.length?` · tuoi: ${esc(f.back.notes.join(', '))}`:''}${f.back&&f.back.boost&&f.back.boost.length?` · loro bonus: ${esc(f.back.boost.join(', '))}`:''}</em><u title="premi che prendi : premi che concedi">${prizesOf(f.t)}:${prizesOf(f.a)}</u><span class="sw-t ${vc}">${vt}</span></div>`; }).join('')}</div>`).join('')}</div>
    <p class="src lab-foot">Colpi “da manuale”: un attacco pulito contro il Pokémon pieno di PS, con debolezza e resistenza, senza Oggetti, Stadi o riduzioni di danno. Lo scambio confronta i premi che prendi per colpo con quelli che concedi per colpo subito.</p>`;
}
// “Allenati”: play this matchup in the simulator (your deck in the editor, or the typical list of the archetype analysed)
const trainBtn = (opp, label) => `<button type="button" class="btn small lab-train" data-train="${esc(opp||'')}" title="Gioca questo matchup nel simulatore" aria-label="Allenati: gioca questo matchup nel simulatore"><svg class="i"><use href="#i-play"/></svg>${label ?? 'Allenati'}</button>`;
function train(opp){ const d=DL.getDeck(); App.train(deckOn() ? {name:d.name||'Il mio mazzo', cards:d.cards.slice()} : {kind:'arch', id:asId}, opp ? {kind:'arch', id:opp} : null); }
function drawWeak(){
  const box=$('#labBody'); if(!box || !LAB) return;
  const R=rows(LAB, asId);
  const pick=labPick();
  if(!R){ box.innerHTML=`<div class="lab-who">${pick}</div><div class="empty-state"><b>Archetipo non riconosciuto</b>Il tuo mazzo non somiglia a nessun archetipo giocato abbastanza nei tornei online. Scegli qui sopra quello più vicino per vedere i suoi matchup.</div>`; return; }
  const weak=R.list.filter(x=>!x.mirror && x.g>=20 && x.adj<.47).sort((a,b)=>b.risk-a.risk).slice(0,3);
  const list=R.list.filter(x=>x.o.share>=.004 || x.g>=20).sort(sortBy==='risk' ? (a,b)=>b.risk-a.risk : (a,b)=>b.o.share-a.o.share);
  const fc = R.field>=.52 ? 'good' : R.field<.48 ? 'bad' : '';
  const W=LAB.window||{};
  groupRounds(); const GA = groupRec(R.me.name);
  const gTile = GA ? `<div><span>Nel tuo gruppo</span><b class="num ${gCls(GA)}">${GA.n>=3?pct(gRate(GA),0):GA.W+'-'+GA.L+(GA.T?'-'+GA.T:'')}</b><small>${GA.W}-${GA.L}-${GA.T} in ${GA.n} ${GA.n===1?'round':'round'} con questo mazzo</small></div>` : '';
  const gFoot = GA ? ' “Nel gruppo” sono i round dei tornei che tu e i tuoi amici condividete nel Gruppo (vittorie-sconfitte-pareggi).' : '';
  if(S()){ const L=R.list.filter(x=>!x.mirror && x.o.share>=.01).sort((a,b)=>b.o.share-a.o.share).slice(0,12);
    box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">il tuo ${App.gl('archetipo','archetipo')}</small></div>${pick}</div>${plainWeak(R, weak)}
      <div class="lab-h"><h3>Contro chi giocherai più spesso</h3></div>
      <div class="sw-list">${L.map(x=>{ const [c,t]= x.g<20?['few','Pochi dati']:x.adj<.47?['bad','Difficile']:x.adj>.53?['good','Favorevole']:['even','Alla pari'];
        return `<div class="sw-r">${spr(x.o.name)}<div><b>${esc(x.o.name)}</b><small class="src">${freq(x.o.share)}${gTxt(groupRec(R.me.name, x.o.name), true)}</small></div><span class="sw-t ${c}">${t}</span>${trainBtn(x.o.id, '')}</div>`; }).join('')}</div>${tradeBox(weak)}${toExpert}`;
    return; }
  box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">${pct(R.me.share,1)} dei giocatori · ${R.me.players.toLocaleString('it-IT')} liste</small></div>${pick}</div>
    ${plainWeak(R, weak)}
    <div class="lab-sum${GA?' g3':''}"><div><span>Contro il ${App.gl("meta","meta")}</span><b class="num ${fc}">${pct(R.field,1)}</b><small>vittorie attese, pesate su quanto è giocato ogni mazzo</small></div>
      ${gTile}<div><span>I tuoi punti deboli</span>${weak.length?`<div class="lab-weak">${weak.map(x=>`<span class="lw">${spr(x.o.name)}<b>${esc(x.o.name)}</b><em class="num">${pct(x.adj)}</em></span>`).join('')}</div>`:'<b class="good" style="font-size:16px">Nessun matchup davvero sfavorevole</b>'}</div></div>
    ${tradeBox(weak)}
    <div class="lab-h"><h3>${App.gl('matchup','Matchup')} contro il meta</h3><div class="seg" id="labSort"><button type="button" data-s="risk" aria-pressed="${sortBy==='risk'}">Per impatto</button><button type="button" data-s="share" aria-pressed="${sortBy==='share'}">Più giocati</button></div></div>
    <div class="lab-rows">${list.map(x=>{ const [tc,tl]=tag(x), v=x.mirror?.5:x.adj, w=Math.min(50,Math.abs(v-.5)*200);
      return `<div class="lab-r ${tc}">${spr(x.o.name)}<div class="lr-n"><b>${esc(x.o.name)}</b><small class="src">lo incontri nel ${pct(x.o.share,1)}${x.g?` · ${x.r[0]}-${x.r[1]}-${x.r[2]} in ${x.g} partite`:' · nessuna partita'}${gTxt(groupRec(R.me.name, x.o.name))}</small></div>
        <div class="lr-bar" title="${tl}"><i class="${v>=.5?'up':'dn'}" style="width:${w}%"></i></div><b class="lr-w num">${x.mirror?'—':x.g?pct(v):'—'}</b><span class="lr-t">${tl}</span>${trainBtn(x.o.id, '')}</div>`; }).join('')}</div>
    <p class="src lab-foot">Dati dei tornei online di Limitless: ${W.tournaments||'?'} tornei, ${(W.players||0).toLocaleString('it-IT')} giocatori, ${esc(W.from||'')} – ${esc(W.to||'')}. Le percentuali sono “smussate” verso il 50% quando le partite sono poche. Ordinando per impatto, in alto trovi i matchup che ti costano di più: sfavorevoli e frequenti.${gFoot}</p>`;
}

/* ---------- Tech: cards that, inside your archetype, go with better results against the opponents you choose ---------- */
const KT = 20;
const adjR = r => (r[0]+.5*r[2]+KT*.5)/(r[0]+r[1]+r[2]+KT);
const sgn = x => (x>=0?'+':'−')+pct(Math.abs(x),1);
function drawTech(){
  const box=$('#labBody'); if(!box || !LAB) return;
  if(!TECH){ box.innerHTML='<p class="src">Carico le statistiche delle carte…</p>'; techData().then(drawTech).catch(()=>{ box.innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare le statistiche delle carte: riprova tra poco.</div>'; }); return; }
  const R=rows(LAB, asId), D=TECH.decks[asId];
  const pick=labPick();
  if(!R || !D){ box.innerHTML=`<div class="lab-who">${R?spr(R.me.name)+`<div><b>${esc(R.me.name)}</b></div>`:''}${pick}</div><div class="empty-state"><b>${R?'Troppe poche liste':'Archetipo non riconosciuto'}</b>${R?'Per suggerire dei tech servono almeno 40 liste di questo archetipo nei tornei online.':'Scegli qui sopra l’archetipo più vicino al tuo mazzo.'}</div>`; return; }
  const base=new Map(D.base.map(r=>[r[0], r.slice(1)]));
  const opps=[...base.keys()].filter(k=>k>=0 && LAB.decks[k].id!==asId);
  // default targets: your weak spots (as in "Punti deboli"), else the most played decks
  if(!targets){ const weak=R.list.filter(x=>!x.mirror && x.g>=20 && x.adj<.47 && opps.includes(x.j)).sort((a,b)=>b.risk-a.risk).slice(0,3).map(x=>x.j);
    targets = weak.length ? weak : opps.slice(0,3); }
  const T=targets.filter(k=>opps.includes(k)), mine=new Map(); cardsOf().map(c=>c.key).forEach(k=>{ const c=DL.BY_KEY.get(k); if(c) mine.set(c.name,(mine.get(c.name)||0)+1); });
  const evals=D.cards.filter(c=>c[1]<=.85).map(([n,inc,cop,rr])=>{ const W=new Map(rr.map(r=>[r[0], r.slice(1)]));
    const per=T.map(k=>{ const w=W.get(k), b=base.get(k); if(!w||!b) return null; const wo=b.map((v,i)=>v-w[i]); const gw=w[0]+w[1]+w[2], go=wo[0]+wo[1]+wo[2];
      if(gw<12||go<12) return null; return {k, lift:adjR(w)-adjR(wo), gw, go, with:adjR(w), without:adjR(wo)}; }).filter(Boolean);
    let sw=0, s=0; per.forEach(p=>{ const sh=LAB.decks[p.k].share; sw+=sh; s+=sh*p.lift; });
    const wa=W.get(-1), ba=base.get(-1); let all=null; if(wa&&ba){ const wo=ba.map((v,i)=>v-wa[i]); if(wo[0]+wo[1]+wo[2]>=12) all=adjR(wa)-adjR(wo); }
    return {n, inc, cop, per, lift: sw? s/sw : null, all, have: mine.get(n)||0}; }).filter(x=>x.lift!=null);
  const good=evals.filter(x=>x.lift>.01).sort((a,b)=>b.lift-a.lift).slice(0,10);
  const bad=evals.filter(x=>x.have && x.lift<-.01).sort((a,b)=>a.lift-b.lift).slice(0,5);
  // your feedback: liked cards first, hidden ones last (and never in the plain-language summary)
  const fk=x=>(fbAll()['tech:'+asId+':'+x.n]||0); good.sort((a,b)=>fk(b)-fk(a)); const g0=good.find(x=>fk(x)!==-1);
  const chip=k=>{ const o=LAB.decks[k]; return `<button type="button" class="lab-tg" data-tg="${k}" aria-pressed="${T.includes(k)}">${spr(o.name)}${esc(o.name)}</button>`; };
  const card=(x, out)=>{ const c=DL.byName(x.n), q=Math.max(1,Math.round(x.cop));
    return `<div class="tc-r${out?' out':''}" data-fbk="tech:${esc(asId)}:${esc(x.n)}"><span class="tc-th">${c&&DL.thumb?DL.thumb(c):''}</span><div class="tc-b"><b>${esc(x.n)}</b>
      <small class="src">${App.gl('tech','tech')} in ${pct(x.inc)} delle liste ${esc(R.me.name)} · di solito ${String(x.cop).replace('.',',')} ${x.cop>=1.5?'copie':'copia'}${x.all!=null?` · sul meta complessivo ${sgn(x.all)}`:''}</small>
      <div class="tc-per">${x.per.map(p=>`<span class="${p.lift>=0?'up':'dn'}" title="Con la carta ${pct(p.with)} su ${p.gw} partite · senza ${pct(p.without)} su ${p.go}">${spr(LAB.decks[p.k].name)}${sgn(p.lift)} <em>${p.gw}/${p.go}</em></span>`).join('')}</div></div>
      <div class="tc-a"><b class="num ${x.lift>=0?'good':'bad'}">${sgn(x.lift)}</b>${out?`<small>nel tuo mazzo: ${x.have}</small>`:x.have?`<small>nel tuo mazzo: ${x.have}</small>`:c?`<button type="button" class="btn small primary" data-addc="${esc(x.n)}" data-n="${q}">Aggiungi${q>1?' ×'+q:''}</button>`:''}</div></div>`; };
  const plainT = T.length && g0 ? `<div class="lab-plain"><span class="lp-k">In parole semplici</span><p>Contro ${names(T.map(k=>LAB.decks[k].name))}, le liste ${esc(R.me.name)} che giocano <b>${esc(g0.n)}</b> vincono più spesso di quelle che non la giocano${S()?'':` (${sgn(g0.lift)})`}.${g0.have?' Ce l’hai già nel mazzo.':` Prova ad aggiungerne ${Math.max(1,Math.round(g0.cop))}.`}${bad.length?` Se ti serve spazio, valuta di togliere <b>${esc(bad[0].n)}</b>.`:''}</p></div>`:'';
  if(S()){ const easy=(x,out)=>{ const c=DL.byName(x.n), q=Math.max(1,Math.round(x.cop)), vs=x.per.filter(p=>out?p.lift<-.02:p.lift>.02).map(p=>LAB.decks[p.k].name);
      return `<div class="tc-r" data-fbk="tech:${esc(asId)}:${esc(x.n)}"><span class="tc-th">${c&&DL.thumb?DL.thumb(c):''}</span><div class="tc-b"><b>${esc(x.n)}</b><small class="src">${vs.length?`${out?'Va peggio':'Aiuta'} contro ${esc(vs.join(', '))}`:out?'Va un po’ peggio contro questi mazzi':'Aiuta un po’ contro questi mazzi'} · di solito ${q} ${q>1?'copie':'copia'}</small></div>
        <div class="tc-a">${x.have?`<small>nel tuo mazzo: ${x.have}</small>`:out?'':c?`<button type="button" class="btn small primary" data-addc="${esc(x.n)}" data-n="${q}">Aggiungi${q>1?' ×'+q:''}</button>`:''}</div></div>`; };
    box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">il tuo ${App.gl('archetipo','archetipo')}</small></div>${pick}</div>${plainT}
      <div class="lab-h"><h3>Contro chi vuoi prepararti</h3><span class="src">già scelti i mazzi più difficili per te · tocca per cambiare</span></div>
      <div class="lab-tgs">${opps.map(chip).join('')}</div>
      ${!T.length?'<div class="empty-state"><b>Scegli almeno un mazzo</b>Tocca uno o più mazzi qui sopra.</div>':`<div class="lab-h"><h3>Carte da provare</h3></div><div class="tc-list">${good.length?[...good.filter(x=>fk(x)!==-1).slice(0,5),...good.filter(x=>fk(x)===-1)].map(x=>easy(x,false)).join(''):'<p class="src">Nessuna carta fa una differenza chiara contro questi mazzi.</p>'}</div>
      ${bad.length?`<div class="lab-h"><h3>Da togliere, se ti serve spazio</h3></div><div class="tc-list">${bad.slice(0,3).map(x=>easy(x,true)).join('')}</div>`:''}`}${toExpert}`;
    return; }
  box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">${D.lists.toLocaleString('it-IT')} liste analizzate</small></div>${pick}</div>
    ${plainT}
    <div class="lab-h"><h3>Bersagli</h3><span class="src">i tuoi punti deboli sono già selezionati · tocca per cambiare</span></div>
    <div class="lab-tgs">${opps.map(chip).join('')}</div>
    ${!T.length?'<div class="empty-state"><b>Scegli almeno un bersaglio</b>Tocca uno o più mazzi qui sopra: il laboratorio cerca le carte che aiutano contro di loro.</div>':`
    <div class="lab-h"><h3>Carte che aiutano</h3><span class="src">risultati con la carta contro senza, nelle liste ${esc(R.me.name)}</span></div>
    <div class="tc-list">${good.length?good.map(x=>card(x,false)).join(''):'<p class="src">Nessuna carta mostra un vantaggio chiaro contro questi bersagli: le liste che la giocano vanno come le altre.</p>'}</div>
    ${bad.length?`<div class="lab-h"><h3>Da valutare se togliere</h3><span class="src">carte del tuo mazzo che vanno peggio contro i bersagli</span></div><div class="tc-list">${bad.map(x=>card(x,true)).join('')}</div>`:''}`}
    <p class="src lab-foot">Per ogni carta confronto le partite contro i bersagli delle liste ${esc(R.me.name)} che la giocano con quelle che non la giocano (smussate verso il 50%). Il numero sotto ogni avversario è “partite con / senza” la carta. È un indizio, non una prova: a volte una carta la gioca semplicemente chi è più bravo, o una variante diversa dello stesso mazzo. Le carte quasi sempre presenti (oltre l’85% delle liste) non compaiono: non c’è abbastanza confronto.</p>`;
}

/* ---------- Idee: what the meta is weak to, what it depends on, and what goes with a Pokémon ---------- */
const SUB_LAB={Basic:'Base','Stage 1':'Fase 1','Stage 2':'Fase 2',MEGA:'Mega',Tera:'Teracristal',Ancient:'Antico',Future:'Futuro'};
const TY_IT={Grass:'Erba',Fire:'Fuoco',Water:'Acqua',Lightning:'Lampo',Psychic:'Psico',Fighting:'Lotta',Darkness:'Oscurità',Metal:'Metallo',Dragon:'Drago',Colorless:'Incolore'};
let ATT={};
async function ideasData(){ if(IDEAS) return IDEAS; const v=Math.floor(Date.now()/36e5);
  const [r,a,tg]=await Promise.all([fetch('data/ideas.json?v='+v), fetch('data/attacks.json?v='+v).catch(()=>null), TAGS?null:fetch('data/tags.json?v='+v).catch(()=>null)]); if(!r.ok) throw new Error('ideas');
  try{ if(a && a.ok) ATT=(await a.json()).cards||{}; }catch(e){} try{ if(tg && tg.ok){ const j=await tg.json(); TAGS=j.cards||{}; TAGS.__def=j.defense||{}; TAGS.__off=j.offense||{}; TAGS.__shut=j.shut||{}; } }catch(e){}
  IDEAS=await r.json(); return IDEAS; }
/* ---------- prize trade: how an attacker does against a Pokémon (attack sheets in data/attacks.json, written from the card text) ---------- */
const prizesOf = c => c.sub.includes('MEGA') || /^Mega /.test(c.name) ? 3 : c.sub.includes('ex') ? 2 : 1;
// defensive sheets (data/tags.json "defense"): what protects "def" when the deck around it plays "kit" (card names)
// what the attacker's deck switches off (sheets "shut"): Pokémon Tools (Jamming Tower, Tool Scrapper), Abilities (Watchtower, Pyroduct)
function shutOf(attKit){ const S=(TAGS&&TAGS.__shut)||{}, K=new Set(attKit||[]), out={tools:null, abil:[]};
  Object.entries(S).forEach(([n,x])=>{ if(!K.has(n)) return; if(x.off==='tools' && !out.tools) out.tools=n; if(x.off==='abilities') out.abil.push([n,x.sel||{}]); }); return out; }
const isEvoC = c => c.sub.includes('Stage 1')||c.sub.includes('Stage 2');
function lockedBy(src, abil){ return abil.find(([n,s])=>(!s.types||s.types.some(t=>src.types.includes(t))) && (!s.evolution||isEvoC(src))); }
// defensive sheets (data/tags.json "defense"): what protects "def" when the deck around it plays "kit" (card names)
function defMod(att, def, kit, isMain, shut){
  const D=(TAGS&&TAGS.__def)||{}, K=new Set(kit||[]), out={hp:0, red:0, once:0, notes:[]}; shut=shut||{abil:[]};
  const attEx=att.sub.includes('ex')||att.sub.includes('MEGA'), attMega=att.sub.includes('MEGA')||/^Mega /.test(att.name);
  const sel=s=>!s || ((!s.types||s.types.some(t=>def.types.includes(t))) && (!s.basic||def.sub.includes('Basic')) && (!s.stage2||def.sub.includes('Stage 2'))
    && (!s.ancient||def.sub.includes('Ancient')) && (!s.prefix||def.name.startsWith(s.prefix)) && (!s.notMega||!(def.sub.includes('MEGA')||/^Mega /.test(def.name))));
  const frm=f=>!f || (f==='ex'?attEx : f==='mega'?attMega : f==='ability'?att.abilities.length>0 : f==='tool'?false : f.some(t=>att.types.includes(t)));
  let tool=null;
  Object.entries(D).forEach(([n,x])=>{ const here = x.who==='self' ? n===def.name : K.has(n); if(!here || !sel(x.sel) || !frm(x.frm) || (x.ace && !isMain)) return;   // an ACE SPEC protects only the main attacker
    if(x.via==='tool' && shut.tools){ out.notes.push(`${n} spento da ${shut.tools}`); return; }
    if(x.via==='ability'){ const src=x.who==='self'?def:DL.byName(n), lk=src&&lockedBy(src, shut.abil); if(lk){ out.notes.push(`${n} spento da ${lk[0]}`); return; } }
    if(x.who==='attached' && x.via==='tool'){ const v=(x.hp||0)+(x.red||0)*2; if(!tool || v>tool.v) tool={n,x,v}; return; }   // one Tool per Pokémon: the best one
    apply(n,x); });
  function apply(n,x){ if(x.hp) out.hp+=x.hp; if(x.red){ if(x.once) out.once+=x.red; else out.red+=x.red; } out.notes.push(n+(x.hp?` ${x.hp>0?'+':''}${x.hp} PS`:'')+(x.red?` −${x.red} danni${x.once?' (1 volta)':''}`:'')); }
  if(tool) apply(tool.n, tool.x);
  return out; }
// offensive sheets ("offense"): extra damage from the attacker's deck — one Tool, one Supporter/Item for the turn, Abilities, Energy, Stadium
function offMod(att, def, attKit, attMain, shut){
  const O=(TAGS&&TAGS.__off)||{}, K=new Set(attKit||[]), out={add:0, notes:[]}; if(!attKit) return out;
  const defEx=def.sub.includes('ex')||def.sub.includes('MEGA'), rb=att.sub.includes('ex')||att.sub.includes('MEGA');
  const ok=s=>!s || ((!s.types||s.types.some(t=>att.types.includes(t))) && (!s.norulebox||!rb) && (!s.future||att.sub.includes('Future')) && (!s.prefix||att.name.startsWith(s.prefix)) && (!s.name||att.name===s.name) && (!s.notName||att.name!==s.notName));
  let tool=null, turn=null;
  Object.entries(O).forEach(([n,x])=>{ const here = x.who==='self' ? n===att.name : K.has(n); if(!here || !ok(x.sel) || (x.ace && !attMain)) return;
    if(x.vs==='ex' && !defEx) return; if(x.vs==='ability' && !def.abilities.length) return;
    if(x.via==='tool'){ if(shut.tools==='Jamming Tower') return; if(!tool || x.add>tool.x.add) tool={n,x}; return; }   // one Tool (none under Jamming Tower)
    if(x.who==='turn'){ if(!turn || x.add>turn.x.add) turn={n,x}; return; }                                          // one Supporter or Item for the turn
    if(x.via==='ability'){ const src=x.who==='self'?att:DL.byName(n); if(src && lockedBy(src, shut.ownAbil||[])) return; }
    add(n,x); });
  function add(n,x){ out.add+=x.add; out.notes.push(`${n} +${x.add}${x.cond?` (${x.cond})`:''}`); }
  if(tool) add(tool.n, tool.x); if(turn) add(turn.n, turn.x);
  return out; }
function hitVs(att, def, kit, isMain, attKit, attMain){
  // the best attack of "att" against "def": damage after Weakness and Resistance, hits to Knock Out.
  // kit = the defender's deck (its protections), attKit = the attacker's deck (its boosts and what it switches off)
  const L=ATT[att.name]||[]; let best=null;
  // its own walls (card sheets): e.g. Crustle takes no damage from Pokémon ex
  const attEx=att.sub.includes('ex')||att.sub.includes('MEGA');
  const sh=shutOf(attKit), wallOff=TAGS && lockedBy(def, sh.abil);
  if(!wallOff && TAGS && (TAGS[def.name]||[]).some(r=>r.k==='exWall' && r.who==='self' && attEx && (r.vs!=='Basic ex' || att.sub.includes('Basic')))) return null;
  sh.ownAbil=sh.abil;   // a Stadium that locks Abilities locks the attacker's boosting Abilities too
  L.forEach(([nm,cost,typ,hi,fl,ex])=>{ if(typ==null || fl.includes('s')) return;
    const isEx=def.sub.includes('ex')||def.sub.includes('MEGA'), isEvo=def.sub.includes('Stage 1')||def.sub.includes('Stage 2');
    if(ex.onlyEx && !isEx) return;
    const o=offMod(att, def, attKit, attMain, sh);
    let d=typ + (isEx&&ex.ex||0) + (isEvo&&ex.evo||0) + (def.sub.includes('Stage 2')&&ex.st2||0) + (def.sub.includes('Basic')&&ex.basic||0) + o.add;   // boosts come before Weakness
    if(!fl.includes('w') && (def.weak||[]).some(w=>att.types.some(t=>String(w).startsWith(t)))) d*=2;
    if(!fl.includes('r')) (def.res||[]).forEach(r=>{ if(att.types.some(t=>String(r).startsWith(t))) d-=+(String(r).match(/\d+/)||[0])[0]; });
    const m=defMod(att, def, kit, isMain, sh); const dd=d-m.red, hp=def.hp+m.hp+m.once;
    if(dd<=0) return; const hits=Math.max(1,Math.ceil(hp/dd)); d=dd;
    const pen=(fl.includes('q')?.6:1)*(fl.includes('n')?.85:1)*(fl.includes('d')?.9:1)*(fl.includes('c')?.9:1)*(fl.includes('e')?.7:fl.includes('v')?.9:1);
    const sc=pen/hits; if(!best || sc>best.sc) best={nm, cost:cost.length, d:Math.round(d), hits, fl, sc, notes:m.notes, boost:o.notes}; });
  return best; }
const useOf = n => (IDEAS.usage||{})[n] || 0;
const useTxt = u => S() ? `<span class="${u<.01?'up':''}">${u<.01?'★ quasi nessuno la gioca: effetto sorpresa':u>=.3?'molto giocata':u>=.05?'giocata abbastanza':'poco giocata'}</span>` : `<span class="${u<.01?'up':''}">${u<.01?'★ sorpresa · ':''}in ${pct(u,u<.01?1:0)} delle liste</span>`;
const uniq = list => { const m=new Map(); list.forEach(c=>{ if(!m.has(c.name)) m.set(c.name,c); }); return [...m.values()]; };
const dmg = a => { const m=String(a[2]||'').match(/\d+/); return m ? +m[0] : 0; };
function cardRow(c, why, extra){ const u=useOf(c.name), mine=DL.copies?DL.copies(c):0;
  return `<div class="tc-r" data-fbk="idea:${esc(c.name)}"><span class="tc-th">${DL.thumb?DL.thumb(c):''}</span><div class="tc-b"><b>${esc(c.name)}</b><small class="src">${why}</small>
    <div class="tc-per">${useTxt(u)}${extra||''}</div></div>
    <div class="tc-a">${mine?`<small>nel tuo mazzo: ${mine}</small>`:`<button type="button" class="btn small" data-addc="${esc(c.name)}" data-n="1">Aggiungi</button>`}</div></div>`; }
// the meta's weak spots: the types the main Pokémon of the most played decks are weak to, and attackers of those types
let WEAK=null, ENG=null;
function ideasWeak(){
  const by=new Map(); IDEAS.decks.forEach(d=>{ const ts=new Set(); d.main.forEach(m=>(m.w||[]).forEach(w=>ts.add(String(w).split(' ')[0])));
    ts.forEach(t=>{ if(!by.has(t)) by.set(t,{t, share:0, decks:[]}); const x=by.get(t); x.share+=d.share; x.decks.push(d); }); });
  const types=[...by.values()].filter(x=>TY_IT[x.t]).sort((a,b)=>b.share-a.share).slice(0,3); WEAK=types;
  if(!types.length) return '<p class="src">I mazzi più giocati non hanno debolezze in comune.</p>';
  return types.map(x=>{
    // the main Pokémon of those decks that are weak to this type (with their share of the meta)
    const tg=[]; x.decks.forEach(d=>d.main.forEach(m=>{ if((m.w||[]).some(w=>String(w).startsWith(x.t))){ const c=DL.byName(m.name); if(c && c.hp && !tg.some(t=>t.c.name===c.name)) tg.push({c, share:d.share, kit:(IDEAS.kits||{})[d.id], main:d.main[0]&&d.main[0].name===c.name}); } }));
    const att=uniq(DL.CARDS.filter(c=>c.sup==='P' && c.types.includes(x.t) && ATT[c.name])).map(c=>{
        const vs=tg.map(t=>({t, h:hitVs(c,t.c,t.kit,t.main)})).filter(v=>v.h); if(!vs.length) return null;
        // prize trade: prizes you take per hit against the prizes you give when it is Knocked Out; then how fast it is ready
        const give=prizesOf(c); let v=0; vs.forEach(({t,h})=>{ v+=t.share*prizesOf(t.c)*h.sc; });
        const mc=Math.max(...vs.map(z=>z.h.cost)), ready=(c.sub.includes('Stage 2')?.7:c.sub.includes('Stage 1')?.85:1)*(1.2-.08*mc)*(.85+Math.min(c.hp,330)/1100);   // fewer Energy and more HP: ready sooner, lasts longer
        return {c, vs, give, score:v/give*ready}; }).filter(Boolean).sort((a,b)=>b.score-a.score).slice(0,S()?3:6); x.att=att;
    return `<div class="id-ty"><div class="id-th"><span class="tdot ty-${x.t}"></span><b>${TY_IT[x.t]}</b><span class="src">${S()?'fa danni doppi a':`colpisce in debolezza il <b>${pct(x.share,0)}</b> del meta:`} ${x.decks.map(d=>`${spr(d.name)}${esc(d.name)}`).join(' · ')}</span></div>
      <div class="tc-list">${att.map(o=>{ const one=o.vs.filter(v=>v.h.hits===1).map(v=>v.t.c.name), st=o.c.sub.includes('Basic')?'Base':o.c.sub.includes('Stage 2')?'Fase 2':'Fase 1';
        const why = S() ? `${one.length?`Manda KO in un colpo ${esc(one.slice(0,2).join(' e '))}`:`Mette KO ${esc(o.vs[0].t.c.name)} in ${o.vs[0].h.hits} colpi`}. Se va KO concedi ${o.give} ${o.give>1?'premi':'premio'}.`
          : `${o.c.hp} PS · ${st} · se va KO concede ${o.give} ${o.give>1?'premi':'premio'}`;
        const chips = S() ? '' : `<div class="kv-l">${o.vs.map(({t,h})=>`<span class="kv" title="${esc(h.nm)}: ${h.d} danni (debolezza inclusa) contro ${t.c.hp} PS${h.fl.includes('c')?' · media con le monete':''}${h.fl.includes('v')?' · dipende dalla partita':''}${h.fl.includes('q')?' · serve una condizione':''}"><b>${esc(t.c.name)}</b><i class="${h.hits===1?'ko':''}">${h.hits===1?'KO in 1':h.hits+' colpi'}</i><em>${esc(h.nm)} ${h.d}${h.fl.includes('v')||h.fl.includes('c')?'~':''}${h.notes&&h.notes.length?` · ${esc(h.notes.join(', '))}`:''}</em><u title="premi che prendi : premi che concedi">${prizesOf(t.c)}:${o.give}</u></span>`).join('')}</div>`;
        return cardRow(o.c, why, chips); }).join('')}</div></div>`; }).join('');
}
// the engines of the meta: what the most played decks lean on, and the cards that punish it.
// Counters come from the card sheets (data/tags.json, written by hand from the exact card text); for each one the lab
// checks, on the real lists of the top decks, which of their cards it actually hits — and, for ability locks, which it does not.
let TAGS=null;
const TY_P={Colorless:'Incolori',Grass:'Erba',Fire:'Fuoco',Water:'Acqua',Lightning:'Lampo',Psychic:'Psico',Fighting:'Lotta',Darkness:'Oscurità',Metal:'Metallo',Dragon:'Drago'};
const isRB = c => c.sub.includes('ex') || c.sub.includes('MEGA') || /\bex$/.test(c.name);
const isEvo = c => c.sub.includes('Stage 1') || c.sub.includes('Stage 2');
const viaTxt = r => r.via==='stadium'?'Stadio':r.via==='item'?'Strumento':r.via==='supporter'?'Aiuto':r.via==='tool'?'Oggetto Pokémon':r.via==='ability'?(r.when==='active'?'Abilità, finché è in posizione attiva':r.when==='bench'?'Abilità, finché è in panchina':'Abilità'):r.atk?`attacco ${r.atk}${r.cost!=null?` (${r.cost} ${r.cost===1?'energia':'energie'})`:''}`:'';
function selTxt(sel){ if(!sel) return 'Pokémon'; if(sel.types) return 'Pokémon '+sel.types.map(t=>TY_P[t]||t).join('/'); if(sel.evolution) return 'Pokémon Evoluzione';
  if(sel.rulebox) return 'Pokémon con Regola (ex, Mega…)'+(sel.future===false?', tranne i Futuro':''); if(sel.stage) return `Pokémon ${sel.stage.join('/').replace('Stage 2','Fase 2')}${sel.zone==='bench'?' in panchina':''}`; if(sel.zone==='active') return 'Pokémon attivo avversario'; return 'Pokémon'; }
function roleTxt(r){ const tgt=r.target==='all'?'di tutti i Pokémon avversari':r.target==='active'?'del Pokémon attivo avversario':`di un Pokémon avversario${r.n>1?` (fino a ${r.n})`:''}`;
  switch(r.k){
  case 'abilityLock': return `Toglie le Abilità ${r.sel&&r.sel.zone==='active'?'al Pokémon attivo avversario':'ai '+selTxt(r.sel)}${r.side==='both'?' (anche ai tuoi)':''}`;
  case 'toolLock': return 'Annulla gli Oggetti Pokémon in gioco (anche i tuoi)';
  case 'toolRemoval': return `Scarta gli Oggetti Pokémon ${tgt}`;
  case 'specialEnergyRemoval': return `Scarta le Energie speciali ${tgt}`;
  case 'specialEnergySnipe': return `${r.dmg} danni a un Pokémon con Energia speciale`;
  case 'specialEnergyWall': return 'Nessun danno né effetto dai Pokémon con Energia speciale';
  case 'specialEnergyPunish': return `${r.per} danni per ogni Energia speciale avversaria`;
  case 'stadiumRemoval': return 'Scarta uno Stadio in gioco';
  case 'itemLock': return r.when==='nextTurn'?'L’avversario non può giocare Strumenti nel turno successivo':`L’avversario non può giocare Strumenti${r.tools?' né Oggetti Pokémon':''}`;
  case 'itemDiscard': return 'Scarta Strumenti e Oggetti dalla mano avversaria';
  case 'exBonus': return r.only?`${r.add} danni, solo contro i Pokémon ex`:`${r.base}+${r.add} = ${r.base+r.add} danni contro un Pokémon ex`;
  case 'exBonusAll': return `+${r.add} danni ai Pokémon ex attivi${r.via==='tool'?(r.user==='norulebox'?' (se chi lo porta non ha Regola)':''):' per il turno'}`;
  case 'exCount': return `${r.per} danni per ogni Pokémon ex avversario in gioco`;
  case 'exSpread': return `${r.dmg} danni a ogni Pokémon ex avversario`;
  case 'exSnipe': return `${r.dmg} danni a un Pokémon ex in panchina`;
  case 'exWall': return r.who==='self'?`Non subisce danni dai Pokémon ${r.vs==='Basic ex'?'ex Base':'ex'}`:r.who==='one'?`Un tuo Pokémon non subisce danni né effetti dai Pokémon ex per un turno${r.cond?` (${r.cond})`:''}`:'I Pokémon senza Regola non subiscono danni dai Pokémon ex'+(r.bench?' (in panchina)':'');
  case 'prizeDenial': return r.partial?'I tuoi Pokémon Oscurità messi KO da un ex danno 1 premio in meno':'Se va KO per un Pokémon ex, l’avversario non prende premi';
  case 'megaWall': return `${r.amount} danni in meno dai Mega ex`;
  case 'megaPunish': return '12 segnalini danno al Mega ex che gli fa 240 danni o più';
  case 'stage2Hp': return `I Pokémon Fase 2 hanno ${r.amount} PS in meno (anche i tuoi)`;
  case 'evoBonus': return `${r.base}+${r.add} = ${r.base+r.add} danni contro un Pokémon ${r.vs==='Stage 2'?'Fase 2':'Evoluzione'}`;
  case 'evoWall': return r.amount==='all'?'Nessun danno dai Pokémon Evoluzione nel turno dopo':`${r.amount} danni in meno dai Pokémon Evoluzione nel turno dopo`;
  case 'devolve': return `Fa regredire ${r.target==='all'?'tutti i Pokémon evoluti avversari':r.target==='active'?'il Pokémon attivo evoluto':'un Pokémon evoluto avversario'}`;
  case 'stage2Bounce': return 'Rimanda in mano 2 Energie di un Fase 2 attivo';
  case 'basicKO': return 'Mette KO un Pokémon Base attivo';
  } return r.k; }
const HAND=/if this pok[eé]mon is in your hand/i, ONCE=/once during your turn/i, SELF_ACTIVE=/(if|as long as) this pok[eé]mon is in the active spot/i;
// what a role hits in a deck's list: [card, share of lists playing it, copies]
function hitsOf(r, d){ const out=[], miss=[];
  d.cards.forEach(([n,inc,cop,pr])=>{ const c=(pr && DL.byPrint && DL.byPrint(pr)) || DL.byName(n); if(!c) return; let hit=false, rel=false, why='';
    switch(r.k){
    case 'abilityLock': if(c.sup==='P' && c.abilities.length){ rel=true; const s=r.sel||{};
        hit=(!s.types || s.types.some(t=>c.types.includes(t))) && (!s.evolution || isEvo(c)) && (!s.rulebox || isRB(c)) && (s.future!==false || !c.sub.includes('Future')) && (!s.stage || s.stage.some(st=>c.sub.includes(st)));
        if(hit){ // an Ability is blocked only where the lock reaches: Pokémon in play (not in the hand), and the right spot
          const live=c.abilities.filter(ab=>!HAND.test(ab[1]));
          if(!live.length){ hit=false; why='si usa dalla mano'; }
          else if(s.zone==='active' && live.every(ab=>ONCE.test(ab[1]) && !SELF_ACTIVE.test(ab[1]))){ hit=false; why='solo se è in attivo, di solito la usa dalla panchina'; }
          else if(s.zone==='bench' && live.every(ab=>SELF_ACTIVE.test(ab[1]))){ hit=false; why='funziona solo in attivo'; } } } break;
    case 'toolLock': case 'toolRemoval': hit=c.trainerKind==='Tool'; break;
    case 'specialEnergyRemoval': case 'specialEnergySnipe': case 'specialEnergyWall': case 'specialEnergyPunish': hit=c.sup==='E' && !c.isBasicEnergy; break;
    case 'stadiumRemoval': hit=c.trainerKind==='Stadium'; break;
    case 'itemLock': case 'itemDiscard': hit=c.trainerKind==='Item' || (r.tools && c.trainerKind==='Tool'); break;
    case 'exBonus': case 'exBonusAll': case 'exCount': case 'exSpread': case 'exSnipe': case 'exWall': case 'prizeDenial': hit=c.sup==='P' && isRB(c) && (r.vs!=='Basic ex' || c.sub.includes('Basic')); break;
    case 'megaWall': case 'megaPunish': hit=c.sup==='P' && c.sub.includes('MEGA'); break;
    case 'stage2Hp': case 'stage2Bounce': hit=c.sup==='P' && c.sub.includes('Stage 2'); break;
    case 'evoBonus': hit=c.sup==='P' && (r.vs==='Stage 2' ? c.sub.includes('Stage 2') : isEvo(c)); break;
    case 'evoWall': case 'devolve': hit=c.sup==='P' && isEvo(c); break;
    case 'basicKO': hit=c.sup==='P' && c.sub.includes('Basic'); break; }
    if(hit) out.push([n,inc,cop]); else if(rel) miss.push([n,inc,cop,why]); });
  return {hit:out, miss}; }
const CATS=[
  ['abil','Abilità',['abilityLock']],
  ['tool','Oggetti Pokémon',['toolLock','toolRemoval']],
  ['spe','Energie speciali',['specialEnergyRemoval','specialEnergySnipe','specialEnergyWall','specialEnergyPunish']],
  ['item','Strumenti',['itemLock','itemDiscard']],
  ['ex','Pokémon ex / Mega',['exBonus','exBonusAll','exCount','exSpread','exSnipe','exWall','prizeDenial','megaWall','megaPunish']],
  ['evo','Evoluzioni',['stage2Hp','evoBonus','evoWall','devolve','stage2Bounce']],
];
function ideasEngines(){
  if(!TAGS){ fetch('data/tags.json?v='+Math.floor(Date.now()/36e5)).then(r=>r.json()).then(t=>{ TAGS=t.cards||{}; TAGS.__def=t.defense||{}; TAGS.__off=t.offense||{}; TAGS.__shut=t.shut||{}; drawIdeas(); }).catch(()=>{ TAGS={}; drawIdeas(); }); return '<p class="src">Carico le schede delle carte…</p>'; }
  const tops=IDEAS.decks.slice(0,10), MIN=.5;
  const sections=CATS.map(([key,label,kinds])=>{
    const cards=Object.entries(TAGS).filter(([n])=>!n.startsWith('__')).map(([n,roles])=>{ const rs=roles.filter(r=>kinds.includes(r.k)); if(!rs.length) return null; const c=DL.byName(n); if(!c) return null;
      // decks this card hits for real (cards played in at least half of their lists)
      const per=tops.map(d=>{ const h={hit:[],miss:[]}; rs.forEach(r=>{ const x=hitsOf(r,d); h.hit.push(...x.hit); h.miss.push(...x.miss); });
        const strong=[...new Map(h.hit.filter(x=>x[1]>=MIN).map(x=>[x[0],x])).values()], miss=[...new Map(h.miss.filter(x=>x[1]>=MIN && !strong.some(y=>y[0]===x[0])).map(x=>[x[0],x])).values()];
        return {d, hit:strong, miss}; });
      const exp=per.filter(x=>x.hit.length).reduce((s,x)=>s+x.d.share,0);
      return {n, c, rs, per, exp}; }).filter(Boolean).filter(x=>x.exp>0).sort((a,b)=>b.exp-a.exp || useOf(b.n)-useOf(a.n));
    const meta=tops.filter(d=>cards.some(x=>x.per.some(p=>p.d===d && p.hit.length))).reduce((s,d)=>s+d.share,0);
    return {key,label,cards,meta}; }).filter(x=>x.cards.length).sort((a,b)=>b.meta-a.meta); ENG=sections;
  if(!sections.length) return '<p class="src">Nessuna carta schedata colpisce i mazzi più giocati.</p>';
  const one=x=>{ const u=useOf(x.n), mine=DL.copies?DL.copies(x.c):0, hitD=x.per.filter(p=>p.hit.length), missD=x.per.filter(p=>!p.hit.length && p.miss.length);
    return `<div class="tc-r en-r" data-fbk="idea:${esc(x.n)}"><span class="tc-th">${DL.thumb?DL.thumb(x.c):''}</span><div class="tc-b"><b>${esc(x.n)}</b>
      <small class="src">${x.rs.map(r=>`${esc(roleTxt(r))}${viaTxt(r)?` · ${esc(viaTxt(r))}`:''}`).join(x.rs.some(r=>r.alt)?' <b>oppure</b> ':' · ')}</small>
      <div class="tc-per">${useTxt(u)}<span>${S()?`colpisce ${x.per.filter(p=>p.hit.length).length} dei 10 mazzi più giocati`:`colpisce il ${pct(x.exp,0)} del meta`}</span></div>
      <details class="en-d"><summary>Chi colpisce davvero</summary><ul>${hitD.map(p=>`<li class="hit">${spr(p.d.name)}<b>${esc(p.d.name)}</b><span>${p.hit.slice(0,4).map(h=>`${esc(h[0])} <em>${pct(h[1])}</em>`).join(', ')}${p.miss.length?` <i class="nm">· non colpisce: ${p.miss.slice(0,3).map(h=>esc(h[0])+(h[3]?` (${esc(h[3])})`:'')).join(', ')}</i>`:''}</span></li>`).join('')}
        ${missD.length?missD.map(p=>`<li class="miss">${spr(p.d.name)}<b>${esc(p.d.name)}</b><span>non colpisce: ${p.miss.slice(0,4).map(h=>`${esc(h[0])}${h[3]?` (${esc(h[3])})`:''} <em>${pct(h[1])}</em>`).join(', ')}</span></li>`).join(''):''}</ul></details></div>
      <div class="tc-a">${mine?`<small>nel tuo mazzo: ${mine}</small>`:`<button type="button" class="btn small" data-addc="${esc(x.n)}" data-n="1">Aggiungi</button>`}</div></div>`; };
  return sections.map(s=>`<div class="id-ty"><div class="id-th"><b>${s.label}</b><span class="src">${S()?'carte che rallentano i mazzi che si appoggiano a questo':`le carte schedate qui sotto colpiscono mazzi che valgono il <b>${pct(s.meta,0)}</b> del meta (contano le carte presenti in almeno metà delle loro liste)`}</span></div>
    <div class="tc-list">${s.cards.slice(0,S()?4:8).map(one).join('')}</div></div>`).join('');
}

// what goes with a Pokémon: the cards that come with it in the lists, and what its card text asks for
function mainMon(){ if(!deckOn()) return ((IDEAS&&IDEAS.mains||{})[asId]||[]).map(x=>x.name);
  const m=new Map(); DL.getDeck().cards.forEach(k=>{ const c=DL.BY_KEY.get(k); if(c && c.sup==='P') m.set(c.name,(m.get(c.name)||0)+1+(c.sub.includes('ex')?2:0)+(c.sub.includes('Stage 2')?1:0)); });
  return [...m].sort((a,b)=>b[1]-a[1]).map(x=>x[0]); }
function ideasSyn(){
  const mons=mainMon(); if(!synMon) synMon=mons.find(n=>IDEAS.co[n]) || mons[0] || '';
  const opts=Object.keys(IDEAS.co).sort().map(n=>`<option value="${esc(n)}">`).join('');
  const pick=`<div class="id-pick"><input id="synIn" list="synList" placeholder="Scegli un Pokémon…" value="${esc(synMon)}" autocomplete="off"><datalist id="synList">${opts}</datalist>
    ${mons.slice(0,4).map(n=>`<button type="button" class="lab-tg" data-syn="${esc(n)}" aria-pressed="${n===synMon}">${esc(n)}</button>`).join('')}</div>`;
  const c=synMon && DL.byName(synMon); if(!c) return pick+'<p class="src">Scegli un Pokémon per vedere cosa ci va bene insieme.</p>';
  // what the card asks for
  const needs=[]; const types=new Set(); c.attacks.forEach(a=>(a[1]||[]).forEach(t=>{ if(t!=='Colorless') types.add(t); }));
  types.forEach(t=>{ const acc=uniq(DL.CARDS.filter(x=>x.name!==c.name && new RegExp(`attach.{0,80}(basic )?${t.toLowerCase()} energy`).test(x.ltext))).sort((a,b)=>useOf(b.name)-useOf(a.name)).slice(0,4);
    if(acc.length) needs.push([`Accelerano l’energia ${TY_IT[t]||t}`, acc]); });
  if(c.sub.includes('Stage 2')){ const rc=uniq(DL.CARDS.filter(x=>/rare candy/i.test(x.name) || /(search your deck for.{0,40}evolution|evolve.{0,60}(during your first turn|the turn you play))/.test(x.ltext))).sort((a,b)=>useOf(b.name)-useOf(a.name)).slice(0,4); if(rc.length) needs.push(['È una Fase 2: per evolvere prima', rc]); }
  if(c.retreat>=3){ const sw=uniq(DL.CARDS.filter(x=>x.sup==='T' && /switch your active pokémon|switch it with your active|retreat cost.{0,30}(less|0)/.test(x.ltext))).sort((a,b)=>useOf(b.name)-useOf(a.name)).slice(0,4); if(sw.length) needs.push([`Ritirata ${c.retreat}: per cambiare il Pokémon attivo`, sw]); }
  const co=(IDEAS.co[c.name]||[]).map(([n,r])=>({c:DL.byName(n), r})).filter(x=>x.c);
  const grp=(sup,label)=>{ const L=co.filter(x=>x.c.sup===sup); return L.length?`<h4 class="gsub">${label}</h4><div class="id-co">${L.map(x=>`<span class="id-ci${DL.copies&&DL.copies(x.c)?' have':''}" title="${esc(x.c.name)}">${DL.thumb?DL.thumb(x.c):''}<small>${esc(x.c.name)}</small><b class="num">${S()?(x.r>=.8?'quasi sempre':x.r>=.5?'spesso':'a volte'):pct(x.r)}</b></span>`).join('')}</div>`:''; };
  return pick + `<div class="id-mon">${DL.thumb?DL.thumb(c):''}<div><b>${esc(c.name)}</b><small class="src">${c.hp} PS · ${esc(c.sub.map(x=>SUB_LAB[x]||x).join(' · '))}${co.length?(S()?'':` · nei dati: in ${pct(useOf(c.name),1)} delle liste`):' · poco giocato: niente dati sulle liste'}</small></div></div>
    ${co.length?`<div class="lab-h"><h3>Va spesso insieme a</h3><span class="src">${S()?`quanto spesso compare nei mazzi con ${esc(c.name)}`:`percentuale delle liste con ${esc(c.name)} che giocano anche la carta`}</span></div>${grp('P','Pokémon')}${grp('T','Allenatori')}${grp('E','Energie')}`:''}
    ${needs.length?`<div class="lab-h"><h3>Cosa chiede il suo testo</h3><span class="src">${S()?'le carte che lo aiutano a funzionare':'dedotto dagli attacchi, dallo stadio e dalla ritirata'}</span></div>${needs.map(([t,L])=>`<h4 class="gsub">${t}</h4><div class="tc-list">${L.map(x=>cardRow(x, x.sup==='P'?'Pokémon':'Allenatore')).join('')}</div>`).join('')}`:''}`;
}
function plainIdeas(){
  let t='';
  if(isub==='weak' && WEAK && WEAK.length){ const a=WEAK[0], b=WEAK[1], at=(a.att||[]).slice(0,2).map(o=>o.c.name);
    t=`Molti dei mazzi più giocati soffrono i Pokémon di tipo <b>${TY_IT[a.t]}</b>${b?` e <b>${TY_IT[b.t]}</b>`:''}: subiscono danni doppi. ${at.length?`Se vuoi sorprenderli, prova un attaccante ${TY_IT[a.t]} come ${names(at)}: sono quelli che fanno lo scambio di ${App.gl('premi','premi')} migliore.`:''}`; }
  if(isub==='eng' && ENG && ENG.length){ const s=ENG[0], cs=s.cards.slice(0,2).map(x=>x.n);
    t=`Molti dei mazzi più forti si appoggiano a <b>${s.label}</b>. Carte come ${names(cs)} li rallentano: tocca “Chi colpisce davvero” per vedere su quali mazzi funzionano.`; }
  if(isub==='syn' && synMon){ const co=(IDEAS.co[synMon]||[]).filter(([n])=>{ const c=DL.byName(n); return c && c.sup!=='E'; }).slice(0,3).map(x=>x[0]);
    t= co.length ? `Chi gioca <b>${esc(synMon)}</b> di solito mette nel mazzo anche ${names(co)}. Più sotto trovi cosa chiede il suo testo, per esempio quali carte caricano le sue energie.` : `<b>${esc(synMon)}</b> è poco giocato nei tornei: qui sotto trovi cosa chiede il suo testo, utile per costruirci un mazzo nuovo.`; }
  return t ? `<div class="lab-plain"><span class="lp-k">In parole semplici</span><p>${t}</p></div>` : '';
}
function drawIdeas(){
  const box=$('#labBody'); if(!box) return;
  if(!IDEAS){ box.innerHTML='<p class="src">Carico i dati del meta…</p>'; ideasData().then(drawIdeas).catch(()=>{ box.innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Riprova tra poco.</div>'; }); return; }
  const sub=`<div class="seg id-sub">${[['weak','Debolezze del meta'],['eng','Motori da colpire'],['syn','Sinergie']].map(([k,l])=>`<button type="button" data-isub="${k}" aria-pressed="${isub===k}">${l}</button>`).join('')}</div>`;
  const intro={weak:'I tipi a cui sono deboli i Pokémon principali dei mazzi più giocati, e gli attaccanti di quel tipo che fanno lo scambio di premi migliore: quanti colpi servono per il KO (debolezza inclusa), quanti premi prendi e quanti ne concedi. ★ sorpresa: quasi nessuno li gioca. ~ = danno medio (monete o dipende dalla partita).',
    eng:'Su cosa si reggono i mazzi più giocati, e le carte del formato che lo bloccano o lo puniscono.',
    syn:'Per un Pokémon: le carte che lo accompagnano più spesso nelle liste e quelle che il suo testo richiede. Utile per un mazzo nuovo.'}[isub];
  const content = isub==='weak'?ideasWeak():isub==='eng'?ideasEngines():ideasSyn();
  box.innerHTML = sub + plainIdeas() + (S()?'':`<p class="src id-intro">${intro}</p>`) + content
    + `<p class="src lab-foot">Dati su ${(IDEAS.lists||0).toLocaleString('it-IT')} liste dei tornei online di Limitless, letti insieme al testo delle carte del formato. “Aggiungi” mette una copia nel mazzo che stai costruendo.</p>`;
}

/* ---------- your feedback on the suggestions: "Funziona" goes first with a tick, "Non pertinente" is tucked away (and can be restored).
   Saved in your preferences (all your devices), per archetype for Tech, per card for Idee. ---------- */
const fbAll = () => App.prefs().labFb || (App.prefs().labFb={});
// the group's feedback (table lab_feedback, see supabase/blocco_d.sql): {key: {up, down}} from your friends
let GFB={}, gfbAt=0;
async function loadGroupFb(){ const S=App.Store; if(!App.sb || S.mode!=='cloud' || !S.user || Date.now()-gfbAt<60000) return; gfbAt=Date.now();
  try{ const {data,error}=await App.sb.from('lab_feedback').select('user_id,key,value'); if(error) return; GFB={};
    (data||[]).forEach(r=>{ if(r.user_id===S.user.id) return; const g=GFB[r.key]||(GFB[r.key]={up:0,down:0}); if(r.value>0) g.up++; else g.down++; });
    const b=document.getElementById('labBody'); if(b){ b.querySelectorAll('.fb-grp').forEach(x=>x.remove()); applyFb(b); } }catch(e){} }
function saveFb(k, v){ const S=App.Store; if(!App.sb || S.mode!=='cloud' || !S.user) return;
  (v ? App.sb.from('lab_feedback').upsert({user_id:S.user.id, key:k, value:v, updated_at:new Date().toISOString()},{onConflict:'user_id,key'}) : App.sb.from('lab_feedback').delete().eq('user_id',S.user.id).eq('key',k)).then(()=>{},()=>{}); }
function applyFb(box){
  const F=fbAll(); const rows=[...box.querySelectorAll('.tc-r[data-fbk]')];
  rows.forEach(r=>{ const v=F[r.dataset.fbk]||0, a=r.querySelector('.tc-a'); r.classList.toggle('fb-ok',v===1); r.classList.toggle('fb-no',v===-1);
    if(a && !a.querySelector('.fb')) a.insertAdjacentHTML('beforeend',`<span class="fb"><button type="button" data-fb="1" aria-pressed="${v===1}" title="Funziona per me: mostralo per primo">✓ Funziona</button><button type="button" data-fb="-1" aria-pressed="${v===-1}" title="Non pertinente: nascondilo">✕</button></span>`);
    if(v===1 && !r.querySelector('.fb-tag')) r.querySelector('.tc-b b').insertAdjacentHTML('afterend','<span class="fb-tag">✓ funziona per te</span>');
    const g=GFB[r.dataset.fbk]; if(g && (g.up||g.down) && !r.querySelector('.fb-grp')) r.querySelector('.tc-b b').insertAdjacentHTML('afterend',`<span class="fb-grp" title="Segnalazioni degli amici del tuo gruppo">👥 ${g.up?`${g.up} ${g.up===1?'amico dice':'amici dicono'} che funziona`:''}${g.up&&g.down?' · ':''}${g.down?`${g.down} non pertinente`:''}</span>`); });
  // per list: liked first, hidden in a closed box at the end
  new Set(rows.map(r=>r.parentNode)).forEach(list=>{ [...list.querySelectorAll(':scope > .tc-r.fb-ok')].reverse().forEach(r=>list.prepend(r));
    const no=[...list.querySelectorAll(':scope > .tc-r.fb-no')]; if(!no.length) return;
    const d=document.createElement('details'); d.className='fb-hid'; d.innerHTML=`<summary>Nascosti da te (${no.length})</summary>`; no.forEach(r=>d.appendChild(r)); list.appendChild(d); });
}
/* ---------- Una carta: where it is played, whether the lists with it do better, what comes with it ---------- */
let CM=null, cardQ='';
async function cardsMeta(){ if(CM) return CM; const r=await fetch('data/cards_meta.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('cards'); CM=await r.json(); return CM; }
const often = x => x>=.85 ? 'quasi sempre' : x>=.5 ? 'spesso' : x>=.2 ? 'a volte' : 'di rado';
const oneIn = u => u>=.5 ? `circa ${Math.round(u*10)} mazzi su 10` : u>=.08 ? `circa 1 mazzo su ${Math.round(1/u)}` : u>=.01 ? 'pochi mazzi' : 'quasi nessuno';
const kindTxt = c => !c ? '' : c.sup==='P' ? ['Pokémon', ...(c.sub||[]).map(s=>SUB_LAB[s]||s).filter(s=>s!=='ex')].join(' ') + (c.types&&c.types.length?' · '+c.types.map(t=>TY_IT[t]||t).join('/'):'')
  : c.sup==='T' ? ((c.sub||[]).includes('Supporter')?'Aiuto':(c.sub||[]).includes('Stadium')?'Stadio':(c.sub||[]).includes('Pokémon Tool')?'Oggetto Pokémon':'Strumento')+((c.sub||[]).includes('ACE SPEC')?' · ACE SPEC':'') : 'Energia';
const deckName = id => { const d=LAB&&LAB.decks.find(x=>x.id===id); return d?d.name:id; };
// with the card vs without, inside every archetype that only sometimes plays it (from tech.json), overall and per opponent
function cardLift(name){
  const per=[], opp=new Map();
  if(!TECH) return {per, opp:[]};
  Object.entries(TECH.decks).forEach(([id,D])=>{ const row=D.cards.find(c=>c[0]===name); if(!row) return;
    const base=new Map(D.base.map(r=>[r[0], r.slice(1)])), W=new Map(row[3].map(r=>[r[0], r.slice(1)]));
    const cmp=k=>{ const w=W.get(k), b=base.get(k); if(!w||!b) return null; const wo=b.map((v,i)=>v-w[i]), gw=w[0]+w[1]+w[2], go=wo[0]+wo[1]+wo[2];
      return gw>=12&&go>=12 ? {lift:adjR(w)-adjR(wo), gw, go} : null; };
    const all=cmp(-1); if(all) per.push({id, inc:row[1], ...all});
    W.forEach((_,k)=>{ if(k<0 || !LAB.decks[k] || LAB.decks[k].id===id) return; const x=cmp(k); if(!x) return;
      const o=opp.get(k)||{s:0, w:0, g:0}, wt=Math.min(x.gw,x.go); o.s+=x.lift*wt; o.w+=wt; o.g+=x.gw; opp.set(k,o); }); });
  return {per: per.sort((a,b)=>b.lift-a.lift), opp:[...opp].filter(([,o])=>o.w>=30).map(([k,o])=>({k, lift:o.s/o.w, g:o.g})).sort((a,b)=>b.lift-a.lift)};
}
function cardPicker(){
  const L=Object.entries(CM.cards).sort((a,b)=>b[1].u-a[1].u);
  return `<div class="sbox lab-cpick"><svg class="i"><use href="#i-search"/></svg><input id="cardIn" type="search" list="cardList" aria-label="Cerca una carta" placeholder="Cerca una carta (anche in italiano)…" autocomplete="off" enterkeyhint="search"><datalist id="cardList">${L.map(([n])=>`<option value="${esc(n)}">`).join('')}</datalist></div>`;
}
// a card as a small chip, like the deck chips of Tech: the sprite for a Pokémon, a kind badge for a Trainer, the type for an Energy
const KIND={Supporter:['A','Aiuto'],Stadium:['St','Stadio'],'Pokémon Tool':['O','Oggetto Pokémon'],Item:['S','Strumento']};
function cIcon(c){ if(!c) return '<span class="cc-k"></span>';
  if(c.sup==='P'){ const im=DL.sprite?DL.sprite(c):''; return im?`<span class="cc-s">${im}</span>`:'<span class="cc-k k-P">P</span>'; }
  if(c.sup==='E') return `<span class="cc-k k-E"><svg class="i"><use href="#ty-${c.isBasicEnergy?c.color:'Colorless'}"/></svg></span>`;
  const k=Object.keys(KIND).find(x=>(c.sub||[]).includes(x))||'Item'; return `<span class="cc-k k-${KIND[k][0]}" title="${KIND[k][1]}">${KIND[k][0]}</span>`; }
const cChip = (n, stat) => `<button type="button" class="lab-cchip" data-card="${esc(n)}">${cIcon(DL.byName(n))}<span class="cc-n">${esc(n)}</span>${stat?`<em>${stat}</em>`:''}</button>`;
function drawCard(){
  const box=$('#labBody'); if(!box) return;
  if(!CM || !TECH || !LAB){ box.innerHTML='<p class="src">Carico i dati delle carte…</p>';
    Promise.all([cardsMeta(), techData(), data()]).then(drawCard).catch(()=>{ box.innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare i dati delle carte: riprova tra poco.</div>'; }); return; }
  const pick=cardPicker();
  if(!cardQ){
    const top=Object.entries(CM.cards).filter(([n])=>{ const c=DL.byName(n); return c && !c.isBasicEnergy && c.sup!=='E'; }).sort((a,b)=>b[1].u-a[1].u);
    const chips=L=>`<div class="lab-cchips">${L.map(([n,m])=>cChip(n, S()?(m.u>=.5?Math.round(m.u*10)+'/10':m.u>=.08?'1/'+Math.round(1/m.u):'poche'):pct(m.u))).join('')}</div>`;
    const mons=top.filter(([n])=>(DL.byName(n)||{}).sup==='P').slice(0,10), tr=top.filter(([n])=>(DL.byName(n)||{}).sup==='T').slice(0,10);
    box.innerHTML = `${pick}
      <div class="lab-h"><h3>Pokémon più giocati</h3><span class="src">${S()?'quanti mazzi li giocano':'percentuale delle liste'}</span></div>${chips(mons)}
      <div class="lab-h"><h3>Allenatori più giocati</h3></div>${chips(tr)}
      <p class="src lab-foot">Tocca una carta, oppure cercane una qui sopra: anche quelle che quasi nessuno gioca.</p>`;
    return; }
  let c=DL.byName(cardQ);
  if(!c){ const q=cardQ.toLowerCase(), hit=Object.keys(CM.cards).sort((a,b)=>CM.cards[b].u-CM.cards[a].u).find(n=>n.toLowerCase().includes(q)); if(hit){ cardQ=hit; c=DL.byName(hit); } }
  const name=c?c.name:cardQ, M=CM.cards[name];
  const head=`<div class="lab-who lab-chead"><span class="tc-th">${c&&DL.thumb?DL.thumb(c):''}</span><div><b>${esc(name)}</b><small class="src">${esc(kindTxt(c))}</small></div></div>`;
  if(!c && !M){ box.innerHTML=`${pick}<div class="empty-state"><b>Carta non trovata</b>Controlla il nome, oppure sceglila dall’elenco mentre scrivi.</div>`; return; }
  if(!M){ box.innerHTML=`${pick}${head}<div class="empty-state"><b>Quasi nessuno la gioca</b>${esc(name)} compare in meno di 3 liste su 1000 dei tornei online delle ultime settimane: non ci sono abbastanza dati da analizzare. Se ti piace, può essere un’arma a sorpresa.</div>`; return; }
  const simple=S(), L=cardLift(name), where=M.w.filter(r=>LAB.decks.some(d=>d.id===r[0]));
  const helps=L.opp.filter(o=>o.lift>.02).slice(0,4), hurts=L.opp.filter(o=>o.lift<-.02).sort((a,b)=>a.lift-b.lift).slice(0,3);
  // in plain words
  const wTop=where.slice(0,3).map(r=>deckName(r[0]));
  const plain=App.plain(`<b>${esc(name)}</b> la gioca ${oneIn(M.u)}${wTop.length?`, soprattutto ${names(wTop)}`:''}.`
    + (helps.length?` Le liste che la giocano vanno meglio contro ${names(helps.slice(0,3).map(o=>LAB.decks[o.k].name))}`+(hurts.length?`, un po’ peggio contro ${names(hurts.slice(0,2).map(o=>LAB.decks[o.k].name))}.`:'.'):L.per.length?' Chi la gioca non vince in modo diverso da chi non la gioca: è una scelta di stile più che un’arma contro un mazzo preciso.':'')
    + (M.co.length?` Di solito va insieme a ${names(M.co.slice(0,3).map(x=>x[0]))}.`:''));
  const stats = simple ? `<div class="lab-cstat"><span><b>${esc(oneIn(M.u))}</b><small>la giocano</small></span><span><b>${M.c>=1.5?Math.round(M.c)+' copie':'1 copia'}</b><small>di solito</small></span></div>`
    : `<div class="lab-cstat"><span><b class="num">${pct(M.u,1)}</b><small>delle liste</small></span><span><b class="num">${String(M.c).replace('.',',')}</b><small>copie in media</small></span><span><b class="num">${where.length}</b><small>archetipi</small></span></div>`;
  const wRows = where.length ? `<div class="lab-rows">${where.map(([id,inc,cop])=>{ const d=LAB.decks.find(x=>x.id===id), lp=L.per.find(p=>p.id===id);
      return `<button type="button" class="lab-r lab-cw ${inc>=.85?'good':''}" data-goarch="${esc(id)}">${spr(d.name)}<div class="lr-n"><b>${esc(d.name)}</b><small class="src">${simple?`${d.share>=.05?'molto giocato':d.share>=.02?'giocato abbastanza':'poco giocato'} · ${cop>=1.5?Math.round(cop)+' copie':'1 copia'}`:`${pct(d.share,1)} del meta · ${String(cop).replace('.',',')} ${cop>=1.5?'copie':'copia'}${lp?` · con la carta ${sgn(lp.lift)} (${lp.gw}/${lp.go})`:''}`}</small></div>
        <div class="lr-bar lr-inc"><i class="up" style="width:${Math.round(inc*100)}%"></i></div><b class="lr-w num">${pct(inc)}</b><span class="lr-t">${often(inc)}</span></button>`; }).join('')}</div>`
    : '<p class="src">Nessun archetipo del meta la gioca in modo stabile: compare solo in liste isolate.</p>';
  const oChip=(o,up)=>`<span class="lab-tg lab-ochip ${up?'up':'dn'}">${spr(LAB.decks[o.k].name)}${esc(LAB.decks[o.k].name)}${simple?'':` <em class="num">${sgn(o.lift)}</em>`}</span>`;
  const liftBox = !L.per.length ? '' : `<div class="lab-h"><h3>${simple?'Fa vincere di più?':'Con la carta contro senza'}</h3><span class="src">${simple?'confronto chi la gioca e chi no, nello stesso mazzo':'stesso archetipo, liste con e senza la carta, smussato verso il 50%'}</span></div>
    ${helps.length?`<p class="lab-cl">Aiuta contro</p><div class="lab-tgs">${helps.map(o=>oChip(o,true)).join('')}</div>`:''}
    ${hurts.length?`<p class="lab-cl">Va peggio contro</p><div class="lab-tgs">${hurts.map(o=>oChip(o,false)).join('')}</div>`:''}
    ${!helps.length&&!hurts.length?'<p class="src">Nessuna differenza chiara: chi la gioca vince quanto chi non la gioca, contro tutti i mazzi più giocati.</p>':''}`;
  const coBox = M.co.length ? `<div class="lab-h"><h3>Va spesso con</h3><span class="src">${simple?'le carte che chi la gioca mette quasi sempre accanto':'percentuale delle liste con questa carta che giocano anche l’altra'}</span></div>
    <div class="lab-cchips">${M.co.slice(0,10).map(([n,r])=>cChip(n, simple?(r>=.85?'quasi sempre':r>=.5?'spesso':'a volte'):pct(r))).join('')}</div>` : '';
  box.innerHTML = `${pick}${head}${plain}${stats}
    <div class="lab-h"><h3>In quali mazzi si gioca</h3><span class="src">tocca un mazzo per studiarlo</span></div>${wRows}
    ${liftBox}${coBox}
    ${simple?toExpert:`<p class="src lab-foot">Dati dei tornei online di Limitless: ${(CM.lists||0).toLocaleString('it-IT')} liste. La barra è la parte delle liste di quell’archetipo che gioca la carta. Il confronto con/senza vale solo per gli archetipi che la giocano a volte (tra il 3% e il 97% delle liste): è un indizio, non una prova.</p>`}`;
}
function srcBar(){
  const d=DL.getDeck(), has=d.cards.length>0;
  return `<div class="lab-src"><div class="seg" id="labSrc"><button type="button" data-src="arch" aria-pressed="${SRC==='arch'}">Un archetipo del meta</button><button type="button" data-src="card" aria-pressed="${SRC==='card'}">Una carta</button><button type="button" data-src="deck" aria-pressed="${SRC==='deck'}">Il mio mazzo</button></div>
    ${SRC==='deck' ? (has ? `<span class="src">Il mazzo aperto nel deck builder: <b>${esc(d.name||'Senza nome')}</b> · <a class="link" href="#deck">cambia</a></span>` : `<span class="src">Nessun mazzo aperto: <a class="link" href="#deck">apri o crea un mazzo</a>, poi torna qui.</span>`)
      : SRC==='card' ? '<span class="src">Cerca una carta: dove si gioca, se fa vincere di più e con cosa va in coppia.</span>'
      : '<span class="src">Scegli un archetipo qui sotto: i dati vengono da migliaia di partite dei tornei online.</span>'}</div>`;
}
let mounted=false;
function mount(){
  const host=$('#labPage'); if(!host) return;
  host.innerHTML = `<div class="mhead lab-head" style="--fc:#14a39a"><div class="pg-head"><svg class="i mh-deco" aria-hidden="true"><use href="#i-lab"/></svg><div><span class="mh-kicker">Formato Standard</span><h2>Laboratorio del Prof.</h2><p>Studia un mazzo: contro chi fatica, quali carte lo aiutano, idee per sorprendere il meta. Dai tornei online di Limitless, aggiornati ogni giorno.</p></div>
      <span class="seg lab-lang" id="labLang" title="Linguaggio">${[['simple','Semplice'],['expert','Esperto']].map(([k,l])=>`<button type="button" data-lang-set="${k}" aria-pressed="${App.lang()===k}">${l}</button>`).join('')}</span></div>
    <div id="labSrcBox">${srcBar()}</div></div>
    <div class="seg lab-tabs" role="tablist"${SRC==='card'?' hidden':''}><button type="button" data-tab="weak" aria-pressed="${tab==='weak'}">Punti deboli</button><button type="button" data-tab="tech" aria-pressed="${tab==='tech'}">Tech</button><button type="button" data-tab="ideas" aria-pressed="${tab==='ideas'}">Idee</button></div>
    <div id="labBody" class="panel"><p class="src">Carico i dati del meta…</p></div>`;
  host.classList.toggle('lab-arch', !deckOn()); host.classList.toggle('lab-card', SRC==='card');
  if(!mount.mo){ mount.mo=new MutationObserver(()=>{ const b=document.getElementById('labBody'); if(!b) return; mount.mo.disconnect(); applyFb(b); mount.mo.observe(b,{childList:true}); }); }
  setTimeout(()=>{ const b=document.getElementById('labBody'); if(b){ mount.mo.disconnect(); mount.mo.observe(b,{childList:true}); } },0);
  loadGroupFb();
  Promise.all([data(), ideasData().catch(()=>null)]).then(([L])=>{ if(deckOn()) asId=guess(L)||asId; if(!asId) asId=(L.decks[0]||{}).id||''; synMon=''; targets=null; draw(); })
    .catch(()=>{ $('#labBody').innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare i dati del meta: controlla la connessione e riprova.</div>'; });
  if(mounted) return; mounted=true;
  const body=host;
  body.oninput=e=>{ if(!e.target.classList.contains('adrop-q')) return; const q=e.target.value.trim().toLowerCase(), m=e.target.closest('.adrop-menu'); let n=0;
    m.querySelectorAll('li').forEach(li=>{ const ok=!q||li.dataset.q.includes(q); li.hidden=!ok; if(ok) n++; }); m.querySelector('.adrop-none').hidden=!!n; };
  body.onkeydown=e=>{ if(e.target.id==='cardIn' && e.key==='Enter'){ e.preventDefault(); const v=e.target.value.trim(); if(v){ cardQ=v; drawCard(); } return; } if(e.target.classList.contains('adrop-q') && e.key==='Enter'){ const li=e.target.closest('.adrop-menu').querySelector('li:not([hidden])'); if(li){ e.preventDefault(); li.click(); } } };
  body.onchange=e=>{ if(e.target.id==='labAs'){ asId=e.target.value; targets=null; draw(); } if(e.target.id==='cardIn'){ const v=e.target.value.trim(); if(v){ cardQ=v; drawCard(); App.count && App.count('lab_carta'); } return; } if(e.target.id==='synIn'){ const c=DL.byName(e.target.value); if(c && c.sup==='P'){ synMon=c.name; drawIdeas(); } } };
  body.onclick=e=>{ const zm=e.target.closest('.tc-th [data-zoom]'); if(zm){ const c=(DL.BY_KEY||new Map()).get(zm.dataset.zoom); if(c && DL.zoomCard){ e.preventDefault(); e.stopPropagation(); DL.zoomCard(c); return; } }
    const sr=e.target.closest('[data-src]'); if(sr){ SRC=sr.dataset.src; mount(); return; }
    const cd=e.target.closest('[data-card]'); if(cd && !e.target.closest('.lab-chead .tc-th')){ cardQ=cd.dataset.card; drawCard(); if(cardQ) document.getElementById('labSrcBox').scrollIntoView({block:'start',behavior:'smooth'}); else setTimeout(()=>{ const i=document.getElementById('cardIn'); if(i) i.focus(); },0); return; }
    const tr=e.target.closest('[data-train]'); if(tr){ train(tr.dataset.train); return; }
    const ga=e.target.closest('[data-goarch]'); if(ga){ SRC='arch'; asId=ga.dataset.goarch; tab='weak'; const keep=asId; mount(); asId=keep; return; }
    const s=e.target.closest('[data-s]'); if(s){ sortBy=s.dataset.s; draw(); return; }
    const tb=e.target.closest('[data-tab]'); if(tb){ tab=tb.dataset.tab; body.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x===tb)); draw(); App.fadeIn&&App.fadeIn(document.getElementById('labBody')); return; }
    const tg=e.target.closest('[data-tg]'); if(tg){ const k=+tg.dataset.tg; targets = targets.includes(k) ? targets.filter(x=>x!==k) : [...targets, k]; drawTech(); return; }
    const ad=e.target.closest('[data-addc]'); if(ad && tab==='ideas'){ const c=DL.byName(ad.dataset.addc); if(c){ const n0=DL.getDeck().cards.length; DL.addCard(c,1); if(DL.getDeck().cards.length===n0) ad.outerHTML=`<small class="tc-no">${n0>=60?'Il mazzo ha già 60 carte':'Limite di copie raggiunto'}</small>`; else drawIdeas(); } return; }
    if(ad){ const c=DL.byName(ad.dataset.addc); if(c){ const n0=DL.getDeck().cards.length; DL.addCard(c, +ad.dataset.n||1);
      if(DL.getDeck().cards.length===n0){ const why = n0>=60 ? 'Il mazzo ha già 60 carte: togline una prima (vedi sotto “Da valutare se togliere”)' : 'Non si può aggiungere: limite di copie o di ACE SPEC'; ad.outerHTML=`<small class="tc-no">${why}</small>`; } else drawTech(); } return; }
    const db=e.target.closest('.lab-drop .adrop-btn'); if(db){ const m=db.parentNode.querySelector('.adrop-menu'), o=m.hidden; m.hidden=!o; db.parentNode.classList.toggle('open',o); db.setAttribute('aria-expanded',o); if(o){ const q=m.querySelector('.adrop-q'); q.value=''; m.querySelectorAll('li').forEach(li=>li.hidden=false); q.focus(); const cur=m.querySelector('[aria-selected="true"]'); if(cur) cur.scrollIntoView({block:'nearest'}); } return; }
    const pk=e.target.closest('[data-as]'); if(pk){ asId=pk.dataset.as; targets=null; draw(); return; }
    if(!e.target.closest('.lab-drop')){ const m=body.querySelector('.lab-drop .adrop-menu'); if(m && !m.hidden){ m.hidden=true; m.parentNode.classList.remove('open'); } }
    const fb=e.target.closest('[data-fb]'); if(fb){ const r=fb.closest('[data-fbk]'), k=r&&r.dataset.fbk; if(!k) return; const F=fbAll(), v=+fb.dataset.fb;
      if(F[k]===v) delete F[k]; else F[k]=v; App.Store.savePrefs(); saveFb(k, F[k]||0); App.toast(F[k]===1?'Segnato come utile: lo vedrai per primo':F[k]===-1?'Nascosto: lo ritrovi in fondo, in “Nascosti da te”':'Segnalazione tolta'); draw(); return; }
    const lg=e.target.closest('[data-lang-set]'); if(lg){ App.setLang(lg.dataset.langSet); body.querySelectorAll('#labLang [data-lang-set]').forEach(x=>x.setAttribute('aria-pressed',x===lg)); return; }
    const is=e.target.closest('[data-isub]'); if(is){ isub=is.dataset.isub; drawIdeas(); App.fadeIn&&App.fadeIn(document.getElementById('labBody')); return; }
    const sm=e.target.closest('[data-syn]'); if(sm){ synMon=sm.dataset.syn; isub='syn'; drawIdeas(); return; }
    const go=e.target.closest('[data-goweak]'); if(go){ tab='weak'; body.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.tab==='weak')); draw(); } };
}
/* the button, next to Statistiche */
const b=document.createElement('button'); b.className='tb'; b.id='bLab'; b.type='button'; b.title='Laboratorio del Prof.: studia il tuo mazzo, trova i punti deboli e come rinforzarlo';
b.innerHTML='<svg class="i"><use href="#i-lab"/></svg><span class="lbl">Laboratorio</span>';
const st=document.getElementById('bStats'); st.parentNode.insertBefore(b, st.nextSibling);
// from the deck builder: the Laboratorio page, on the deck you are building
App.openLab = () => { SRC='deck'; if(location.hash==='#lab') mount(); else location.hash='lab'; };
b.addEventListener('click', App.openLab);
App.on(w=>{ if(w==='page' && App.page==='lab') mount(); });
App.on(w=>{ if(w==='lang' && document.getElementById('labBody')){ document.querySelectorAll('#labLang [data-lang-set]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.langSet===App.lang())); draw(); } });
})();
