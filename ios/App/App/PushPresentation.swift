import Capacitor
import UIKit
import UserNotifications

/// How a push shows while the app is in front.
///
/// The push plugin's handler answers every foreground push from the static
/// `presentationOptions` in capacitor.config.ts (badge only). This plugin
/// replaces the router's push handler with a wrapper that still calls the
/// original `willPresent`, which fires `pushNotificationReceived` (the web
/// code's `onForegroundPush`, the Love Notes read marker and the bell rely on
/// it), and then answers with `PushPresentationRule` instead. `didReceive`
/// goes to the original unchanged, so a tap on any banner routes as before.
///
/// The router holds its handler weakly, so this plugin keeps the wrapper (and
/// the wrapper keeps the original) alive. The web code tells the plugin
/// whenever Love Notes enters or leaves the screen
/// (src/services/pushNotifications.ts, `setLoveNotesOnScreen`).
///
/// Registered after the push plugin has loaded (NativeAuth.swift,
/// `capacitorDidLoad`); with no push handler present it does nothing, and the
/// config value applies as before.
@objc(PushPresentationPlugin)
public class PushPresentationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PushPresentationPlugin"
    public let jsName = "PushPresentation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setLoveNotesOnScreen", returnType: CAPPluginReturnPromise)
    ]

    /// Read and written on the main queue only.
    fileprivate var loveNotesOnScreen = false
    private var wrapper: PushPresentationHandler?

    override public func load() {
        guard let router = bridge?.notificationRouter,
              let original = router.pushNotificationHandler,
              !(original is PushPresentationHandler) else { return }
        let wrapper = PushPresentationHandler(original: original, plugin: self)
        self.wrapper = wrapper
        router.pushNotificationHandler = wrapper
    }

    @objc func setLoveNotesOnScreen(_ call: CAPPluginCall) {
        guard let on = call.getBool("on") else {
            call.reject("Missing the `on` flag")
            return
        }
        DispatchQueue.main.async {
            self.loveNotesOnScreen = on
            call.resolve()
        }
    }

    fileprivate func isLoveNotesOnScreen() -> Bool {
        if Thread.isMainThread { return loveNotesOnScreen }
        return DispatchQueue.main.sync { loveNotesOnScreen }
    }
}

final class PushPresentationHandler: NSObject, NotificationHandlerProtocol {
    private let original: NotificationHandlerProtocol
    private weak var plugin: PushPresentationPlugin?

    init(original: NotificationHandlerProtocol, plugin: PushPresentationPlugin) {
        self.original = original
        self.plugin = plugin
    }

    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        // Fires `pushNotificationReceived`; its own options are discarded.
        _ = original.willPresent(notification: notification)
        return PushPresentationRule.options(
            userInfo: notification.request.content.userInfo,
            loveNotesOnScreen: plugin?.isLoveNotesOnScreen() ?? false
        )
    }

    func didReceive(response: UNNotificationResponse) {
        original.didReceive(response: response)
    }
}
