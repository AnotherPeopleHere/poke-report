/* ===== "Segnala un problema", shared by Poke Report and the simulator (which loads it from ../poke-report/assets/).
   A form with the user's message, a screenshot of the page (taken here, or chosen from the gallery) and, from the
   simulator, the whole game; sent to the Edge Function "segnala" (supabase/functions/segnala), which files it as an issue
   in the private GitHub repository of the reports. It also keeps the last technical errors of the page, sent with it.
   Segnala.open({ app:'sim'|'report', version, page, game: () => json|null, log: () => [lines], extra: () => ({}) }) */
(function(){
"use strict";
if(window.Segnala) return;
const here = document.currentScript ? new URL('.', document.currentScript.src).href : '';   // …/poke-report/assets/
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* the last errors of the page */
const errors=[];
const keep = m => { errors.push(`${new Date().toISOString().slice(11,19)} ${String(m).slice(0,600)}`); if(errors.length>15) errors.shift(); };
addEventListener('error', e => keep(`${e.message||'errore'}${e.filename?` (${e.filename.split('/').pop()}:${e.lineno})`:''}`));
addEventListener('unhandledrejection', e => keep(`promessa: ${e.reason && (e.reason.stack||e.reason.message) || e.reason}`));
let capturing=false;
const ce=console.error.bind(console); console.error=(...a)=>{ if(capturing) return ce(...a); try{ keep(a.map(x=>x && x.stack ? x.stack : typeof x==='object' ? JSON.stringify(x) : String(x)).join(' ')); }catch(_){} ce(...a); };

const cfg = () => window.HUB_CONFIG || {};
// the login of Poke Report, if any (same site: the simulator sees it too), to put the name on the report
function userToken(){
  try{ const ref=new URL(cfg().supabaseUrl).hostname.split('.')[0], s=JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`)||'null');
    return s && s.access_token && (!s.expires_at || s.expires_at*1000>Date.now()) ? s.access_token : ''; }catch(_){ return ''; }
}

/* the screenshot: what is on screen now (without this form), as a JPEG of at most 1280 px */
let lib=null;
const loadLib = () => lib || (lib = new Promise((res,rej)=>{ if(window.htmlToImage) return res(window.htmlToImage);
  const s=document.createElement('script'); s.src=here+'vendor/html-to-image-1.11.11.js'; s.onload=()=>res(window.htmlToImage); s.onerror=()=>{ lib=null; rej(new Error('libreria')); }; document.head.appendChild(s); }));
const BLANK='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
// only what can be seen: hidden pages and sections are left out (they do not change the layout), and so are the images
// below the screen (nothing above them moves), otherwise every picture of the site would be downloaded again
function keepNode(n, H){
  if(n.nodeType!==1) return true;
  if(n.id==='sgnDlg' || n.classList.contains('toast') || n.tagName==='SCRIPT' || n.tagName==='DIALOG' && !n.open) return false;
  const cs=getComputedStyle(n); if(cs.display==='none') return false;
  if(n.tagName==='IMG' || n.tagName==='VIDEO'){ const r=n.getBoundingClientRect(); if(r.top>H+50) return false; }
  return true;
}
async function capture(){
  const h2i=await loadLib(); capturing=true; const W=innerWidth, H=innerHeight, k=Math.min(1, 1280/Math.max(W,H)) * Math.min(2, devicePixelRatio||1);
  const bg=getComputedStyle(document.body).backgroundColor;
  const go=h2i.toJpeg(document.body, { quality:.8, pixelRatio:k, width:W, height:H, backgroundColor: bg && bg!=='rgba(0, 0, 0, 0)' ? bg : '#11131b',
    style:{ transform:`translate(${-scrollX}px, ${-scrollY}px)`, transformOrigin:'0 0', margin:'0' }, imagePlaceholder:BLANK, cacheBust:false,
    filter: n => keepNode(n, H), skipFonts:true });
  return Promise.race([go, new Promise((_,rej)=>setTimeout(()=>rej(new Error('tempo scaduto')), 9000))]).finally(()=>{ capturing=false; });
}
// an image chosen by the user (a screenshot of the phone): resized to at most 1600 px
function fromFile(f){ return new Promise((res,rej)=>{ const u=URL.createObjectURL(f), im=new Image();
  im.onload=()=>{ const k=Math.min(1,1600/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=Math.round(im.width*k); c.height=Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg',.82)); };
  im.onerror=()=>{ URL.revokeObjectURL(u); rej(new Error('immagine')); }; im.src=u; }); }

const CSS=`
#sgnDlg{border:1px solid var(--line);background:var(--panel,var(--bg));color:var(--fg);border-radius:18px;padding:0;width:min(560px,calc(100vw - 24px));max-height:calc(100dvh - 24px);box-shadow:0 20px 60px rgba(0,0,0,.45)}
#sgnDlg::backdrop{background:rgba(0,0,0,.55)}
#sgnDlg form{padding:18px;display:flex;flex-direction:column;gap:12px;font:14px/1.45 Inter,system-ui,sans-serif}
#sgnDlg h2{margin:0;font:800 20px Outfit,Inter,system-ui,sans-serif}
#sgnDlg .sg-h{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
#sgnDlg .sg-x{flex:none;width:32px;height:32px;border-radius:50%;border:1px solid var(--line);background:var(--sunk,transparent);color:var(--fg);cursor:pointer}
#sgnDlg p{margin:0}
#sgnDlg .sg-mute{color:var(--muted);font-size:13px}
#sgnDlg textarea{width:100%;box-sizing:border-box;min-height:120px;resize:vertical;border-radius:12px;border:1px solid var(--line);background:var(--sunk,transparent);color:var(--fg);padding:10px 12px;font:inherit}
#sgnDlg textarea:focus{outline:2px solid var(--accent);outline-offset:1px}
#sgnDlg .sg-shot{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--sunk,transparent)}
#sgnDlg .sg-shot .sg-img{flex:none;width:72px;height:96px;border-radius:8px;background:var(--line) center/contain no-repeat;display:grid;place-items:center;color:var(--muted);font-size:11px;text-align:center}
#sgnDlg .sg-shot .sg-c{display:flex;flex-direction:column;gap:6px;min-width:0}
#sgnDlg label.sg-chk{display:flex;gap:8px;align-items:flex-start;cursor:pointer}
#sgnDlg label.sg-chk input{margin-top:3px;accent-color:var(--accent)}
#sgnDlg .sg-pick{align-self:flex-start;border:1px solid var(--line);background:transparent;color:var(--fg);border-radius:9px;padding:5px 10px;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer}
#sgnDlg .sg-a{display:flex;gap:8px;justify-content:flex-end}
#sgnDlg .sg-a button{min-height:40px;border-radius:10px;padding:0 16px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;border:1px solid var(--line);background:transparent;color:var(--fg)}
#sgnDlg .sg-a .sg-send{background:var(--accent);color:var(--accent-fg);border-color:transparent}
#sgnDlg .sg-a button:disabled{opacity:.55;cursor:default}
#sgnDlg .sg-err{color:#e5484d;font-weight:600;font-size:13px}
#sgnDlg .sg-ok{text-align:center;padding:12px 4px}
#sgnDlg .sg-ok b{display:block;font:800 19px Outfit,Inter,system-ui,sans-serif;margin:6px 0}
@media (max-width:640px){ #sgnDlg{margin:auto 0 0;width:100%;max-width:100%;border-radius:18px 18px 0 0;max-height:92dvh} #sgnDlg form{padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px))} }`;

let opts={}, shot='', mine=false;
function dlg(){
  let d=document.getElementById('sgnDlg'); if(d) return d;
  const st=document.createElement('style'); st.textContent=CSS; document.head.appendChild(st);
  d=document.createElement('dialog'); d.id='sgnDlg'; d.setAttribute('aria-labelledby','sgnT'); document.body.appendChild(d);
  d.addEventListener('click',e=>{ if(e.target===d) d.close(); });
  return d;
}
function form(){
  const d=dlg(), sim=opts.app==='sim';
  d.innerHTML=`<form method="dialog">
    <div class="sg-h"><div><h2 id="sgnT">Segnala un problema</h2><p class="sg-mute">Qualcosa non funziona o si comporta in modo strano? Raccontacelo: arriva direttamente a chi sviluppa il sito.</p></div><button class="sg-x" type="button" data-sg="close" aria-label="Chiudi">✕</button></div>
    <textarea id="sgnMsg" maxlength="5000" placeholder="Cosa stavi facendo e cosa è successo? Per esempio: “ho giocato Boss’s Orders e la panchina avversaria non si poteva scegliere”."></textarea>
    <div class="sg-shot"><span class="sg-img" id="sgnImg">Preparo la schermata…</span><div class="sg-c">
      <label class="sg-chk"><input type="checkbox" id="sgnUse" checked disabled><span id="sgnUseL">Allega la schermata</span></label>
      <button type="button" class="sg-pick" data-sg="pick">Scegli un’altra immagine</button><input type="file" id="sgnFile" accept="image/*" hidden></div></div>
    ${sim && opts.game && opts.game() ? `<label class="sg-chk"><input type="checkbox" id="sgnGame" checked><span>Allega la partita (tutte le mosse): così il problema si può rivedere esattamente com’è successo</span></label>` : ''}
    <p class="sg-mute">Insieme al messaggio inviamo la pagina, la versione, il tipo di dispositivo e browser e gli ultimi errori tecnici${userToken()?', con il tuo nome di Poke Report':''}. Niente altro.</p>
    <p class="sg-err" id="sgnErr" hidden></p>
    <div class="sg-a"><button type="button" data-sg="close">Annulla</button><button type="button" class="sg-send" data-sg="send">Invia</button></div></form>`;
  d.querySelector('form').addEventListener('click',onClick);
  d.querySelector('#sgnFile').addEventListener('change',async e=>{ const f=e.target.files && e.target.files[0]; if(!f) return;
    try{ setShot(await fromFile(f), true); }catch(_){ err('Non riesco ad aprire questa immagine'); } });
}
function setShot(url, chosen){
  shot=url||''; mine=!!chosen; const im=document.getElementById('sgnImg'), use=document.getElementById('sgnUse'), l=document.getElementById('sgnUseL'); if(!im) return;
  if(shot){ im.style.backgroundImage=`url("${shot}")`; im.textContent=''; use.disabled=false; use.checked=true; l.textContent=chosen?'Allega l’immagine scelta':'Allega la schermata'; }
  else { im.style.backgroundImage=''; im.textContent='Nessuna schermata'; use.checked=false; use.disabled=true; l.textContent='Nessuna schermata: puoi sceglierne una'; }
}
const err = m => { const e=document.getElementById('sgnErr'); if(!e) return; e.textContent=m||''; e.hidden=!m; };

async function onClick(e){
  const b=e.target.closest('[data-sg]'); if(!b) return; const k=b.dataset.sg;
  if(k==='close') return dlg().close();
  if(k==='pick') return document.getElementById('sgnFile').click();
  if(k!=='send') return;
  const msg=document.getElementById('sgnMsg').value.trim();
  if(msg.length<5){ err('Scrivi due parole su cosa non ha funzionato'); document.getElementById('sgnMsg').focus(); return; }
  err(''); b.disabled=true; b.textContent='Invio…';
  const g=document.getElementById('sgnGame'), safe=f=>{ try{ return f ? f() : null; }catch(_){ return null; } };
  const body={ app:opts.app||'report', message:msg, image: document.getElementById('sgnUse').checked ? shot : '',
    game: g && g.checked ? safe(opts.game) : null, log: safe(opts.log)||[], extra: safe(opts.extra),
    page: (opts.page ? safe(opts.page) : null) || location.pathname.replace(/^.*\/(poke-[^/]+\/)/,'$1')+location.hash, version: opts.version||'',
    ua: navigator.userAgent, screen:`${innerWidth}×${innerHeight} @${Math.round((devicePixelRatio||1)*100)/100}`, lang: navigator.language,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone===true, errors: errors.slice() };
  try{
    const c=cfg(); if(!c.supabaseUrl) throw new Error('config');
    const r=await fetch(c.supabaseUrl.replace(/\/$/,'')+'/functions/v1/segnala', { method:'POST', body:JSON.stringify(body),
      headers:{ 'Content-Type':'application/json', apikey:c.supabaseAnonKey||'', Authorization:'Bearer '+(c.supabaseAnonKey||''), 'x-user-token':userToken() } });
    const j=await r.json().catch(()=>({}));
    if(!r.ok || !j.ok) throw new Error(j.error||'');
    dlg().querySelector('form').innerHTML=`<div class="sg-ok"><div style="font-size:34px">✓</div><b>Grazie, segnalazione inviata!</b><p class="sg-mute">È la numero ${esc(j.n)}: la guardiamo e, se è un errore, lo sistemiamo in uno dei prossimi aggiornamenti.</p></div><div class="sg-a"><button type="button" class="sg-send" data-sg="close">Chiudi</button></div>`;
  }catch(x){
    b.disabled=false; b.textContent='Invia';
    err(x && x.message && x.message!=='config' && !/fetch|network/i.test(x.message) ? x.message : navigator.onLine===false ? 'Sei offline: riprova quando torna la connessione (il messaggio resta qui).' : 'Non riesco a inviarla adesso: riprova tra poco (il messaggio resta qui).');
  }
}

function open(o){
  opts=o||{}; form(); setShot('');
  document.getElementById('sgnImg').textContent='Preparo la schermata…';
  const d=dlg();
  // the screenshot first (what was on screen, without this form), then the form
  const shoot = capture().then(u=>{ if(!mine) setShot(u); }).catch(()=>{ if(!mine) setShot(''); });
  d.showModal(); setTimeout(()=>{ const t=document.getElementById('sgnMsg'); if(t && matchMedia('(pointer: fine)').matches) t.focus(); }, 60);
  return shoot;
}
window.Segnala = { open, errors };
})();
