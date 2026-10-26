import Capacitor
import UIKit

/**
 * The app's own bridge view controller (Main.storyboard). Capacitor only loads the plugins
 * that come from npm packages by itself (packageClassList in capacitor.config.json); the two that
 * live in the app are registered here, or the page finds neither of them.
 *
 * The web view always starts on the bundled shell (capacitor://localhost, mobile/shell): the
 * server picker on the first start, afterwards a short hop to the saved server. Everything the
 * person sees after that is their own openNutrition server, with the native plugins reachable
 * through window.Capacitor (src/lib/client/native.ts on the server side).
 */
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(OnServerPlugin())
        bridge?.registerPluginInstance(OnHealthPlugin())
    }
}
