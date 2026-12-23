/* ===== Poke Report core: theme, storage (Supabase or this browser), account, router ===== */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
const ls = { get(k,d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
const clone = o => JSON.parse(JSON.stringify(o));

/* theme */
function applyTheme(t){
  if(t==='light'||t==='dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
  document.querySelectorAll('[data-theme-set]').forEach(b=>{ const on=b.dataset.themeSet===t; b.setAttribute('aria-pressed',on); b.setAttribute('aria-checked',on); });
}
applyTheme(ls.get('hub.theme','system'));
$('#theme').addEventListener('click',e=>{ const b=e.target.closest('[data-theme-set]'); if(!b) return; ls.set('hub.theme',b.dataset.themeSet); applyTheme(b.dataset.themeSet); });

/* ---------- Supabase client (only when configured) ---------- */
const CFG = window.HUB_CONFIG || {};
const sb = (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase)
  ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{flowType:'pkce', persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}})
  : null;

/* ---------- archetype names ----------
   The same deck can be typed in many ways ("N's Zoroark", "N’s Zoroark ex", "n's zoroark EX"): compare names by a key
   without case, accents, apostrophe style, punctuation and the "ex" suffix, and show the name used by the meta report. */
const archKey = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’‘`´]/g,"'")
  .replace(/[-_/.,;:+&()]+/g,' ').split(/\s+/).filter(w=>w && w!=='ex').join(' ');
const ARCH = new Map();
['metaData','recoData'].forEach(id=>{ try{ const d=JSON.parse(document.getElementById(id).textContent);
  (Array.isArray(d)?d:d.archetypes||[]).forEach(a=>{ const k=archKey(a.name); if(k && !ARCH.has(k)) ARCH.set(k,a.name); }); }catch(e){} });
const archCanon = s => { const t=String(s||'').trim().replace(/\s+/g,' '), k=archKey(t); if(ARCH.has(k)) return ARCH.get(k);
  // a name typed short ("Zoroark") that is part of exactly one known archetype's name
  const w=k.split(' ').filter(x=>x.length>2 && x!=='mega'); if(!w.length) return t;
  const hits=[...new Set([...ARCH.values()])].filter(n=>{ const nw=archKey(n).split(' '); return w.every(x=>nw.includes(x)) && nw.length<=w.length+1; });
  return hits.length===1 ? hits[0] : t; };
const canonT = t => { if(!t) return t;
  // with a list attached, the archetype comes from the cards (like Limitless); otherwise from the name typed
  const fromList = t.list && window.DeckLab && window.DeckLab.archOf ? window.DeckLab.archOf(t.list, t.deckName) : '';
  if(fromList){ if(t.deckName && archCanon(t.deckName)!==archCanon(fromList)) t.deckTyped=t.deckName; t.deckName=archCanon(fromList); }
  else if(t.deckName) t.deckName=archCanon(t.deckName); (t.rounds||[]).forEach(r=>{ if(r && r.opp) r.opp=archCanon(r.opp); }); return t; };

// save pending preferences when the page is hidden or closed
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') Store.flushPrefs(); });
addEventListener('pagehide',()=>Store.flushPrefs());

// the opening animation greets signed-in users by name: remember it in this browser (it runs before the account loads)
function rememberWho(){ try{ if(Store.user && Store.profile && Store.profile.display_name) localStorage.setItem('pr.who', Store.profile.display_name); }catch(_){} }

/* bottom sheets (dialogs with .sheet) slide down when closed, like they slide up when opened */
(function(){
  const d=document.getElementById('dlg2'); if(!d) return; const nativeClose=d.close.bind(d);
  // phone: sheets slide down; computer: every panel fades and shrinks a little, the reverse of how it opens
  const slide=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches && (d.classList.contains('sheet') || !matchMedia('(max-width:760px)').matches);
  d.close=function(v){ if(!d.open || d.classList.contains('closing')) return; if(!slide()) return nativeClose(v);
    d.classList.add('closing'); setTimeout(()=>{ d.classList.remove('closing'); nativeClose(v); },240); };
  d.addEventListener('cancel',e=>{ if(slide()){ e.preventDefault(); d.close(); } });
  d.addEventListener('submit',e=>{ if(e.target.method==='dialog' && slide()){ e.preventDefault(); d.close(); } });
  d.addEventListener('click',e=>{ if(e.target===d || e.target.closest('button[type=button][value=close]')) d.close(); });
})();

/* ---------- phone bottom navigation: "Altro" sheet ---------- */
function bmoreOpen(open){ const m=document.getElementById('bmore'), b=document.getElementById('bnMore'); if(!m) return;
  if(open){ m.hidden=false; requestAnimationFrame(()=>m.classList.add('open')); } else { m.classList.remove('open'); setTimeout(()=>{ if(!m.classList.contains('open')) m.hidden=true; },220); }
  if(b) b.setAttribute('aria-expanded', open); }
document.addEventListener('click',e=>{
  if(e.target.closest('#bnMore')){ bmoreOpen(document.getElementById('bmore').hidden); return; }
  const m=document.getElementById('bmore'); if(m && !m.hidden && (e.target===m || e.target.closest('#bmore a'))) bmoreOpen(false);
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape') bmoreOpen(false); });

/* ---------- storage ---------- */
const isNet = e => !navigator.onLine || /fetch|network|load failed|timeout|offline/i.test(String((e&&(e.message||e.details))||e));
const Store = {
  mode:'local', user:null, profile:null,
  local(){ return {prefs:ls.get('hub.prefs',null), decks:ls.get('hub.decks',[]), tournaments:ls.get('hub.tournaments',[]).map(canonT)}; },
  async load(){
    if(!sb || !this.user) { this.mode='local'; return this.local(); }
    const uid = this.user.id; this.liveDecks={};
    try{
      const [p,d,t] = await Promise.all([
        sb.from('profiles').select('*').eq('id',uid).maybeSingle(),
        sb.from('decks').select('*').eq('user_id',uid),
        sb.from('tournaments').select('*').eq('user_id',uid)]);
      if(p.error||d.error||t.error) throw (p.error||d.error||t.error);
      this.mode='cloud';
      this.profile = p.data || null;
      const out = {prefs: (p.data && p.data.prefs) || null,
        decks: (d.data||[]).map(r=>({id:r.id, name:r.name, cards:r.cards||[], updated:Date.parse(r.updated_at)||0})),
        tournaments: (t.data||[]).map(r=>canonT({...r.data, id:r.id}))};
      this.offline=false; this.applyOutbox(out); this.splitLive(out);
      if(!this.profile) await this.saveProfile({display_name: (this.user.email||'').split('@')[0], prefs: out.prefs||{}});
      // first sign-in on this browser: move what was stored locally into the account
      const loc = this.local();
      if(!ls.get('hub.migrated.'+uid,false) && (loc.decks.length || loc.tournaments.length)){
        for(const x of loc.decks) if(!out.decks.some(y=>y.id===x.id)){ out.decks.push(x); await this.put('decks',x); }
        for(const x of loc.tournaments) if(!out.tournaments.some(y=>y.id===x.id)){ out.tournaments.push(x); await this.put('tournaments',x); }
        if(!out.prefs && loc.prefs){ out.prefs = loc.prefs; await this.saveProfile({prefs:loc.prefs}); }
        App.toast('Ho copiato sul tuo account i dati che avevi in questo browser.');
      }
      ls.set('hub.migrated.'+uid,true);
      this.cache(out); setTimeout(()=>this.flush(),500);
      return out;
    }catch(e){
      // no connection: the copy of the account kept in this browser, plus what is still waiting to be sent
      const c=ls.get('pr.cache.'+uid,null);
      if(c){ console.warn('offline: using the saved copy', e); this.mode='cloud'; this.offline=true;
        const out={prefs:c.prefs||null, decks:c.decks||[], tournaments:(c.tournaments||[]).map(canonT)}; this.liveDecks=c.liveDecks||{}; this.applyOutbox(out); this.splitLive(out);
        App.toast('Sei offline: uso i dati salvati su questo dispositivo. Le modifiche partono appena torna la rete.'); return out; }
      console.error(e); this.mode='local'; this.failed=true;
      App.toast('Non riesco a leggere i dati dal tuo account: per ora uso quelli di questo browser.');
      return this.local();
    }
  },
  /* ---------- offline: what could not be sent waits in an outbox (in this browser) and leaves as soon as the network is back ---------- */
  liveDecks:{}, offline:false,
  _ob(){ return 'pr.outbox.'+(this.user?this.user.id:''); },
  outbox(){ return ls.get(this._ob(),[]); },
  pending(id){ return this.outbox().some(x=>x.id===id); },
  queue(op){ const q=this.outbox().filter(x=>!(x.coll===op.coll && x.id===op.id)); q.push(op); ls.set(this._ob(),q); this.cacheSoon(); App.emit('sync'); },
  applyOutbox(out){ this.outbox().forEach(op=>{ const L=out[op.coll]; if(!L) return; const i=L.findIndex(x=>x.id===op.id);
    if(op.del){ if(i>=0) L.splice(i,1); } else if(i>=0) L[i]=op.coll==='tournaments'?canonT(op.obj):op.obj; else L.push(op.coll==='tournaments'?canonT(op.obj):op.obj); }); },
  // the private copy of the deck of a live tournament is a hidden row of "decks" (only you can read your decks)
  splitLive(out){ out.decks.filter(d=>String(d.id).startsWith('live:')).forEach(d=>{ this.liveDecks[d.id.slice(5)]={deckId:(d.cards||[])[0]||'', deckName:d.name||''}; });
    // and the notes of the simulator (one hidden row per deck, simnotes:<deck>): they are not decks
    out.decks=out.decks.filter(d=>!String(d.id).startsWith('live:') && !String(d.id).startsWith('simnotes:')); },
  cache(out){ if(this.mode!=='cloud'||!this.user) return; const D=out||App.data; ls.set('pr.cache.'+this.user.id,{prefs:D.prefs, decks:D.decks, tournaments:D.tournaments, liveDecks:this.liveDecks}); },
  _ct:null, cacheSoon(){ clearTimeout(this._ct); this._ct=setTimeout(()=>this.cache(),400); },
  async send(op){ const uid=this.user.id;
    if(op.del){ const {error}=await sb.from(op.coll).delete().eq('user_id',uid).eq('id',op.id); return error; }
    const obj=op.obj; let row;
    if(op.coll==='decks') row={user_id:uid, id:obj.id, name:obj.name, cards:obj.cards, updated_at:new Date().toISOString()};
    else { const {id, ...data} = clone(obj); row={user_id:uid, id, date:obj.date||null, data, updated_at:new Date().toISOString()}; }
    const {error} = await sb.from(op.coll).upsert(row, {onConflict:'user_id,id'}); return error; },
  _fl:false,
  async flush(){ if(this.mode!=='cloud'||!this.user||this._fl) return; const q=this.outbox(); if(!q.length) return; this._fl=true; let sent=0;
    for(const op of q){ let err; try{ err=await this.send(op); }catch(e){ err=e; }
      if(err){ if(isNet(err)){ console.warn(err); continue; }   // still offline: try again later
        op.tries=(op.tries||0)+1;   // refused by the server: a few more tries, then it is dropped (it would never go through)
        if(op.tries<5){ ls.set(this._ob(), this.outbox().map(x=>x.coll===op.coll&&x.id===op.id&&x.at===op.at?{...x,tries:op.tries}:x)); console.warn(err); continue; }
        console.error('dropped',op,err); }
      sent++; ls.set(this._ob(), this.outbox().filter(x=>!(x.coll===op.coll&&x.id===op.id&&x.at===op.at))); }
    this._fl=false; if(sent){ this.offline=false; App.emit('sync'); if(!this.outbox().length) App.toast('Sincronizzato: le modifiche fatte offline sono state inviate.'); } },
  async put(coll, obj){
    if(this.mode==='cloud'){
      this.cacheSoon();
      let err; try{ err=await this.send({coll, id:obj.id, obj}); }catch(e){ err=e; }
      if(err){ console.error(err); this.queue({coll, id:obj.id, obj:clone(obj), at:Date.now()});
        if(isNet(err)) App.toast('Sei offline: salvato su questo dispositivo, lo invio appena torna la rete.');
        else App.toast('Non sono riuscito a salvare: riprovo da solo tra poco.');
        return 'queued'; }
      return true;
    }
    ls.set('hub.'+coll, App.data[coll]); return true;
  },
  async del(coll, id){
    if(this.mode==='cloud'){
      this.cacheSoon();
      let err; try{ err=await this.send({coll, id, del:true}); }catch(e){ err=e; }
      if(err){ console.error(err); this.queue({coll, id, del:true, at:Date.now()}); App.toast(isNet(err)?'Sei offline: lo elimino appena torna la rete.':'Non sono riuscito a eliminare: riprovo da solo tra poco.'); return 'queued'; }
      return true;
    }
    ls.set('hub.'+coll, App.data[coll]); return true;
  },
  async saveProfile(patch){
    if(!sb || !this.user) return false;
    // only what changes: an old group_code kept in this page must not overwrite the one chosen elsewhere (or a group left)
    const row = {id:this.user.id, ...patch, updated_at:new Date().toISOString()};
    const {data, error} = await sb.from('profiles').upsert(row).select().maybeSingle();
    if(error){ console.error(error); App.toast(/5 gruppi/.test(error.message||'') ? error.message : 'Non sono riuscito a salvare il profilo.'); return false; }
    this.profile = data || {...(this.profile||{}), ...row}; rememberWho(); return true;
  },
  _pt:null,
  savePrefs(){
    clearTimeout(this._pt);
    this._pf = () => { this._pf=null; const snap = clone(App.data.prefs||{});
      if(this.mode==='cloud') this.saveProfile({prefs:snap}); else ls.set('hub.prefs', snap); };
    this._pt = setTimeout(()=>this._pf && this._pf(), 600);
  },
  flushPrefs(){ clearTimeout(this._pt); if(this._pf) this._pf(); },
  async refreshProfile(){ if(!sb || !this.user) return; const {data}=await sb.from('profiles').select('*').eq('id',this.user.id).maybeSingle(); if(data) this.profile=data; },
  /* the groups of the user (supabase/gruppi.sql: up to 5, each with a name). null: that file is not run yet, there is
     only the one code of the profile (multi=false) */
  multi:null, myGroups:null,
  async groups(){
    if(this.mode!=='cloud' || !this.user) return null;
    const r = await sb.from('group_members').select('code,joined_at,groups(name)').eq('user_id', this.user.id).order('joined_at');
    if(r.error){ this.multi=false; this.myGroups=null; return null; }
    this.multi=true; this.myGroups=(r.data||[]).map(x=>({code:x.code, name:(x.groups&&x.groups.name)||x.code})); return this.myGroups;
  },
  groupName(code){ const g=(this.myGroups||[]).find(x=>x.code===code); return g ? g.name : code; },
  /* group: the members of the group shown (profiles.group_code) and their tournaments (row-level security decides what is visible) */
  async group(){
    if(this.mode!=='cloud' || !this.profile || !this.profile.group_code) return null;
    const code=this.profile.group_code;
    await this.groups();
    let q = () => sb.from('profiles').select('id,display_name,share_stats,avatar_url').eq('group_code', code);
    if(this.multi){ const gm=await sb.from('group_members').select('user_id').eq('code', code); if(gm.error) throw gm.error;
      const ids=(gm.data||[]).map(x=>x.user_id); q = () => sb.from('profiles').select('id,display_name,share_stats,avatar_url').in('id', ids.length?ids:[this.user.id]); }
    let m = await q();
    if(m.error && /avatar_url/.test(m.error.message||'')) m = await sb.from('profiles').select('id,display_name,share_stats').eq('group_code', code);
    if(m.error) throw m.error;
    const ids = (m.data||[]).map(x=>x.id);
    const t = ids.length ? await sb.from('tournaments').select('user_id,id,data').in('user_id', ids) : {data:[]};
    if(t.error) throw t.error;
    return {code, groups:this.myGroups, members:m.data||[], tournaments:(t.data||[]).map(r=>canonT({...r.data, id:r.id, user_id:r.user_id}))};
  }
};

const App = window.App = {
  ls, Store, sb, archKey, archCanon, canonT, bmoreOpen, data:{prefs:null, decks:[], tournaments:[]}, page:'home', ready:false,
  _subs:[], on(fn){ this._subs.push(fn); }, emit(what){ this._subs.forEach(f=>{ try{ f(what); }catch(e){ console.error(e); } }); },
  uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,8); },
  toast(msg){ const t=$('#toast'); if(!t) return; t.innerHTML=''; const s=document.createElement('span'); s.textContent=msg; t.appendChild(s); t.hidden=false;
    // over an open pop-up too (the profile, the live tournament): a popover goes on top of it, otherwise it stayed hidden behind
    if(t.showPopover){ try{ t.setAttribute('popover','manual'); if(t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }catch(_){} }
    clearTimeout(App._tt); App._tt=setTimeout(()=>{ t.hidden=true; try{ if(t.matches(':popover-open')) t.hidePopover(); }catch(_){} },3600); },
  prefs(){ if(!this.data.prefs) this.data.prefs={}; return this.data.prefs; },
  esc
};

/* ---------- more groups (supabase/gruppi.sql): join or make one by its code, leave it, rename it, choose the one shown ---------- */
const gErr = e => { const m=(e&&e.message)||''; return /5 gruppi|caratteri|Accedi/.test(m) ? m : 'Non ci sono riuscito: riprova tra poco'; };
App.joinGroup = async (code, name) => {
  code=(code||'').trim().toLowerCase().replace(/\s+/g,'-'); if(!code) return false;
  if(Store.multi===false){ const ok=await Store.saveProfile({group_code:code}); if(ok) App.emit('group'); return ok; }   // gruppi.sql not run yet
  const {data, error} = await sb.rpc('join_group', {p_code:code, p_name:(name||'').trim()||null});
  if(error){ console.error(error); App.toast(gErr(error)); return false; }
  const g=(data&&data[0])||{code, name:code}; await Store.refreshProfile(); await Store.groups();
  App.toast(g.created ? `Gruppo “${g.name}” creato: condividi il codice ${g.code} con i tuoi amici` : `Sei entrato in “${g.name}”`);
  App.emit('group'); return true;
};
App.leaveGroup = async code => {
  const {error} = await sb.from('group_members').delete().eq('user_id', Store.user.id).eq('code', code);
  if(error){ console.error(error); App.toast(gErr(error)); return false; }
  const name=Store.groupName(code); await Store.refreshProfile(); await Store.groups(); App.toast(`Sei uscito da “${name}”`); App.emit('group'); return true;
};
App.renameGroup = async (code, name) => {
  name=(name||'').trim().slice(0,40); if(!name) return false;
  const {error} = await sb.from('groups').update({name}).eq('code', code);
  if(error){ console.error(error); App.toast(gErr(error)); return false; }
  await Store.groups(); App.emit('group'); return true;
};
App.showGroup = async code => { if(!code || (Store.profile||{}).group_code===code) return; if(await Store.saveProfile({group_code:code})) App.emit('group'); };

/* ---------- files inside the Android app: the browser of the app cannot download a file nor open the share sheet, the app
   does it (android-app: FilesPlugin). Outside the app (or an app too old for it) the browser does it as before. ---------- */
App.nativeFiles = () => { const C=window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Files || null; };
const b64Of = blob => new Promise((ok,ko)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(',')[1]||''); r.onerror=ko; r.readAsDataURL(blob); });
// save a file: Download/Poke Report on the phone, the downloads of the browser elsewhere
App.saveFile = async (blob, name) => {
  const F=App.nativeFiles();
  if(F){ try{ const r=await F.save({data:await b64Of(blob), name, mime:blob.type||'application/octet-stream'}); App.toast(r && r.folder ? `Salvato nel telefono: ${r.folder}` : 'Fatto'); }
    catch(e){ console.error(e); App.toast('Non sono riuscito a salvare il file'); } return; }
  const a=document.createElement('a'), u=URL.createObjectURL(blob); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u), 4000);
};
// the share sheet of the phone works for files (always in the app, in the browser when it can)
App.canShareFile = (blob, name) => { if(App.nativeFiles()) return true; try{ return !!(navigator.canShare && navigator.canShare({files:[new File([blob], name, {type:blob.type})]})); }catch(_){ return false; } };
App.shareFile = async (blob, name, {title='Poke Report', text}={}) => {
  const F=App.nativeFiles();
  if(F){ try{ await F.share({data:await b64Of(blob), name, mime:blob.type||'image/png', title, text}); }catch(e){ console.error(e); App.toast('Non sono riuscito ad aprire la condivisione'); } return; }
  try{ await navigator.share({files:[new File([blob], name, {type:blob.type})], title, ...(text?{text}:{})}); }
  catch(e){ if(e && e.name!=='AbortError') App.saveFile(blob, name); }
};
/* the back button of the Android app (android-app: MainActivity) asks this first: true = something was closed, the page stays */
window.__prBack = () => {
  const pop=document.querySelector('#nvBanner [data-nvb-x]'); if(pop){ pop.click(); return true; }
  if(App.wheelBack && App.wheelBack()) return true;
  const m=document.getElementById('bmore'); if(m && !m.hidden){ bmoreOpen(false); return true; }
  const dl=[...document.querySelectorAll('dialog[open]')].pop(); if(dl){ dl.close(); return true; }
  return false;
};

/* ---------- the simulator (../poke-sim/, same site): “Allenati” opens it with the two decks already chosen ----------
   me / opp: {kind:'arch', id} (the typical list of an archetype of the meta) or {name, cards:[card keys]}; opp may be null */
App.train = (me, opp) => {
  App.count && App.count('allenati');
  try{ localStorage.setItem('pokesim.start', JSON.stringify({me, opp:opp||null, at:Date.now()})); }catch(_){}
  location.href = '../poke-sim/#allenati';
};

/* ---------- “Segnala un problema” (assets/segnala.js): the message, a screenshot and the details go to the private repository of the reports ---------- */
App.report = () => { if(!window.Segnala){ App.toast('Non riesco ad aprire le segnalazioni: ricarica la pagina'); return; }
  window.Segnala.open({ app:'report', version: window.PR_BUILD||'', page: () => 'poke-report/#'+(App.page||''), extra: () => ({ level: App.level ? App.level() : '', lang: App.lang ? App.lang() : '' }) }); };

/* ---------- router ---------- */
const PAGES = ['home','deck','meta','consigli','lab','news','tornei','gruppo','metafy'];
function route(){
  let p = location.hash.replace('#','') || 'home';
  if(!PAGES.includes(p)) p='home';
  App.page = p;
  document.querySelectorAll('.page').forEach(s=>s.classList.toggle('on', s.dataset.page===p));
  // Consigli is part of Meta (the switch at the top of both pages): the menu marks Meta
  const navP = p==='consigli' ? 'meta' : p;
  document.querySelectorAll('#sitenav a, #bnav a, #bmore a').forEach(a=>{ if(a.dataset.p===navP) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  // the 5th item shows the current "more" page (its icon and name); on the group page it also opens its sections
  const MORE={gruppo:['i-group','Gruppo'],news:['i-news','Notizie'],consigli:['i-star','Consigli'],metafy:['i-coach','Metafy']};
  const more=document.getElementById('bnMore'); if(more){ const m=MORE[p]; more.classList.toggle('on', !!m); more.classList.toggle('has-sub', p==='gruppo');
    more.querySelector('use').setAttribute('href','#'+(m?m[0]:'i-more')); more.querySelector('.bn-l').textContent = m?m[1]:'Altro'; if(p!=='gruppo') more.querySelector('.bn-sub').textContent=''; }
  const sub=document.getElementById('bmoreSub'); if(sub) sub.hidden = p!=='gruppo';
  bmoreOpen(false);
  document.body.classList.toggle('on-deck', p==='deck');
  moveIndicator(true);
  App.emit('page');
  window.scrollTo({top:0});
}
window.addEventListener('hashchange', route);
document.addEventListener('click',e=>{ const b=e.target.closest('.mc-sw [data-go]'); if(b && location.hash!=='#'+b.dataset.go) location.hash=b.dataset.go; });
// "Annulla" / "Chiudi" always close a dialog, even when a required field is still empty
document.addEventListener('click', e=>{
  const b = e.target.closest('dialog button[value="close"]');
  if(!b) return;
  e.preventDefault(); const d = b.closest('dialog'); if(d && d.open) d.close();
}, true);
// on phones wide tables become one small card per row: give every cell its column title
function labelTables(){
  document.querySelectorAll('table.stack').forEach(t=>{
    const heads=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());
    if(!heads.length) return;
    t.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>{ if(td.dataset.l===undefined) td.dataset.l = td.colSpan>1 ? '' : (heads[i]||''); }));
  });
}
let labelQueued=false;
new MutationObserver(()=>{ if(labelQueued) return; labelQueued=true; requestAnimationFrame(()=>{ labelQueued=false; labelTables(); }); }).observe(document.body,{childList:true,subtree:true});
function moveIndicator(scroll){
  const nav=$('#sitenav'); if(!nav) return;
  let ind=nav.querySelector('.ind'); if(!ind){ ind=document.createElement('span'); ind.className='ind'; ind.setAttribute('aria-hidden','true'); nav.prepend(ind); }
  const a=nav.querySelector('a[aria-current="page"]'); if(!a) return;
  ind.style.width=a.offsetWidth+'px'; ind.style.transform=`translateX(${a.offsetLeft}px)`;
  if(!nav.classList.contains('ready')) requestAnimationFrame(()=>requestAnimationFrame(()=>nav.classList.add('ready')));
  if(scroll && nav.scrollWidth>nav.clientWidth){
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    nav.scrollTo({left:a.offsetLeft-(nav.clientWidth-a.offsetWidth)/2, behavior: reduce?'auto':'smooth'});
  }
}
// keep the indicator on its link when the layout changes (window size, web fonts loading)
window.addEventListener('resize',()=>moveIndicator(false));
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>moveIndicator(false));
App.route = route;

/* ---------- profile photos ---------- */
function hue(s){ let h=0; for(const ch of String(s||'')) h=(h*31+ch.charCodeAt(0))%360; return h; }
// the colour behind the initial of a name: as light as the white letter allows (contrast 4.5), so yellows and greens get darker
function avBg(name){
  const h=hue(name), S=.55, lin=v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4;
  let l=45; for(; l>20; l--){ const L=l/100, a=S*Math.min(L,1-L), f=n=>{ const k=(n+h/30)%12; return lin(L-a*Math.max(-1,Math.min(k-3,9-k,1))); };
    if(1.05/(.2126*f(0)+.7152*f(8)+.0722*f(4)+.05)>=4.6) break; }
  return `hsl(${h} 55% ${l}%)`;
}
window.avBg=avBg;
// a person's photo, or their initial on a colour derived from the name
App.avatar = (name, url, size) => {
  const st = size ? `width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;` : '';
  if(url) return `<img class="av av-img" src="${esc(url)}" alt="" loading="lazy" style="${st}">`;
  return `<span class="av" style="${st}background:${avBg(name)}">${esc(String(name||'?').trim().charAt(0).toUpperCase()||'?')}</span>`;
};
// square-crop and shrink a picture on the device before uploading it (keeps uploads to a few KB)
async function squareImage(file, side, crop){
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height), cv = document.createElement('canvas'); cv.width = cv.height = side;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const c = crop || {x:(bmp.width - s)/2, y:(bmp.height - s)/2, s};   // the square chosen in the editor, or the centre
  ctx.drawImage(bmp, c.x, c.y, c.s, c.s, 0, 0, side, side); if(bmp.close) bmp.close();
  let blob = await new Promise(r => cv.toBlob(r, 'image/webp', .86));
  if(!blob || blob.type !== 'image/webp') blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .88));   // Safari without WebP encoding
  return blob;
}
/* photo editor: drag to move, slider (or wheel / pinch) to zoom; resolves with the square to keep, in pixels of the original */
function cropEditor(file){
  return new Promise(async resolve=>{
    let bmp; try{ bmp = await createImageBitmap(file); }catch(e){ App.toast('Non riesco ad aprire questa immagine'); return resolve(null); }
    const W=bmp.width, H=bmp.height, url=URL.createObjectURL(file), box=document.createElement('div'); box.className='crop';
    box.innerHTML=`<div class="crop-in"><b>Posiziona la foto</b><span class="hint">Trascina per spostarla, usa il cursore per ingrandirla.</span>
      <div class="crop-v"><img src="${url}" alt="" draggable="false"></div>
      <input type="range" class="crop-z" min="1" max="4" step="0.01" value="1" aria-label="Ingrandimento">
      <div class="row"><button type="button" class="btn" data-c="no">Annulla</button><button type="button" class="btn primary" data-c="ok">Usa questa foto</button></div></div>`;
    $('#dlg2Body').appendChild(box);
    const v=box.querySelector('.crop-v'), im=box.querySelector('img'), zr=box.querySelector('.crop-z');
    let V=0, base=1, z=1, ox=0, oy=0;
    const clamp=()=>{ const sc=base*z; ox=Math.min(0,Math.max(V-W*sc,ox)); oy=Math.min(0,Math.max(V-H*sc,oy)); };
    const draw=()=>{ const sc=base*z; clamp(); im.style.width=W*sc+'px'; im.style.height=H*sc+'px'; im.style.transform=`translate(${ox}px,${oy}px)`; };
    const init=()=>{ V=v.clientWidth; base=V/Math.min(W,H); ox=(V-W*base)/2; oy=(V-H*base)/2; draw(); };
    requestAnimationFrame(init);
    const zoomTo=(nz,cx,cy)=>{ nz=Math.min(4,Math.max(1,nz)); const a=base*z, b=base*nz; ox=cx-(cx-ox)*b/a; oy=cy-(cy-oy)*b/a; z=nz; zr.value=z; draw(); };
    zr.addEventListener('input',()=>zoomTo(+zr.value,V/2,V/2));
    v.addEventListener('wheel',e=>{ e.preventDefault(); const r=v.getBoundingClientRect(); zoomTo(z*(e.deltaY<0?1.08:1/1.08),e.clientX-r.left,e.clientY-r.top); },{passive:false});
    const pts=new Map(); let last=null, pinch=0;
    v.addEventListener('pointerdown',e=>{ v.setPointerCapture(e.pointerId); pts.set(e.pointerId,[e.clientX,e.clientY]); last=[e.clientX,e.clientY]; });
    v.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,[e.clientX,e.clientY]);
      if(pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]); if(pinch){ const r=v.getBoundingClientRect(); zoomTo(z*d/pinch,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top); } pinch=d; return; }
      ox+=e.clientX-last[0]; oy+=e.clientY-last[1]; last=[e.clientX,e.clientY]; draw(); });
    const up=e=>{ pts.delete(e.pointerId); pinch=0; if(pts.size===1) last=[...pts.values()][0]; };
    v.addEventListener('pointerup',up); v.addEventListener('pointercancel',up);
    const end=val=>{ box.remove(); URL.revokeObjectURL(url); if(bmp.close) bmp.close(); resolve(val); };
    box.addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if(!b) return; if(b.dataset.c==='no') return end(null);
      const sc=base*z; end({x:-ox/sc, y:-oy/sc, s:V/sc}); });
  });
}
const AVATAR_BUCKET = 'avatars';
const avatarPath = url => { const m = String(url||'').match(/\/storage\/v1\/object\/public\/avatars\/(.+?)(\?|$)/); return m ? decodeURIComponent(m[1]) : null; };
async function uploadAvatar(file, crop){
  if(!/^image\//.test(file.type)) throw new Error('Scegli un file immagine (JPG, PNG, WebP, HEIC…).');
  const blob = await squareImage(file, 256, crop);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${Store.user.id}/avatar-${Date.now()}.${ext}`;
  const up = await sb.storage.from(AVATAR_BUCKET).upload(path, blob, {contentType: blob.type, cacheControl: '31536000', upsert: false});
  if(up.error) throw up.error;
  const url = sb.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  const old = avatarPath(Store.profile && Store.profile.avatar_url);
  const ok = await Store.saveProfile({avatar_url: url});
  if(!ok){ await sb.storage.from(AVATAR_BUCKET).remove([path]); throw new Error('profile'); }
  if(old && old !== path) sb.storage.from(AVATAR_BUCKET).remove([old]);
  return url;
}
async function removeAvatar(){
  const old = avatarPath(Store.profile && Store.profile.avatar_url);
  const ok = await Store.saveProfile({avatar_url: null});
  if(ok && old) await sb.storage.from(AVATAR_BUCKET).remove([old]);
  return ok;
}

/* ---------- account UI ---------- */
function renderAccount(){
  const b=$('#acct');
  if(!sb){ b.innerHTML='<i></i><span>Dati in questo browser</span>'; b.className='sync'; b.title='Accesso non ancora configurato: i dati restano in questo browser.'; return; }
  if(Store.user){ const p=Store.profile||{}, n=p.display_name||Store.user.email; b.className='sync cloud has-av'; b.innerHTML=`${App.avatar(n, p.avatar_url, 26)}<span>${esc(n)}</span>`; b.title='Il tuo profilo e il gruppo'; }
  else { b.className='sync'; b.innerHTML='<i></i><span>Accedi</span>'; b.title='Accedi per salvare i dati sul tuo account e vedere il gruppo'; }
}
/* settings shared by the profile and the sign-in dialog: theme, opening animation, guides */
function settingsHtml(){
  const th=ls.get('hub.theme','system'), intro=ls.get('pr.noIntro',false)!==true;
  return `<section class="pf-sec"><h3>Impostazioni</h3>
    <div class="pf-row"><div><b>Tema</b><span class="hint">Vale su questo dispositivo.</span></div>
      <span class="seg" id="pfTheme">${[['light','i-sun','Chiaro'],['system','i-auto','Sistema'],['dark','i-moon','Scuro']].map(([k,ic,l])=>`<button type="button" data-theme-set="${k}" aria-pressed="${th===k}"><svg class="i"><use href="#${ic}"/></svg>${l}</button>`).join('')}</span></div>
    <label class="switch inline pf-sw" for="pfIntro"><input type="checkbox" id="pfIntro" role="switch"${intro?' checked':''}><span class="track" aria-hidden="true"></span><span><b>Animazione d'apertura</b><small class="hint">Il Pokédex che si apre all'avvio</small></span></label>
    ${'Notification' in window?`<label class="switch inline pf-sw" for="pfNotify"><input type="checkbox" id="pfNotify" role="switch"${ls.get('pr.liveNotify',false)===true&&Notification.permission==='granted'?' checked':''}><span class="track" aria-hidden="true"></span><span><b>Notifiche del torneo live</b><small class="hint">Il round in corso e il record nelle notifiche del telefono</small></span></label>`:''}
    ${App.pushAvailable&&App.pushAvailable()?`<label class="switch inline pf-sw" for="pfPush"><input type="checkbox" id="pfPush" role="switch"${App.pushChecked()?' checked':''}><span class="track" aria-hidden="true"></span><span><b>Notifiche con l’app chiusa</b><small class="hint">I round degli amici in torneo e la fine del timer del tuo round</small></span></label>
      <div class="pf-row"><div><b>Prova le notifiche</b><span class="hint">Ti manda subito una notifica di prova.</span></div><button type="button" class="btn small" id="pfPushTest">Prova</button></div>`:''}
    <label class="switch inline pf-sw" for="pfDot"><input type="checkbox" id="pfDot" role="switch"${ls.get('pr.noTourDot',false)!==true?' checked':''}><span class="track" aria-hidden="true"></span><span><b>Segnala le guide da vedere</b><small class="hint">Il puntino colorato sul “?” delle pagine</small></span></label>
    ${App.barItems?`<div class="pf-row" id="pfBarRow"><div><b>Barra in basso</b><span class="hint">Sul telefono: le quattro scorciatoie ai lati del Menu. Vale su questo dispositivo.</span></div><button type="button" class="btn small" id="pfBarReset">Ripristina</button></div>
      <div class="pf-bar" id="pfBar">${App.barItems().map((k,i)=>`${i===2?'<span class="pf-bar-menu">Menu</span>':''}<select data-slot="${i}" aria-label="Scorciatoia ${i+1}">${Object.entries(App.barSections).map(([v,[,l]])=>`<option value="${v}"${v===k?' selected':''}>${l}</option>`).join('')}</select>`).join('')}</div>`:''}
    <div class="pf-row"><div><b>Quanto giochi</b><span class="hint">Adatta il linguaggio del sito (e le guide automatiche per chi inizia).</span></div>
      <span class="seg" id="pfLevel">${[['new','Inizio'],['friends','Con amici'],['pro','Tornei']].map(([k,l])=>`<button type="button" data-lv-set="${k}" aria-pressed="${(App.level?App.level():'')===k}">${l}</button>`).join('')}</span></div>
    <div class="pf-row"><div><b>Linguaggio</b><span class="hint">Semplice: termini spiegati e conclusioni in parole semplici. Esperto: dritto ai numeri.</span></div>
      <span class="seg" id="pfLang">${[['simple','Semplice'],['expert','Esperto']].map(([k,l])=>`<button type="button" data-lang-set="${k}" aria-pressed="${(App.lang?App.lang():'simple')===k}">${l}</button>`).join('')}</span></div>
    <div class="pf-row"><div><b>Glossario</b><span class="hint">Le parole da giocatore spiegate in breve.</span></div><button type="button" class="btn small" id="pfGloss">Apri</button></div>
    <div class="pf-row"><div><b>Guide delle pagine</b><span class="hint">Segna di nuovo tutte le guide come da vedere.</span></div><button type="button" class="btn small" id="pfTours">Mostra di nuovo</button></div>
    <div class="pf-row"><div><b>Segnala un problema</b><span class="hint">Qualcosa non funziona? Raccontacelo, con una schermata.</span></div><button type="button" class="btn small" id="pfBug">Segnala</button></div>
    <p class="hint" style="margin:0">Per capire dove migliorare il sito contiamo, in forma anonima, quante volte vengono aperte le pagine: solo totali per giorno, nessun dato su chi le apre.</p>
  </section>`;
}
function bindSettings(){
  $('#pfTheme').addEventListener('click',e=>{ const b=e.target.closest('[data-theme-set]'); if(!b) return; ls.set('hub.theme',b.dataset.themeSet); applyTheme(b.dataset.themeSet); });
  $('#pfIntro').addEventListener('change',e=>{ ls.set('pr.noIntro',!e.target.checked); if(e.target.checked){ try{ localStorage.removeItem('pr.wallDay'); }catch(_){} App.toast('La rivedi alla prossima apertura del sito'); } });   // switched on: shown again at the next opening
  $('#pfLang').addEventListener('click',e=>{ const b=e.target.closest('[data-lang-set]'); if(!b||!App.setLang) return; App.setLang(b.dataset.langSet); $('#pfLang').querySelectorAll('[data-lang-set]').forEach(x=>x.setAttribute('aria-pressed',x===b)); });
  $('#pfLevel').addEventListener('click',e=>{ const b=e.target.closest('[data-lv-set]'); if(!b||!App.setLevel) return; App.setLevel(b.dataset.lvSet, false);
    $('#pfLevel').querySelectorAll('[data-lv-set]').forEach(x=>x.setAttribute('aria-pressed',x===b)); $('#pfLang').querySelectorAll('[data-lang-set]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.langSet===App.lang()));
    App.toast('Fatto: linguaggio aggiornato. La Home la cambi da “Personalizza”.'); });
  if($('#pfBar')){ const sels=()=>[...$('#pfBar').querySelectorAll('select')];
    $('#pfBar').addEventListener('change',e=>{ const t=e.target, list=App.barItems(), i=+t.dataset.slot, j=list.indexOf(t.value);
      if(j>=0 && j!==i) list[j]=list[i];   // already in another place: the two swap
      list[i]=t.value; App.setBar(list); sels().forEach((x,k)=>x.value=list[k]); });
    $('#pfBarReset').addEventListener('click',()=>{ App.setBar(null); const d=App.barDefault; sels().forEach((x,k)=>x.value=d[k]); App.toast('Barra ripristinata'); }); }
  $('#pfGloss').addEventListener('click',()=>{ $('#dlg2').close(); setTimeout(()=>App.glossary&&App.glossary(),280); });
  if($('#pfNotify')) $('#pfNotify').addEventListener('change',async e=>{ const ok=App.enableLiveNotify ? await App.enableLiveNotify(e.target.checked) : false; if(e.target.checked && !ok) e.target.checked=false; });
  if($('#pfPushTest')) $('#pfPushTest').addEventListener('click',async()=>{ await App.pushTest(); if($('#pfPush')) $('#pfPush').checked=App.pushOn(); });
  if($('#pfPush')) $('#pfPush').addEventListener('change',async e=>{ const ok=await App.setPush(e.target.checked); if(e.target.checked && !ok) e.target.checked=false; });
  $('#pfDot').addEventListener('change',e=>{ ls.set('pr.noTourDot',!e.target.checked); App.emit('page'); });
  $('#pfBug').addEventListener('click',()=>{ $('#dlg2').close(); setTimeout(()=>App.report(),300); });
  $('#pfTours').addEventListener('click',()=>{ try{ Object.keys(localStorage).filter(k=>k.startsWith('pr.tour.')).forEach(k=>localStorage.removeItem(k)); }catch(_){} App.emit('page'); App.toast('Le guide sono di nuovo da vedere'); });
}
/* the groups in the profile: the list (rename, leave), the group shown, joining or making another one (up to 5) */
const GMAX=5;
async function drawGroups(){
  const box=$('#pfGroups'); if(!box) return;
  let L=null; try{ L=await Store.groups(); }catch(e){}
  if(!$('#pfGroups')) return;
  const p=Store.profile||{};
  if(Store.multi===false){   // the old way: one code in the profile
    box.innerHTML=`<label class="full">Codice del gruppo<input id="pfGroup" maxlength="40" placeholder="es. amici-pokemon-torino" value="${esc(p.group_code||'')}"><small class="src">Chi inserisce lo stesso codice entra nel tuo gruppo e vede la classifica. Sceglilo difficile da indovinare e condividilo solo con i tuoi amici.</small></label>`; return; }
  L=L||[];
  box.innerHTML=`${L.length?`<div class="pf-grps">${L.map(g=>`<div class="pf-row pf-grp" data-code="${esc(g.code)}">
      <div><b>${esc(g.name)}${g.code===p.group_code?' <span class="pf-on">in vista</span>':''}</b><span class="hint">Codice: <span class="mono">${esc(g.code)}</span></span></div>
      <div class="pf-btns">${g.code!==p.group_code?`<button type="button" class="btn small" data-gshow>Mostra</button>`:''}<button type="button" class="btn small" data-gren>Rinomina</button><button type="button" class="btn small" data-gleave>Esci</button></div></div>`).join('')}</div>`
      :'<p class="hint">Non sei ancora in un gruppo.</p>'}
    ${L.length<GMAX?`<div class="pf-join"><b>${L.length?'Entra in un altro gruppo':'Entra in un gruppo'}</b>
      <label>Codice del gruppo<input id="pfJoin" maxlength="40" autocomplete="off" placeholder="es. amici-pokemon-torino"></label>
      <label>Nome <small class="src">(solo se il gruppo è nuovo: lo vedono tutti i membri)</small><input id="pfJoinName" maxlength="40" autocomplete="off" placeholder="es. Lega del giovedì"></label>
      <button type="button" class="btn small primary" id="pfJoinGo">Entra</button>
      <small class="src">Con il codice di un amico entri nel suo gruppo; con un codice nuovo ne crei uno. Sceglilo difficile da indovinare e condividilo solo con chi vuoi.</small></div>`
      :`<p class="hint">Sei in ${GMAX} gruppi, il massimo: esci da uno per entrare in un altro.</p>`}`;
}
document.addEventListener('click', async e=>{
  const box=e.target.closest('#pfGroups'); if(!box) return;
  const row=e.target.closest('.pf-grp'), code=row&&row.dataset.code;
  if(e.target.closest('#pfJoinGo')){ const b=e.target.closest('#pfJoinGo'); if(!$('#pfJoin').value.trim()){ $('#pfJoin').focus(); return; }
    b.disabled=true; if(await App.joinGroup($('#pfJoin').value, $('#pfJoinName').value)) drawGroups(); else b.disabled=false; return; }
  if(e.target.closest('[data-gshow]')){ await App.showGroup(code); drawGroups(); return; }
  if(e.target.closest('[data-gleave]')){ const b=e.target.closest('[data-gleave]');
    if(!b.dataset.confirm){ b.dataset.confirm='1'; b.classList.add('danger'); b.textContent='Confermi?'; setTimeout(()=>{ if(b.isConnected){ delete b.dataset.confirm; b.classList.remove('danger'); b.textContent='Esci'; } },4000); return; }
    if(await App.leaveGroup(code)) drawGroups(); return; }
  if(e.target.closest('[data-gren]')){ const g=(Store.myGroups||[]).find(x=>x.code===code); if(!g) return;
    row.innerHTML=`<label class="pf-ren">Nome del gruppo<input maxlength="40" value="${esc(g.name)}"></label><div class="pf-btns"><button type="button" class="btn small" data-gcancel>Annulla</button><button type="button" class="btn small primary" data-gsave>Salva</button></div>`;
    const i=row.querySelector('input'); i.focus(); i.select(); return; }
  if(e.target.closest('[data-gcancel]')){ drawGroups(); return; }
  if(e.target.closest('[data-gsave]')){ if(await App.renameGroup(code, row.querySelector('input').value)){ App.toast('Nome del gruppo salvato'); drawGroups(); } return; }
});
function accountDialog(){
  const d=$('#dlg2'), body=$('#dlg2Body');
  if(!sb){ body.innerHTML=`<h2>Account</h2><p>L’accesso non è ancora attivo su questo sito: mazzi e tornei restano salvati in questo browser.</p><div class="pf-body" style="margin-top:12px">${settingsHtml()}</div><div class="row"><button class="btn" value="close">Chiudi</button></div>`; d.showModal(); bindSettings(); return; }
  if(!Store.user){
    const inApp = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
    const withCode = false;   // true once the Supabase email shows the code ({{ .Token }}): it needs a custom SMTP server
    body.innerHTML=`<h2>Accedi</h2>
      <p class="hint">${inApp ? 'Inserisci la tua email: ti mandiamo un link per entrare, senza password. Aprilo da questo telefono: se il telefono lo chiede, scegli di aprirlo con Poke Report.' : `Inserisci la tua email: ti mandiamo un link per entrare, senza password. Aprilo su questo stesso dispositivo e browser${withCode ? ', oppure scrivi qui il codice della mail' : ''}.`}</p>
      <div class="form"><label class="full">Email<input id="lgMail" type="email" autocomplete="email" placeholder="nome@esempio.it"></label></div>
      <div class="form lg-code" id="lgCodeBox" hidden><label class="full">Codice della mail<input id="lgCode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456"></label></div>
      <div class="row"><span class="hint" id="lgMsg"></span><button class="btn" value="close">Annulla</button><button class="btn" type="button" id="lgHave"${withCode ? '' : ' hidden'}>Ho già un codice</button><button class="btn primary" type="button" id="lgGo">Mandami il link</button></div>
      <div class="pf-body" style="margin-top:12px">${settingsHtml()}</div>`;
    d.showModal(); bindSettings();
    $('#lgGo').addEventListener('click', async ()=>{
      const email=$('#lgMail').value.trim(); if(!/^\S+@\S+\.\S+$/.test(email)){ $('#lgMsg').textContent='Controlla l’indirizzo email.'; return; }
      if($('#lgGo').dataset.code){ const token=$('#lgCode').value.replace(/\D/g,''); if(token.length<6){ $('#lgMsg').textContent='Il codice ha almeno 6 cifre.'; return; }
        $('#lgGo').disabled=true; $('#lgMsg').textContent='Controllo il codice…';
        const {error} = await sb.auth.verifyOtp({email, token, type:'email'}); $('#lgGo').disabled=false;
        if(error){ $('#lgMsg').textContent = /rate|limit/i.test(error.message) ? 'Troppi tentativi: riprova tra qualche minuto.' : 'Codice non valido o scaduto: controlla le cifre o chiedine uno nuovo.'; return; }
        d.close(); return; }
      $('#lgGo').disabled=true; $('#lgMsg').textContent='Invio in corso…';
      // in the Android app the link comes back to the app (pokereport://login), where the login started
      const {error} = await sb.auth.signInWithOtp({email, options:{emailRedirectTo: inApp ? 'pokereport://login' : location.origin + location.pathname}});
      $('#lgGo').disabled=false;
      if(error){ $('#lgMsg').textContent = /rate|limit/i.test(error.message)?'Troppe richieste: riprova tra qualche minuto.':'Non sono riuscito a inviare la mail: riprova.'; return; }
      $('#lgMsg').textContent = inApp ? 'Fatto! Controlla la posta (anche lo spam) e apri il link: ti riporta qui.' : withCode ? 'Fatto! Controlla la posta (anche lo spam): apri il link o scrivi qui il codice.' : 'Fatto! Controlla la posta (anche lo spam) e apri il link.';
      if(withCode) codeStep();
    });
    // the code of the email: the same login as the link, typed on this device (in the app the link would open the browser)
    const codeStep = () => { $('#lgCodeBox').hidden=false; $('#lgHave').hidden=true; const g=$('#lgGo'); g.textContent='Entra'; g.dataset.code='1'; $('#lgCode').focus(); };
    $('#lgHave').addEventListener('click',()=>{ if(!/^\S+@\S+\.\S+$/.test($('#lgMail').value.trim())){ $('#lgMsg').textContent='Scrivi prima la tua email.'; $('#lgMail').focus(); return; } $('#lgMsg').textContent=''; codeStep(); });
    $('#lgCode').addEventListener('keydown',e=>{ if(e.key==='Enter') $('#lgGo').click(); });
    return;
  }
  const p=Store.profile||{};
  body.innerHTML=`<div class="dlg-h"><div class="pf-head"><div class="pf-av" id="pfAv">${App.avatar(p.display_name||Store.user.email, p.avatar_url, 64)}</div>
      <div><h2>${esc(p.display_name||'Il tuo profilo')}</h2><p class="hint">${esc(Store.user.email)}</p></div></div>
      <button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <div class="pf-body">
    <section class="pf-sec"><h3>Profilo</h3>
      <div class="pf-row"><div><b>Foto</b><span class="hint">La vedono i tuoi amici nel gruppo, ritagliata al centro.</span><span class="hint" id="pfAvMsg" aria-live="polite"></span></div>
        <div class="pf-btns"><label class="btn small" for="pfFile"><svg class="i"><use href="#i-img"/></svg><span id="pfPick">${p.avatar_url?'Cambia':'Scegli'}</span></label>
          <input type="file" id="pfFile" accept="image/*" hidden><button class="btn small" type="button" id="pfRm"${p.avatar_url?'':' hidden'}>Rimuovi</button></div></div>
      <div class="form">
      <label class="full">Nome visibile agli amici<input id="pfName" maxlength="40" value="${esc(p.display_name||'')}"></label>
      <label class="full">Pokémon preferito <small class="src">(compare all'apertura, accanto ai titoli e nel menu a ruota)</small>
        <span class="pf-mon"><span id="pfMonPrev"></span><input id="pfMon" list="pfMonList" autocomplete="off" placeholder="Cerca un Pokémon (nome italiano o inglese)…" value="${esc((App.prefs().favMon||{}).n||'')}"><button type="button" class="btn small" id="pfMonX"${App.prefs().favMon?'':' hidden'}>Togli</button></span>
        <datalist id="pfMonList"></datalist></label>
      <label class="full">Regione Pokémon <small class="src">(nel simulatore, chi è il bot: il professore, il rivale e il campione della regione)</small>
        <select id="pfRegion">${[['kanto','Kanto · Prof. Oak, Blu, Rosso'],['johto','Johto · Prof. Elm, Silver, Lance'],['hoenn','Hoenn · Prof. Birch, Valentino, Rocco'],['sinnoh','Sinnoh · Prof. Rowan, Barry, Camilla'],['unova','Unima · Prof.ssa Aralia, N, Nardo'],['kalos','Kalos · Prof. Platan, Elisio, Diantha'],['alola','Alola · Prof. Kukui, Iridio, Samina'],['galar','Galar · Prof.ssa Magnolia, Hop, Dandel'],['paldea','Paldea · Prof.ssa Olim, Nemi, Alisma']].map(([k,l])=>`<option value="${k}"${(App.prefs().region||'kanto')===k?' selected':''}>${l}</option>`).join('')}</select></label>
      </div>
    </section>
    <section class="pf-sec"><h3>Gruppi</h3><div class="form">
      <div class="full" id="pfGroups"><p class="hint">Carico i tuoi gruppi…</p></div>
      <label class="switch inline full" for="pfShare"><input type="checkbox" id="pfShare" role="switch"${p.share_stats!==false?' checked':''}><span class="track" aria-hidden="true"></span><span>Mostra i miei tornei ai miei gruppi</span></label>
    </div></section>
    ${settingsHtml()}
    </div>
    <div class="row pf-foot"><button class="btn pf-out" type="button" id="pfOut"><svg class="i"><use href="#i-power"/></svg><span>Esci</span></button><span class="hint" id="pfMsg"></span><button class="btn" value="close">Chiudi</button><button class="btn primary" type="button" id="pfSave">Salva</button></div>`;
  d.classList.add('sheet','pfdlg'); d.addEventListener('close',()=>d.classList.remove('pfdlg'),{once:true});
  d.classList.add('sheet'); d.addEventListener('close',()=>d.classList.remove('sheet'),{once:true}); bindSettings();
  d.showModal();
  // the usage counter (assets/stats.js): only the accounts in stats_admins see this section
  if(App.statsAdmin) App.statsAdmin().then(ok=>{ if(!ok || !d.open || !$('.pf-body')) return;
    $('.pf-body').insertAdjacentHTML('afterbegin', `<section class="pf-sec"><h3>Statistiche</h3><div class="pf-row"><div><b>Uso del sito</b><span class="hint">Aperture e pagine viste negli ultimi 30 giorni. Conteggi anonimi, li vedi solo tu.</span></div><button type="button" class="btn small" id="pfStats">Apri</button></div></section>`);
    $('#pfStats').addEventListener('click',()=>{ d.close(); setTimeout(()=>App.openStats(),280); }); }).catch(()=>{});
  $('#pfSave').addEventListener('click', async ()=>{
    const patch={display_name:$('#pfName').value.trim()||null, share_stats:$('#pfShare').checked};
    if($('#pfGroup')) patch.group_code=$('#pfGroup').value.trim().toLowerCase().replace(/\s+/g,'-')||null;   // only one group (gruppi.sql not run yet)
    const ok = await Store.saveProfile(patch);
    if(ok){ d.close(); renderAccount(); App.toast('Profilo salvato'); App.emit('group'); }
  });
  drawGroups();
  // sign out asks for a confirmation (second tap within a few seconds)
  $('#pfOut').addEventListener('click', async e=>{ const b=e.currentTarget;
    if(!b.dataset.confirm){ b.dataset.confirm='1'; b.classList.add('danger'); b.querySelector('span').textContent='Confermi l’uscita?';
      setTimeout(()=>{ if(b.isConnected){ delete b.dataset.confirm; b.classList.remove('danger'); b.querySelector('span').textContent='Esci'; } },4000); return; }
    await sb.auth.signOut(); d.close(); });
  // the region: saved with the other preferences, and right away on this device for the simulator (same site)
  $('#pfRegion').addEventListener('change',e=>{ App.prefs().region=e.target.value; try{ localStorage.setItem('pr.region', e.target.value); }catch(_){} App.Store.savePrefs(); App.toast('Regione salvata: la vedi nel simulatore'); });
  const monPrev=()=>{ const m=App.prefs().favMon; $('#pfMonPrev').innerHTML = m && App.monImg ? App.monImg(m) : ''; $('#pfMonX').hidden=!m; };
  monPrev();
  let DEX=[]; if(App.monList) App.monList().then(L=>{ DEX=L; const o=[]; L.forEach(m=>{ o.push(`<option value="${esc(m.n)}">`); if(m.it!==m.n) o.push(`<option value="${esc(m.it)}">`); }); $('#pfMonList').innerHTML=o.join(''); }).catch(()=>{});
  $('#pfMon').addEventListener('change',()=>{ const v=$('#pfMon').value.trim().toLowerCase(); const m=DEX.find(x=>x.n.toLowerCase()===v||x.it.toLowerCase()===v);
    if(!m){ if(v) App.toast('Pokémon non trovato: sceglilo dai suggerimenti'); return; } App.prefs().favMon={n:m.n, sd:m.sd, id:m.id}; App.Store.savePrefs(); monPrev(); App.drawMascots&&App.drawMascots(); });
  $('#pfMonX').addEventListener('click',()=>{ delete App.prefs().favMon; try{ localStorage.removeItem('pr.mon'); }catch(_){} App.Store.savePrefs(); $('#pfMon').value=''; monPrev(); App.drawMascots&&App.drawMascots(); });
  const avMsg = t => { $('#pfAvMsg').textContent = t; };
  const refreshPhoto = () => { const q=Store.profile||{}; $('#pfAv').innerHTML = App.avatar(q.display_name||Store.user.email, q.avatar_url, 64);
    $('#pfPick').textContent = q.avatar_url ? 'Cambia' : 'Scegli'; $('#pfRm').hidden = !q.avatar_url; renderAccount(); App.emit('group'); };
  $('#pfFile').addEventListener('change', async e=>{
    const f=e.target.files[0]; e.target.value=''; if(!f) return;
    if(f.size > 25e6){ avMsg('La foto è troppo grande (massimo 25 MB).'); return; }
    if(!/^image\//.test(f.type)){ avMsg('Scegli un file immagine (JPG, PNG, WebP, HEIC…).'); return; }
    const crop = await cropEditor(f); if(!crop) return;   // the user positions the photo first
    $('#pfAv').classList.add('busy'); avMsg('Carico la foto…');
    try{ await uploadAvatar(f, crop); refreshPhoto(); avMsg('Foto aggiornata.'); }
    catch(err){ console.error(err); avMsg(err && err.message && /immagine/.test(err.message) ? err.message : (err && /bucket|not found|policy|row-level/i.test(err.message||'') ? 'Le foto non sono ancora attive su questo sito.' : 'Non sono riuscito a caricare la foto: riprova.')); }
    $('#pfAv').classList.remove('busy');
  });
  $('#pfRm').addEventListener('click', async ()=>{ avMsg('Rimuovo…'); if(await removeAvatar()){ refreshPhoto(); avMsg('Foto rimossa.'); } else avMsg('Non sono riuscito a rimuoverla: riprova.'); });
}
$('#acct').addEventListener('click', accountDialog);
App.accountDialog = accountDialog;
// the link of the email opened in the Android app (pokereport://login?code=…): the same login, finished where it started
App.authReturn = async url => { if(!sb || !url) return; let u; try{ u=new URL(url.replace(/^pokereport:\/\//,'https://x/')); }catch(e){ return; }
  const q=new URLSearchParams(u.search + '&' + u.hash.slice(1)), code=q.get('code');
  if(q.get('error') || !code){ App.toast(/expired/i.test(q.get('error_description')||'') ? 'Link scaduto: chiedine uno nuovo dal profilo' : 'Accesso non riuscito: chiedi un nuovo link dal profilo'); return; }
  const {error} = await sb.auth.exchangeCodeForSession(code);
  if(error){ App.toast('Accesso non riuscito: chiedi il link dall’app e aprilo sullo stesso telefono'); return; }
  // logged in: the app starts again from the Home, with the account loaded (the login sheet stays behind)
  try{ sessionStorage.setItem('pr.justIn','1'); }catch(e){}
  location.hash = 'home'; location.reload(); };
try{ if(sessionStorage.getItem('pr.justIn')){ sessionStorage.removeItem('pr.justIn'); setTimeout(()=>App.toast('Accesso effettuato'), 1500); } }catch(e){}

/* ---------- boot ---------- */
// send what waits offline as soon as the network is back (and from time to time)
addEventListener('online',()=>Store.flush());
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) Store.flush(); });
setInterval(()=>{ if(Store.outbox().length) Store.flush(); },30000);
App.boot = async function(){
  App.data = Store.local(); renderAccount(); App.ready = true; App.emit('data');
  if(!sb) return;
  const {data} = await sb.auth.getSession();
  if(data && data.session){ Store.user = data.session.user; App.data = await Store.load(); rememberWho(); renderAccount(); App.emit('data'); }
  sb.auth.onAuthStateChange(async (ev, session)=>{
    const u = session ? session.user : null;
    if((u && Store.user && u.id===Store.user.id) || (!u && !Store.user)) return;
    Store.user = u; Store.profile = null;
    App.data = await Store.load(); rememberWho(); if(!u){ try{ localStorage.removeItem('pr.who'); localStorage.removeItem('pr.mon'); }catch(_){} } renderAccount(); App.emit('data'); App.emit('group');
    if(u) App.toast('Accesso effettuato'); else App.toast('Sei uscito: ora vedi i dati di questo browser.');
  });
};
})();
