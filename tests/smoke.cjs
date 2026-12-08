/* Controllo automatico del sito (test di fumo): apre Poke Report su un telefono simulato, pagina per pagina, e fallisce se
   - un file di dati (data/*.json) non si legge;
   - la pagina dà un errore JavaScript;
   - una pagina resta vuota o nera (niente testo, o il contenuto non si vede).
   Il sito è servito dai file di questa cartella (nessun server locale); Supabase è spento, quindi si prova da ospite.
   Uso: node tests/smoke.cjs   (serve Playwright con Chromium). Gira su GitHub a ogni modifica e prima di salvare i dati nuovi. */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), HOST = 'https://site.test/';
const PAGES = ['home','deck','meta','consigli','lab','news','tornei','gruppo','metafy'];
const TYPES = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const problems = [];
const fail = (where, msg) => { problems.push(`${where}: ${msg}`); console.log(`  ✗ ${where}: ${msg}`); };

// 1. the data files
for (const f of fs.readdirSync(path.join(ROOT, 'data')).filter(f => f.endsWith('.json'))) {
  try { JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { fail('data/' + f, 'non è un JSON valido (' + e.message + ')'); }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) {                       // outside: libraries yes, account and pictures no (faster, and no account)
      if (/supabase\.co$/.test(u.hostname) || r.request().resourceType() === 'image') return r.abort();
      return r.continue();
    }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('pr.noIntro', 'true'); } catch (_) {} });
  const page = await ctx.newPage();
  let where = 'avvio';
  page.on('pageerror', e => fail(where, 'errore JavaScript: ' + e.message));
  page.on('requestfailed', q => { const u = new URL(q.url()); if (u.origin + '/' === HOST) fail(where, 'file non caricato: ' + u.pathname); });
  page.on('response', q => { const u = new URL(q.url()); if (u.origin + '/' === HOST && q.status() >= 400) fail(where, `file mancante (${q.status()}): ${u.pathname}`); });

  await page.goto(HOST + 'index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.App && App.page, null, { timeout: 20000 }).catch(() => fail('avvio', 'il sito non è partito in 20 secondi'));
  await page.waitForTimeout(800);
  // a welcome or news pop-up may open on the first visit: closed, it would cover the pages
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

  for (const p of PAGES) {
    where = 'pagina ' + p;
    await page.evaluate(x => { location.hash = x; }, p);
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const s = await page.evaluate(x => {
      const sec = document.querySelector(`.page[data-page="${x}"]`); if (!sec) return { missing: true };
      const r = sec.getBoundingClientRect(), st = getComputedStyle(sec);
      return { on: sec.classList.contains('on'), h: Math.round(r.height), shown: st.display !== 'none' && st.visibility !== 'hidden' && +st.opacity > 0.1,
        text: sec.innerText.replace(/\s+/g, ' ').trim().length, current: App.page };
    }, p);
    if (s.missing) { fail(where, 'la sezione non esiste'); continue; }
    if (s.current !== p || !s.on) fail(where, `non si apre (resta su "${s.current}")`);
    else if (!s.shown || s.h < 150) fail(where, `contenuto non visibile (alta ${s.h}px)`);
    else if (s.text < 40) fail(where, `quasi vuota (${s.text} caratteri di testo)`);
    else console.log(`  ✓ ${where} (${s.text} caratteri)`);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, p + '.png') });
  }
  await browser.close();
  if (problems.length) { console.log(`\n${problems.length} problemi trovati.`); process.exit(1); }
  console.log('\nTutto a posto.');
})().catch(e => { console.error(e); process.exit(1); });
