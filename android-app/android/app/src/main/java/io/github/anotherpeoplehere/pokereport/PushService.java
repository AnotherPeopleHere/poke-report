package io.github.anotherpeoplehere.pokereport;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * The notifications of the group with the app closed (Firebase Cloud Messaging): a friend live in a tournament, a game of
 * the simulator shared with the group, a comment on it. The Edge Function "push" of Supabase sends data-only messages
 * ({title, body, tag, url, id}); the app draws the notification itself, open or closed, and a tap opens the right page.
 */
public class PushService extends FirebaseMessagingService {
    static final String CH_GROUP = "group";

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CH_GROUP, "Gruppo", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("Amici in diretta, partite condivise e commenti");
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    @Override
    public void onNewToken(String token) {
        // the site saves it again at the next opening (PushPlugin.token)
        RoundTimer.prefs(this).edit().putString("fcm", token).apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        String title = d.get("title"), body = d.get("body"), tag = d.get("tag"), url = d.get("url"), id = d.get("id");
        if (title == null && msg.getNotification() != null) { title = msg.getNotification().getTitle(); body = msg.getNotification().getBody(); }
        if (title == null) return;
        channel(this);
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (url != null) open.putExtra("url", url);
        if (id != null) open.putExtra("live", id);
        int n = tag == null ? (int) (System.currentTimeMillis() & 0xfffffff) : tag.hashCode();
        PendingIntent pi = PendingIntent.getActivity(this, n, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CH_GROUP)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pi);
        try { NotificationManagerCompat.from(this).notify(tag, n, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }
    }
}
