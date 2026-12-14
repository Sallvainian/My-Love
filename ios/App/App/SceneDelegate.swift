import UIKit

/// Empty on purpose: `CapacitorApp` (App.swift) owns the window, and its
/// `onOpenURL` and `onContinueUserActivity` take links. A scene method here
/// would take those deliveries away from it.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
}
