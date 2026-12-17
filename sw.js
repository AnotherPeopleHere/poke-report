/* Service worker.
   1. Offline and instant: the site opens from what it kept on the phone.
      - the page (index.html): from the network when it answers within 3 seconds, otherwise the copy kept here;
      - code, styles, icons and sprites (versioned addresses): kept the first time, then read from here;
      - data (data/*.json): read from here at once and refreshed in the background (if the copy is older than 12 hours,
        the network is tried first for 3 seconds);
      - card pictures and other images: kept once seen (up to 800);
      - Supabase (account, tournaments, group) and anything not GET: always the network, never kept.
   2. Notifications of the live tournament (round, record, timer with play/pause) and those sent by the server. */
const V='pr-v1', SHELL=V+'-shell', DATA=V+'-data', IMG=V+'-img';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c=>c.addAll(['./','index.html']).catch(()=>{}))); });
self.addEventListener('activate', e => e.waitUntil((async()=>{ for(const k of await caches.keys()) if(!k.startsWith(V)) await caches.delete(k); await self.clients.claim(); })()));

const timeout = (p, ms) => Promise.race([p, new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')), ms))]);
async function stamp(res){ const b=await res.clone().blob(), h=new Headers(res.headers); h.set('x-kept-at', String(Date.now())); return new Response(b,{status:res.status, statusText:res.statusText, headers:h}); }
async function trim(name, max){ const c=await caches.open(name), k=await c.keys(); for(let i=0;i<k.length-max;i++) await c.delete(k[i]); }
async function page(req){
  const c=await caches.open(SHELL);
  try{ const r=await timeout(fetch(req), 3000); if(r.ok) c.put('index.html', r.clone()); return r; }
  catch(e){ return (await c.match('index.html')) || (await c.match('./')) || Response.error(); }
}
async function shell(req){
  const c=await caches.open(SHELL), hit=await c.match(req); if(hit) return hit;
  const r=await fetch(req); if(r.ok) c.put(req, r.clone()); return r;
}
async function data(req){
  const c=await caches.open(DATA), key=new URL(req.url); key.search=''; const k=key.href;
  const hit=await c.match(k), age=hit ? Date.now()-(+hit.headers.get('x-kept-at')||0) : Infinity;
  const net=fetch(req).then(async r=>{ if(r.ok) await c.put(k, await stamp(r)); return r; });
  if(hit && age<12*3600e3){ net.catch(()=>{}); return hit; }                       // fresh enough: at once, refreshed behind
  try{ return (await timeout(net.then(r=>r.clone()), 3000)); } catch(e){ if(hit) return hit; return net; }
}
async function image(req){
  const c=await caches.open(IMG), hit=await c.match(req.url); if(hit) return hit;
  try{ const r=await fetch(req.url,{mode:'cors', credentials:'omit'}); if(r.ok){ c.put(req.url, r.clone()); if(Math.random()<.05) trim(IMG, 800); } return r; }
  catch(e){ return fetch(req); }                                                    // no CORS: shown, not kept
}
self.addEventListener('fetch', e => {
  const req=e.request; if(req.method!=='GET' || req.cache==='reload' || req.cache==='no-store') return;
  const u=new URL(req.url);
  if(/supabase\.co$/.test(u.hostname) || u.pathname.endsWith('/sw.js')) return;
  if(req.mode==='navigate') return e.respondWith(page(req));
  if(u.origin===location.origin){
    if(u.pathname.includes('/data/') && u.pathname.endsWith('.json')) return e.respondWith(data(req));
    if(u.pathname.includes('/assets/') || u.pathname.endsWith('.webmanifest')) return e.respondWith(shell(req));
    return;
  }
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(shell(req));
  if(req.destination==='image') return e.respondWith(image(req));
});

const fmt = ms => { const s=Math.ceil(Math.max(0,ms)/1000), m=Math.floor(s/60); return `${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; };
const hhmm = ts => { const d=new Date(ts); return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };
const left = tm => !tm ? 0 : Math.max(0, tm.run ? tm.end-Date.now() : tm.left);
function show(o){
  const d=o.data, tm=d.timer, l=left(tm);
  const time = !tm ? '' : tm.run ? (l>0 ? `⏱ ${fmt(l)} · fine alle ${hhmm(tm.end)}` : '⏱ Tempo scaduto') : (l<tm.dur ? `⏸ In pausa · ${fmt(l)}` : `⏱ ${fmt(l)} · timer fermo`);
  const opts = {...o, body:`Record ${d.rec}${d.last?` · ultimo round: ${d.last}`:''}\n${time}`,
    actions:[{action:'timer', title: tm && tm.run ? '❚❚ Pausa' : '▶ Avvia timer'}, {action:'open', title:'Apri'}]};
  return self.registration.showNotification(`● LIVE · ${d.name} · Round ${d.n}`, opts);
}
async function openApp(id){
  const all = await self.clients.matchAll({type:'window', includeUncontrolled:true});
  const c = all.find(w => w.url.startsWith(self.registration.scope));
  if(c){ await c.focus(); c.postMessage({type:'live', id}); return; }
  await self.clients.openWindow(self.registration.scope + '?live=' + encodeURIComponent(id || '') + '#tornei');
}
// notifications sent by the server (Edge Function "push") while the app may be closed
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Poke Report', { body: d.body || '', tag: d.tag, renotify: true,
    icon: 'assets/icon-192.png', badge: 'assets/favicon-64.png', vibrate: d.vibrate ? [300,120,300,120,600] : undefined,
    data: { group: !!d.group, id: d.id, url: d.url } }));
});
// the app asks for the notification to be drawn (or redrawn)
self.addEventListener('message', e => { if(e.data && e.data.type==='live-note') e.waitUntil(show(e.data.opts)); });
self.addEventListener('notificationclick', e => {
  const n=e.notification, d=n.data||{};
  if(e.action==='timer' && d.timer){
    const now=Date.now(), tm=d.timer, t2 = tm.run ? {...tm, run:false, left:Math.max(0,tm.end-now), at:now} : {...tm, run:true, end:now+left(tm), at:now};
    e.waitUntil((async () => {
      await show({tag:n.tag, renotify:false, silent:true, requireInteraction:true, icon:n.icon, badge:n.badge, data:{...d, timer:t2}});
      (await self.clients.matchAll({type:'window', includeUncontrolled:true})).forEach(c=>c.postMessage({type:'timer', id:d.id, timer:t2}));
      // the timer must reach the server, which rings at the end even with the app closed: only the app can save it, so it
      // comes to the front (or opens) on the live tournament. An app frozen in the background would save it only later.
      await openApp(d.id);
    })());
    return;
  }
  n.close();
  // a page to open (a shared game of the simulator: ../poke-sim/?partita=…), next to the site
  if(d.url){ const u=new URL(d.url, self.registration.scope).href; e.waitUntil((async()=>{ const all=await self.clients.matchAll({type:'window', includeUncontrolled:true}); const c=all.find(w=>w.url.startsWith(self.registration.scope));
    if(c){ await c.focus(); if(c.navigate){ try{ await c.navigate(u); return; }catch(_){} } } await self.clients.openWindow(u); })()); return; }
  if(d.group){ e.waitUntil((async()=>{ const all=await self.clients.matchAll({type:'window', includeUncontrolled:true}); const c=all.find(w=>w.url.startsWith(self.registration.scope));
    if(c){ await c.focus(); c.navigate && c.navigate(self.registration.scope+'#gruppo').catch(()=>{}); return; } await self.clients.openWindow(self.registration.scope+'#gruppo'); })()); return; }   // a friend's round
  e.waitUntil(openApp(d.id));
});
