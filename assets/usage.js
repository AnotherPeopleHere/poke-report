/* ===== Meta: the online tournaments and the Japanese City Leagues (data/usage.json, made every day), and the search of the
   decklists by card, with the share of lists that play it in the last 7, 15 or 30 days ===== */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const fold = s => String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’`´]/g,"'").replace(/\s+/g,' ').trim();
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';
const SRC = [['reg','Regional'],['online','Online'],['jp','City League']], DAYS = [7,15,30];
const st = { amore:25, tmore:20, src:'reg', days:7, card:null, csrc:'online', more:30 };
let U = null, loading = null;

/* ---------- the data ---------- */
function load(){
  if(U) return Promise.resolve(U);
  if(!loading) loading = fetch('data/usage.json?v='+Math.floor(Date.now()/36e5)).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }).then(d=>{ U = prep(d); return U; })
    .catch(e=>{ loading = null; throw e; });
  return loading;
}
// the numbers come made (scripts/build_usage.py): here only the ages and the names to search
function prep(d){
  const ref = new Date(d.date+'T12:00'), age = s => Math.round((ref - new Date(s+'T12:00'))/864e5);
  const out = { date:d.date, cards:d.cards, archs:d.archs, src:{} };
  for(const [k, S] of Object.entries(d.src)){
    const tours = S.tours.map(([name, date, players, url, win])=>({ name, date, players, url, win, age:age(date) }));
    const lists = S.lists.map(([t, place, player, arch, W, L, T])=>({ t:tours[t], age:tours[t].age, place, player, arch, rec: k==='online' ? {W, L, T} : null }));
    out.src[k] = { tours, lists, total:S.total, arch:S.arch, card:S.card };
  }
  // the names to search: English, plus the Italian (and other) names of the cards in the pool
  const pool = d.cards.map(([name])=>DL && DL.byName ? DL.byName(name) : null);
  out.search = d.cards.map(([name], i)=>fold(name+' '+(pool[i] && pool[i].lsearch ? pool[i].lsearch : '')+' '+(pool[i] && pool[i].itName ? pool[i].itName : '')));
  out.itName = pool.map(c=>c && c.itName ? c.itName : '');
  out.used = d.cards.map((_, i)=>Object.values(out.src).reduce((n, S)=>n + (S.card[i] ? S.card[i][2] : 0), 0));
  return out;
}
const wi = () => DAYS.indexOf(st.days);
const toursWin = (S, days) => S.tours.filter(t=>t.age < days);

/* ---------- the selectors in the band ---------- */
function drawSel(){
  const box = $('#metaSrc'); if(!box) return;
  box.innerHTML = `<div class="seg ms-src" role="group" aria-label="Fonte dei dati">${SRC.map(([k,l])=>`<button type="button" data-msrc="${k}" aria-pressed="${st.src===k}">${l}</button>`).join('')}</div>
    <div class="seg ms-days" role="group" aria-label="Periodo"${st.src==='reg'?' hidden':''}>${DAYS.map(d=>`<button type="button" data-mdays="${d}" aria-pressed="${st.days===d}" aria-label="${d} giorni">${d}<span class="dw"> giorni</span><span class="dg"> gg</span></button>`).join('')}</div>`;
  $('#pg-meta').dataset.src = st.src;
}

/* ---------- a source: the numbers, the archetypes, the tournaments ---------- */
function archRows(S){
  const w = wi(), rows = Object.entries(S.arch).map(([a, v])=>({ arch:+a, n:v[w][0], top8:v[w][1], win:v[w][2], W:v[w][3], Lo:v[w][4], T:v[w][5] })).filter(r=>r.n);
  return { total:S.total[w], rows:rows.sort((a,b)=>b.n-a.n || b.win-a.win) };
}
const archName = i => { const n = U.archs[i] || 'Altro'; return /^(other|altro)$/i.test(n) ? 'Altri mazzi' : n; };
const spr = n => (DL && DL.archSprites ? DL.archSprites(n) : '') || '';
function drawSource(){
  const box = $('#srcBox'), tb = $('#srcTours'); if(!box || !tb) return;
  if(st.src==='reg'){ box.hidden = tb.hidden = true; return; }
  box.hidden = tb.hidden = false;
  if(!U){ box.innerHTML = tb.innerHTML = '<div class="panel"><p class="src">Carico i tornei…</p></div>'; load().then(drawSource).catch(()=>{ box.innerHTML = tb.innerHTML = '<div class="panel"><div class="empty-state"><b>Dati non raggiungibili</b>Riprova tra poco.</div></div>'; }); return; }
  const S = U.src[st.src], jp = st.src==='jp', A = archRows(S), T = toursWin(S, st.days), top = A.rows[0];
  const winRate = a => a.W+a.Lo+a.T ? a.W/(a.W+a.Lo+a.T) : null;
  const note = jp ? `<p class="ms-note">Il Giappone gioca con le espansioni in anticipo di qualche mese: queste liste dicono dove va il meta, non sono il formato di oggi da noi.</p>` : '';
  const kpis = [['Tornei', T.length, jp ? 'City League giapponesi' : 'online, da 16 giocatori in su'], ['Liste', A.total, jp ? 'top 8 di ogni torneo' : 'pubblicate'],
    ['Archetipi', A.rows.length, 'diversi'], ['Il più giocato', top ? esc(archName(top.arch)) : '—', top ? pct(top.n/A.total,1)+' delle liste' : '']];
  // Archetipi: the numbers and the table
  box.innerHTML = `${note}<div class="kpis ms-kpis">${kpis.map(([l,v,s])=>`<div><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('')}</div>
      <div class="panel ms-arch"><h3>Archetipi <span class="meta">ultimi ${st.days} giorni · ${jp ? 'presenze in top 8' : 'quota delle liste'}</span></h3>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="n">#</th><th>Archetipo</th><th class="n">Liste</th><th style="width:26%">Quota</th>${jp ? '<th class="n" title="Tornei vinti">1°</th>' : '<th class="n" title="Round vinti">Vittorie</th>'}</tr></thead>
        <tbody>${A.rows.slice(0, st.amore).map((a,i)=>{ const w = winRate(a); return `<tr><td class="n rk" data-r="${i+1}">${i+1}</td><td><span class="arch"><span class="dsp">${spr(archName(a.arch))}</span><span class="t">${esc(archName(a.arch))}</span></span></td>
          <td class="n">${a.n}</td><td><span class="bar"><b style="width:${Math.round(a.n/A.rows[0].n*100)}%"></b></span> <span class="num">${pct(a.n/A.total,1)}</span></td>
          <td class="n ${jp ? '' : w==null ? '' : w>=.55 ? 'good' : w<.45 ? 'bad' : ''}">${jp ? (a.win||'—') : w==null ? '—' : pct(w)}</td></tr>`; }).join('')}</tbody></table></div>
        ${A.rows.length > st.amore ? `<button class="btn small ms-more" type="button" data-amore>Mostra tutti (${A.rows.length})</button>` : ''}</div>`;
  // Tornei: every tournament of the period, newest first; a tap opens it here
  const TL = T.slice().sort((a,b)=>b.date.localeCompare(a.date) || b.players-a.players);
  tb.innerHTML = `${note}<div class="panel ms-tours"><h3>${jp ? 'City League' : 'Tornei online'} <span class="meta">${T.length} negli ultimi ${st.days} giorni · tocca un torneo per classifica e liste</span></h3>
        <div class="ms-tl">${TL.slice(0, st.tmore).map(t=>{ const w = t.win >= 0 ? { arch:t.win } : null;
          return `<button type="button" class="ms-t" data-tview="${st.src}:${tid(t.url)}"><span class="ms-d">${esc(App.T && App.T.fmtDate ? App.T.fmtDate(t.date) : t.date)}</span>
            <span class="ms-n"><b>${esc(t.name)}</b><small>${jp ? 'top 8' : `${t.players} giocatori`}${w ? ` · vince ${esc(archName(w.arch))}` : ''}</small></span>${w ? `<span class="dsp">${spr(archName(w.arch))}</span>` : ''}</button>`; }).join('')}</div>
        ${TL.length > st.tmore ? `<button class="btn small ms-more" type="button" data-tmore>Mostra altri (${TL.length - st.tmore})</button>` : ''}</div>`;
}

/* ---------- the search of a card ---------- */
function drawCard(){
  const box = $('#cardBody'); if(!box) return;
  if(!U){ box.innerHTML = '<p class="src">Carico le liste…</p>'; load().then(drawCard).catch(()=>{ box.innerHTML = '<div class="empty-state"><b>Dati non raggiungibili</b>Riprova tra poco.</div>'; }); return; }
  if(st.card==null){ box.innerHTML = `<p class="src">Scrivi il nome di una carta, in inglese o in italiano: vedi in quante liste è giocata negli ultimi 7, 15 e 30 giorni, online e nelle City League, e in quali mazzi.</p>`; return; }
  const ci = st.card, [name, set, num] = U.cards[ci], it = U.itName[ci];
  const c = (DL && DL.BY_KEY && DL.BY_KEY.get(set+'-'+num)) || (DL && DL.byName ? DL.byName(name) : null);
  const stat = (k, d) => { const S = U.src[k], w = DAYS.indexOf(d), c = S.card[ci]; return { n:S.total[w], k: c ? c[w] : 0, avg: c && c[w] ? c[3+w]/c[w] : 0 }; };
  const cell = s => s.n ? `<b class="num">${pct(s.k/s.n, s.k && s.k/s.n<.1?1:0)}</b><small>${s.k}/${s.n} liste</small>${s.k ? `<small>${s.avg.toLocaleString('it-IT',{maximumFractionDigits:1})} copie</small>` : ''}` : '<span class="src">—</span>';
  const S = U.src[st.csrc], w = wi(), C = S.card[ci];
  const archs = C ? Object.entries(C[7]).map(([a, v])=>({ arch:+a, k:v[w], n:(S.arch[a]||[])[w] ? S.arch[a][w][0] : 0, avg: v[2] ? v[3]/v[2] : 0 })).filter(a=>a.k && a.n).sort((a,b)=>b.k-a.k || b.k/b.n-a.k/a.n) : [];
  const lists = []; if(C) for(let i=0;i<C[6].length;i+=2){ const l = S.lists[C[6][i]]; if(l && l.age < st.days) lists.push({ ...l, n:C[6][i+1] }); }
  lists.sort((a,b)=>a.age-b.age || (a.place||99)-(b.place||99));
  const seen = C ? C[w] : 0;
  box.innerHTML = `<div class="uc-head">${c && DL.cardFace ? `<span class="uc-img">${DL.cardFace(c,'')}</span>` : ''}<div><b class="uc-name">${esc(name)}</b>${it && fold(it)!==fold(name) ? `<small class="src">${esc(it)}</small>` : ''}</div></div>
    <div class="tbl-wrap"><table class="tbl uc-tbl"><thead><tr><th>Fonte</th>${DAYS.map(d=>`<th class="n">${d} giorni</th>`).join('')}</tr></thead>
      <tbody>${[['online','Online'],['jp','City League']].map(([k,l])=>`<tr><td><b>${l}</b></td>${DAYS.map(d=>`<td class="n uc-c">${cell(stat(k,d))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="uc-sw"><div class="seg" role="group" aria-label="Fonte delle liste">${[['online','Online'],['jp','City League']].map(([k,l])=>`<button type="button" data-csrc="${k}" aria-pressed="${st.csrc===k}">${l}</button>`).join('')}</div><span class="src">ultimi ${st.days} giorni</span></div>
    ${archs.length ? `<h4 class="uc-h">Chi la gioca</h4><div class="uc-archs">${archs.slice(0, 10).map(a=>`<div class="uc-a"><span class="arch"><span class="dsp">${spr(archName(a.arch))}</span><span class="t">${esc(archName(a.arch))}</span></span>
        <span class="num">${pct(a.k/a.n)}</span><small>${a.k} di ${a.n} liste · ${a.avg.toLocaleString('it-IT',{maximumFractionDigits:1})} copie</small></div>`).join('')}</div>` : `<p class="src">Nessuna lista ${st.csrc==='jp'?'delle City League':'online'} con questa carta negli ultimi ${st.days} giorni.</p>`}
    ${lists.length ? `<h4 class="uc-h">Le liste <span class="src">${seen > lists.length ? `le ${lists.length} più recenti di ${seen}` : lists.length}</span></h4><div class="uc-lists">${lists.slice(0, st.more).map(l=>`<button type="button" class="uc-l" data-tview="${st.csrc}:${tid(l.t.url)}" data-tvfocus="${esc(l.player)}">
        <span class="uc-p num">${l.place ? l.place+'°' : '—'}</span><span class="uc-n"><span class="arch"><span class="dsp">${spr(archName(l.arch))}</span><span class="t"><b>${esc(archName(l.arch))}</b></span></span>
        <small>${esc(l.player)} · ${esc(l.t.name)} · ${esc(App.T && App.T.fmtDate ? App.T.fmtDate(l.t.date) : l.t.date)}${l.rec ? ` · ${l.rec.W}-${l.rec.L}-${l.rec.T}` : ''}</small></span><span class="uc-x num">×${l.n}</span></button>`).join('')}</div>
      ${lists.length > st.more ? `<button type="button" class="btn small" data-cmore style="margin-top:8px">Mostra altre (${lists.length - st.more})</button>` : ''}` : ''}`;
}
// suggestions while typing: the cards that appear in the lists, by English or Italian name
function suggest(q){
  const box = $('#cardSug'); if(!box) return;
  const f = fold(q); if(f.length < 2 || !U){ box.hidden = true; box.innerHTML = ''; return; }
  const hits = []; U.search.forEach((s, i)=>{ if(s.includes(f)) hits.push(i); });
  const sorted = hits.map(i=>({ i, u:U.used[i], st:fold(U.cards[i][0]).startsWith(f) })).sort((a,b)=>b.st-a.st || b.u-a.u).slice(0, 8);
  box.innerHTML = sorted.length ? sorted.map(x=>`<button type="button" data-ucard="${x.i}"><b>${esc(U.cards[x.i][0])}</b>${U.itName[x.i] && fold(U.itName[x.i])!==fold(U.cards[x.i][0]) ? `<small>${esc(U.itName[x.i])}</small>` : ''}<span class="src">${x.u} liste</span></button>`).join('')
    : '<p class="src">Nessuna carta trovata nelle liste degli ultimi 30 giorni.</p>';
  box.hidden = false;
}

/* ---------- one tournament, on the same page: the standings and the decklists that were shared ----------
   Online: asked to play.limitlesstcg.com when it is opened (its API is open to the browser). City League and Regional:
   data/tours/<src>-<id>.json, made every day (scripts/build_tours.py). */
const TV = { cache:new Map(), cur:null, open:-1, q:'', view:(()=>{ try{ return localStorage.getItem('pr.tvView')==='img' ? 'img' : 'list'; }catch(e){ return 'list'; } })() };
const tid = url => (String(url).match(/tournaments?\/(?:jp\/)?([0-9a-f]+)/i) || [])[1] || '';
async function tourData(src, id){
  const k = src+':'+id; if(TV.cache.has(k)) return TV.cache.get(k);
  let d;
  if(src==='online'){
    const r = await fetch(`https://play.limitlesstcg.com/api/tournaments/${id}/standings`); if(!r.ok) throw new Error(r.status);
    const st = await r.json(), T = U && U.src.online.tours.find(t=>tid(t.url)===id);
    d = { name:T ? T.name : 'Torneo online', date:T ? T.date : '', url:`https://play.limitlesstcg.com/tournament/${id}/standings`, players:st.length,
      rows: st.map(x=>[x.placing || 0, x.name || x.player || '', x.country || '', (x.deck && x.deck.name) || '', (x.deck && x.deck.icons) || [],
        x.decklist ? Object.entries(x.decklist).flatMap(([type, L])=>(L||[]).map(c=>`${c.count}|${c.name}|${c.set||''}|${c.number||''}|${type}`)) : null,
        x.record ? [x.record.wins||0, x.record.losses||0, x.record.ties||0] : null, !!x.drop]) };
  } else {
    const r = await fetch(`data/tours/${src}-${id}.json?v=${Math.floor(Date.now()/36e5)}`); if(!r.ok) throw new Error(r.status);
    d = await r.json();
  }
  d.rows.sort((a,b)=>(a[0]||9999)-(b[0]||9999));
  TV.cache.set(k, d); return d;
}
const flag = cc => cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c=>0x1F1E6 + c.charCodeAt(0) - 65)) : '';
const TYPES = [['pokemon','Pokémon'],['trainer','Allenatori'],['energy','Energie']];
const parseRow = L => (L||[]).map(x=>{ const [n, name, set, num, type] = x.split('|'); return { n:+n, name, set, num, type:(type||'').toLowerCase().startsWith('poke') ? 'pokemon' : (type||'').toLowerCase().startsWith('energ') ? 'energy' : 'trainer' }; });
const listText = cards => TYPES.map(([k, l])=>{ const L = cards.filter(c=>c.type===k); return L.length ? `${l==='Allenatori'?'Trainer':l==='Energie'?'Energy':'Pokémon'}: ${L.reduce((s,c)=>s+c.n,0)}\n`+L.map(c=>`${c.n} ${c.name}${c.set ? ` ${c.set} ${c.num}` : ''}`).join('\n') : ''; }).filter(Boolean).join('\n\n');
function tvDlg(){
  let d = document.getElementById('tvDlg'); if(d) return d;
  d = document.createElement('dialog'); d.id = 'tvDlg'; d.className = 'tv'; document.body.appendChild(d);
  d.addEventListener('click', e=>{ if(e.target === d) d.close(); });
  return d;
}
async function openTour(src, id, focus){
  const d = tvDlg(); TV.cur = { src, id }; TV.open = -1; TV.q = '';
  d.innerHTML = `<div class="tv-h"><div><span class="tv-src">${src==='online'?'Online':src==='jp'?'City League':'Regional'}</span><b>Carico il torneo…</b></div><button type="button" class="xclose" data-tvclose aria-label="Chiudi">✕</button></div>`;
  if(!d.open) d.showModal();
  try{ const t = await tourData(src, id); if(focus != null){ TV.open = t.rows.findIndex(r=>r[1]===focus); } drawTour(t); }
  catch(e){ d.querySelector('b').textContent = 'Non riesco ad aprire il torneo: riprova tra poco'; }
}
function drawTour(t, keep){
  const d = tvDlg(), src = TV.cur.src, f = fold(TV.q), sc = d.querySelector('.tv-rows'), top = sc ? sc.scrollTop : 0;
  const rows = t.rows.map((r, i)=>({ r, i })).filter(({ r })=>!f || fold(r[1]+' '+r[3]).includes(f));
  const nList = t.rows.filter(r=>r[5] && r[5].length).length;
  d.innerHTML = `<div class="tv-top"><div class="tv-h"><div><span class="tv-src">${src==='online'?'Online':src==='jp'?'City League':'Regional'}</span><b>${esc(t.name)}</b>
      <small>${esc(App.T && App.T.fmtDate && t.date ? App.T.fmtDate(t.date) : t.date)} · ${t.players} giocatori · ${nList} ${nList===1?'lista condivisa':'liste condivise'}${t.shop ? ' · '+esc(t.shop) : ''}</small>
      <a class="link" href="${esc(t.url)}" target="_blank" rel="noopener">su Limitless ↗</a></div><button type="button" class="xclose" data-tvclose aria-label="Chiudi">✕</button></div>
    ${t.rows.length > 12 ? `<div class="tv-q"><input type="search" id="tvQ" placeholder="Cerca un giocatore o un mazzo" value="${esc(TV.q)}" autocomplete="off"></div>` : ''}</div>
    <div class="tv-rows">${rows.slice(0, 300).map(({ r, i })=>{ const [place, player, cc, deck, icons, L, rec, drop] = r, has = L && L.length, open = TV.open===i;
      const sp = (DL && DL.archSprites ? DL.archSprites(deck) : '') || (icons && icons.length && DL && DL.iconSprite ? icons.slice(0,2).map(ic=>DL.iconSprite(ic)).join('') : '');
      return `<div class="tv-r${open ? ' open' : ''}${has ? '' : ' nolist'}" data-tvrow="${i}"><button type="button" class="tv-rb" ${has ? '' : 'disabled'} aria-expanded="${open}">
        <span class="tv-p num">${place ? place+'°' : '—'}</span><span class="tv-n"><b>${flag(cc)} ${esc(player)}</b><span class="arch"><span class="dsp">${sp}</span><span class="t">${esc(deck || '—')}</span></span></span>
        <span class="tv-rec num">${rec ? `${rec[0]}-${rec[1]}-${rec[2]}${drop ? ' <small>drop</small>' : ''}` : ''}</span><span class="tv-l">${has ? (open ? '▾' : 'Lista') : ''}</span></button>
        ${open ? listBox(r) : ''}</div>`; }).join('')}
      ${rows.length > 300 ? `<p class="src">Altri ${rows.length - 300} giocatori: cercali per nome.</p>` : ''}
      ${!rows.length ? '<p class="src">Nessun giocatore trovato.</p>' : ''}</div>`;
  const q = d.querySelector('#tvQ'); if(q){ q.oninput = ()=>{ TV.q = q.value; const pos = q.selectionStart; drawTour(t); const q2 = d.querySelector('#tvQ'); q2.focus(); q2.setSelectionRange(pos, pos); }; }
  const rs = d.querySelector('.tv-rows'); if(rs && keep) rs.scrollTop = top;
  const ph = d.querySelector('.tv-png'); if(ph) pngInto(ph, t.rows[TV.open], TV.cur.src+':'+TV.cur.id+':'+TV.open, t);
  const op = d.querySelector('.tv-r.open'); if(op && !keep) op.scrollIntoView({ block:'nearest' });
}
// the picture is made once per list and kept, so searching or reopening does not make it again
function pngInto(ph, r, k, t){
  if(TV.png && TV.png.k===k){ ph.replaceWith(TV.png.el); return; }
  const keys = []; parseRow(r[5]).forEach(c=>{ const pc = DL.BY_KEY.get(c.set+'-'+c.num) || (DL.byName ? DL.byName(c.name) : null); if(pc) for(let i=0;i<c.n;i++) keys.push(pc.key); });
  const el = document.createElement('div'); el.className = 'tv-png'; ph.replaceWith(el);
  DL.imagePanel(el, keys, (r[3] || 'Mazzo')+' - '+r[1], `${keys.length} carte · ${t.name}`);
  TV.png = { k, el };
}
// a decklist: as a list (count, name, print), Pokémon, Trainers, Energy, or as one picture of the whole deck (the same as the deck editor's export)
function listBox(r){
  const cards = parseRow(r[5]), img = TV.view==='img';
  const one = c => { const pc = DL && DL.BY_KEY ? DL.BY_KEY.get(c.set+'-'+c.num) || (DL.byName ? DL.byName(c.name) : null) : null;
    return `<div class="tv-c"${pc ? ` data-zoomkey="${esc(pc.key)}"` : ''}><span class="tv-cn num">${c.n}</span><span>${esc(c.name)}</span><small>${esc(c.set)} ${esc(c.num)}</small></div>`; };
  return `<div class="tv-x${img ? ' img' : ''}"><div class="seg tv-vw" role="group" aria-label="Come vedere la lista"><button type="button" data-tvview="list" aria-pressed="${!img}">Lista</button><button type="button" data-tvview="img" aria-pressed="${img}">Immagini</button></div>
    ${img ? '<div class="tv-png"></div>' : TYPES.map(([k, l])=>{ const L = cards.filter(c=>c.type===k); if(!L.length) return '';
      return `<div class="tv-sec"><h5>${l} <span>${L.reduce((s,c)=>s+c.n,0)}</span></h5>${L.map(one).join('')}</div>`; }).join('')}
    <div class="tv-acts"><button type="button" class="btn primary" data-tvimport>Apri nel creatore di mazzi</button><button type="button" class="btn" data-tvcopy>Copia lista</button></div></div>`;
}
document.addEventListener('click', e=>{
  const d = document.getElementById('tvDlg'); if(!d || !d.contains(e.target)) return;
  if(e.target.closest('[data-tvclose]')){ d.close(); return; }
  const t = TV.cache.get(TV.cur.src+':'+TV.cur.id); if(!t) return;
  const vw = e.target.closest('[data-tvview]'); if(vw){ TV.view = vw.dataset.tvview; try{ localStorage.setItem('pr.tvView', TV.view); }catch(_){} drawTour(t, true); return; }
  const rb = e.target.closest('.tv-rb'); if(rb){ const i = +rb.parentElement.dataset.tvrow; TV.open = TV.open===i ? -1 : i; drawTour(t); return; }
  const row = e.target.closest('[data-tvrow]'); const r = row ? t.rows[+row.dataset.tvrow] : null; if(!r) return;
  const text = listText(parseRow(r[5]));
  if(e.target.closest('[data-tvcopy]')){ (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(()=>App.toast('Lista copiata: incollala in Pokémon TCG Live o nel creatore di mazzi'), ()=>App.toast('Non riesco a copiare: tieni premuto per selezionare')); return; }
  if(e.target.closest('[data-tvimport]')){ d.close(); DL.importList(text, `${r[3] || 'Mazzo'} (${r[1]}, ${t.name})`); location.hash = 'deck'; return; }
  const z = e.target.closest('[data-zoomkey]'); if(z && DL && DL.zoomCard){ const c = DL.BY_KEY.get(z.dataset.zoomkey); if(c) DL.zoomCard(c); }
});
App.openTour = openTour;

/* ---------- events ---------- */
function drawAll(){ drawSel(); drawSource(); drawCard(); }
document.addEventListener('click', e=>{
  const s = e.target.closest('[data-msrc]'); if(s){ st.src = s.dataset.msrc; if(st.src !== 'reg') st.csrc = st.src; st.amore = 25; st.tmore = 20; drawAll(); return; }
  const d = e.target.closest('[data-mdays]'); if(d){ st.days = +d.dataset.mdays; st.tmore = 20; drawAll(); return; }
  const mt = e.target.closest('[data-mt]'); if(mt){ App.metaTab(mt.dataset.mt, true); return; }
  const c = e.target.closest('[data-csrc]'); if(c){ st.csrc = c.dataset.csrc; st.more = 30; drawCard(); return; }
  const u = e.target.closest('[data-ucard]'); if(u){ st.card = +u.dataset.ucard; st.more = 30; const q = $('#cardQ'); if(q) q.value = U.cards[st.card][0]; suggest(''); drawCard(); return; }
  if(e.target.closest('[data-amore]')){ st.amore = 999; drawSource(); return; }
  if(e.target.closest('[data-tmore]')){ st.tmore += 30; drawSource(); return; }
  if(e.target.closest('[data-cmore]')){ st.more += 30; drawCard(); return; }
  const tv = e.target.closest('[data-tview]'); if(tv){ const [src, id] = tv.dataset.tview.split(':'); openTour(src, id, tv.dataset.tvfocus); return; }
  if(!e.target.closest('#cardSug,#cardQ')){ const b = $('#cardSug'); if(b) b.hidden = true; }
});
document.addEventListener('input', e=>{ if(e.target.id !== 'cardQ') return; const q = e.target.value; if(!U){ load().then(()=>suggest($('#cardQ').value)); return; } suggest(q); });
document.addEventListener('focusin', e=>{ if(e.target.id === 'cardQ' && !U) load().then(drawCard).catch(()=>{}); });
App.usageSearch = name => load().then(()=>{ const i = U.cards.findIndex(c=>fold(c[0])===fold(name)); if(i>=0){ st.card = i; const q = $('#cardQ'); if(q) q.value = U.cards[i][0]; drawCard(); } return i >= 0; });
App.on(w=>{ if(w==='page' && App.page==='meta') drawAll(); });
drawAll();
})();
