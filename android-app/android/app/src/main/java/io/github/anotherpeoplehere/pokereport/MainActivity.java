package io.github.anotherpeoplehere.pokereport;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RoundTimerPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        RoundTimer.channels(this);
        keepOpen(getIntent());
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        keepOpen(intent);
        // the app was already open: tell the site now
        if (bridge != null) bridge.eval("window.App && App.nativeSync && App.nativeSync()", v -> {});
    }

    /** A tap on the notification or the login link: the site reads them when it asks (RoundTimer.pending). */
    private void keepOpen(Intent i) {
        String id = i == null ? null : i.getStringExtra("live");
        if (id != null) RoundTimer.prefs(this).edit().putString("open", id).apply();
        // the login link of the email: the site finishes the login with it (App.authReturn)
        android.net.Uri u = i == null ? null : i.getData();
        if (u != null && "pokereport".equals(u.getScheme())) RoundTimer.prefs(this).edit().putString("auth", u.toString()).apply();
    }
}
