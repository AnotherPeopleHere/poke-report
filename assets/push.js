/* ===== Notifications with the app closed (Web Push). Needs the setup in supabase/push.sql and the Edge Function "push"
   (guide in the README): until the public key is in assets/config.js (vapidPublicKey) nothing here is shown.
   When switched on, this phone's push address is saved in push_subscriptions; the function then notifies it when a friend
   saves a round of a live tournament, and when the timer of your own live round runs out. */
(function(){
"use strict";
const KEY=(window.HUB_CONFIG||{}).vapidPublicKey||'';
const can = () => !!KEY && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && App.sb;
const on = () => { try{ return localStorage.getItem('pr.push')==='true'; }catch(e){ return false; } };
const u8 = b => { const s=atob((b+'='.repeat((4-b.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(s,c=>c.charCodeAt(0)); };
async function reg(){ await navigator.serviceWorker.register('sw.js'); return navigator.serviceWorker.ready; }
async function save(sub){ const j=sub.toJSON(), S=App.Store; if(!S.user) return false;
  const {error}=await App.sb.from('push_subscriptions').upsert({user_id:S.user.id, endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth},{onConflict:'endpoint'}); return !error; }
App.pushTest = async () => {
  if(!(await App.setPush(true))) return;
  try{ const {data,error}=await App.sb.functions.invoke('push',{body:{mode:'test'}});
    if(error){ App.toast('La funzione non risponde: '+(error.message||error)); return; }
    if(data && data.sent) App.toast(`Inviata a ${data.sent} ${data.sent===1?'telefono':'telefoni'}: chiudi l’app se non la vedi subito`);
    else App.toast(`Nessuna notifica inviata. ${data&&data.phones===0?'Questo telefono non risulta registrato.':''} ${(data&&data.errors||[]).slice(0,1).join(' ')}`.trim());
  }catch(e){ App.toast('Errore: '+e.message); } };
App.pushAvailable = can;
App.pushOn = on;
App.setPush = async want => {
  if(!can()) return false;
  if(!want){ try{ localStorage.setItem('pr.push','false'); const r=await navigator.serviceWorker.getRegistration(); const s=r&&await r.pushManager.getSubscription();
      if(s){ await App.sb.from('push_subscriptions').delete().eq('endpoint',s.endpoint); await s.unsubscribe(); } }catch(e){} return true; }
  if(!App.Store.user){ App.toast('Accedi con il tuo account per ricevere le notifiche'); return false; }
  const perm = Notification.permission==='granted' ? 'granted' : await Notification.requestPermission();
  if(perm!=='granted'){ App.toast('Notifiche non permesse: attivale dalle impostazioni del browser'); return false; }
  try{ const r=await reg(); const s=await r.pushManager.getSubscription() || await r.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:u8(KEY)});
    if(!await save(s)){ App.toast('Non riesco a registrare il telefono: hai eseguito supabase/push.sql?'); return false; }
    localStorage.setItem('pr.push','true'); App.toast('Fatto: riceverai le notifiche anche con l’app chiusa'); return true; }
  catch(e){ console.error(e); App.toast('Questo browser non permette le notifiche con l’app chiusa'); return false; }
};
// after signing in (or on another visit) keep the address up to date
App.on(w=>{ if(w==='data' && can() && on() && App.Store.user && Notification.permission==='granted'){ reg().then(r=>r.pushManager.getSubscription()).then(s=>{ if(s) save(s); }).catch(()=>{}); } });
})();
