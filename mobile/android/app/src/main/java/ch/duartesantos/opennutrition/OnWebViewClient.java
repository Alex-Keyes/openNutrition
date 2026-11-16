package ch.duartesantos.opennutrition;

import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

/**
 * Capacitor shows the offline screen (server.errorPath) for every page that answers with an HTTP
 * error. A server that answers 404 for a page that does not exist, or 401 behind a sign-in, is
 * not away: its own answer is shown. Only "the server is not there" (a connection error, which
 * Capacitor handles in onReceivedError, or a gateway answering 5xx for it) gets the offline screen.
 */
class OnWebViewClient extends BridgeWebViewClient {

    OnWebViewClient(Bridge bridge) {
        super(bridge);
    }

    @Override
    public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
        if (request.isForMainFrame() && errorResponse.getStatusCode() < 500) return;
        super.onReceivedHttpError(view, request, errorResponse);
    }
}
