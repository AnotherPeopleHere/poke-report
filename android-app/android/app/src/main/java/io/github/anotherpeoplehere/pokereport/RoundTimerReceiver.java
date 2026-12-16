package io.github.anotherpeoplehere.pokereport;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The Pause / Start button of the notification, the alarm at the end of the round, and the restart of the phone. */
public class RoundTimerReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (RoundTimer.ACT_TOGGLE.equals(a)) RoundTimer.toggle(c);
        else if (RoundTimer.ACT_RING.equals(a)) RoundTimer.ring(c);
        else if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.MY_PACKAGE_REPLACED".equals(a)) {
            // alarms are forgotten when the phone restarts: set it again from the saved round
            org.json.JSONObject cur = RoundTimer.current(c);
            if (cur != null) RoundTimer.post(c, cur);
        }
    }
}
