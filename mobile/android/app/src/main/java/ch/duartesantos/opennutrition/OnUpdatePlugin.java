package ch.duartesantos.opennutrition;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Updates from inside the app (Settings, Updates). check() asks the project site for the newest
 * build; install() downloads that APK, makes sure it is the file the site described (SHA-256) and
 * this very app in a newer build, and hands it to Android's installer. Android asks the person
 * once to allow installs from this app, and then installs over the old build: data stays.
 *
 * Answers are plain data. Errors carry a code the page turns into a sentence:
 * offline, server, space, checksum, package, permission, busy.
 */
@CapacitorPlugin(name = "OnUpdate")
public class OnUpdatePlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);

    private JSObject describe(Updates.Release r) {
        Context ctx = getContext();
        JSObject o = new JSObject();
        o.put("version", Updates.installedVersion(ctx));
        o.put("build", Updates.installedBuild(ctx));
        if (r != null) {
            JSObject latest = new JSObject();
            latest.put("version", r.version);
            latest.put("build", r.build);
            latest.put("size", r.size);
            latest.put("notes", r.notes);
            o.put("latest", latest);
            o.put("available", Updates.isNewer(ctx, r));
            o.put("tooOld", r.build > Updates.installedBuild(ctx) && Build.VERSION.SDK_INT < r.minSdk);
        }
        return o;
    }

    /** The installed build, without asking anyone. */
    @PluginMethod
    public void info(PluginCall call) {
        call.resolve(describe(null));
    }

    @PluginMethod
    public void check(PluginCall call) {
        io.execute(() -> {
            try {
                call.resolve(describe(Updates.fetch()));
            } catch (Updates.UpdateException e) {
                call.reject(e.getMessage(), e.code);
            }
        });
    }

    /** Was the app opened from the "update available" notification? Asked once, then forgotten. */
    @PluginMethod
    public void opened(PluginCall call) {
        JSObject o = new JSObject();
        Intent intent = getActivity().getIntent();
        boolean from = intent != null && intent.getBooleanExtra(Updates.EXTRA_OPEN_UPDATES, false);
        if (from) intent.removeExtra(Updates.EXTRA_OPEN_UPDATES);
        o.put("fromNotification", from);
        call.resolve(o);
    }

    @PluginMethod
    public void install(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
            // Android's own switch "allow from this source"; the person comes back and taps again
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
                getActivity().startActivity(i);
            } catch (Exception e) {
                // no such screen on this phone: the installer asks by itself
            }
            call.reject("Allow openNutrition to install updates, then tap again", "permission");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("An update is already downloading", "busy");
            return;
        }
        io.execute(() -> {
            try {
                Updates.Release r = Updates.fetch();
                if (!Updates.isNewer(ctx, r)) {
                    call.reject("This is already the newest version", "current");
                    return;
                }
                File apk = download(r);
                verify(apk, r);
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
                Intent view = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(view);
                call.resolve(new JSObject().put("started", true));
            } catch (Updates.UpdateException e) {
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                call.reject("The installer could not be opened", "installer");
            } finally {
                busy.set(false);
            }
        });
    }

    private File download(Updates.Release r) throws Updates.UpdateException {
        Context ctx = getContext();
        File dir = new File(ctx.getCacheDir(), "updates");
        // old downloads go first: only one APK is ever kept
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        if (!dir.exists() && !dir.mkdirs()) throw new Updates.UpdateException("space", "No place to store the download");
        if (r.size > 0 && dir.getUsableSpace() < r.size * 2 + 20_000_000L) {
            throw new Updates.UpdateException("space", "Not enough free storage for the update");
        }
        File out = new File(dir, "openNutrition-" + r.build + ".apk");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(r.url).openConnection();
            c.setConnectTimeout(15_000);
            c.setReadTimeout(30_000);
            c.setInstanceFollowRedirects(false);
            int status = c.getResponseCode();
            if (status != 200) throw new Updates.UpdateException("server", "The download answered " + status);
            long total = r.size > 0 ? r.size : c.getContentLengthLong();
            long done = 0;
            int lastPercent = -1;
            try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    fo.write(buf, 0, n);
                    done += n;
                    if (done > 300_000_000L) throw new Updates.UpdateException("server", "The download is far too large");
                    int percent = total > 0 ? (int) Math.min(100, done * 100 / total) : -1;
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        JSObject p = new JSObject();
                        p.put("percent", percent);
                        p.put("bytes", done);
                        notifyListeners("progress", p);
                    }
                }
            }
            return out;
        } catch (Updates.UpdateException e) {
            out.delete();
            throw e;
        } catch (java.io.IOException e) {
            out.delete();
            boolean full = dir.getUsableSpace() < 5_000_000L;
            throw new Updates.UpdateException(full ? "space" : "offline", full ? "The storage is full" : "The download broke off");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** The file the site described, and this app in a newer build: nothing else goes to the installer. */
    private void verify(File apk, Updates.Release r) throws Updates.UpdateException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = new java.io.FileInputStream(apk)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : md.digest()) hex.append(String.format("%02x", b));
            if (!hex.toString().equals(r.sha256)) {
                apk.delete();
                throw new Updates.UpdateException("checksum", "The download is damaged");
            }
        } catch (Updates.UpdateException e) {
            throw e;
        } catch (Exception e) {
            apk.delete();
            throw new Updates.UpdateException("checksum", "The download could not be checked");
        }
        Context ctx = getContext();
        PackageInfo info = ctx.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        if (info == null || !ctx.getPackageName().equals(info.packageName) || PackageInfoCompat.getLongVersionCode(info) <= Updates.installedBuild(ctx)) {
            apk.delete();
            throw new Updates.UpdateException("package", "The download is not a newer openNutrition");
        }
    }
}
