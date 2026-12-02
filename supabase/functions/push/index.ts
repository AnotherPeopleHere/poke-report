// Edge Function "push": sends the notifications of Poke Report when the app is closed.
//  1. Database Webhook on "tournaments" (insert/update): a friend saved a round of a live tournament → notify the other
//     members of the group (only if the friend shares their tournaments).
//  2. Cron every minute, body {"mode":"timer"}: a live round timer has just run out → notify its owner.
// Secrets to set in Supabase (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:poke-report@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

const RES: Record<string, string> = { W: "vinto", L: "perso", T: "pareggiato" };
function roundRes(x: any): string {
  if (x.bye) return "W"; if (x.id) return "T"; if (x.r) return x.r;
  const g = (x.games || []).filter((y: any) => y && y.res); const w = g.filter((y: any) => y.res === "W").length, l = g.filter((y: any) => y.res === "L").length;
  return !g.length ? "" : w > l ? "W" : l > w ? "L" : "T";
}
function record(t: any) { const r = { W: 0, L: 0, T: 0 } as any; (t.rounds || []).forEach((x: any) => { const q = roundRes(x); if (q) r[q]++; }); return `${r.W}-${r.L}-${r.T}`; }

async function sendTo(userIds: string[], payload: Record<string, unknown>) {
  if (!userIds.length) return 0;
  const { data: subs } = await db.from("push_subscriptions").select("endpoint,p256dh,auth").in("user_id", userIds);
  let sent = 0;
  for (const s of subs || []) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 }); sent++; }
    catch (e: any) { if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }   // the phone unsubscribed
  }
  return sent;
}

async function friendRound(rec: any, old: any) {
  const t = rec?.data || {}, before = (old?.data?.rounds || []).length, n = (t.rounds || []).length;
  if (!t.ongoing || n <= before) return 0;
  const { data: owner } = await db.from("profiles").select("display_name,group_code,share_stats").eq("id", rec.user_id).maybeSingle();
  if (!owner || !owner.group_code || owner.share_stats === false) return 0;
  const { data: members } = await db.from("profiles").select("id").eq("group_code", owner.group_code).neq("id", rec.user_id);
  const x = t.rounds[n - 1], q = roundRes(x), name = owner.display_name || "Un amico";
  const what = x.bye ? "BYE" : x.id ? "ID" : RES[q] || "giocato";
  return sendTo((members || []).map((m: any) => m.id), {
    title: `● ${name} è in diretta`, tag: `pr-friend-${rec.id}`, group: true,
    body: `${t.name}: round ${n} ${what}${x.opp && !x.bye ? " contro " + x.opp : ""} (${record(t)})`,
  });
}

async function timers() {
  const now = Date.now();
  const { data } = await db.from("tournaments").select("user_id,id,data").eq("data->>ongoing", "true");
  let sent = 0;
  for (const r of data || []) {
    const tm = r.data?.timer; if (!tm || !tm.run || !tm.end) continue;
    if (tm.end <= now && tm.end > now - 65000) {   // ran out during the last minute (the cron runs every minute)
      sent += await sendTo([r.user_id], { title: `⏰ Tempo scaduto · Round ${(r.data.rounds || []).length + 1}`, body: `${r.data.name}: si gioca il tempo supplementare. Tocca per segnare il round.`, tag: `pr-live-end-${r.id}`, id: r.id, vibrate: true });
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  let body: any = {}; try { body = await req.json(); } catch (_) {}
  let sent = 0;
  if (body.mode === "timer") sent = await timers();
  else if (body.table === "tournaments" && (body.type === "INSERT" || body.type === "UPDATE")) sent = await friendRound(body.record, body.old_record);
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
});
