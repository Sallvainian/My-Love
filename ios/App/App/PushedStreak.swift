import Capacitor
import Foundation

/// The web code's door to the streak a "You both answered" push left in the
/// App Group container (`PushedStreakStore`, written by the
/// `NotificationService` extension while the app was closed or behind).
///
/// `take({ userId })` runs at every saved-streak read
/// (src/services/pushedStreak.ts): it tells the store who is signed in and
/// resolves `{ pushed }` with that account's waiting streak, once, or `{}`.
/// `clear()` runs at sign-out and leaves the store with no account, so the
/// extension drops every push until the next sign-in's first `take`.
@objc(PushedStreakPlugin)
public class PushedStreakPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PushedStreakPlugin"
    public let jsName = "PushedStreak"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    @objc func take(_ call: CAPPluginCall) {
        guard let userId = call.getString("userId"), !userId.isEmpty else {
            call.reject("take needs a userId")
            return
        }
        guard let store = PushedStreakStore.shared() else {
            call.reject("The shared store is not available")
            return
        }
        if let pushed = store.take(userId: userId) {
            call.resolve(["pushed": pushed])
        } else {
            call.resolve()
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        guard let store = PushedStreakStore.shared() else {
            call.reject("The shared store is not available")
            return
        }
        store.clear()
        call.resolve()
    }
}
