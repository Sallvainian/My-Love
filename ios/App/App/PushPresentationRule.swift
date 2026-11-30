import Foundation
import UserNotifications

/// What iOS shows for a push that arrives while the app is in front.
///
/// Pure: no Capacitor, no UIKit, so `scripts/push-presentation/test.zsh`
/// compiles it on the Mac and checks every kind against every screen.
///
/// - Mood and interaction (poke, kiss) keep the badge only; `.sound` stays out
///   so they stay as they were even if a payload ever gained a sound.
/// - A love note on Love Notes gets sound and badge but no banner: the note
///   appears in the thread in front of the person.
/// - Every other push, a love note on any other screen included, gets banner,
///   list, sound and badge. iOS plays a sound for `.sound` only when the
///   payload names one (`aps.sound`, set by supabase/functions/send-push).
///
/// A love note is `kind == "love_note"`, or no `kind` at all (a push sent
/// before the sender added it) and `aps.thread-id == "love-notes"`. Unlike
/// `viewForPush` (src/services/pushNotifications.ts), an unknown `kind` is not
/// a love note, whatever its thread.
enum PushPresentationRule {
    static func options(
        userInfo: [AnyHashable: Any],
        loveNotesOnScreen: Bool
    ) -> UNNotificationPresentationOptions {
        let kind = userInfo["kind"] as? String
        if kind == "mood" || kind == "interaction" {
            return [.badge]
        }
        if isLoveNote(kind: kind, userInfo: userInfo) && loveNotesOnScreen {
            return [.sound, .badge]
        }
        return [.banner, .list, .sound, .badge]
    }

    private static func isLoveNote(kind: String?, userInfo: [AnyHashable: Any]) -> Bool {
        if let kind = kind {
            return kind == "love_note"
        }
        guard let aps = userInfo["aps"] as? [AnyHashable: Any] else { return false }
        return aps["thread-id"] as? String == "love-notes"
    }
}
