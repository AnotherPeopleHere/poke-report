/* ===== First run: "Quanto giochi al TCG?". The answer sets the language (Semplice / Esperto), proposes a Home layout
   and, for beginners, opens each page's guide the first time. Asked once (also saved in the account); it can be changed
   from the profile. */
(function(){
"use strict";
const $ = s => document.querySelector(s);
const LV = {
  new:     ['Sto iniziando', 'Spiegazioni semplici, una Home con i primi passi e le guide che si aprono da sole.', 'simple'],
  friends: ['Gioco con gli amici', 'Spiegazioni semplici, ma senza guide automatiche: le trovi sempre nel “?”.', 'simple'],
  pro:     ['Faccio tornei', 'Linguaggio esperto: dritto ai numeri, con rendimento, Championship Points e Regional in Home.', 'expert'],
};
App.LEVELS = LV;
App.level = () => App.prefs().level || '';
App.setLevel = (k, home) => { if(!LV[k]) return; App.prefs().level=k; App.Store.savePrefs(); App.setLang(LV[k][2]); if(home && App.homePreset) App.homePreset(k); try{ localStorage.setItem('pr.levelAsked','1'); }catch(_){} };

function ask(){
  const d=$('#dlg2'), body=$('#dlg2Body');
  body.innerHTML=`<div class="dlg-h"><div><h2>Benvenuto in Poke Report!</h2><p class="hint" style="margin:2px 0 0">Una domanda veloce per adattare il sito a te. Puoi cambiare idea quando vuoi dal profilo.</p></div><button class="xclose" type="button" value="close" aria-label="Chiudi">✕</button></div>
    <h3 class="wl-q">Quanto giochi al Pokémon TCG?</h3>
    <div class="wl-list">${Object.entries(LV).map(([k,[t,x]])=>`<button type="button" class="wl-i" data-lv="${k}"><b>${t}</b><span>${x}</span></button>`).join('')}</div>`;
  d.classList.add('sheet'); if(!d.open) d.showModal();
  d.addEventListener('close',()=>{ d.classList.remove('sheet'); try{ localStorage.setItem('pr.levelAsked','1'); }catch(_){} },{once:true});
  body.querySelector('.wl-list').addEventListener('click',e=>{ const b=e.target.closest('[data-lv]'); if(!b) return; const k=b.dataset.lv;
    App.setLevel(k, true); d.close(); App.toast(k==='new'?'Perfetto! Ti guido passo passo: inizia da “Come iniziare” in Home.':k==='pro'?'Fatto: linguaggio esperto e Home da torneo.':'Fatto: buon divertimento!');
    if(k==='new' && App.tour) setTimeout(()=>{ if(App.page==='home') App.tour('home'); }, 900); });
}
// after the opening animation and once the data (and the account's preferences) are in
let done=false;
function maybe(){ if(done) return; let asked=false; try{ asked=!!localStorage.getItem('pr.levelAsked'); }catch(_){}
  if(App.level() || asked){ done=true; return; }
  if(document.getElementById('boot') || document.querySelector('dialog[open]')){ setTimeout(maybe, 700); return; }
  done=true; ask(); }
App.on(w=>{ if(w==='data') setTimeout(maybe, 900); });
App.askLevel = ask;

// beginners: each page's guide opens by itself the first time
App.on(w=>{ if(w!=='page' || App.level()!=='new' || !App.tour) return; const p=App.page; let seen=true; try{ seen=!!localStorage.getItem('pr.tour.'+p); }catch(_){}
  if(!seen && p!=='home') setTimeout(()=>{ if(App.page===p && !document.querySelector('dialog[open]')) App.tour(p); }, 1200); });
})();
