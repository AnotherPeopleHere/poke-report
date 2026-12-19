/* ===== Anonymous usage counter (needs supabase/stats.sql).
   Only daily totals are sent: how many times the site is opened (app or browser, phone or computer), which pages are seen
   and a few actions. No account, address, device id or exact time: nothing that tells who did what, and nothing is kept on
   the phone for it. Browsers that ask not to be tracked (Global Privacy Control, Do Not Track) are not counted.
   The totals are read only by the accounts in stats_admins, from the "Statistiche" section of the profile. */
(function(){
"use strict";
const CFG = window.HUB_CONFIG || {};
const off = !CFG.supabaseUrl || !CFG.supabaseAnonKey || !/github\.io$/.test(location.hostname)   // tests and local copies: not counted
  || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
let bag = {}, timer = 0;
function flush(){
  clearTimeout(timer); timer = 0;
  const items = Object.entries(bag).map(([key, c]) => { const [k, n] = key.split('|'); return {k, n, c}; }); bag = {};
  if(!items.length) return;
  try{ fetch(CFG.supabaseUrl + '/rest/v1/rpc/count_usage', { method:'POST', keepalive:true,
    headers:{ 'Content-Type':'application/json', apikey:CFG.supabaseAnonKey, Authorization:'Bearer ' + CFG.supabaseAnonKey },
    body: JSON.stringify({items: items.slice(0, 30)}) }).catch(()=>{}); }catch(_){}
}
function add(k, n){
  if(off) return; n = String(n||'').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32); if(!n) return;
  bag[k+'|'+n] = Math.min(20, (bag[k+'|'+n]||0) + 1);
  if(!timer) timer = setTimeout(flush, 5000);
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', flush);

/* an action: App.count('allenati') */
App.count = name => add('act', name);
/* the opening, then every page shown (not the same page twice in a row) */
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
const android = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
add('open', android ? 'android-telefono' : (app ? 'app' : 'browser') + '-' + (phone ? 'telefono' : 'computer'));
let last = '';
App.on(w => { if(w === 'page' && App.page && App.page !== last){ last = App.page; add('page', App.page); } });

/* ---------- the "Statistiche" section of the profile (only for stats_admins) ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PAGE = {home:'Home', deck:'Mazzi', meta:'Meta', consigli:'Consigli', lab:'Laboratorio', news:'Notizie', tornei:'Tornei', gruppo:'Gruppo', metafy:'Metafy'};
const ACT = {allenati:'Allenati (simulatore)', torneo_live:'Torneo live avviato', importa_mazzo:'Mazzo importato (testo)', importa_foto:'Mazzo importato (foto)', lab_carta:'Carta cercata nel Lab', proxy_pdf:'Proxy stampate (PDF)'};
const OPEN = {'android-telefono':'App Android', 'app-telefono':'App installata · telefono', 'app-computer':'App installata · computer', 'browser-telefono':'Browser · telefono', 'browser-computer':'Browser · computer'};
let admin = null;
App.statsAdmin = async () => {
  if(!App.sb || !App.Store.user) return false;
  if(admin && admin.id === App.Store.user.id) return admin.ok;
  const {data} = await App.sb.from('stats_admins').select('user_id').eq('user_id', App.Store.user.id).maybeSingle();
  admin = {id: App.Store.user.id, ok: !!data}; return admin.ok;
};
const day = d => d.toLocaleDateString('it-IT', {day:'numeric', month:'short'});
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function bars(rows, names){
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<ul class="st-rank">${rows.map(([k, n]) => `<li><span class="st-l">${esc(names[k] || k)}</span><span class="st-bar"><i style="width:${Math.max(2, n/max*100).toFixed(1)}%"></i></span><b>${n}</b></li>`).join('')}</ul>`;
}
App.openStats = async () => {
  const d = document.getElementById('dlg'), body = document.getElementById('dlgBody');
  body.innerHTML = `<div class="dlg-h"><h2>Statistiche</h2><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div><p class="hint">Caricamento…</p>`;
  d.classList.add('sheet', 'stdlg'); d.addEventListener('close', () => d.classList.remove('sheet', 'stdlg'), {once:true});
  d.showModal();
  const since = new Date(); since.setDate(since.getDate() - 29);
  const {data, error} = await App.sb.from('usage_daily').select('day,kind,name,n').gte('day', iso(since)).limit(5000);
  if(error){ body.querySelector('.hint').textContent = 'Non riesco a leggere i conteggi: hai eseguito supabase/stats.sql?'; return; }
  const sum = (kind) => { const m = {}; data.filter(r => r.kind === kind).forEach(r => m[r.name] = (m[r.name]||0) + r.n); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const perDay = {}; data.filter(r => r.kind === 'open').forEach(r => perDay[r.day] = (perDay[r.day]||0) + r.n);
  const days = []; for(let i = 0; i < 30; i++){ const x = new Date(since); x.setDate(since.getDate() + i); days.push([iso(x), perDay[iso(x)]||0, x]); }
  const tot = days.reduce((a, x) => a + x[1], 0), today = days[29][1], week = days.slice(23).reduce((a, x) => a + x[1], 0);
  const max = Math.max(1, ...days.map(x => x[1]));
  const pages = sum('page'), acts = sum('act'), opens = sum('open');
  // the pages never seen in these 30 days are listed too, with 0: those are the interesting ones
  Object.keys(PAGE).forEach(k => { if(!pages.some(p => p[0] === k)) pages.push([k, 0]); });
  body.innerHTML = `<div class="dlg-h"><div><h2>Statistiche</h2><p class="hint">Ultimi 30 giorni · conteggi anonimi: aperture e pagine, non persone.</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <div class="st-body">
    <div class="st-tiles"><div><b>${today}</b><span>aperture oggi</span></div><div><b>${week}</b><span>ultimi 7 giorni</span></div><div><b>${tot}</b><span>ultimi 30 giorni</span></div></div>
    <section class="pf-sec"><h3>Aperture al giorno</h3>
      ${tot ? `<div class="st-days" role="img" aria-label="Aperture al giorno negli ultimi 30 giorni: in tutto ${tot}">${days.map(([k, n, x]) => `<span class="st-d" tabindex="0" title="${day(x)}: ${n} ${n===1?'apertura':'aperture'}"><i style="height:${n ? Math.max(4, n/max*100).toFixed(1) : 0}%"></i></span>`).join('')}</div>
      <div class="st-axis"><span>${day(days[0][2])}</span><span>oggi</span></div><p class="st-cap hint" aria-live="polite">Tocca un giorno per vedere il numero.</p>` : '<p class="hint">Ancora nessuna apertura contata: i conteggi partono da quando hai eseguito stats.sql.</p>'}
    </section>
    <section class="pf-sec"><h3>Pagine viste</h3>${bars(pages, PAGE)}</section>
    ${acts.length ? `<section class="pf-sec"><h3>Azioni</h3>${bars(acts, ACT)}</section>` : ''}
    ${opens.length ? `<section class="pf-sec"><h3>Da dove si apre</h3>${bars(opens, OPEN)}</section>` : ''}
    <details class="st-table"><summary>Tabella per giorno</summary><table><thead><tr><th>Giorno</th><th>Aperture</th></tr></thead><tbody>${days.slice().reverse().map(([k, n, x]) => `<tr><td>${day(x)}</td><td>${n}</td></tr>`).join('')}</tbody></table></details>
    </div>`;
  // phones have no hover: tapping (or focusing) a day writes its number under the chart
  const cap = body.querySelector('.st-cap'), dd = body.querySelector('.st-days');
  if(dd && cap){ const say = e => { const s = e.target.closest('.st-d'); if(!s) return; dd.querySelectorAll('.st-d').forEach(x => x.classList.toggle('on', x === s)); cap.textContent = s.title; };
    dd.addEventListener('click', say); dd.addEventListener('focusin', say); dd.addEventListener('pointerover', say); }
};
})();
