/* ===== Proxy sheets: the deck as a PDF of A4 pages to print and cut, to try it at the table before buying the cards.
   Cards at real size (63 × 88 mm), 3 × 3 on a page, with thin cutting lines. Two styles: the card scans, or "only text"
   (name, HP, attacks and effects on white, much less ink). Every card is drawn on a canvas and kept as a JPEG; the PDF is
   written here by hand (a few objects, one image per different card, used again for every copy), no library needed.
   Used by the "Proxy" tab of Esporta lista (deck.js). Proxies are for testing only: not for official tournaments. */
(function(){
"use strict";
const DL = window.DeckLab, esc = App.esc;
const MM = 72/25.4, CW = 63*MM, CH = 88*MM, PW = 595.28, PH = 841.89;     // points: card and A4 page
const COLS = 3, ROWS = 3, GAP = 0;                                          // cards touch: one cut serves two cards
const PX = 620, PY = Math.round(PX*88/63);                                  // pixels of each card picture (~250 dpi)
const TYPE_IT = {Grass:'Erba',Fire:'Fuoco',Water:'Acqua',Lightning:'Lampo',Psychic:'Psico',Fighting:'Lotta',Darkness:'Oscurità',Metal:'Metallo',Dragon:'Drago',Colorless:'Incolore',Fairy:'Folletto'};
const TYPE_COL = {Grass:'#3f9b3a',Fire:'#e0452c',Water:'#2f87d6',Lightning:'#e8b915',Psychic:'#8d4fb8',Fighting:'#b8662f',Darkness:'#2f3a44',Metal:'#7d8a93',Dragon:'#a08a2a',Colorless:'#b9b4a8',Fairy:'#d75c9e'};
const KIND_IT = {Supporter:'Aiuto', Item:'Strumento', Tool:'Oggetto Pokémon', Stadium:'Stadio'};
const STAGE_IT = {'Basic':'Base','Stage 1':'Fase 1','Stage 2':'Fase 2'};

/* ---------- one card as a canvas ---------- */
function canvas(){ const cv=document.createElement('canvas'); cv.width=PX; cv.height=PY; return cv; }
// words in lines that fit the width; returns the lines
function wrap(x, text, w){ const out=[]; String(text||'').split(/\n/).forEach(par=>{ let line=''; par.split(' ').forEach(word=>{ const t=line?line+' '+word:word; if(x.measureText(t).width>w && line){ out.push(line); line=word; } else line=t; }); out.push(line); }); return out; }
function textCard(c){
  const cv=canvas(), x=cv.getContext('2d'), P=34, W=PX-2*P, F='Arial, Helvetica, sans-serif';
  x.fillStyle='#fff'; x.fillRect(0,0,PX,PY);
  const col = c.sup==='P' ? (TYPE_COL[c.types[0]]||'#888') : c.sup==='T' ? '#6b7280' : '#999';
  x.strokeStyle=col; x.lineWidth=14; x.strokeRect(7,7,PX-14,PY-14);
  let y=P+46;
  // top line: what kind of card, then the name and the HP
  x.fillStyle='#555'; x.font=`600 24px ${F}`;
  const kind = c.sup==='P' ? [STAGE_IT[c.sub.find(s=>STAGE_IT[s])]||'', c.from?`evolve da ${c.from}`:'', c.sub.includes('ex')?'ex':''].filter(Boolean).join(' · ')
    : c.sup==='T' ? (KIND_IT[c.trainerKind]||'Allenatore')+(c.isAce?' · ACE SPEC':'') : (c.isBasicEnergy?'Energia base':'Energia speciale');
  x.fillText(kind, P, y-12); y+=26;
  let fs=46; x.font=`800 ${fs}px ${F}`; const hpW = c.hp ? 110 : 0;
  while(x.measureText(c.name).width>W-hpW && fs>26){ fs-=2; x.font=`800 ${fs}px ${F}`; }
  x.fillStyle='#111'; x.fillText(c.name, P, y);
  if(c.hp){ x.textAlign='right'; x.font=`800 34px ${F}`; x.fillStyle=col; x.fillText(`${c.hp} PS`, PX-P, y); x.textAlign='left'; }
  y+=14; x.fillStyle=col; x.fillRect(P, y, W, 4); y+=20;
  // the body: abilities, attacks, effects; the font gets smaller until everything fits
  const blocks=[];
  (c.abilities||[]).forEach(a=>blocks.push({head:'Abilità: '+a[0], text:a[1], abil:true}));
  (c.attacks||[]).forEach(a=>blocks.push({cost:a[1]||[], head:a[0], dmg:a[2]||'', text:a[3]||''}));
  (c.rules||[]).forEach(r=>blocks.push({text:r, small:/rule:|regola/i.test(r)}));
  const foot = c.sup==='P' ? 60 : 0, room = PY-y-P-foot;
  let size=32, lay;
  for(;size>=15;size--){ lay=[]; let h=0;
    blocks.forEach(b=>{ const it={b, head:null, lines:[]};
      if(b.head){ x.font=`800 ${size+3}px ${F}`; it.head=b.head; h+=size+12; }
      x.font=`${b.small?'italic ':''}400 ${b.small?size-3:size}px ${F}`; it.lines=b.text?wrap(x, b.text, W):[]; h+=it.lines.length*(size*1.22)+(b.text?size*.55:0)+8;
      lay.push(it); });
    if(h<=room) break; }
  lay.forEach(({b, head, lines})=>{
    if(head){
      let hx=P;
      (b.cost||[]).forEach(t=>{ x.beginPath(); x.arc(hx+size*.55, y+size*.64, size*.5, 0, Math.PI*2); x.fillStyle=TYPE_COL[t]||'#999'; x.fill(); hx+=size*1.2; });
      const by=y+size;                                   // y is the top of the line, the text sits on its baseline
      x.font=`800 ${size+3}px ${F}`; x.fillStyle=b.abil?'#b3261e':'#111'; x.fillText(head, hx+(b.cost&&b.cost.length?6:0), by);
      if(b.dmg){ x.textAlign='right'; x.fillText(b.dmg, PX-P, by); x.textAlign='left'; }
      y+=size+12; }
    x.font=`${b.small?'italic ':''}400 ${b.small?size-3:size}px ${F}`; x.fillStyle=b.small?'#666':'#222';
    lines.forEach(l=>{ x.fillText(l, P, y+size); y+=size*1.22; }); y+=(b.text?size*.55:0)+8;
  });
  if(c.sup==='P'){
    const w=(c.weak||[]).map(t=>`${TYPE_IT[t[0]]||t[0]} ${t[1]||''}`.trim()).join(', ')||'—', r=(c.res||[]).map(t=>`${TYPE_IT[t[0]]||t[0]} ${t[1]||''}`.trim()).join(', ')||'—';
    x.fillStyle='#ddd'; x.fillRect(P, PY-P-foot+8, W, 2);
    x.font=`600 22px ${F}`; x.fillStyle='#333'; x.fillText(`Debolezza ${w}   ·   Resistenza ${r}   ·   Ritirata ${c.retreat||0}`, P, PY-P-14);
  }
  // the version, small, at the bottom right (to find the real card later)
  const p=c.prints[0]; x.font=`400 18px ${F}`; x.fillStyle='#999'; x.textAlign='right'; x.fillText(`${p[0]} ${p[1]} · proxy`, PX-P, PY-18); x.textAlign='left';
  return cv;
}
async function scanCard(c){
  const url=DL.imgUrl(c, true); if(!url) return null;
  for(let t=0;t<3;t++){
    try{ const r=await fetch(url,{mode:'cors',cache:t?'reload':'default'}); if(!r.ok) throw 0; const im=await createImageBitmap(await r.blob());
      const cv=canvas(), x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,PX,PY); x.drawImage(im,0,0,PX,PY); return cv; }
    catch(_){ await new Promise(r=>setTimeout(r, 800*(t+1))); }
  }
  return null;
}
const jpeg = cv => new Promise((res,rej)=>cv.toBlob(b=>b?b.arrayBuffer().then(a=>res(new Uint8Array(a))):rej(new Error('jpg')),'image/jpeg',.88));

/* ---------- the PDF ---------- */
function pdf(images, slots){
  // images: [Uint8Array jpeg]; slots: per page, the image index of each card
  const enc=new TextEncoder(), parts=[], offs=[]; let len=0;
  const put = d => { const b = typeof d==='string' ? enc.encode(d) : d; parts.push(b); len+=b.length; };
  const obj = (n, body) => { offs[n]=len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const nImg=images.length, first=3, pageObj=k=>first+nImg+2*k, n=first+nImg+2*slots.length;
  obj(1, ()=>put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, ()=>put(`<< /Type /Pages /Count ${slots.length} /Kids [${slots.map((_,k)=>pageObj(k)+' 0 R').join(' ')}] >>`));
  images.forEach((im,i)=>obj(first+i, ()=>{ put(`<< /Type /XObject /Subtype /Image /Width ${PX} /Height ${PY} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.length} >>\nstream\n`); put(im); put('\nendstream'); }));
  const left=(PW-COLS*CW-(COLS-1)*GAP)/2, top=(PH-ROWS*CH-(ROWS-1)*GAP)/2;
  slots.forEach((page,k)=>{
    const used=[...new Set(page)], f=v=>v.toFixed(2);
    let s='';
    page.forEach((img,j)=>{ const cx=left+(j%COLS)*(CW+GAP), cy=PH-top-(Math.floor(j/COLS)+1)*CH-Math.floor(j/COLS)*GAP;
      s+=`q ${f(CW)} 0 0 ${f(CH)} ${f(cx)} ${f(cy)} cm /I${img} Do Q\n`; });
    // cutting lines: through the whole page, light grey, on top of the cards' edges
    const rows=Math.ceil(page.length/COLS), cols=Math.min(COLS,page.length);
    s+='0.6 G 0.4 w\n';
    for(let c=0;c<=cols;c++){ const xx=left+c*CW; s+=`${f(xx)} 0 m ${f(xx)} ${f(PH)} l S\n`; }
    for(let r=0;r<=rows;r++){ const yy=PH-top-r*CH; s+=`0 ${f(yy)} m ${f(PW)} ${f(yy)} l S\n`; }
    const sb=enc.encode(s);
    obj(pageObj(k), ()=>put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << ${used.map(i=>`/I${i} ${first+i} 0 R`).join(' ')} >> >> /Contents ${pageObj(k)+1} 0 R >>`));
    obj(pageObj(k)+1, ()=>{ put(`<< /Length ${sb.length} >>\nstream\n`); put(sb); put('\nendstream'); });
  });
  const xref=len; let t=`xref\n0 ${n}\n0000000000 65535 f \n`;
  for(let i=1;i<n;i++) t+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  put(t+`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type:'application/pdf'});
}

/* ---------- which cards, how many ---------- */
function pick(keys, o){
  const g=new Map(); keys.forEach(k=>{ const c=DL.BY_KEY.get(k); if(!c) return; if(o.noEnergy && c.isBasicEnergy) return; g.set(k,(g.get(k)||0)+1); });
  // kind order of the deck (Pokémon, Supporters, Items, Tools, Stadiums, Energy)
  const order=DL.byKind(keys).flatMap(s=>s.items.map(x=>x.c.key));
  return order.filter(k=>g.has(k)).map(k=>({c:DL.BY_KEY.get(k), q:o.one?1:g.get(k)}));
}
async function build(keys, o, progress){
  const list=pick(keys, o); if(!list.length) return null;
  const imgs=[], idx=new Map(); let noScan=0, done=0;
  for(const {c} of list){
    let cv = o.style==='scan' ? await scanCard(c) : null;
    if(!cv){ if(o.style==='scan') noScan++; cv=textCard(c); }
    idx.set(c.key, imgs.length); imgs.push(await jpeg(cv)); progress(++done, list.length);
  }
  const flat=list.flatMap(({c,q})=>Array(q).fill(idx.get(c.key))), pages=[];
  for(let i=0;i<flat.length;i+=COLS*ROWS) pages.push(flat.slice(i,i+COLS*ROWS));
  return {blob:pdf(imgs, pages), pages:pages.length, cards:flat.length, noScan};
}

/* ---------- the "Proxy" tab ---------- */
const fileName = n => 'proxy-'+(String(n||'mazzo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'')||'mazzo')+'.pdf';
function panel(el, keys, title){
  const o={style:'scan', one:false, noEnergy:true};
  const count = () => { const l=pick(keys,o), n=l.reduce((a,x)=>a+x.q,0); return {n, pages:Math.ceil(n/9)}; };
  el.innerHTML = `<p class="hint">Fogli A4 da stampare e ritagliare, con le carte a grandezza reale (63 × 88 mm), 9 per foglio. Mettile nelle bustine davanti a una carta qualsiasi e prova il mazzo dal vivo prima di comprarlo.</p>
    <div class="px-opts">
      <div class="seg" id="pxStyle" role="group" aria-label="Stile"><button type="button" data-s="scan" aria-pressed="true">Immagini delle carte</button><button type="button" data-s="text" aria-pressed="false">Solo testo</button></div>
      <label class="switch inline" for="pxEn"><input type="checkbox" id="pxEn" role="switch" checked><span class="track" aria-hidden="true"></span><span>Senza Energie base <small class="hint">(quelle le hai già)</small></span></label>
      <label class="switch inline" for="pxOne"><input type="checkbox" id="pxOne" role="switch"><span class="track" aria-hidden="true"></span><span>Una copia per carta <small class="hint">(meno fogli)</small></span></label>
    </div>
    <p class="src px-n" id="pxN"></p>
    <div class="row"><span class="hint" id="pxMsg"></span><button type="button" class="btn" id="pxShare" hidden>Condividi</button><button type="button" class="btn primary" id="pxGo">Crea PDF</button></div>
    <p class="src px-foot">Stampa al 100% (“Dimensioni reali”, non “Adatta alla pagina”). Le proxy servono solo per provare i mazzi: non si possono usare nei tornei ufficiali.</p>`;
  const $=s=>el.querySelector(s); let made=null;
  const upd = () => { const k=count(); $('#pxN').textContent = k.n ? `${k.n} carte · ${k.pages} ${k.pages===1?'foglio':'fogli'}` : 'Nessuna carta da stampare con queste scelte.';
    $('#pxGo').disabled=!k.n; $('#pxGo').textContent='Crea PDF'; $('#pxShare').hidden=true; made=null; $('#pxMsg').textContent=''; };
  $('#pxStyle').addEventListener('click',e=>{ const b=e.target.closest('[data-s]'); if(!b) return; o.style=b.dataset.s; el.querySelectorAll('#pxStyle [data-s]').forEach(x=>x.setAttribute('aria-pressed',x===b)); upd(); });
  $('#pxEn').addEventListener('change',e=>{ o.noEnergy=e.target.checked; upd(); });
  $('#pxOne').addEventListener('change',e=>{ o.one=e.target.checked; upd(); });
  $('#pxGo').addEventListener('click',async()=>{
    if(made){ App.saveFile(made, fileName(title)); return; }
    const go=$('#pxGo'); go.disabled=true;
    try{
      const r=await build(keys, o, (i,n)=>{ $('#pxMsg').textContent=`Preparo le carte… ${i} di ${n}`; });
      if(!r){ $('#pxMsg').textContent='Nessuna carta da stampare.'; go.disabled=false; return; }
      made=r.blob; go.disabled=false; go.textContent='Scarica PDF';
      $('#pxMsg').textContent = `Pronto: ${r.pages} ${r.pages===1?'foglio':'fogli'}${r.noScan?` · ${r.noScan} ${r.noScan===1?'carta senza immagine, stampata':'carte senza immagine, stampate'} con il testo`:''}`;
      if(App.canShareFile(made, fileName(title))){ const sh=$('#pxShare'); sh.hidden=false; sh.onclick=()=>App.shareFile(made, fileName(title), {title:'Proxy · '+title}); }
      App.saveFile(made, fileName(title));
      App.count && App.count('proxy_pdf');
    }catch(e){ console.error(e); $('#pxMsg').textContent='Non sono riuscito a creare il PDF. Controlla la connessione e riprova.'; go.disabled=false; }
  });
  upd();
}
DL.proxyPanel = panel;
DL.proxyBuild = build;   // for the tests
})();
