import Foundation
import UserNotifications

// Checks the shell's foreground push choice (ios/App/App/PushPresentationRule.swift)
// for every kind on every screen. Run through test.zsh; exits non-zero on a failure.

typealias Options = UNNotificationPresentationOptions

let everything: Options = [.banner, .list, .sound, .badge]
let noBanner: Options = [.sound, .badge]
let badgeOnly: Options = [.badge]

var failures = 0
var checks = 0

func describe(_ options: Options) -> String {
    var parts: [String] = []
    if options.contains(.banner) { parts.append("banner") }
    if options.contains(.list) { parts.append("list") }
    if options.contains(.sound) { parts.append("sound") }
    if options.contains(.badge) { parts.append("badge") }
    return parts.isEmpty ? "none" : parts.joined(separator: "+")
}

func check(_ name: String, _ userInfo: [AnyHashable: Any], loveNotesOnScreen: Bool, expect: Options) {
    checks += 1
    let got = PushPresentationRule.options(userInfo: userInfo, loveNotesOnScreen: loveNotesOnScreen)
    if got != expect {
        failures += 1
        print("FAIL \(name) (Love Notes \(loveNotesOnScreen ? "on" : "off")): expected \(describe(expect)), got \(describe(got))")
    }
}

func push(kind: String?, thread: String? = nil) -> [AnyHashable: Any] {
    var aps: [String: Any] = ["alert": ["title": "Jessie", "body": "Hi"], "sound": "default", "badge": 1]
    if let thread = thread { aps["thread-id"] = thread }
    var info: [AnyHashable: Any] = ["aps": aps]
    if let kind = kind { info["kind"] = kind }
    return info
}

// Love note: banner everywhere but on Love Notes, where it keeps sound and badge.
check("love_note", push(kind: "love_note", thread: "love-notes"), loveNotesOnScreen: false, expect: everything)
check("love_note", push(kind: "love_note", thread: "love-notes"), loveNotesOnScreen: true, expect: noBanner)

// Legacy love note: no kind, the love-notes thread.
check("legacy love note", push(kind: nil, thread: "love-notes"), loveNotesOnScreen: false, expect: everything)
check("legacy love note", push(kind: nil, thread: "love-notes"), loveNotesOnScreen: true, expect: noBanner)

// Every other kind shows a banner whatever the screen.
let others = [
    "photo", "partner_request", "partner_accept", "event", "anniversary",
    "daily_nudge", "daily_reminder", "daily_both_answered",
]
for kind in others {
    for onScreen in [false, true] {
        check(kind, push(kind: kind, thread: "partner-activity"), loveNotesOnScreen: onScreen, expect: everything)
    }
}

// A kind other than a love note on the love-notes thread is not a love note.
check("photo on the love-notes thread", push(kind: "photo", thread: "love-notes"), loveNotesOnScreen: true, expect: everything)

// Mood, poke and kiss keep the badge only, on every screen.
for kind in ["mood", "interaction"] {
    for onScreen in [false, true] {
        check(kind, push(kind: kind, thread: "partner-activity"), loveNotesOnScreen: onScreen, expect: badgeOnly)
    }
}

// Unknown and junk userInfo never crash and get the full set.
let junk: [(String, [AnyHashable: Any])] = [
    ("empty userInfo", [:]),
    ("no kind, no aps", ["something": "else"]),
    ("no kind, partner thread", push(kind: nil, thread: "partner-activity")),
    ("no kind, no thread", push(kind: nil)),
    ("unknown kind", push(kind: "from_the_future", thread: "partner-activity")),
    ("kind is a number", ["kind": 7, "aps": ["thread-id": "love-notes"]]),
    ("aps is a string", ["aps": "nope"]),
    ("thread-id is a number", ["aps": ["thread-id": 3]]),
]
for (name, info) in junk {
    for onScreen in [false, true] {
        // A numeric `kind` counts as no kind, so its love-notes thread makes it a love note.
        let expect: Options = (name == "kind is a number" && onScreen) ? noBanner : everything
        check(name, info, loveNotesOnScreen: onScreen, expect: expect)
    }
}

if failures > 0 {
    print("\(failures) of \(checks) checks failed")
    exit(1)
}
print("all \(checks) checks passed")
