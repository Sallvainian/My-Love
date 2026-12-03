import Foundation

/// The couple's streak a "You both answered" push carried, kept between the
/// push arriving and the app next reading its saved streak.
///
/// Two processes share it through the App Group container: the notification
/// service extension (`NotificationService`) saves, the app's `PushedStreak`
/// plugin takes and clears. It lives in `PushedStreak/` there, as two files:
///
/// - `account`: the signed-in account's id, plain text. Written only by
///   `take`, which is how the app says who is signed in; removed by `clear`
///   (sign-out). With no `account` file nobody is signed in and every push is
///   dropped.
/// - `streak.json`: the push's `streak` object exactly as sent. Written only
///   for a `daily_both_answered` push whose `streak.user_id` is the `account`.
///
/// Nothing here works a streak out: the object is stored and handed on as the
/// server sent it. Foundation only, so `scripts/pushed-streak/test.zsh`
/// compiles and checks it on the Mac with no simulator. No method throws.
struct PushedStreakStore {
    static let appGroup = "group.dev.sallvain.mylove"
    static let bothAnsweredKind = "daily_both_answered"

    private let folder: URL
    private var accountFile: URL { folder.appendingPathComponent("account") }
    private var streakFile: URL { folder.appendingPathComponent("streak.json") }

    /// `container` is the App Group container (a temp folder in the test).
    init(container: URL) {
        folder = container.appendingPathComponent("PushedStreak", isDirectory: true)
    }

    /// The store in the App Group container, or nil where the group is not
    /// available (a build without the entitlement).
    static func shared() -> PushedStreakStore? {
        guard let container = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: appGroup
        ) else { return nil }
        return PushedStreakStore(container: container)
    }

    /// The extension's one call: keeps the push's `streak` when the push is a
    /// both-answered one for the signed-in account, and does nothing otherwise
    /// (an existing `streak.json` is left as it is).
    func save(userInfo: [AnyHashable: Any]) {
        guard userInfo["kind"] as? String == Self.bothAnsweredKind,
              let streak = userInfo["streak"] as? [String: Any],
              let userId = streak["user_id"] as? String,
              let account = readAccount(),
              userId == account,
              JSONSerialization.isValidJSONObject(streak),
              let data = try? JSONSerialization.data(withJSONObject: streak) else { return }
        try? data.write(to: streakFile, options: .atomic)
    }

    /// The app's read, which also says who is signed in. A missing or different
    /// `account` deletes any waiting streak and records `userId`; the same
    /// account gets its waiting streak, once. A streak for someone else, or a
    /// file that cannot be read, is deleted and not returned.
    func take(userId: String) -> [String: Any]? {
        guard readAccount() == userId else {
            removeStreak()
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try? Data(userId.utf8).write(to: accountFile, options: .atomic)
            return nil
        }
        guard let data = try? Data(contentsOf: streakFile) else {
            // Absent, or unreadable: nothing is left behind either way.
            removeStreak()
            return nil
        }
        removeStreak()
        guard let streak = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              streak["user_id"] as? String == userId else { return nil }
        return streak
    }

    /// Sign-out: nobody is signed in and nothing waits. Missing files are fine.
    func clear() {
        removeStreak()
        try? FileManager.default.removeItem(at: accountFile)
    }

    private func readAccount() -> String? {
        guard let data = try? Data(contentsOf: accountFile),
              let account = String(data: data, encoding: .utf8),
              !account.isEmpty else { return nil }
        return account
    }

    private func removeStreak() {
        try? FileManager.default.removeItem(at: streakFile)
    }
}
