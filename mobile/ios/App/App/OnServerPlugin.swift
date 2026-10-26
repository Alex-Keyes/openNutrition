import Capacitor
import Foundation
import WebKit

/**
 * Which openNutrition server this iPhone talks to. The shell (mobile/shell) asks for it on the
 * first start, checks it answers like an openNutrition server (/api/v1/health), and saves it here,
 * in UserDefaults, before it navigates there.
 *
 * It is also the web view's gatekeeper: Capacitor asks every plugin about a navigation before its
 * own rules (shouldOverrideLoad), and this one lets the saved server's origin load inside the app.
 * Any other web address the page opens at the top level goes to Safari, as Capacitor does by
 * default, so no other site ever runs with the native plugins in reach. Local pages of the shell
 * (capacitor://localhost) are not this plugin's business.
 */
@objc(OnServerPlugin)
public class OnServerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OnServerPlugin"
    public let jsName = "OnServer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
    ]

    static let key = "openNutrition.serverURL"

    /// The saved server: an origin only (scheme, host, port), never a path.
    static var saved: URL? {
        guard let s = UserDefaults.standard.string(forKey: key), let url = URL(string: s), url.host != nil else { return nil }
        return url
    }

    @objc func get(_ call: CAPPluginCall) {
        var result: [String: Any] = ["shell": bridge?.config.localURL.absoluteString ?? "capacitor://localhost"]
        if let url = OnServerPlugin.saved { result["url"] = url.absoluteString }
        let info = Bundle.main.infoDictionary
        result["version"] = info?["CFBundleShortVersionString"] as? String ?? ""
        result["build"] = info?["CFBundleVersion"] as? String ?? ""
        call.resolve(result)
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let s = call.getString("url"), let url = URL(string: s),
              let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http", url.host != nil else {
            call.reject("not a server address", "invalid")
            return
        }
        UserDefaults.standard.set(OnServerPlugin.origin(of: url), forKey: OnServerPlugin.key)
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: OnServerPlugin.key)
        call.resolve()
    }

    static func origin(of url: URL) -> String {
        var c = URLComponents()
        c.scheme = url.scheme?.lowercased()
        c.host = url.host?.lowercased()
        // the default port is no port: https://host:443 and https://host are the same server
        if let port = url.port, !(c.scheme == "https" && port == 443), !(c.scheme == "http" && port == 80) { c.port = port }
        return c.url?.absoluteString ?? url.absoluteString
    }

    /// true cancels, false allows, nil leaves it to Capacitor (Safari for other sites).
    @objc override public func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard let url = navigationAction.request.url, let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https", let saved = OnServerPlugin.saved else { return nil }
        if OnServerPlugin.origin(of: url) == OnServerPlugin.origin(of: saved) { return false }
        return nil
    }
}
