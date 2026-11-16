package ch.duartesantos.opennutrition;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.pm.PackageInfoCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/**
 * App updates without a store: the project site says which build is the newest
 * (https://opennutrition.ch/app/version.json), the app compares that with itself, and Android
 * installs the new APK over the old one. Same package and same signing key, so everything the app
 * has stored stays where it is.
 *
 * Only this one address is ever asked, over https, whatever server the app talks to otherwise.
 */
final class Updates {

    static final String MANIFEST_URL = "https://opennutrition.ch/app/version.json";
    /** The APK itself may only come from here as well. */
    static final String DOWNLOAD_PREFIX = "https://opennutrition.ch/app/";
    static final String CHANNEL = "updates";
    static final int NOTIFICATION_ID = 7001;
    static final String EXTRA_OPEN_UPDATES = "openUpdates";
    private static final String PREFS = "openNutritionUpdates";
    private static final String KEY_NOTIFIED = "notifiedBuild";
    private static final String WORK = "update-check";

    /** What the site offers. */
    static final class Release {
        String version = "";
        long build;
        String url = "";
        String sha256 = "";
        long size;
        String notes = "";
        int minSdk;
    }

    static final class UpdateException extends Exception {
        final String code;

        UpdateException(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    private Updates() {}

    static long installedBuild(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return PackageInfoCompat.getLongVersionCode(info);
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }

    static String installedVersion(Context context) {
        try {
            String v = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName;
            return v == null ? "" : v;
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    /** Asks the site. Never on the main thread. */
    static Release fetch() throws UpdateException {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(MANIFEST_URL).openConnection();
            c.setConnectTimeout(10_000);
            c.setReadTimeout(10_000);
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept", "application/json");
            int status = c.getResponseCode();
            if (status != 200) throw new UpdateException("server", "The update server answered " + status);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > 200_000) throw new UpdateException("server", "The update information is too large");
                }
            }
            JSONObject android = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8)).getJSONObject("android");
            Release r = new Release();
            r.version = android.getString("version");
            r.build = android.getLong("build");
            r.url = android.getString("url");
            r.sha256 = android.getString("sha256").toLowerCase(Locale.ROOT);
            r.size = android.optLong("size", 0);
            r.minSdk = android.optInt("minSdk", 0);
            JSONObject notes = android.optJSONObject("notes");
            if (notes != null) {
                String lang = Locale.getDefault().getLanguage();
                r.notes = notes.optString(lang, notes.optString("en", ""));
            }
            if (!r.url.startsWith(DOWNLOAD_PREFIX) || !r.sha256.matches("[0-9a-f]{64}")) {
                throw new UpdateException("server", "The update information is not usable");
            }
            return r;
        } catch (UpdateException e) {
            throw e;
        } catch (java.io.IOException e) {
            throw new UpdateException("offline", "The update server could not be reached");
        } catch (Exception e) {
            throw new UpdateException("server", "The update information could not be read");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    static boolean isNewer(Context context, Release r) {
        return r.build > installedBuild(context) && Build.VERSION.SDK_INT >= r.minSdk;
    }

    /** Twice a day, when there is a network. Android keeps the schedule across restarts. */
    static void schedule(Context context) {
        try {
            PeriodicWorkRequest work = new PeriodicWorkRequest.Builder(UpdateWorker.class, 12, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build();
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, work);
        } catch (Exception e) {
            // no background checks then; the app still checks when it is opened
        }
    }

    /** One notification per new build, not one per check. */
    static void notifyOnce(Context context, Release r) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.getLong(KEY_NOTIFIED, 0) >= r.build) return;
        if (
            Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return;
        NotificationManagerCompat nm = NotificationManagerCompat.from(context);
        if (!nm.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, context.getString(R.string.update_channel), NotificationManager.IMPORTANCE_DEFAULT);
            context.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra(EXTRA_OPEN_UPDATES, true);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_on)
            .setColor(0xFFA3E635)
            .setContentTitle(context.getString(R.string.update_title, r.version))
            .setContentText(context.getString(R.string.update_text))
            .setAutoCancel(true)
            .setContentIntent(tap);
        try {
            nm.notify(NOTIFICATION_ID, b.build());
            prefs.edit().putLong(KEY_NOTIFIED, r.build).apply();
        } catch (SecurityException e) {
            // notifications were switched off in between
        }
    }
}
