/* ===== Language level and glossary.
   "Linguaggio": Semplice (terms are underlined and explained, plain-language conclusions first) or Esperto (straight to
   the numbers, terms not underlined but still explained on tap). Saved in the preferences (all devices), default Semplice
   for new users. App.gl(key, text) marks a term; tapping it opens a one-line explanation with an example. */
(function(){
"use strict";
const esc = App.esc;
const G = {
  meta:['Meta','I mazzi più giocati in questo momento, e quanto vincono. “Contro il meta” vuol dire contro i mazzi che incontrerai più spesso.'],
  archetipo:['Archetipo','Una “famiglia” di mazzi costruiti attorno agli stessi Pokémon principali. Esempio: tutte le liste con Dragapult ex come attaccante sono l’archetipo Dragapult.'],
  matchup:['Matchup','Come va un mazzo contro un altro mazzo preciso. “Matchup sfavorevole” = di solito perdi più di quanto vinci.'],
  mirror:['Mirror','La partita contro lo stesso archetipo che giochi tu (Dragapult contro Dragapult).'],
  tech:['Tech','Una carta inserita in poche copie per un motivo preciso, di solito per battere un mazzo specifico.'],
  lista:['Lista','L’elenco delle 60 carte di un mazzo, con il numero di copie di ognuna.'],
  bo1:['Bo1','“Best of one”: il round è una sola partita. Si usa nei tornei più piccoli.'],
  bo3:['Bo3','“Best of three”: vince il round chi vince 2 partite su 3. Si usa nei tornei più importanti.'],
  id:['ID','“Intentional Draw”: i due giocatori si accordano per un pareggio, di solito all’ultimo round per entrare entrambi nel top cut.'],
  bye:['BYE','Un round senza avversario (per esempio se i giocatori sono dispari): conta come una vittoria.'],
  topcut:['Top cut','Dopo i round svizzeri, i migliori (per esempio i primi 8, “Top 8”) giocano la fase a eliminazione diretta.'],
  swiss:['Round svizzeri','La prima fase del torneo: tutti giocano lo stesso numero di round, contro avversari con un record simile.'],
  record:['Record','Vittorie-sconfitte-pareggi. 4-1-1 = 4 vinte, 1 persa, 1 pareggiata.'],
  acespec:['ACE SPEC','Carte molto forti: se ne può avere solo una in tutto il mazzo.'],
  regola:['Regola (Rule Box)','I Pokémon ex e Mega hanno una “regola”: quando vanno KO l’avversario prende più premi (2 per gli ex, 3 per i Mega ex). Alcune carte funzionano solo su chi ha o non ha una Regola.'],
  premi:['Premi','Le 6 carte messe da parte a inizio partita: ne prendi una (o più) ogni volta che mandi KO un Pokémon avversario. Chi prende l’ultimo vince.'],
  abilita:['Abilità','Un effetto di un Pokémon che non è un attacco: spesso si usa una volta per turno, anche dalla panchina.'],
  oggetto:['Oggetto Pokémon (Tool)','Un Allenatore da attaccare a un tuo Pokémon: resta lì e gli dà un effetto. Ognuno può averne uno solo.'],
  strumento:['Strumento (Item)','Un Allenatore da giocare quante volte vuoi nel tuo turno, per cercare carte, cambiare Pokémon e così via.'],
  aiuto:['Aiuto (Supporter)','Un Allenatore potente: se ne può giocare solo uno per turno.'],
  stadio:['Stadio','Un Allenatore che resta in gioco tra i due giocatori e vale per entrambi, finché non ne arriva un altro.'],
  evoluzione:['Evoluzione','Un Pokémon Fase 1 o Fase 2, che si gioca sopra quello da cui si evolve. Rare Candy permette di passare da Base a Fase 2 saltando la Fase 1.'],
  mulligan:['Mulligan','Se nella mano iniziale non hai nessun Pokémon Base, la rimescoli e ne peschi un’altra: l’avversario pesca una carta in più.'],
  winrate:['Percentuale di vittorie','Su 100 partite, quante ne vince un mazzo. Sopra il 50% vince più di quanto perde.'],
  energia:['Energia speciale','Energie con un effetto in più rispetto a quelle base. Alcune carte le scartano o le puniscono.'],
};
App.GLOSS = G;
// "In parole semplici" box, shown only with the Semplice language
App.plain = html => html && App.lang()==='simple' ? `<div class="lab-plain pl-box"><span class="lp-k">In parole semplici</span><p>${html}</p></div>` : '';
App.names = L => L.map(x=>`<b>${esc(x)}</b>`).join(L.length>2?', ':' e ').replace(/, ([^,]*)$/,' e $1');
// the level: 'simple' or 'expert'
App.lang = () => { const p=App.prefs(); return p.lang || 'simple'; };
App.setLang = v => { App.prefs().lang = v; App.Store.savePrefs(); document.documentElement.dataset.lang = v; App.emit('lang'); };
document.documentElement.dataset.lang = 'simple';
App.on(w=>{ if(w==='data') document.documentElement.dataset.lang = App.lang(); });
App.gl = (key, text) => G[key] ? `<span class="gl" data-gl="${key}" tabindex="0" role="button" aria-label="${esc((text||G[key][0])+': cosa vuol dire')}">${text?esc(text):esc(G[key][0])}</span>` : esc(text||key);

/* the explanation pop-up, next to the term */
const tip=document.createElement('div'); tip.className='gl-tip'; tip.hidden=true; tip.setAttribute('role','tooltip'); document.body.appendChild(tip);
let at=null;
function show(el){
  const g=G[el.dataset.gl]; if(!g) return; at=el;
  tip.innerHTML=`<b>${esc(g[0])}</b><span>${esc(g[1])}</span><button type="button" class="gl-all">Tutto il glossario</button>`;
  const host = el.closest('dialog[open]') || document.body; if(tip.parentNode!==host) host.appendChild(tip);   // above an open pop-up too
  tip.hidden=false; const r=el.getBoundingClientRect(), w=Math.min(300, innerWidth-24);
  tip.style.width=w+'px'; tip.style.left=Math.max(12, Math.min(innerWidth-w-12, r.left+r.width/2-w/2))+'px';
  const h=tip.offsetHeight; tip.style.top=(r.bottom+8+h>innerHeight-12 ? r.top-h-8 : r.bottom+8)+'px';
  requestAnimationFrame(()=>tip.classList.add('on'));
}
function hide(){ if(tip.hidden) return; tip.classList.remove('on'); at=null; setTimeout(()=>{ if(!tip.classList.contains('on')) tip.hidden=true; },150); }
document.addEventListener('click',e=>{ const g=e.target.closest('.gl'); if(g){ e.preventDefault(); e.stopPropagation(); if(at===g) hide(); else show(g); return; }
  if(e.target.closest('.gl-all')){ hide(); glossary(); return; } if(!e.target.closest('.gl-tip')) hide(); }, true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') hide(); if((e.key==='Enter'||e.key===' ') && e.target.classList && e.target.classList.contains('gl')){ e.preventDefault(); show(e.target); } });
addEventListener('scroll',hide,{passive:true,capture:true});

/* the whole glossary */
function glossary(){
  const d=document.getElementById('dlg2'), body=document.getElementById('dlg2Body');
  const L=Object.values(G).sort((a,b)=>a[0].localeCompare(b[0],'it'));
  body.innerHTML=`<div class="dlg-h"><div><h2>Glossario</h2><p class="hint" style="margin:2px 0 0">Le parole da giocatore, spiegate in breve.</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <dl class="gl-list">${L.map(([t,x])=>`<dt>${esc(t)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>`;
  d.classList.add('sheet'); if(!d.open) d.showModal(); d.addEventListener('close',()=>d.classList.remove('sheet'),{once:true});
}
App.glossary = glossary;
})();
