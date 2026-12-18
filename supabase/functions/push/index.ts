// Edge Function "push": sends the notifications of Poke Report when the app is closed.
//  1. Database Webhook on "tournaments" (insert/update): a friend saved a round of a live tournament → notify the other
//     members of the group (only if the friend shares their tournaments).
//  2. Cron every minute, body {"mode":"timer"}: a live round timer has just run out → notify its owner.
//  3. Database Webhooks on "shared_games" and "shared_game_comments" (insert): a game of the simulator shared with the
//     group → the other members; a comment on it → its author and the others who commented.
// Secrets to set in Supabase (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…).
// For the Android app (Firebase Cloud Messaging): FCM_SERVICE_ACCOUNT, the whole JSON of the service account key of the
// Firebase project. The phones with the app are in push_subscriptions too, with endpoint "fcm:<token>".
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
// the keys as pasted in the Secrets: spaces, new lines, quotes and trailing "=" are removed (a common copy-paste slip)
const clean = (v?: string) => (v || "").replace(/["'\s]/g, "").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
let vapidOk = false, vapidError = "";
try {
  const pub = clean(Deno.env.get("VAPID_PUBLIC_KEY")), priv = clean(Deno.env.get("VAPID_PRIVATE_KEY"));
  let subj = (Deno.env.get("VAPID_SUBJECT") || "").trim().replace(/^["']|["']$/g, "");
  if (subj && !/^(mailto:|https:)/.test(subj)) subj = "mailto:" + subj;
  if (!pub || !priv) throw new Error("mancano i secrets VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY");
  webpush.setVapidDetails(subj || "mailto:poke-report@example.com", pub, priv); vapidOk = true;
} catch (e) { vapidError = String(e && (e as Error).message || e); console.error("VAPID non configurato:", vapidError); }

// ---------- Firebase Cloud Messaging (the Android app): an access token from the service account, then one message per phone
let fcmAcc: { project: string; email: string; key: string } | null = null, fcmError = "";
try { const j = JSON.parse(Deno.env.get("FCM_SERVICE_ACCOUNT") || "null"); if (j) fcmAcc = { project: j.project_id, email: j.client_email, key: j.private_key }; }
catch (e) { fcmError = "FCM_SERVICE_ACCOUNT non è un JSON valido"; console.error(fcmError); }
let fcmTok = { value: "", until: 0 };
const b64u = (b: ArrayBuffer | Uint8Array | string) => { const u = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ""; u.forEach((x) => s += String.fromCharCode(x)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
async function fcmAccess(): Promise<string> {
  if (fcmTok.value && Date.now() < fcmTok.until) return fcmTok.value;
  const now = Math.floor(Date.now() / 1000), head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64u(JSON.stringify({ iss: fcmAcc!.email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = fcmAcc!.key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64u(sig)}` }) });
  const j = await r.json(); if (!j.access_token) throw new Error("token Firebase: " + JSON.stringify(j).slice(0, 200));
  fcmTok = { value: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 }; return fcmTok.value;
}
// true = sent; "gone" = the app was removed or the token changed (the row is deleted)
async function sendFcm(token: string, payload: Record<string, unknown>): Promise<true | "gone"> {
  const data: Record<string, string> = {}; for (const [k, v] of Object.entries(payload)) if (v !== undefined && v !== null) data[k] = String(v);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${fcmAcc!.project}/messages:send`, { method: "POST",
    headers: { Authorization: "Bearer " + await fcmAccess(), "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, data, android: { priority: "HIGH", ttl: "3600s" } } }) });
  if (r.ok) return true;
  const t = await r.text(); if (r.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(t)) return "gone";
  throw Object.assign(new Error(t.slice(0, 300)), { statusCode: r.status });
}

const RES: Record<string, string> = { W: "vinto", L: "perso", T: "pareggiato" };
function roundRes(x: any): string {
  if (x.bye) return "W"; if (x.id) return "T"; if (x.r) return x.r;
  const g = (x.games || []).filter((y: any) => y && y.res); const w = g.filter((y: any) => y.res === "W").length, l = g.filter((y: any) => y.res === "L").length;
  return !g.length ? "" : w > l ? "W" : l > w ? "L" : "T";
}
function record(t: any) { const r = { W: 0, L: 0, T: 0 } as any; (t.rounds || []).forEach((x: any) => { const q = roundRes(x); if (q) r[q]++; }); return `${r.W}-${r.L}-${r.T}`; }

const report = { sent: 0, failed: 0, phones: 0, errors: [] as string[] };
async function sendTo(userIds: string[], payload: Record<string, unknown>) {
  if (!userIds.length) return 0;
  const { data: subs, error } = await db.from("push_subscriptions").select("endpoint,p256dh,auth").in("user_id", userIds);
  if (error) { report.errors.push("push_subscriptions: " + error.message); console.error(error); return 0; }
  report.phones += (subs || []).length;
  let sent = 0;
  for (const s of subs || []) {
    // a phone with the Android app: Firebase. The end of the round is not sent there: the app rings its own alarm.
    if (s.endpoint.startsWith("fcm:")) {
      if (payload.app === false) { report.phones--; continue; }
      if (!fcmAcc) { report.failed++; report.errors.push("app: " + (fcmError || "manca il secret FCM_SERVICE_ACCOUNT")); continue; }
      try { const r = await sendFcm(s.endpoint.slice(4), payload);
        if (r === "gone") { report.failed++; await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint); } else { sent++; report.sent++; } }
      catch (e: any) { report.failed++; const msg = `app ${e?.statusCode || ""} ${e?.message || e}`.trim(); report.errors.push(msg); console.error("invio all'app fallito:", msg); }
      continue;
    }
    if (!vapidOk) { report.failed++; report.errors.push("VAPID: " + vapidError); continue; }
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...payload, app: undefined }), { TTL: 3600, urgency: "high" }); sent++; report.sent++; }
    catch (e: any) {
      report.failed++; const msg = `${e?.statusCode || ""} ${e?.body || e?.message || e}`.trim(); report.errors.push(msg); console.error("invio fallito:", msg, s.endpoint.slice(0, 60));
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);   // the phone unsubscribed
    }
  }
  return sent;
}
// "Prova una notifica" from the profile: sends one to the phones of whoever asks (identified by their login token)
async function test(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await db.auth.getUser(token); if (!data?.user) { report.errors.push("utente non riconosciuto"); return 0; }
  return sendTo([data.user.id], { title: "🔔 Prova riuscita", body: "Le notifiche di Poke Report arrivano anche con l'app chiusa.", tag: "pr-test" });
}

// who is in these groups (supabase/gruppi.sql), but `but`; before that file, who has the code in the profile
async function membersOf(codes: string[], but: string): Promise<string[]> {
  const gm = await db.from("group_members").select("user_id").in("code", codes);
  if (!gm.error) return [...new Set((gm.data || []).map((m: any) => m.user_id))].filter((u) => u !== but);
  const { data } = await db.from("profiles").select("id").in("group_code", codes).neq("id", but);
  return (data || []).map((m: any) => m.id);
}
// whoever shares at least one group with this person (each one once)
async function friendsOf(user: string, shown: string): Promise<string[]> {
  const mine = await db.from("group_members").select("code").eq("user_id", user);
  const codes = !mine.error && mine.data?.length ? mine.data.map((m: any) => m.code) : [shown];
  return membersOf(codes, user);
}

async function friendRound(rec: any, old: any) {
  const t = rec?.data || {}, before = (old?.data?.rounds || []).length, n = (t.rounds || []).length;
  if (!t.ongoing || n <= before) return 0;
  const { data: owner } = await db.from("profiles").select("display_name,group_code,share_stats").eq("id", rec.user_id).maybeSingle();
  if (!owner || !owner.group_code || owner.share_stats === false) return 0;
  const members = await friendsOf(rec.user_id, owner.group_code);
  const x = t.rounds[n - 1], q = roundRes(x), name = owner.display_name || "Un amico";
  const what = x.bye ? "BYE" : x.id ? "ID" : RES[q] || "giocato";
  return sendTo(members, {
    title: `● ${name} è in diretta`, tag: `pr-friend-${rec.id}`, group: true,
    body: `${t.name}: round ${n} ${what}${x.opp && !x.bye ? " contro " + x.opp : ""} (${record(t)})`,
  });
}

// a game of the simulator shared with the group: the other members of the group
async function sharedGame(rec: any) {
  if (!rec?.group_code) return 0;
  const [{ data: owner }, members] = await Promise.all([
    db.from("profiles").select("display_name").eq("id", rec.user_id).maybeSingle(),
    membersOf([rec.group_code], rec.user_id)]);
  const name = owner?.display_name || "Un amico";
  return sendTo(members, {
    title: `🎴 ${name} ha condiviso una partita`, body: `${rec.title}${(rec.decks || []).filter(Boolean).length ? " · " + rec.decks.filter(Boolean).join(" contro ") : ""}`,
    tag: `pr-game-${rec.id}`, url: `../poke-sim/?partita=${rec.id}`,
  });
}
// a comment on a shared game: its author and whoever else commented it (not who wrote this comment)
async function gameComment(rec: any) {
  const { data: g } = await db.from("shared_games").select("id,user_id,title").eq("id", rec.game_id).maybeSingle();
  if (!g) return 0;
  const { data: others } = await db.from("shared_game_comments").select("user_id").eq("game_id", g.id);
  const to = [...new Set([g.user_id, ...(others || []).map((x: any) => x.user_id)])].filter((u) => u !== rec.user_id);
  const { data: who } = await db.from("profiles").select("display_name").eq("id", rec.user_id).maybeSingle();
  const text = String(rec.text || ""), short = text.length > 120 ? text.slice(0, 117) + "…" : text;
  return sendTo(to, { title: `💬 ${who?.display_name || "Un amico"} · ${g.title}`, body: short, tag: `pr-game-${g.id}-c`, url: `../poke-sim/?partita=${g.id}` });
}

async function timers() {
  const now = Date.now();
  const { data } = await db.from("tournaments").select("user_id,id,data").eq("data->>ongoing", "true");
  let sent = 0;
  for (const r of data || []) {
    const tm = r.data?.timer; if (!tm || !tm.run || !tm.end) continue;
    console.log("timer in corso:", r.id, "scade tra", Math.round((tm.end - now) / 1000), "s");
    if (tm.end <= now && tm.end > now - 65000) {   // ran out during the last minute (the cron runs every minute)
      sent += await sendTo([r.user_id], { title: `⏰ Tempo scaduto · Round ${(r.data.rounds || []).length + 1}`, body: `${r.data.name}: si gioca il tempo supplementare. Tocca per segnare il round.`, tag: `pr-live-end-${r.id}`, id: r.id, vibrate: true, app: false });
    }
  }
  return sent;
}

// the site calls "Prova le notifiche" from the browser: without these headers the browser blocks the call
// ("Failed to send a request to the Edge Function"). The cron and the webhook come from Supabase and don't need them.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const JSONH = { ...CORS, "Content-Type": "application/json" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  report.sent = 0; report.failed = 0; report.phones = 0; report.errors = [];
  if (!vapidOk && !fcmAcc) return new Response(JSON.stringify({ ok: false, error: "VAPID: " + vapidError }), { status: 200, headers: JSONH });
  let body: any = {}; try { body = await req.json(); } catch (_) {}
  let sent = 0;
  if (body.mode === "test") sent = await test(req);
  else if (body.mode === "timer") sent = await timers();
  else if (body.table === "tournaments" && (body.type === "INSERT" || body.type === "UPDATE")) sent = await friendRound(body.record, body.old_record);
  else if (body.table === "shared_games" && body.type === "INSERT") sent = await sharedGame(body.record);
  else if (body.table === "shared_game_comments" && body.type === "INSERT") sent = await gameComment(body.record);
  return new Response(JSON.stringify({ ok: true, ...report }), { headers: JSONH });
});
