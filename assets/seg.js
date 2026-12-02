/* ===== Segmented choices that slide: when you pick another option, the coloured box moves from the old option to the new
   one (like the group's sections), on every ".seg" of the site and on the Carte | Mazzo bar. It works even when the choice
   is drawn again from scratch: the old position is remembered by the control's identity and the box starts from there. */
(function(){
"use strict";
const SEL='.seg, nav.tabs', ON='button[aria-pressed="true"], button[aria-selected="true"]';
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// a stable name for a control, to find it again after it is redrawn
function keyOf(seg){ if(seg.id) return '#'+seg.id; const cls='.'+[...seg.classList].join('.'); const all=[...document.querySelectorAll(cls)]; return cls+'@'+all.indexOf(seg); }
function find(key){ if(key[0]==='#') return document.querySelector(key); const [cls,i]=key.split('@'); return document.querySelectorAll(cls)[+i]||null; }
function slide(seg, from){
  const to=seg.querySelector(ON); if(!to || !from || to.offsetWidth===0) return;
  const x=to.offsetLeft, w=to.offsetWidth; if(Math.abs(x-from.x)<2 && Math.abs(w-from.w)<2) return;
  let ind=seg.querySelector(':scope > .seg-ind'); if(!ind){ ind=document.createElement('span'); ind.className='seg-ind'; ind.setAttribute('aria-hidden','true'); seg.prepend(ind); }
  ind.style.transition='none'; ind.style.width=from.w+'px'; ind.style.transform=`translateX(${from.x}px)`; ind.style.top=to.offsetTop+'px'; ind.style.height=to.offsetHeight+'px';
  seg.classList.add('sliding'); void ind.offsetWidth;
  ind.style.transition=''; ind.style.width=w+'px'; ind.style.transform=`translateX(${x}px)`;
  clearTimeout(seg._st); seg._st=setTimeout(()=>{ seg.classList.remove('sliding'); ind.remove(); }, 280);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button'), seg=b && b.closest(SEL); if(!seg || reduce()) return;
  const cur=seg.querySelector(ON); if(!cur || cur===b) return;
  const from={x:cur.offsetLeft, w:cur.offsetWidth}, key=keyOf(seg);
  // after the page has handled the click (and maybe redrawn the control)
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ const s=document.contains(seg)?seg:find(key); if(s) slide(s, from); }));
}, true);
// content that changes with a tab: a short fade, as when the pages change
App.fadeIn = el => { if(!el || reduce()) return; el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); };
})();
