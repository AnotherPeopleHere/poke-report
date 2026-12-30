/* ===== Novità del sito: what changed on Poke Report, written by hand (only what is worth knowing, not every small fix).
   A button in the header (with a dot while there is something you have not seen) opens the list; the first time the site
   is opened after a big update (big:true) a popup in the middle of the screen shows the biggest one (top:true, or the newest big). To add one: put it at the TOP of NEWS with a
   new id, and bump BUILD in index.html. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const inApp = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const goOf = n => n.go && !(n.go.web && inApp) ? n.go : null;   // web:true: a link for the website only (the app download)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// newest first
const NEWS = [
  { id:'2026-12-30-bot-semplice', date:'2026-12-30', big:true, top:true, title:'Contro il bot si gioca in due tocchi',
    text:'Nel simulatore ora tocchi una carta della mano, sul tavolo si illumina dove può andare e con il secondo tocco la giochi. Vale per Energie, evoluzioni e panchina, e anche per scegliere chi entra quando ti ritiri.',
    items:[
      'Per leggere una carta tienila premuta, oppure toccala e scegli Leggi.',
      'Le carte che puoi giocare hanno il bordo verde. Quando non ti resta altro da fare, “Fine turno” diventa giallo.',
      'Dopo il turno del bot un riassunto ti dice che cosa ha fatto. Con “Rivedi” lo riguardi una mossa alla volta.',
      'Prima di giocare puoi vedere la lista di ogni mazzo in immagini.',
      'In “Liste famose” trovi i primi 8 degli ultimi grandi tornei.',
    ],
    go:{ href:'../poke-sim/', label:'Sfida il bot' } },
  { id:'2026-12-19-proxy', date:'2026-12-19', title:'Proxy da stampare',
    text:'Vuoi provare un mazzo dal vivo prima di comprare le carte? Apri il mazzo, tocca Esporta lista e scegli Proxy: ottieni un PDF da stampare con le carte a grandezza reale, 9 per foglio, pronte da ritagliare e mettere nelle bustine.',
    items:[
      'Con le immagini delle carte, oppure solo testo per consumare meno inchiostro.',
      'Puoi lasciare fuori le Energie base e stampare una sola copia per carta.',
      'Stampa al 100% (“Dimensioni reali”). Le proxy servono solo per provare: non valgono nei tornei ufficiali.',
    ],
    go:{ href:'#deck', label:'Apri i miei mazzi' } },
  { id:'2026-12-19-che-mazzo', date:'2026-12-19', big:true, title:'Che mazzo porto?',
    text:'Prima di un torneo, scegli il mazzo con i numeri: il sito ti dice quanto è probabile arrivare al top cut con ognuno dei mazzi che stai pensando di giocare, contro il meta di adesso.',
    items:[
      'Scegli il torneo (League Cup, torneo grande, Regional) oppure scrivi giocatori, round e top cut.',
      'Confronta fino a 5 mazzi: per ognuno vedi la probabilità di top cut, quanti round vince contro il meta e il matchup a cui fare attenzione.',
      'Conta anche i tuoi round registrati con quel mazzo, non solo i risultati online.',
    ],
    go:{ href:'#tornei', label:'Che mazzo porto?', topcut:true } },
  { id:'2026-12-19-app-pronta', date:'2026-12-19', big:true, title:'Poke Report in tasca: l’app per Android',
    text:'Il prossimo torneo giocalo con Poke Report in tasca: il timer del round ti avvisa anche a schermo spento e sai sempre come stanno andando gli amici.',
    items:[
      'Il timer del round resta nella notifica e suona allo scadere, anche con il telefono in tasca.',
      'Ti arriva un avviso quando un amico registra un round, condivide una partita o commenta la tua, anche ad app chiusa.',
      'Liste, riepiloghi dei tornei e PDF del simulatore si salvano o si mandano in chat con un tocco.',
      'Entri con il link della mail e ritrovi mazzi, tornei e gruppi. Quando esce una versione nuova, te lo dice l’app.',
    ],
    go:{ href:'https://github.com/AnotherPeopleHere/poke-report/releases/latest/download/poke-report.apk', label:'Scarica l’app', web:true } },
  { id:'2026-12-18-apertura', date:'2026-12-18', title:'Nuova apertura e barra in ordine',
    text:'All’apertura il Pokédex è un muro rosso: una Pokéball si disegna attorno alla sfera azzurra, ruota e si apre, poi il muro si divide nelle barre del sito. Si vede una volta al giorno, si salta con un tocco e si spegne dal Profilo. Sul computer, nella barra in alto, guida, segnala, novità e profilo ora stanno in fila a destra.' },
  { id:'2026-12-18-gruppi', date:'2026-12-18', big:true, title:'Più gruppi, ognuno con il suo nome',
    text:'Ora puoi stare in più gruppi, fino a 5: per esempio gli amici di sempre e la lega del giovedì. Nella pagina Gruppo scegli dal menu in alto quale guardare. Dal Profilo entri in un gruppo con il codice di un amico, ne crei uno nuovo, lo rinomini o ne esci. Quando condividi una partita dal simulatore scegli in quale gruppo mandarla.',
    go:{ href:'#gruppo', label:'Apri il profilo', profile:true } },
  { id:'2026-12-18-app-push', date:'2026-12-18', title:'Notifiche dell’app, anche ad app chiusa',
    text:'Nell’app Android ora arrivano le notifiche del gruppo anche quando è chiusa: i round degli amici in torneo, le partite condivise e i commenti. Aggiorna l’app alla 0.5, poi attivale da Profilo → Notifiche con l’app chiusa e prova con il tasto Prova.' },
  { id:'2026-12-18-app-file', date:'2026-12-18', title:'L’app si aggiorna: Scarica e Condividi',
    text:'Nell’app Android ora funzionano Scarica e Condividi: immagini delle liste, riepiloghi dei tornei, registri e PDF del simulatore. I file finiscono in Download/Poke Report. Il tasto Indietro chiude prima le finestre aperte, non l’app.' },
  { id:'2026-12-17-partite-condivise', date:'2026-12-17', big:true, title:'Partite condivise con il gruppo',
    text:'Nel simulatore, dal menu ⋯, puoi condividere una partita con il tuo gruppo. Gli amici la trovano in Gruppo → Partite, la rivedono mossa per mossa, lasciano commenti sulle mosse e possono riprenderla con “Gioca da qui”. Ti arriva una notifica quando qualcuno condivide una partita o commenta la tua.',
    go:{ href:'../poke-sim/', label:'Apri il simulatore' } },
  { id:'2026-12-16-app-android', date:'2026-12-16', big:true, title:'L’app per Android',
    text:'Poke Report ora è anche un’app: il timer del round resta nella notifica e suona anche con il telefono bloccato. Quando esce una versione nuova, te lo dice l’app.',
    go:{ href:'https://github.com/AnotherPeopleHere/poke-report/releases/latest/download/poke-report.apk', label:'Scarica l’app', web:true } },
  { id:'2026-12-06-bot-livelli', date:'2026-12-06', big:true, title:'Il bot ha tre livelli',
    text:'Nel simulatore scegli la difficoltà del bot: Base, Intermedio o Avanzato. Scegli anche il tuo allenatore, e ora le carte si muovono sul tavolo.',
    items:[
      'Il bot è il professore, il rivale o il campione della tua regione: la scegli nel profilo, accanto al Pokémon preferito.',
      'Tocca lo sprite accanto al tuo mazzo per cambiare allenatore.',
    ], go:{ href:'../poke-sim/', label:'Sfida il bot' } },
  { id:'2026-12-06-bot', date:'2026-12-06', big:true, title:'Gioca contro il bot',
    text:'Nel simulatore scegli “Contro il bot”: l’avversario gioca da solo, una mossa alla volta, senza vedere la tua mano. Puoi sempre tornare indietro e riprovare un’altra linea.',
    go:{ href:'../poke-sim/', label:'Sfida il bot' } },
  { id:'2026-12-06-simulatore', date:'2026-12-06', big:true, title:'Il simulatore',
    text:'Una partita vera, con le regole del gioco, in cui giochi entrambi i lati di un matchup: prova sequenze e combo, torna indietro quando vuoi e riprova un’altra linea.',
    items:[
      'Lo trovi nel menu (Simulatore) e nella ruota (Gioca).',
      'Il pulsante “Allenati” nei tuoi mazzi e nel Laboratorio apre il simulatore con il mazzo e l’avversario già scelti.',
      'Gli effetti di tutte le carte delle liste del meta sono automatici: scegli tu i bersagli, al resto pensa il simulatore.',
      'Sul telefono si apre dentro l’app di Poke Report, oppure puoi installarlo come app a parte.',
    ], go:{ href:'../poke-sim/', label:'Apri il simulatore' } },
  { id:'2026-12-04-laboratorio', date:'2026-12-04', big:true, title:'Il Laboratorio del Prof. per tutti',
    text:'Ora è una sezione del menu: studia qualsiasi archetipo del meta o il tuo mazzo, contro chi fatica, quali carte lo aiutano e come sorprendere il meta.',
    items:[
      'Ricerca per carta: in quali mazzi si gioca, se fa vincere di più e con cosa va in coppia.',
      'Scambio premi contro i tuoi punti deboli, nei due sensi.',
      'Linguaggio Semplice o Esperto, come preferisci.',
    ], go:{ href:'#lab', label:'Apri il Laboratorio' } },
  { id:'2026-12-04-offline', date:'2026-12-04', title:'Sito più veloce, anche senza rete',
    text:'Il sito resta sul telefono: si apre all’istante e funziona anche offline, con i dati che si aggiornano da soli appena c’è connessione. Consigli ora è dentro Meta, Notizie e Metafy si aprono dalla Home.' },
  { id:'2026-12-02-notifiche', date:'2026-12-02', title:'Notifiche anche con l’app chiusa',
    text:'Ti avvisiamo quando un amico registra un round e quando finisce il timer del tuo round, anche se il sito è chiuso. Le attivi dal profilo, dove trovi anche “Prova le notifiche”.' },
  { id:'2026-12-01-gruppo-live', date:'2026-12-01', title:'Segui gli amici in diretta',
    text:'Nel Gruppo vedi i tornei degli amici mentre li giocano, round per round, con un avviso a ogni nuovo risultato.' },
  { id:'2026-12-01-mazzi', date:'2026-12-01', title:'Mazzi: controllo e cartelle',
    text:'Il deck builder controlla il mazzo oltre la legalità (Pokémon Base, Aiuti, ricerca, evoluzioni, energie) e dà consigli pratici. I mazzi si ordinano in cartelle e si cercano per nome o per carta, anche in italiano. Al primo accesso il sito chiede quanto giochi e si adatta a te.' },
  { id:'2026-11-28-riepilogo', date:'2026-11-28', title:'Il riepilogo del torneo da condividere',
    text:'A fine torneo (o dallo storico) crei un’immagine con record, mazzo, piazzamento e round. Nel torneo live c’è anche il pulsante Drop.' },
  { id:'2026-11-27-live', date:'2026-11-27', title:'Torneo live',
    text:'Timer del round personalizzabile, con vibrazione e notifica a tempo scaduto; le modifiche fatte senza rete restano sul telefono e partono da sole quando torna la connessione.' },
];
App.NEWS = NEWS;

const KEY='pr.news.seen';
const get = () => { try{ return localStorage.getItem(KEY); }catch(_){ return NEWS[0].id; } };
const unseen = () => { const s=get(), i=NEWS.findIndex(n=>n.id===s); return i<0 ? NEWS.slice() : NEWS.slice(0,i); };
const markSeen = () => { try{ localStorage.setItem(KEY, NEWS[0].id); }catch(_){} mark(); };
const MESI=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const when = d => { const [y,m,g]=d.split('-').map(Number); return `${g} ${MESI[m-1]}${y!==new Date().getFullYear()?' '+y:''}`; };

/* the button in the header, left of the “?” */
const btn=document.createElement('button');
btn.type='button'; btn.id='newsBtn'; btn.className='tour-btn news-btn'; btn.title='Novità del sito'; btn.setAttribute('aria-label','Novità del sito');
btn.innerHTML='<svg class="i"><use href="#i-spark"/></svg>';
const head=document.querySelector('header.site'), tb=document.getElementById('tourBtn');
if(tb) head.insertBefore(btn, tb); else head.appendChild(btn);
// “Segnala un problema” (assets/segnala.js) in the header on the computer; on the phone it is in the menu “Altro”
const bug=document.createElement('button');
bug.type='button'; bug.id='bugBtn'; bug.className='tour-btn bug-btn'; bug.title='Segnala un problema'; bug.setAttribute('aria-label','Segnala un problema');
bug.innerHTML='<svg class="i"><use href="#i-bug"/></svg>';
head.insertBefore(bug, btn);
bug.addEventListener('click',()=>App.report && App.report());
// order on the right of the header, from the right: profile, news, report a problem, guide
{ const acct=document.getElementById('acct'), q=document.getElementById('tourBtn'); [q, bug, btn, acct].forEach(e=>{ if(e) head.appendChild(e); }); }
function mark(){ btn.classList.toggle('new', unseen().length>0); }
mark();
btn.addEventListener('click',()=>open(false));

const entry = (n, fresh) => `<article class="nv-e${fresh?' fresh':''}">
  <div class="nv-m"><time datetime="${n.date}">${when(n.date)}</time>${fresh?'<span class="nv-new">Nuovo</span>':''}</div>
  <h3>${esc(n.title)}</h3><p>${esc(n.text)}</p>
  ${n.items?`<ul>${n.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
  ${goOf(n)?`<a class="btn small${fresh?' primary':''}" href="${esc(n.go.href)}" data-nv-go${n.go.profile?' data-nv-prof':''}${n.go.topcut?' data-nv-tc':''}>${esc(n.go.label)}</a>`:''}</article>`;

// onlyNew: the big news since the last visit (opened by itself), with a link to all the others
function open(onlyNew){
  const d=$('#dlg2'), body=$('#dlg2Body'), fresh=new Set(unseen().map(n=>n.id));
  const list = onlyNew ? NEWS.filter(n=>fresh.has(n.id) && n.big) : NEWS;
  body.innerHTML=`<div class="dlg-h"><div><h2>${onlyNew?'Novità su Poke Report':'Novità del sito'}</h2><p class="hint" style="margin:2px 0 0">${onlyNew?'Cosa è cambiato dall’ultima volta.':'Gli aggiornamenti più importanti, dal più recente.'}</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <div class="nv-list">${list.map(n=>entry(n, fresh.has(n.id))).join('')}</div>
    ${onlyNew?'<div class="nv-foot"><button type="button" class="btn small" data-nv-all>Tutte le novità</button></div>':'<p class="nv-bug hint">Hai trovato qualcosa che non va? <button type="button" class="linkish" data-nv-bug>Segnala un problema</button></p>'}`;
  d.classList.add('sheet','nvdlg'); if(!d.open) d.showModal();
  markSeen();
  d.addEventListener('close',()=>d.classList.remove('sheet','nvdlg'),{once:true});
}
document.addEventListener('click',e=>{
  if(!e.target.closest('#dlg2.nvdlg')) return;
  if(e.target.closest('[data-nv-bug]')){ $('#dlg2').close(); setTimeout(()=>App.report&&App.report(),300); return; }
  if(e.target.closest('[data-nv-all]')){ open(false); $('#dlg2Body').scrollTop=0; return; }
  const a=e.target.closest('[data-nv-go]'); if(a && a.getAttribute('href').startsWith('#')){ $('#dlg2').close(); if(a.hasAttribute('data-nv-prof')) setTimeout(()=>App.accountDialog&&App.accountDialog(), 300); if(a.hasAttribute('data-nv-tc')) setTimeout(()=>App.topCut&&App.topCut(), 300); }
});
App.news = () => open(false);

/* the popup of the biggest news: in the middle of the screen, once per news. The news marked top:true, otherwise the newest big
   one. Someone who opens the site (or the app) for the first time sees it after the welcome; someone who comes back sees it
   after a big update. “Scopri” opens the news (or its page), ✕ (or a tap outside, or Esc) closes it; either way it does not come back. */
const BKEY='pr.news.banner';
const topNews = () => NEWS.find(n=>n.top) || NEWS.find(n=>n.big);
const bannerSeen = id => { try{ return localStorage.getItem(BKEY)===id; }catch(_){ return true; } };
function banner(n){
  if(!n || document.getElementById('nvBanner')) return;
  const go=goOf(n)||{href:'',label:'Scopri'};
  const b=document.createElement('div'); b.id='nvBanner'; b.className='nv-pop';
  b.innerHTML=`<div class="nv-pop-card" role="dialog" aria-modal="true" aria-labelledby="nvPopT" tabindex="-1">
    <button type="button" class="xclose nv-b-x" aria-label="Chiudi" data-nvb-x>✕</button>
    <div class="nv-b-ic"><svg class="i"><use href="#i-spark"/></svg></div>
    <span class="nv-new">Novità</span><b id="nvPopT">${esc(n.title)}</b><p>${esc(n.text)}</p>
    <div class="nv-b-act"><a class="btn primary" href="${esc(go.href||'#')}" data-nvb-go>${esc(go.label)}</a><button type="button" class="btn" data-nvb-all>Tutte le novità</button></div></div>`;
  document.body.append(b);
  const prev=document.activeElement;
  requestAnimationFrame(()=>{ b.classList.add('on'); b.querySelector('.nv-pop-card').focus({preventScroll:true}); });
  const key = e => { if(e.key==='Escape') close(); };
  document.addEventListener('keydown', key);
  function close(){ if(b.classList.contains('out')) return;
    try{ localStorage.setItem(BKEY, n.id); }catch(_){} markSeen();
    document.removeEventListener('keydown', key);
    b.classList.remove('on'); b.classList.add('out'); setTimeout(()=>b.remove(), 260);
    if(prev && prev.focus) try{ prev.focus({preventScroll:true}); }catch(_){}
  }
  b.addEventListener('click',e=>{
    if(e.target===b || e.target.closest('[data-nvb-x]')){ close(); return; }   // tap outside the card closes it too
    if(e.target.closest('[data-nvb-all]')){ close(); open(false); return; }
    const a=e.target.closest('[data-nvb-go]'); if(a){ if(!goOf(n)){ e.preventDefault(); open(false); } close(); if(n.go && n.go.profile) setTimeout(()=>App.accountDialog&&App.accountDialog(), 300); if(n.go && n.go.topcut) setTimeout(()=>App.topCut&&App.topCut(), 300); }
  });
}
let done=false, welcome=false;
function maybe(){ if(done) return;
  let asked=false; try{ asked=!!localStorage.getItem('pr.levelAsked'); }catch(_){ done=true; return; }
  // the very first visit has the welcome (“Quanto giochi?”): the news waits for the next one, never two windows in a row
  if(document.getElementById('boot') || document.querySelector('dialog[open]') || document.querySelector('.tour.on') || (!asked && !App.level())){ if(!asked) welcome=true; setTimeout(maybe, 800); return; }
  done=true;
  if(welcome && asked) return;
  const n=topNews();
  if(n && !bannerSeen(n.id) && (get()==null || unseen().some(x=>x.id===n.id))) banner(n);
  else if(get()==null) markSeen();
}
App.on(w=>{ if(w==='data') setTimeout(maybe, 1400); });
})();
