/* ===== Meta: the online tournaments and the Japanese City Leagues (data/usage.json, made every day), and the search of the
   decklists by card, with the share of lists that play it in the last 7, 15 or 30 days ===== */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = App.esc, DL = window.DeckLab;
const fold = s => String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[’`´]/g,"'").replace(/\s+/g,' ').trim();
const pct = (x, d=0) => (x*100).toLocaleString('it-IT',{maximumFractionDigits:d, minimumFractionDigits:d})+'%';
const SRC = [['reg','Regional'],['online','Online'],['jp','City League']], DAYS = [7,15,30];
const st = { src:'reg', days:7, card:null, csrc:'online', more:30 };
let U = null, loading = null;

/* ---------- the data ---------- */
function load(){
  if(U) return Promise.resolve(U);
  if(!loading) loading = fetch('data/usage.json?v='+Math.floor(Date.now()/36e5)).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }).then(d=>{ U = prep(d); return U; })
    .catch(e=>{ loading = null; throw e; });
  return loading;
}
// every list with its age in days and its cards as a Map (card -> copies)
function prep(d){
  const ref = new Date(d.date+'T12:00'), age = s => Math.round((ref - new Date(s+'T12:00'))/864e5);
  const out = { date:d.date, cards:d.cards, archs:d.archs, src:{} };
  for(const [k, S] of Object.entries(d.src)){
    const tours = S.tours.map(([name, date, players, url])=>({ name, date, players, url, age:age(date) }));
    const lists = S.lists.map(L=>{ const on = k==='online', head = on ? 7 : 4, m = new Map();
      for(let i=head;i<L.length;i+=2) m.set(L[i], (m.get(L[i])||0) + L[i+1]);
      const t = tours[L[0]];
      return { t, age:t.age, place:L[1], player:L[2], arch:L[3], rec: on ? {W:L[4], L:L[5], T:L[6]} : null, cards:m }; });
    out.src[k] = { tours, lists };
  }
  // the names to search: English, plus the Italian (and other) names of the cards in the pool
  out.search = d.cards.map(([name])=>{ const c = DL && DL.byName ? DL.byName(name) : null; return fold(name+' '+(c && c.lsearch ? c.lsearch : '')+' '+(c && c.itName ? c.itName : '')); });
  out.itName = d.cards.map(([name])=>{ const c = DL && DL.byName ? DL.byName(name) : null; return c && c.itName ? c.itName : ''; });
  return out;
}
const inWin = (S, days) => S.lists.filter(l=>l.age < days);
const toursWin = (S, days) => S.tours.filter(t=>t.age < days);

/* ---------- the selectors in the band ---------- */
function drawSel(){
  const box = $('#metaSrc'); if(!box) return;
  box.innerHTML = `<div class="seg ms-src" role="group" aria-label="Fonte dei dati">${SRC.map(([k,l])=>`<button type="button" data-msrc="${k}" aria-pressed="${st.src===k}">${l}</button>`).join('')}</div>
    <div class="seg ms-days" role="group" aria-label="Periodo"${st.src==='reg'?' hidden':''}>${DAYS.map(d=>`<button type="button" data-mdays="${d}" aria-pressed="${st.days===d}">${d} giorni</button>`).join('')}</div>`;
  $('#pg-meta').dataset.src = st.src;
}

/* ---------- a source: the numbers, the archetypes, the tournaments ---------- */
function archRows(S, days){
  const L = inWin(S, days), by = new Map();
  L.forEach(l=>{ const a = by.get(l.arch) || { arch:l.arch, n:0, top8:0, win:0, W:0, Lo:0, T:0 }; a.n++; if(l.place && l.place<=8) a.top8++; if(l.place===1) a.win++;
    if(l.rec){ a.W+=l.rec.W; a.Lo+=l.rec.L; a.T+=l.rec.T; } by.set(l.arch, a); });
  return { total:L.length, rows:[...by.values()].sort((a,b)=>b.n-a.n || b.win-a.win) };
}
const archName = i => U.archs[i] || 'Altro';
const spr = n => (DL && DL.archSprites ? DL.archSprites(n) : '') || '';
function drawSource(){
  const box = $('#srcBox'); if(!box) return;
  if(st.src==='reg'){ box.hidden = true; return; }
  box.hidden = false;
  if(!U){ box.innerHTML = '<div class="panel"><p class="src">Carico i tornei…</p></div>'; load().then(drawSource).catch(()=>{ box.innerHTML = '<div class="panel"><div class="empty-state"><b>Dati non raggiungibili</b>Riprova tra poco.</div></div>'; }); return; }
  const S = U.src[st.src], jp = st.src==='jp', A = archRows(S, st.days), T = toursWin(S, st.days), top = A.rows[0];
  const winRate = a => a.W+a.Lo+a.T ? a.W/(a.W+a.Lo+a.T) : null;
  const kpis = [['Tornei', T.length, jp ? 'City League giapponesi' : 'online, da 16 giocatori in su'], ['Liste', A.total, jp ? 'top 8 di ogni torneo' : 'pubblicate'],
    ['Archetipi', A.rows.length, 'diversi'], ['Il più giocato', top ? esc(archName(top.arch)) : '—', top ? pct(top.n/A.total,1)+' delle liste' : '']];
  box.innerHTML = `${jp ? `<p class="ms-note">Il Giappone gioca con le espansioni in anticipo di qualche mese: queste liste dicono dove va il meta, non sono il formato di oggi da noi.</p>` : ''}
    <div class="kpis ms-kpis">${kpis.map(([l,v,s])=>`<div><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('')}</div>
    <div class="cols-2">
      <div class="panel ms-arch"><h3>Archetipi <span class="meta">ultimi ${st.days} giorni · ${jp ? 'presenze in top 8' : 'quota delle liste'}</span></h3>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="n">#</th><th>Archetipo</th><th class="n">Liste</th><th style="width:26%">Quota</th>${jp ? '<th class="n" title="Tornei vinti">1°</th>' : '<th class="n" title="Round vinti">Vittorie</th>'}</tr></thead>
        <tbody>${A.rows.slice(0, 25).map((a,i)=>{ const w = winRate(a); return `<tr><td class="n rk" data-r="${i+1}">${i+1}</td><td><span class="arch"><span class="dsp">${spr(archName(a.arch))}</span><span class="t">${esc(archName(a.arch))}</span></span></td>
          <td class="n">${a.n}</td><td><span class="bar"><b style="width:${Math.round(a.n/A.rows[0].n*100)}%"></b></span> <span class="num">${pct(a.n/A.total,1)}</span></td>
          <td class="n ${jp ? '' : w==null ? '' : w>=.55 ? 'good' : w<.45 ? 'bad' : ''}">${jp ? (a.win||'—') : w==null ? '—' : pct(w)}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="panel ms-tours"><h3>Tornei recenti <span class="meta">${T.length} negli ultimi ${st.days} giorni</span></h3>
        <div class="ms-tl">${T.slice().sort((a,b)=>b.date.localeCompare(a.date) || b.players-a.players).slice(0, 12).map(t=>{ const w = S.lists.find(l=>l.t===t && l.place===1);
          return `<a class="ms-t" href="${esc(t.url)}" target="_blank" rel="noopener"><span class="ms-d">${esc(App.T && App.T.fmtDate ? App.T.fmtDate(t.date) : t.date)}</span>
            <span class="ms-n"><b>${esc(t.name)}</b><small>${jp ? 'top 8' : `${t.players} giocatori`}${w ? ` · vince ${esc(archName(w.arch))}` : ''}</small></span>${w ? `<span class="dsp">${spr(archName(w.arch))}</span>` : ''}</a>`; }).join('')}</div></div>
    </div>`;
}

/* ---------- the search of a card ---------- */
function drawCard(){
  const box = $('#cardBody'); if(!box) return;
  if(!U){ box.innerHTML = '<p class="src">Carico le liste…</p>'; load().then(drawCard).catch(()=>{ box.innerHTML = '<div class="empty-state"><b>Dati non raggiungibili</b>Riprova tra poco.</div>'; }); return; }
  if(st.card==null){ box.innerHTML = `<p class="src">Scrivi il nome di una carta, in inglese o in italiano: vedi in quante liste è giocata negli ultimi 7, 15 e 30 giorni, online e nelle City League, e in quali mazzi.</p>`; return; }
  const ci = st.card, [name, set, num] = U.cards[ci], it = U.itName[ci];
  const c = (DL && DL.BY_KEY && DL.BY_KEY.get(set+'-'+num)) || (DL && DL.byName ? DL.byName(name) : null);
  const stat = (k, d) => { const L = inWin(U.src[k], d), w = L.filter(l=>l.cards.has(ci)); return { n:L.length, k:w.length, avg: w.length ? w.reduce((s,l)=>s+l.cards.get(ci),0)/w.length : 0 }; };
  const cell = s => s.n ? `<b class="num">${pct(s.k/s.n, s.k/s.n<.1?1:0)}</b><small>${s.k} di ${s.n} liste${s.k ? ` · ${s.avg.toLocaleString('it-IT',{maximumFractionDigits:1})} copie` : ''}</small>` : '<span class="src">—</span>';
  const S = U.src[st.csrc], L = inWin(S, st.days), withC = L.filter(l=>l.cards.has(ci));
  const by = new Map(); L.forEach(l=>{ const a = by.get(l.arch) || { arch:l.arch, n:0, k:0, cp:0 }; a.n++; if(l.cards.has(ci)){ a.k++; a.cp += l.cards.get(ci); } by.set(l.arch, a); });
  const archs = [...by.values()].filter(a=>a.k).sort((a,b)=>b.k-a.k || b.k/b.n-a.k/a.n);
  const lists = withC.slice().sort((a,b)=>a.age-b.age || (a.place||99)-(b.place||99));
  box.innerHTML = `<div class="uc-head">${c && DL.cardFace ? `<span class="uc-img">${DL.cardFace(c,'')}</span>` : ''}<div><b class="uc-name">${esc(name)}</b>${it && fold(it)!==fold(name) ? `<small class="src">${esc(it)}</small>` : ''}</div></div>
    <div class="tbl-wrap"><table class="tbl uc-tbl"><thead><tr><th>Liste che la giocano</th>${DAYS.map(d=>`<th class="n">${d} giorni</th>`).join('')}</tr></thead>
      <tbody>${[['online','Online'],['jp','City League']].map(([k,l])=>`<tr><td><b>${l}</b></td>${DAYS.map(d=>`<td class="n uc-c">${cell(stat(k,d))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="uc-sw"><div class="seg" role="group" aria-label="Fonte delle liste">${[['online','Online'],['jp','City League']].map(([k,l])=>`<button type="button" data-csrc="${k}" aria-pressed="${st.csrc===k}">${l}</button>`).join('')}</div><span class="src">ultimi ${st.days} giorni</span></div>
    ${archs.length ? `<h4 class="uc-h">Chi la gioca</h4><div class="uc-archs">${archs.slice(0, 10).map(a=>`<div class="uc-a"><span class="arch"><span class="dsp">${spr(archName(a.arch))}</span><span class="t">${esc(archName(a.arch))}</span></span>
        <span class="num">${pct(a.k/a.n)}</span><small>${a.k} di ${a.n} liste · ${(a.cp/a.k).toLocaleString('it-IT',{maximumFractionDigits:1})} copie</small></div>`).join('')}</div>` : `<p class="src">Nessuna lista ${st.csrc==='jp'?'delle City League':'online'} con questa carta negli ultimi ${st.days} giorni.</p>`}
    ${lists.length ? `<h4 class="uc-h">Le liste <span class="src">${lists.length}</span></h4><div class="uc-lists">${lists.slice(0, st.more).map(l=>`<a class="uc-l" href="${esc(l.t.url)}" target="_blank" rel="noopener">
        <span class="uc-p num">${l.place ? l.place+'°' : '—'}</span><span class="uc-n"><span class="arch"><span class="dsp">${spr(archName(l.arch))}</span><span class="t"><b>${esc(archName(l.arch))}</b></span></span>
        <small>${esc(l.player)} · ${esc(l.t.name)} · ${esc(App.T && App.T.fmtDate ? App.T.fmtDate(l.t.date) : l.t.date)}${l.rec ? ` · ${l.rec.W}-${l.rec.L}-${l.rec.T}` : ''}</small></span><span class="uc-x num">×${l.cards.get(ci)}</span></a>`).join('')}</div>
      ${lists.length > st.more ? `<button type="button" class="btn small" data-cmore style="margin-top:8px">Mostra altre (${lists.length - st.more})</button>` : ''}` : ''}`;
}
// suggestions while typing: the cards that appear in the lists, by English or Italian name
function suggest(q){
  const box = $('#cardSug'); if(!box) return;
  const f = fold(q); if(f.length < 2 || !U){ box.hidden = true; box.innerHTML = ''; return; }
  const hits = []; U.search.forEach((s, i)=>{ if(s.includes(f)) hits.push(i); });
  const used = i => U.src.online.lists.reduce((n,l)=>n+(l.cards.has(i)?1:0),0) + U.src.jp.lists.reduce((n,l)=>n+(l.cards.has(i)?1:0),0);
  const sorted = hits.map(i=>({ i, u:used(i), st:fold(U.cards[i][0]).startsWith(f) })).sort((a,b)=>b.st-a.st || b.u-a.u).slice(0, 8);
  box.innerHTML = sorted.length ? sorted.map(x=>`<button type="button" data-ucard="${x.i}"><b>${esc(U.cards[x.i][0])}</b>${U.itName[x.i] && fold(U.itName[x.i])!==fold(U.cards[x.i][0]) ? `<small>${esc(U.itName[x.i])}</small>` : ''}<span class="src">${x.u} liste</span></button>`).join('')
    : '<p class="src">Nessuna carta trovata nelle liste degli ultimi 30 giorni.</p>';
  box.hidden = false;
}

/* ---------- events ---------- */
function drawAll(){ drawSel(); drawSource(); drawCard(); }
document.addEventListener('click', e=>{
  const s = e.target.closest('[data-msrc]'); if(s){ st.src = s.dataset.msrc; if(st.src !== 'reg') st.csrc = st.src; drawAll(); return; }
  const d = e.target.closest('[data-mdays]'); if(d){ st.days = +d.dataset.mdays; drawAll(); return; }
  const c = e.target.closest('[data-csrc]'); if(c){ st.csrc = c.dataset.csrc; st.more = 30; drawCard(); return; }
  const u = e.target.closest('[data-ucard]'); if(u){ st.card = +u.dataset.ucard; st.more = 30; const q = $('#cardQ'); if(q) q.value = U.cards[st.card][0]; suggest(''); drawCard(); return; }
  if(e.target.closest('[data-cmore]')){ st.more += 30; drawCard(); return; }
  if(!e.target.closest('#cardSug,#cardQ')){ const b = $('#cardSug'); if(b) b.hidden = true; }
});
document.addEventListener('input', e=>{ if(e.target.id !== 'cardQ') return; const q = e.target.value; if(!U){ load().then(()=>suggest($('#cardQ').value)); return; } suggest(q); });
document.addEventListener('focusin', e=>{ if(e.target.id === 'cardQ' && !U) load().then(drawCard).catch(()=>{}); });
App.usageSearch = name => load().then(()=>{ const i = U.cards.findIndex(c=>fold(c[0])===fold(name)); if(i>=0){ st.card = i; const q = $('#cardQ'); if(q) q.value = U.cards[i][0]; drawCard(); } return i >= 0; });
App.on(w=>{ if(w==='page' && App.page==='meta') drawAll(); });
drawAll();
})();
