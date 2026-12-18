package io.github.anotherpeoplehere.pokereport;

import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

/** The address of this phone for the notifications of the group (window.Capacitor.Plugins.Push.token). */
@CapacitorPlugin(name = "Push")
public class PushPlugin extends Plugin {
    @PluginMethod
    public void token(PluginCall call) {
        try {
            if (FirebaseApp.getApps(getContext()).isEmpty() && FirebaseApp.initializeApp(getContext()) == null) { call.reject("Firebase non configurato"); return; }
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                if (!t.isSuccessful() || t.getResult() == null) { call.reject("token non disponibile", t.getException()); return; }
                RoundTimer.prefs(getContext()).edit().putString("fcm", t.getResult()).apply();
                JSObject r = new JSObject();
                r.put("token", t.getResult());
                r.put("allowed", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
                call.resolve(r);
            });
        } catch (Exception e) { call.reject("Firebase non configurato", e); }
    }

    /** Off: this phone stops receiving them (a new token is made the next time they are switched on). */
    @PluginMethod
    public void remove(PluginCall call) {
        try { FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(t -> call.resolve()); }
        catch (Exception e) { call.resolve(); }
    }
}
