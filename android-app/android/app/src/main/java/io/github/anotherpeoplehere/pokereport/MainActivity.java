package io.github.anotherpeoplehere.pokereport;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RoundTimerPlugin.class);
        registerPlugin(FilesPlugin.class);
        registerPlugin(PushPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        RoundTimer.channels(this);
        PushService.channel(this);
        keepOpen(getIntent());
        // the back button: first the site closes what is open (a window, a menu), then the previous page, then the app
        // goes to the background (it keeps the round timer and the page as they are)
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge == null || bridge.getWebView() == null) { moveTaskToBack(true); return; }
                bridge.getWebView().evaluateJavascript("(function(){try{return !!(window.__prBack&&window.__prBack())}catch(e){return false}})()", v -> {
                    if ("true".equals(v)) return;
                    if (bridge.getWebView().canGoBack()) bridge.getWebView().goBack();
                    else moveTaskToBack(true);
                });
            }
        });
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
        // a notification of the group with a page (a shared game: ../poke-sim/?partita=…): open it in the app
        String url = i == null ? null : i.getStringExtra("url");
        if (url != null && bridge != null && bridge.getWebView() != null) {
            String abs = android.net.Uri.parse("https://anotherpeoplehere.github.io/poke-report/").buildUpon().build().toString();
            try { abs = new java.net.URI(abs).resolve(url).toString(); } catch (Exception e) { abs = null; }
            final String go = abs;
            if (go != null && go.startsWith("https://anotherpeoplehere.github.io/")) bridge.getWebView().postDelayed(() -> bridge.getWebView().loadUrl(go), 300);
            i.removeExtra("url");
        }
        String id = i == null ? null : i.getStringExtra("live");
        if (id != null) RoundTimer.prefs(this).edit().putString("open", id).apply();
        // the login link of the email: the site finishes the login with it (App.authReturn)
        android.net.Uri u = i == null ? null : i.getData();
        if (u != null && "pokereport".equals(u.getScheme())) RoundTimer.prefs(this).edit().putString("auth", u.toString()).apply();
    }
}
