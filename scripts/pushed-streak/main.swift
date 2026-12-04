import Foundation

// Checks the shell's pushed-streak store (ios/App/Shared/PushedStreakStore.swift)
// against every Extension, take and clear row of story 16.5's matrix. Each case
// gets its own empty container folder under the path given as the first
// argument. The second argument is the sender's own both-answered push,
// supabase/functions/send-push/both-answered-push.fixture.json, which the
// sender's test holds equal to what the sender builds: the store must keep its
// streak, so a field the sender renames fails here until the store follows.
// Run through test.zsh; exits non-zero on a failure.

let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let senderPushFile = URL(fileURLWithPath: CommandLine.arguments[2])
let files = FileManager.default

var failures = 0
var checks = 0
var caseCount = 0

func check(_ name: String, _ passed: Bool, _ detail: @autoclosure () -> String = "") {
    checks += 1
    if !passed {
        failures += 1
        let more = detail()
        print("FAIL \(name)\(more.isEmpty ? "" : ": \(more)")")
    }
}

let casey = "11111111-1111-4111-8111-111111111111"
let jessie = "22222222-2222-4222-8222-222222222222"
let harper = "33333333-3333-4333-8333-333333333333"

/// One case's container: an empty folder, and the two files the store keeps in it.
struct Container {
    let url: URL
    let store: PushedStreakStore
    var folder: URL { url.appendingPathComponent("PushedStreak") }
    var accountFile: URL { folder.appendingPathComponent("account") }
    var streakFile: URL { folder.appendingPathComponent("streak.json") }

    init() {
        caseCount += 1
        url = root.appendingPathComponent("case-\(caseCount)", isDirectory: true)
        try! files.createDirectory(at: url, withIntermediateDirectories: true)
        store = PushedStreakStore(container: url)
    }

    var account: String? {
        (try? Data(contentsOf: accountFile)).flatMap { String(data: $0, encoding: .utf8) }
    }
    var hasStreak: Bool { files.fileExists(atPath: streakFile.path) }
    /// The saved streak as a dictionary, or nil when there is none or it is not JSON.
    var streak: NSDictionary? {
        guard let data = try? Data(contentsOf: streakFile) else { return nil }
        return (try? JSONSerialization.jsonObject(with: data)) as? NSDictionary
    }

    func writeStreakFile(_ data: Data) {
        try! files.createDirectory(at: folder, withIntermediateDirectories: true)
        try! data.write(to: streakFile)
    }
}

/// The `streak` object of a both-answered push for `userId`, as the sender builds it.
func streakObject(for userId: String, partner: String = jessie, held: Int = 4) -> [String: Any] {
    let week = (24...30).map { ["day": "2026-11-\($0)", "state": $0 == 30 ? "done" : "open"] }
    return [
        "user_id": userId,
        "partner_id": partner,
        "answer": [
            "status": "ok",
            "streak": [
                "held": held, "run": 1, "today_state": "orange", "milestones": 0,
                "same": 1, "done": held, "missed": 0, "week": week, "calendar_week": week,
            ] as [String: Any],
        ] as [String: Any],
    ]
}

/// A push as the extension receives it: `aps`, `kind` and, unless nil, `streak`.
func push(kind: String? = "daily_both_answered", streak: Any? = nil) -> [AnyHashable: Any] {
    var info: [AnyHashable: Any] = [
        "aps": [
            "alert": ["title": "You both answered today's question", "body": "Click to see what your partner answered!"],
            "thread-id": "partner-activity", "sound": "default", "badge": 0, "mutable-content": 1,
        ] as [String: Any],
    ]
    if let kind = kind { info["kind"] = kind }
    if let streak = streak { info["streak"] = streak }
    return info
}

func same(_ a: [String: Any]?, _ b: [String: Any]) -> Bool {
    guard let a = a else { return false }
    return NSDictionary(dictionary: a).isEqual(to: b)
}

// ---- Extension (save) ---------------------------------------------------------

do {
    // Right account: streak.json holds the push's streak object, all of it.
    let c = Container()
    _ = c.store.take(userId: casey)
    let sent = streakObject(for: casey)
    c.store.save(userInfo: push(streak: sent))
    check("save, right account: streak.json is the push's streak", c.streak?.isEqual(to: sent) == true, "\(String(describing: c.streak))")
    check("save, right account: account unchanged", c.account == casey)
}

do {
    // Signed out: no account file, so nothing is written, not even the folder's files.
    let c = Container()
    c.store.save(userInfo: push(streak: streakObject(for: casey)))
    check("save, signed out: no streak.json", !c.hasStreak)
    check("save, signed out: no account", c.account == nil)
}

do {
    // Signed out after a sign-in (clear ran): still nothing.
    let c = Container()
    _ = c.store.take(userId: casey)
    c.store.clear()
    c.store.save(userInfo: push(streak: streakObject(for: casey)))
    check("save, after clear: no streak.json", !c.hasStreak)
}

do {
    // Other account: nothing written, and a waiting streak for the account stays as it is.
    let c = Container()
    _ = c.store.take(userId: casey)
    c.store.save(userInfo: push(streak: streakObject(for: harper)))
    check("save, other account: no streak.json", !c.hasStreak)

    let waiting = streakObject(for: casey, held: 7)
    c.store.save(userInfo: push(streak: waiting))
    c.store.save(userInfo: push(streak: streakObject(for: harper, held: 99)))
    check("save, other account: the waiting streak is untouched", c.streak?.isEqual(to: waiting) == true)
    check("save, other account: account unchanged", c.account == casey)
}

do {
    // No streak, another kind, or a malformed streak: nothing written, a waiting one untouched.
    let c = Container()
    _ = c.store.take(userId: casey)
    let malformed: [(String, [AnyHashable: Any])] = [
        ("no streak", push()),
        ("another kind", push(kind: "love_note", streak: streakObject(for: casey))),
        ("no kind", push(kind: nil, streak: streakObject(for: casey))),
        ("streak is a string", push(streak: "orange")),
        ("streak is an array", push(streak: [streakObject(for: casey)])),
        ("streak is a number", push(streak: 4)),
        ("streak has no user_id", push(streak: ["partner_id": jessie, "answer": ["status": "ok"]])),
        ("streak.user_id is a number", push(streak: ["user_id": 7, "answer": ["status": "ok"]])),
        ("streak.user_id is empty", push(streak: ["user_id": "", "answer": ["status": "ok"]])),
    ]
    for (name, info) in malformed {
        c.store.save(userInfo: info)
        check("save, \(name): no streak.json", !c.hasStreak)
    }
    let waiting = streakObject(for: casey)
    c.store.save(userInfo: push(streak: waiting))
    for (name, info) in malformed {
        c.store.save(userInfo: info)
        check("save, \(name): the waiting streak is untouched", c.streak?.isEqual(to: waiting) == true)
    }
}

do {
    // A newer push for the account replaces the waiting streak.
    let c = Container()
    _ = c.store.take(userId: casey)
    c.store.save(userInfo: push(streak: streakObject(for: casey, held: 4)))
    let newer = streakObject(for: casey, held: 5)
    c.store.save(userInfo: push(streak: newer))
    check("save, twice: the newer streak is kept", c.streak?.isEqual(to: newer) == true)
}

// ---- The sender's own push ----------------------------------------------------

do {
    // The push exactly as send-push builds it, read from the file its test pins. The
    // account is the one that push is for in the sender's test rows.
    let recipient = "recipient"
    let senderPush = (try? Data(contentsOf: senderPushFile))
        .flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
    check("the sender's push: the file is a JSON object", senderPush != nil, senderPushFile.path)
    let sent = senderPush?["streak"] as? [String: Any]
    check("the sender's push: it carries a streak object", sent != nil)
    check("the sender's push: its streak holds an answer", sent?["answer"] is [String: Any])

    let c = Container()
    _ = c.store.take(userId: recipient)
    c.store.save(userInfo: senderPush ?? [:])
    check("save, the sender's push: streak.json is kept", c.hasStreak)
    check(
        "save, the sender's push: streak.json is the push's streak",
        sent != nil && c.streak?.isEqual(to: sent!) == true,
        "\(String(describing: c.streak))"
    )
    let taken = c.store.take(userId: recipient)
    check("take, the sender's push: the pushed object", sent != nil && same(taken, sent!), "\(String(describing: taken))")
    check("take, the sender's push: streak.json deleted", !c.hasStreak)
}

// ---- take ---------------------------------------------------------------------

do {
    // Same account: the object, once; streak.json is deleted.
    let c = Container()
    _ = c.store.take(userId: casey)
    let sent = streakObject(for: casey)
    c.store.save(userInfo: push(streak: sent))
    let taken = c.store.take(userId: casey)
    check("take, same account: the pushed object", same(taken, sent), "\(String(describing: taken))")
    check("take, same account: streak.json deleted", !c.hasStreak)
    check("take, same account: account kept", c.account == casey)
    check("take, same account: a second take has nothing", c.store.take(userId: casey) == nil)
}

do {
    // Nothing saved.
    let c = Container()
    _ = c.store.take(userId: casey)
    check("take, nothing saved: nil", c.store.take(userId: casey) == nil)
    check("take, nothing saved: account kept", c.account == casey)
    check("take, nothing saved: no streak.json", !c.hasStreak)
}

do {
    // New account: no account file yet. The id is recorded and nothing is returned.
    let c = Container()
    check("take, new account: nil", c.store.take(userId: casey) == nil)
    check("take, new account: account recorded", c.account == casey)
    check("take, new account: no streak.json", !c.hasStreak)
}

do {
    // New account with a streak file left behind (a push that raced a sign-out).
    let c = Container()
    c.writeStreakFile(try! JSONSerialization.data(withJSONObject: streakObject(for: casey)))
    check("take, no account + leftover streak: nil", c.store.take(userId: casey) == nil)
    check("take, no account + leftover streak: deleted", !c.hasStreak)
    check("take, no account + leftover streak: account recorded", c.account == casey)
}

do {
    // Changed account: Casey's waiting streak is deleted, Harper is recorded, nothing returned.
    let c = Container()
    _ = c.store.take(userId: casey)
    c.store.save(userInfo: push(streak: streakObject(for: casey)))
    check("take, changed account: nil", c.store.take(userId: harper) == nil)
    check("take, changed account: streak.json deleted", !c.hasStreak)
    check("take, changed account: account is the new one", c.account == harper)
    check("take, changed account: the old account gets nothing back", c.store.take(userId: casey) == nil)
    check("take, changed back: account follows", c.account == casey)
}

do {
    // A streak for someone else under the right account file: deleted, not returned.
    let c = Container()
    _ = c.store.take(userId: casey)
    c.writeStreakFile(try! JSONSerialization.data(withJSONObject: streakObject(for: harper)))
    check("take, streak for someone else: nil", c.store.take(userId: casey) == nil)
    check("take, streak for someone else: deleted", !c.hasStreak)
    check("take, streak for someone else: account kept", c.account == casey)
}

do {
    // An unreadable file: not JSON, a JSON array, and a folder where the file should be.
    for (name, bytes) in [("not JSON", Data("{ nope".utf8)), ("a JSON array", Data("[1,2]".utf8)), ("empty", Data())] {
        let c = Container()
        _ = c.store.take(userId: casey)
        c.writeStreakFile(bytes)
        check("take, \(name): nil", c.store.take(userId: casey) == nil)
        check("take, \(name): deleted", !c.hasStreak)
    }
    let c = Container()
    _ = c.store.take(userId: casey)
    try! files.createDirectory(at: c.streakFile, withIntermediateDirectories: true)
    check("take, a folder named streak.json: nil", c.store.take(userId: casey) == nil)
    check("take, a folder named streak.json: deleted", !c.hasStreak)
}

// ---- clear --------------------------------------------------------------------

do {
    let c = Container()
    _ = c.store.take(userId: casey)
    c.store.save(userInfo: push(streak: streakObject(for: casey)))
    check("clear: a streak was waiting", c.hasStreak)
    c.store.clear()
    check("clear: account gone", c.account == nil)
    check("clear: streak.json gone", !c.hasStreak)
    // Missing files are not an error, and an empty container stays usable.
    c.store.clear()
    let empty = Container()
    empty.store.clear()
    check("clear, nothing there: still no files", empty.account == nil && !empty.hasStreak)
    // The next account starts clean.
    check("clear, then another account: nil", c.store.take(userId: harper) == nil)
    check("clear, then another account: account recorded", c.account == harper)
}

if failures > 0 {
    print("\(failures) of \(checks) checks failed")
    exit(1)
}
print("\(checks) checks passed")
