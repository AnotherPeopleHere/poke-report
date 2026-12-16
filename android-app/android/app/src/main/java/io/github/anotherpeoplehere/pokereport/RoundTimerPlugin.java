package io.github.anotherpeoplehere.pokereport;

import android.content.pm.PackageInfo;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/** What the site calls (window.Capacitor.Plugins.RoundTimer) when it runs inside the app. */
@CapacitorPlugin(name = "RoundTimer")
public class RoundTimerPlugin extends Plugin {
    /** The round to show: {id, title, body, name, round, timer: the site's timer as JSON}. */
    @PluginMethod
    public void show(PluginCall call) {
        try {
            JSONObject cur = new JSONObject()
                .put("id", call.getString("id", ""))
                .put("title", call.getString("title", "Torneo live"))
                .put("body", call.getString("body", ""))
                .put("name", call.getString("name", ""))
                .put("round", call.getString("round", ""))
                .put("timer", new JSONObject(call.getString("timer", "{}")));
            RoundTimer.prefs(getContext()).edit().putString("cur", cur.toString()).apply();
            RoundTimer.post(getContext(), cur);
            call.resolve();
        } catch (Exception e) { call.reject("timer non valido", e); }
    }

    @PluginMethod
    public void clear(PluginCall call) { RoundTimer.clear(getContext()); call.resolve(); }

    /** Pause / start pressed in the notification since the last call, and the tournament to open after a tap. */
    @PluginMethod
    public void pending(PluginCall call) {
        try {
            JSONArray p = new JSONArray(RoundTimer.prefs(getContext()).getString("pending", "[]"));
            String open = RoundTimer.prefs(getContext()).getString("open", null);
            String auth = RoundTimer.prefs(getContext()).getString("auth", null);
            RoundTimer.prefs(getContext()).edit().remove("pending").remove("open").remove("auth").apply();
            JSObject r = new JSObject();
            r.put("items", new JSArray(p.toString()));
            if (open != null) r.put("open", open);
            if (auth != null) r.put("auth", auth);
            call.resolve(r);
        } catch (Exception e) { call.reject("lettura non riuscita", e); }
    }

    /** The installed version, to tell the user when a new app is ready. */
    @PluginMethod
    public void info(PluginCall call) {
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("versionName", p.versionName);
            r.put("versionCode", android.os.Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode);
            call.resolve(r);
        } catch (Exception e) { call.reject("versione non trovata", e); }
    }
}
