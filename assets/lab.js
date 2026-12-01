/* ===== Anti-meta lab (deck builder): how the deck you are building does against the decks people play.
   Data: data/lab.json, made every night from the online tournaments of Limitless (scripts/analyze.py):
   each archetype's share of the field and the win-loss-tie of every pairing. Loaded only when the lab is opened.
   Phase 1: "Punti deboli". "Tech" and "Idee" come next. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const K = 12;                                     // virtual games at 50%: a few lucky games do not make a 90% matchup
let LAB = null, asId = '', sortBy = 'risk';
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';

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

function draw(){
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

function open(){
  const d=$('#dlg2'), body=$('#dlg2Body');
  body.innerHTML = `<div class="dlg-h"><div><h2>Laboratorio anti-meta</h2><p class="hint" style="margin:2px 0 0">Come va il mazzo che stai costruendo contro i mazzi più giocati.</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <div class="seg lab-tabs" role="tablist"><button type="button" aria-pressed="true">Punti deboli</button><button type="button" disabled title="In arrivo">Tech <small>presto</small></button><button type="button" disabled title="In arrivo">Idee <small>presto</small></button></div>
    <div id="labBody"><p class="src">Carico i dati del meta…</p></div>`;
  d.classList.add('sheet','labdlg'); if(!d.open) d.showModal(); d.addEventListener('close',()=>d.classList.remove('labdlg'),{once:true});
  data().then(L=>{ asId=guess(L); draw(); }).catch(()=>{ $('#labBody').innerHTML='<div class="empty-state"><b>Dati non disponibili</b>Non riesco a caricare i dati del meta: controlla la connessione e riprova.</div>'; });
  body.onchange=e=>{ if(e.target.id==='labAs'){ asId=e.target.value; draw(); } };
  body.onclick=e=>{ const s=e.target.closest('[data-s]'); if(s){ sortBy=s.dataset.s; draw(); } };
}

/* the button, next to Statistiche */
const b=document.createElement('button'); b.className='tb'; b.id='bLab'; b.type='button'; b.title='Laboratorio anti-meta: come va il mazzo contro il meta';
b.innerHTML='<svg class="i"><use href="#i-lab"/></svg><span class="lbl">Laboratorio</span>';
const st=document.getElementById('bStats'); st.parentNode.insertBefore(b, st.nextSibling);
b.addEventListener('click', open);
App.openLab = open;
})();
