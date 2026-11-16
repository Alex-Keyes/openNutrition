package ch.duartesantos.opennutrition;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.barcode.common.Barcode;
import java.util.ArrayList;
import java.util.List;

/**
 * The barcode scanner on Android, under the name the server's pages already call
 * (src/lib/client/nativeScan.ts: BarcodeScanner.scan({ formats }) answers { barcodes: [{ rawValue, format }] }).
 *
 * On the iPhone that name is @capacitor-mlkit/barcode-scanning. Its Android scan() only works with
 * a module that Google Play services downloads on demand, so a phone without Play services, or one
 * that has not fetched the module yet, cannot scan. This one opens the app's own camera screen
 * (ScanActivity) with ML Kit's barcode reader and its model inside the app. The npm plugin is left
 * out of the Android build (capacitor.config.json, android.includePlugins).
 */
@CapacitorPlugin(name = "BarcodeScanner")
public class OnScanPlugin extends Plugin {

    /** The words the iPhone plugin uses; the page tells a closed scanner from an error by "cancel". */
    private static final String CANCELED = "scan canceled.";

    static int formatOf(String name) {
        switch (name == null ? "" : name) {
            case "EAN_13":
                return Barcode.FORMAT_EAN_13;
            case "EAN_8":
                return Barcode.FORMAT_EAN_8;
            case "UPC_A":
                return Barcode.FORMAT_UPC_A;
            case "UPC_E":
                return Barcode.FORMAT_UPC_E;
            default:
                return Barcode.FORMAT_UNKNOWN;
        }
    }

    static String nameOf(int format) {
        switch (format) {
            case Barcode.FORMAT_EAN_13:
                return "EAN_13";
            case Barcode.FORMAT_EAN_8:
                return "EAN_8";
            case Barcode.FORMAT_UPC_A:
                return "UPC_A";
            case Barcode.FORMAT_UPC_E:
                return "UPC_E";
            default:
                return "UNKNOWN";
        }
    }

    @PluginMethod
    public void scan(PluginCall call) {
        List<Integer> formats = new ArrayList<>();
        JSArray wanted = call.getArray("formats", new JSArray());
        for (int i = 0; i < wanted.length(); i++) {
            int f = formatOf(wanted.optString(i));
            if (f != Barcode.FORMAT_UNKNOWN && !formats.contains(f)) formats.add(f);
        }
        // nothing asked for (or nothing this scanner knows): the four codes on food packages
        if (formats.isEmpty()) {
            formats.add(Barcode.FORMAT_EAN_13);
            formats.add(Barcode.FORMAT_EAN_8);
            formats.add(Barcode.FORMAT_UPC_A);
            formats.add(Barcode.FORMAT_UPC_E);
        }
        int[] list = new int[formats.size()];
        for (int i = 0; i < list.length; i++) list[i] = formats.get(i);
        Intent intent = new Intent(getContext(), ScanActivity.class);
        intent.putExtra(ScanActivity.EXTRA_FORMATS, list);
        startActivityForResult(call, intent, "scanResult");
    }

    @ActivityCallback
    private void scanResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && data != null && data.getStringExtra(ScanActivity.EXTRA_VALUE) != null) {
            JSObject barcode = new JSObject();
            barcode.put("rawValue", data.getStringExtra(ScanActivity.EXTRA_VALUE));
            barcode.put("displayValue", data.getStringExtra(ScanActivity.EXTRA_VALUE));
            barcode.put("format", nameOf(data.getIntExtra(ScanActivity.EXTRA_FORMAT, Barcode.FORMAT_UNKNOWN)));
            JSArray barcodes = new JSArray();
            barcodes.put(barcode);
            JSObject answer = new JSObject();
            answer.put("barcodes", barcodes);
            call.resolve(answer);
            return;
        }
        String error = data == null ? null : data.getStringExtra(ScanActivity.EXTRA_ERROR);
        call.reject(error == null ? CANCELED : error);
    }

    @PluginMethod
    public void isSupported(PluginCall call) {
        JSObject answer = new JSObject();
        answer.put("supported", getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY));
        call.resolve(answer);
    }
}
