package io.github.anotherpeoplehere.pokereport;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * The round of the live tournament outside the site: a notification that counts down by itself
 * (Android draws the countdown, so it stays right with the app closed), a Pause / Start button,
 * and an alarm at the end of the round that rings even with the phone asleep and without internet.
 * The timer is the site's own object: {dur, left, run, end, at} in milliseconds.
 */
final class RoundTimer {
    static final String CH_LIVE = "live", CH_ALARM = "alarm2";
    static final int NOTE_LIVE = 7001, NOTE_END = 7002, REQ_TOGGLE = 1, REQ_RING = 2, REQ_OPEN = 3;
    static final String ACT_TOGGLE = "io.github.anotherpeoplehere.pokereport.TOGGLE", ACT_RING = "io.github.anotherpeoplehere.pokereport.RING";

    private RoundTimer() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("roundtimer", Context.MODE_PRIVATE); }

    static JSONObject current(Context c) {
        try { String s = prefs(c).getString("cur", null); return s == null ? null : new JSONObject(s); } catch (Exception e) { return null; }
    }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel live = new NotificationChannel(CH_LIVE, "Torneo live", NotificationManager.IMPORTANCE_LOW);
        live.setDescription("Il round in corso con il tempo che resta");
        live.setShowBadge(false);
        nm.createNotificationChannel(live);
        NotificationChannel alarm = new NotificationChannel(CH_ALARM, "Fine del round", NotificationManager.IMPORTANCE_HIGH);
        alarm.setDescription("Suona quando il tempo del round è finito");
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (sound == null) sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        alarm.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[] { 0, 300, 120, 300, 120, 600 });
        alarm.setBypassDnd(true);
        nm.createNotificationChannel(alarm);
    }

    static long left(JSONObject tm, long now) {
        return Math.max(0, tm.optBoolean("run") ? tm.optLong("end") - now : tm.optLong("left"));
    }

    static String mmss(long ms) { long s = (ms + 999) / 1000; return String.format(Locale.ITALY, "%02d:%02d", s / 60, s % 60); }

    private static PendingIntent open(Context c, String id) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("live", id);
        return PendingIntent.getActivity(c, REQ_OPEN, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent broadcast(Context c, String action, int req) {
        Intent i = new Intent(c, RoundTimerReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Draws the notification of the round and sets (or cancels) the alarm. */
    static void post(Context c, JSONObject cur) {
        channels(c);
        JSONObject tm = cur.optJSONObject("timer");
        if (tm == null) tm = new JSONObject();
        long now = System.currentTimeMillis(), l = left(tm, now);
        boolean run = tm.optBoolean("run"), over = run && l <= 0;
        String id = cur.optString("id");
        String time;
        if (over) time = "⏰ Tempo scaduto";
        else if (run) time = "Fine alle " + new SimpleDateFormat("HH:mm", Locale.ITALY).format(new Date(tm.optLong("end")));
        else if (l < tm.optLong("dur")) time = "⏸ In pausa · " + mmss(l);
        else time = "⏱ " + mmss(l) + " · timer fermo";
        String body = cur.optString("body");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_LIVE)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(0xFFE0313B)
            .setContentTitle(cur.optString("title", "Torneo live"))
            .setContentText(time)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body.isEmpty() ? time : body + "\n" + time))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(open(c, id));
        if (run && !over) {
            b.setWhen(tm.optLong("end")).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true);
        } else {
            b.setShowWhen(false);
        }
        if (!over) b.addAction(0, run ? "❚❚ Pausa" : "▶ Avvia timer", broadcast(c, ACT_TOGGLE, REQ_TOGGLE));
        b.addAction(0, "Apri", open(c, id));
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try { nm.notify(NOTE_LIVE, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }
        if (run && !over) arm(c, tm.optLong("end"), id); else disarm(c);
    }

    /** An alarm-clock alarm: exact, wakes the phone, works in Doze and without internet. */
    static void arm(Context c, long at, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent ring = broadcast(c, ACT_RING, REQ_RING);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exact) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, open(c, id)), ring);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring);
    }

    static void disarm(Context c) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(broadcast(c, ACT_RING, REQ_RING));
    }

    /** Pause or start pressed in the notification: the same change the site makes, kept for the site to read. */
    static void toggle(Context c) {
        JSONObject cur = current(c);
        if (cur == null) return;
        try {
            JSONObject tm = cur.optJSONObject("timer");
            if (tm == null) return;
            long now = System.currentTimeMillis();
            if (tm.optBoolean("run")) { tm.put("left", Math.max(0, tm.optLong("end") - now)); tm.put("run", false); }
            else { tm.put("end", now + left(tm, now)); tm.put("run", true); }
            tm.put("at", now);
            cur.put("timer", tm);
            JSONArray pend = new JSONArray(prefs(c).getString("pending", "[]"));
            pend.put(new JSONObject().put("id", cur.optString("id")).put("timer", tm.toString()));
            prefs(c).edit().putString("cur", cur.toString()).putString("pending", pend.toString()).apply();
            post(c, cur);
        } catch (Exception e) { /* nothing to change */ }
    }

    /** Time is up: an alarm notification with sound and vibration, and the round notification says so. */
    static void ring(Context c) {
        JSONObject cur = current(c);
        if (cur == null) return;
        JSONObject tm = cur.optJSONObject("timer");
        if (tm == null || !tm.optBoolean("run") || left(tm, System.currentTimeMillis()) > 1500) return;
        channels(c);
        String round = cur.optString("round", "");
        Notification n = new NotificationCompat.Builder(c, CH_ALARM)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(0xFFE0313B)
            .setContentTitle("⏰ Tempo scaduto" + (round.isEmpty() ? "" : " · Round " + round))
            .setContentText(cur.optString("name", "Torneo") + ": si gioca il tempo supplementare. Tocca per segnare il round.")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setVibrate(new long[] { 0, 300, 120, 300, 120, 600 })
            .setContentIntent(open(c, cur.optString("id")))
            .build();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try { nm.notify(NOTE_END, n); } catch (SecurityException e) { /* notifications not allowed */ }
        post(c, cur);
    }

    static void clear(Context c) {
        prefs(c).edit().remove("cur").apply();
        disarm(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.cancel(NOTE_LIVE);
    }
}
