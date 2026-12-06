// Edge Function "segnala": the "Segnala un problema" button of Poke Report and of the simulator.
// Each report becomes an issue in a PRIVATE GitHub repository, with its files next to it in reports/<n>/:
// the screenshot, the game of the simulator (to replay it move by move) and the technical details.
// It is also written in the table bug_reports (supabase/segnala.sql): a limit of reports per hour, and a copy of the
// whole report if GitHub cannot be reached.
// Secrets to set in Supabase (Edge Functions → Secrets):
//   FEEDBACK_GITHUB_TOKEN  a fine-grained token with access ONLY to the private repository: Contents and Issues, read and write
//   FEEDBACK_REPO          owner/name of that repository, e.g. AnotherPeopleHere/poke-feedback
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
// In the function's settings, "Verify JWT" must be OFF: whoever uses the site can send a report, even without an account.

const SB = Deno.env.get("SUPABASE_URL") || "", KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const GH = (Deno.env.get("FEEDBACK_GITHUB_TOKEN") || "").trim(), REPO = (Deno.env.get("FEEDBACK_REPO") || "").trim().replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, "");
const PER_HOUR = 6;
const APPS: Record<string, string> = { sim: "Simulatore", report: "Poke Report" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-user-token, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);
// nobody gets a GitHub notification because of what someone wrote in a report
const quiet = (s: string) => s.replace(/@(?=\w)/g, "@​");
function b64(text: string) { const b = new TextEncoder().encode(text); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
async function sha(s: string) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join(""); }

// the database, through its REST API with the service role
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`database ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json();
}
// whoever sent it, if they are signed in to Poke Report (their login token in x-user-token)
async function who(token: string) {
  if (!token) return null;
  try {
    const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const u = await r.json(); if (!u?.id) return null;
    const p = await rest(`profiles?id=eq.${u.id}&select=display_name`).catch(() => []);
    return { id: u.id as string, name: (p && p[0] && p[0].display_name) || "" };
  } catch (_) { return null; }
}
async function gh(path: string, method: string, body: unknown) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method, body: JSON.stringify(body),
    headers: { Authorization: `Bearer ${GH}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "poke-report-segnala", "Content-Type": "application/json" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${j?.message || ""}`);
  return j;
}
const put = (path: string, content: string, message: string) => gh(`contents/${path}`, "PUT", { message, content });

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out(405, { error: "Solo POST" });
  if (!SB || !KEY) return out(500, { error: "Configurazione di Supabase mancante" });
  const raw = await req.text();
  if (raw.length > 5_000_000) return out(413, { error: "La segnalazione è troppo grande (togli l’immagine o scegline una più piccola)" });
  let b: any; try { b = JSON.parse(raw); } catch (_) { return out(400, { error: "Richiesta non valida" }); }

  const app = APPS[b.app] ? b.app : "report", message = str(b.message, 5000).trim();
  if (message.length < 5) return out(400, { error: "Scrivi due parole su cosa non ha funzionato" });
  const image = typeof b.image === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.image) ? b.image : "";
  const game = b.game && typeof b.game === "object" ? JSON.stringify(b.game) : "";
  if (game.length > 2_000_000) return out(413, { error: "La partita è troppo lunga da inviare" });
  const info = {
    page: str(b.page, 300), version: str(b.version, 60), ua: str(b.ua, 400), screen: str(b.screen, 60), lang: str(b.lang, 20),
    standalone: !!b.standalone, errors: (Array.isArray(b.errors) ? b.errors : []).slice(-15).map((e: unknown) => str(e, 600)),
    log: (Array.isArray(b.log) ? b.log : []).slice(-40).map((e: unknown) => str(e, 300)), extra: b.extra && typeof b.extra === "object" ? b.extra : null,
  };

  // a limit per connection, so that nobody can flood the repository
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim();
  const ipHash = (await sha(`${ip}|${SB}`)).slice(0, 32);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const recent = await rest(`bug_reports?ip_hash=eq.${ipHash}&created_at=gte.${since}&select=id`).catch(() => []);
  if ((recent || []).length >= PER_HOUR) return out(429, { error: "Hai già inviato diverse segnalazioni nell’ultima ora: riprova più tardi" });

  const user = await who(str(req.headers.get("x-user-token"), 4000));
  const row = (await rest("bug_reports", { method: "POST", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ app, page: info.page, message, user_id: user?.id || null, ip_hash: ipHash, status: "nuova" }) }))[0];
  const n = row.id as number;

  try {
    if (!GH || !REPO) throw new Error("mancano i secrets FEEDBACK_GITHUB_TOKEN o FEEDBACK_REPO");
    const dir = `reports/${String(n).padStart(4, "0")}`, msg = `Segnalazione ${n}`;
    const shot = image ? await put(`${dir}/schermata.${image.slice(11, image.indexOf(";")).replace("jpeg", "jpg")}`, image.slice(image.indexOf(",") + 1), msg) : null;
    const play = game ? await put(`${dir}/partita.json`, b64(game), msg) : null;
    const tech = await put(`${dir}/dettagli.json`, b64(JSON.stringify({ n, app, message, user: user ? user.name || "con account" : null, date: row.created_at, ...info }, null, 2)), msg);
    const first = message.split("\n")[0];
    const title = `[${APPS[app]}] ${first.length > 70 ? first.slice(0, 67) + "…" : first}`;
    const fence = (t: string) => "```\n" + quiet(t).replace(/```/g, "ˋˋˋ") + "\n```";
    const cell = (t: string) => quiet(t).replace(/\|/g, "/").replace(/\n/g, " ");
    const body = [
      quiet(message).split("\n").map(l => "> " + l).join("\n"),
      ["| | |", "|---|---|",
       `| App | ${APPS[app]} |`, `| Pagina | ${cell(info.page || "—")} |`, `| Versione | ${cell(info.version || "—")} |`,
       `| Utente | ${user ? cell(user.name || "con account") : "anonimo"} |`,
       `| Dispositivo | ${cell(info.ua || "—")} |`, `| Schermo | ${cell(info.screen || "—")}${info.standalone ? " · app installata" : ""} |`,
       `| Data | ${row.created_at} |`].join("\n"),
      shot ? `![schermata](${shot.content.html_url}?raw=true)` : "_Nessuna schermata._", "",
      play ? `**Partita** (tutte le mosse, da riaprire nel simulatore): [partita.json](${play.content.html_url})` : "",
      info.errors.length ? "**Errori recenti**\n" + fence(info.errors.join("\n")) : "",
      info.log.length ? "**Registro (ultime righe)**\n" + fence(info.log.join("\n")) : "",
      `Tutti i dettagli: [dettagli.json](${tech.content.html_url})`,
    ].filter(x => x !== "").join("\n\n");
    const issue = await gh("issues", "POST", { title, body, labels: ["segnalazione", app === "sim" ? "simulatore" : "poke-report"] });
    await rest(`bug_reports?id=eq.${n}`, { method: "PATCH", body: JSON.stringify({ issue_number: issue.number, issue_url: issue.html_url }) });
    return out(200, { ok: true, n });
  } catch (e) {
    // GitHub not reachable or not configured: the whole report stays in the table, nothing is lost
    const err = String((e as Error)?.message || e);
    console.error("segnalazione", n, err);
    await rest(`bug_reports?id=eq.${n}`, { method: "PATCH", body: JSON.stringify({ error: err.slice(0, 500), payload: { ...info, image: image || null, game: game ? JSON.parse(game) : null } }) }).catch(() => {});
    return out(200, { ok: true, n, saved: "database" });
  }
}

if (!Deno.env.get("SEGNALA_TEST")) Deno.serve(handle);
