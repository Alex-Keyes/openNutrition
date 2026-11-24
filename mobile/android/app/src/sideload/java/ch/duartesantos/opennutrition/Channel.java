package ch.duartesantos.opennutrition;

import com.getcapacitor.BridgeActivity;

/**
 * The APK handed out as a file (and through the project site): it updates itself. Twice a day it
 * looks at https://opennutrition.ch/app/version.json, and Settings → Updates installs a newer
 * build (OnUpdatePlugin, Updates, UpdateWorker). The Google Play build has its own Channel, which
 * leaves all of that out: Play updates its apps itself and does not allow an app to do it.
 */
final class Channel {
    static final String NAME = "sideload";

    private Channel() {}

    /** Before super.onCreate: the plugins only this build has. */
    static void registerPlugins(BridgeActivity activity) {
        activity.registerPlugin(OnUpdatePlugin.class);
    }

    /** After the bridge is up. */
    static void started(BridgeActivity activity) {
        // a look at the project site twice a day: one notification when a newer build is out
        Updates.schedule(activity);
    }
}
