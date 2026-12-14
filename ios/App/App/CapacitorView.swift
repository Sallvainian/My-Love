import SwiftUI
import Capacitor

/// The bridge view controller as a SwiftUI view, for `CapacitorApp`'s window.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
