import UserNotifications

/// Runs when a push marked `mutable-content` arrives, whether the app is
/// closed, in the background or in front. Its one job is to keep the couple's
/// streak a "You both answered" push carries (`PushedStreakStore.save`), so the
/// app opens on it instead of waiting for the server's streak read
/// (src/services/pushedStreak.ts takes it through the `PushedStreak` plugin).
///
/// The notification itself is always handed on exactly as it came: this
/// extension never changes its words, sound, badge or grouping.
class NotificationService: UNNotificationServiceExtension {
    private var contentHandler: ((UNNotificationContent) -> Void)?
    private var content: UNNotificationContent?

    override func didReceive(
        _ request: UNNotificationRequest,
        withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
    ) {
        self.contentHandler = contentHandler
        content = request.content
        PushedStreakStore.shared()?.save(userInfo: request.content.userInfo)
        contentHandler(request.content)
    }

    /// iOS is about to end the extension: hand the notification on unchanged.
    override func serviceExtensionTimeWillExpire() {
        if let contentHandler, let content {
            contentHandler(content)
        }
    }
}
