/* ===== Anti-meta lab (deck builder): how the deck you are building does against the decks people play.
   Data: data/lab.json, made every night from the online tournaments of Limitless (scripts/analyze.py):
   each archetype's share of the field and the win-loss-tie of every pairing. Loaded only when the lab is opened.
   Phase 1: "Punti deboli". "Tech" and "Idee" come next. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const K = 12;                                     // virtual games at 50%: a few lucky games do not make a 90% matchup
let LAB = null, TECH = null, asId = '', sortBy = 'risk', tab = 'weak', targets = null;
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';

async function techData(){ if(TECH) return TECH; const r=await fetch('data/tech.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('tech'); TECH=await r.json(); return TECH; }
async function data(){ if(LAB) return LAB; const r=await fetch('data/lab.json?v='+Math.floor(Date.now()/36e5)); if(!r.ok) throw new Error('lab'); LAB=await r.json(); return LAB; }
const key = s => App.archKey(App.archCanon(s||''));
// the archetype of the deck in the editor (the same recognition used everywhere on the site)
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

function draw(){ if(tab==='tech') return drawTech(); drawWeak(); }
function drawWeak(){
  const box=$('#labBody'); if(!box || !LAB) return;
  const R=rows(LAB, asId);
  const opts=LAB.decks.map(d=>`<option value="${esc(d.id)}" ${d.id===asId?'selected':''}>${esc(d.name)} · ${pct(d.share,1)}</option>`).join('');
  const pick=`<label class="lab-as"><span>Valuta come</span><select id="labAs"><option value="">— scegli l’archetipo —</option>${opts}</select></label>`;
  if(!R){ box.innerHTML=`<div class="lab-who">${pick}</div><div class="empty-state"><b>Archetipo non riconosciuto</b>Il tuo mazzo non somiglia a nessun archetipo giocato abbastanza nei tornei online. Scegli qui sopra quello più vicino per vedere i suoi matchup.</div>`; return; }
  const weak=R.list.filter(x=>!x.mirror && x.g>=20 && x.adj<.47).sort((a,b)=>b.risk-a.risk).slice(0,3);
  const list=R.list.filter(x=>x.o.share>=.004 || x.g>=20).sort(sortBy==='risk' ? (a,b)=>b.risk-a.risk : (a,b)=>b.o.share-a.o.share);
  const fc = R.field>=.52 ? 'good' : R.field<.48 ? 'bad' : '';
  const W=LAB.window||{};
  box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">${pct(R.me.share,1)} dei giocatori · ${R.me.players.toLocaleString('it-IT')} liste</small></div>${pick}</div>
    <div class="lab-sum"><div><span>Contro il meta</span><b class="num ${fc}">${pct(R.field,1)}</b><small>vittorie attese, pesate su quanto è giocato ogni mazzo</small></div>
      <div><span>I tuoi punti deboli</span>${weak.length?`<div class="lab-weak">${weak.map(x=>`<span class="lw">${spr(x.o.name)}<b>${esc(x.o.name)}</b><em class="num">${pct(x.adj)}</em></span>`).join('')}</div>`:'<b class="good" style="font-size:16px">Nessun matchup davvero sfavorevole</b>'}</div></div>
    <div class="lab-h"><h3>Matchup contro il meta</h3><div class="seg" id="labSort"><button type="button" data-s="risk" aria-pressed="${sortBy==='risk'}">Per impatto</button><button type="button" data-s="share" aria-pressed="${sortBy==='share'}">Più giocati</button></div></div>
    <div class="lab-rows">${list.map(x=>{ const [tc,tl]=tag(x), v=x.mirror?.5:x.adj, w=Math.min(50,Math.abs(v-.5)*200);
      return `<div class="lab-r ${tc}">${spr(x.o.name)}<div class="lr-n"><b>${esc(x.o.name)}</b><small class="src">lo incontri nel ${pct(x.o.share,1)}${x.g?` · ${x.r[0]}-${x.r[1]}-${x.r[2]} in ${x.g} partite`:' · nessuna partita'}</small></div>
        <div class="lr-bar" title="${tl}"><i class="${v>=.5?'up':'dn'}" style="width:${w}%"></i></div><b class="lr-w num">${x.mirror?'—':x.g?pct(v):'—'}</b><span class="lr-t">${tl}</span></div>`; }).join('')}</div>
    <p class="src lab-foot">Dati dei tornei online di Limitless: ${W.tournaments||'?'} tornei, ${(W.players||0).toLocaleString('it-IT')} giocatori, ${esc(W.from||'')} – ${esc(W.to||'')}. Le percentuali sono “smussate” verso il 50% quando le partite sono poche. Ordinando per impatto, in alto trovi i matchup che ti costano di più: sfavorevoli e frequenti.</p>`;
}

/* ---------- Tech: cards that, inside your archetype, go with better results against the opponents you choose ---------- */
const KT = 20;
const adjR = r => (r[0]+.5*r[2]+KT*.5)/(r[0]+r[1]+r[2]+KT);
const sgn = x => (x>=0?'+':'−')+pct(Math.abs(x),1);
function drawTech(){
  const box=$('#labBody'); if(!box || !LAB) return;
  if(!TECH){ box.innerHTML='<p class="src">Carico le statistiche delle carte…</p>'; techData().then(drawTech).catch(()=>{ box.innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare le statistiche delle carte: riprova tra poco.</div>'; }); return; }
  const R=rows(LAB, asId), D=TECH.decks[asId];
  const opts=LAB.decks.map(d=>`<option value="${esc(d.id)}" ${d.id===asId?'selected':''}>${esc(d.name)} · ${pct(d.share,1)}</option>`).join('');
  const pick=`<label class="lab-as"><span>Valuta come</span><select id="labAs"><option value="">— scegli l’archetipo —</option>${opts}</select></label>`;
  if(!R || !D){ box.innerHTML=`<div class="lab-who">${R?spr(R.me.name)+`<div><b>${esc(R.me.name)}</b></div>`:''}${pick}</div><div class="empty-state"><b>${R?'Troppe poche liste':'Archetipo non riconosciuto'}</b>${R?'Per suggerire dei tech servono almeno 40 liste di questo archetipo nei tornei online.':'Scegli qui sopra l’archetipo più vicino al tuo mazzo.'}</div>`; return; }
  const base=new Map(D.base.map(r=>[r[0], r.slice(1)]));
  const opps=[...base.keys()].filter(k=>k>=0 && LAB.decks[k].id!==asId);
  // default targets: your weak spots (as in "Punti deboli"), else the most played decks
  if(!targets){ const weak=R.list.filter(x=>!x.mirror && x.g>=20 && x.adj<.47 && opps.includes(x.j)).sort((a,b)=>b.risk-a.risk).slice(0,3).map(x=>x.j);
    targets = weak.length ? weak : opps.slice(0,3); }
  const T=targets.filter(k=>opps.includes(k)), my=DL.getDeck(), mine=new Map(); my.cards.forEach(k=>{ const c=DL.BY_KEY.get(k); if(c) mine.set(c.name,(mine.get(c.name)||0)+1); });
  const evals=D.cards.filter(c=>c[1]<=.85).map(([n,inc,cop,rr])=>{ const W=new Map(rr.map(r=>[r[0], r.slice(1)]));
    const per=T.map(k=>{ const w=W.get(k), b=base.get(k); if(!w||!b) return null; const wo=b.map((v,i)=>v-w[i]); const gw=w[0]+w[1]+w[2], go=wo[0]+wo[1]+wo[2];
      if(gw<12||go<12) return null; return {k, lift:adjR(w)-adjR(wo), gw, go, with:adjR(w), without:adjR(wo)}; }).filter(Boolean);
    let sw=0, s=0; per.forEach(p=>{ const sh=LAB.decks[p.k].share; sw+=sh; s+=sh*p.lift; });
    const wa=W.get(-1), ba=base.get(-1); let all=null; if(wa&&ba){ const wo=ba.map((v,i)=>v-wa[i]); if(wo[0]+wo[1]+wo[2]>=12) all=adjR(wa)-adjR(wo); }
    return {n, inc, cop, per, lift: sw? s/sw : null, all, have: mine.get(n)||0}; }).filter(x=>x.lift!=null);
  const good=evals.filter(x=>x.lift>.01).sort((a,b)=>b.lift-a.lift).slice(0,10);
  const bad=evals.filter(x=>x.have && x.lift<-.01).sort((a,b)=>a.lift-b.lift).slice(0,5);
  const chip=k=>{ const o=LAB.decks[k]; return `<button type="button" class="lab-tg" data-tg="${k}" aria-pressed="${T.includes(k)}">${spr(o.name)}${esc(o.name)}</button>`; };
  const card=(x, out)=>{ const c=DL.byName(x.n), q=Math.max(1,Math.round(x.cop));
    return `<div class="tc-r${out?' out':''}"><span class="tc-th">${c&&DL.thumb?DL.thumb(c):''}</span><div class="tc-b"><b>${esc(x.n)}</b>
      <small class="src">in ${pct(x.inc)} delle liste ${esc(R.me.name)} · di solito ${String(x.cop).replace('.',',')} ${x.cop>=1.5?'copie':'copia'}${x.all!=null?` · sul meta complessivo ${sgn(x.all)}`:''}</small>
      <div class="tc-per">${x.per.map(p=>`<span class="${p.lift>=0?'up':'dn'}" title="Con la carta ${pct(p.with)} su ${p.gw} partite · senza ${pct(p.without)} su ${p.go}">${spr(LAB.decks[p.k].name)}${sgn(p.lift)} <em>${p.gw}/${p.go}</em></span>`).join('')}</div></div>
      <div class="tc-a"><b class="num ${x.lift>=0?'good':'bad'}">${sgn(x.lift)}</b>${out?`<small>nel tuo mazzo: ${x.have}</small>`:x.have?`<small>nel tuo mazzo: ${x.have}</small>`:c?`<button type="button" class="btn small primary" data-addc="${esc(x.n)}" data-n="${q}">Aggiungi${q>1?' ×'+q:''}</button>`:''}</div></div>`; };
  box.innerHTML = `<div class="lab-who">${spr(R.me.name)}<div><b>${esc(R.me.name)}</b><small class="src">${D.lists.toLocaleString('it-IT')} liste analizzate</small></div>${pick}</div>
    <div class="lab-h"><h3>Bersagli</h3><span class="src">i tuoi punti deboli sono già selezionati · tocca per cambiare</span></div>
    <div class="lab-tgs">${opps.map(chip).join('')}</div>
    ${!T.length?'<div class="empty-state"><b>Scegli almeno un bersaglio</b>Tocca uno o più mazzi qui sopra: il laboratorio cerca le carte che aiutano contro di loro.</div>':`
    <div class="lab-h"><h3>Carte che aiutano</h3><span class="src">risultati con la carta contro senza, nelle liste ${esc(R.me.name)}</span></div>
    <div class="tc-list">${good.length?good.map(x=>card(x,false)).join(''):'<p class="src">Nessuna carta mostra un vantaggio chiaro contro questi bersagli: le liste che la giocano vanno come le altre.</p>'}</div>
    ${bad.length?`<div class="lab-h"><h3>Da valutare se togliere</h3><span class="src">carte del tuo mazzo che vanno peggio contro i bersagli</span></div><div class="tc-list">${bad.map(x=>card(x,true)).join('')}</div>`:''}`}
    <p class="src lab-foot">Per ogni carta confronto le partite contro i bersagli delle liste ${esc(R.me.name)} che la giocano con quelle che non la giocano (smussate verso il 50%). Il numero sotto ogni avversario è “partite con / senza” la carta. È un indizio, non una prova: a volte una carta la gioca semplicemente chi è più bravo, o una variante diversa dello stesso mazzo. Le carte quasi sempre presenti (oltre l’85% delle liste) non compaiono: non c’è abbastanza confronto.</p>`;
}

function open(){
  const d=$('#dlg2'), body=$('#dlg2Body');
  body.innerHTML = `<div class="dlg-h"><div><h2>Laboratorio anti-meta</h2><p class="hint" style="margin:2px 0 0">Come va il mazzo che stai costruendo contro i mazzi più giocati.</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <div class="seg lab-tabs" role="tablist"><button type="button" data-tab="weak" aria-pressed="${tab==='weak'}">Punti deboli</button><button type="button" data-tab="tech" aria-pressed="${tab==='tech'}">Tech</button><button type="button" disabled title="In arrivo">Idee <small>presto</small></button></div>
    <div id="labBody"><p class="src">Carico i dati del meta…</p></div>`;
  d.classList.add('sheet','labdlg'); if(!d.open) d.showModal(); d.addEventListener('close',()=>d.classList.remove('labdlg'),{once:true});
  data().then(L=>{ asId=guess(L); targets=null; draw(); }).catch(()=>{ $('#labBody').innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare i dati del meta: controlla la connessione e riprova.</div>'; });
  body.onchange=e=>{ if(e.target.id==='labAs'){ asId=e.target.value; targets=null; draw(); } };
  body.onclick=e=>{ const s=e.target.closest('[data-s]'); if(s){ sortBy=s.dataset.s; draw(); return; }
    const tb=e.target.closest('[data-tab]'); if(tb){ tab=tb.dataset.tab; body.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x===tb)); draw(); return; }
    const tg=e.target.closest('[data-tg]'); if(tg){ const k=+tg.dataset.tg; targets = targets.includes(k) ? targets.filter(x=>x!==k) : [...targets, k]; drawTech(); return; }
    const ad=e.target.closest('[data-addc]'); if(ad){ const c=DL.byName(ad.dataset.addc); if(c){ const n0=DL.getDeck().cards.length; DL.addCard(c, +ad.dataset.n||1);
      if(DL.getDeck().cards.length===n0){ const why = n0>=60 ? 'Il mazzo ha già 60 carte: togline una prima (vedi sotto “Da valutare se togliere”)' : 'Non si può aggiungere: limite di copie o di ACE SPEC'; ad.outerHTML=`<small class="tc-no">${why}</small>`; } else drawTech(); } return; }
    const go=e.target.closest('[data-goweak]'); if(go){ tab='weak'; body.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.tab==='weak')); draw(); } };
}

/* the button, next to Statistiche */
const b=document.createElement('button'); b.className='tb'; b.id='bLab'; b.type='button'; b.title='Laboratorio anti-meta: come va il mazzo contro il meta';
b.innerHTML='<svg class="i"><use href="#i-lab"/></svg><span class="lbl">Laboratorio</span>';
const st=document.getElementById('bStats'); st.parentNode.insertBefore(b, st.nextSibling);
b.addEventListener('click', open);
App.openLab = open;
})();
