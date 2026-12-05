import XCTest

// Drives the installed shell for scripts/sim-driver/sim. A runner started for
// one step takes ACTION from the environment (xcodebuild strips the
// TEST_RUNNER_ prefix); the runner kept running between steps (Serve.swift)
// passes each request's ACTION to run(_:). ACTION picks the step:
//   tap X Y                 tap at page point X,Y, offset from the web view's
//                           origin (never the app frame, which XCUITest
//                           reports as portrait on the unfolded display)
//   scroll up|down          swipe the web view to show what is above or below
//   swipe back              pan from the web view's left edge to past its
//                           middle, the iOS back gesture, repeated until the
//                           page changes; fails after 8 tries with no change
//   swipe back hold         one pan from the left edge to the web view's
//                           middle, held there 3 s; prints "holding" before
//                           the press, so `sim swipe back --hold` can take a
//                           screenshot mid-slide, and whether the page went
//                           back after the release
//   dump                    print the web view's elements as one JSON line,
//                           frames in the same page points `tap` takes
//   press LABEL             tap the web view's button whose label is exactly
//                           LABEL (the words after `press`, joined by single
//                           spaces), waiting up to 15 s for one that can be
//                           tapped; fails naming the label when none shows
//   hold TEXT               press and hold, 1.5 s, the web view's text or
//                           button whose label is exactly TEXT (the words
//                           after `hold`, joined by single spaces), waiting up
//                           to 15 s for one that can be pressed; 1 s after the
//                           release prints `held "TEXT"`, then `system menu:
//                           none` or `system menu: ` and the labels of the
//                           menu items shown outside the web view (the
//                           system's edit menu; the page's own menu items are
//                           left out). Selection handles are not elements, so
//                           only a screenshot shows them. Fails naming the
//                           text when none shows
//   signin EMAIL PASSWORD [decline-push]
//                           fill the login form and submit it; with
//                           decline-push, answer the notification permission
//                           alert Don't Allow (XCUITest's own handling taps
//                           Allow on the first interaction after sign-in)
//   signout                 tap Settings, then Log out, and wait for the
//                           login form
// Every step brings the shell to the front first. Backgrounding is not a
// step: XCUIDevice's Home press leaves the shell in front on the Duo
// simulator, so `sim background` presses Home through axe (AXe).
// Lines meant for the caller start with "DRIVE ".
final class Drive: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "dev.sallvain.mylove")

    // Flushed: `sim swipe back --hold` reads "holding" from the log while the
    // step still runs, and a redirected stdout is block-buffered.
    func say(_ s: String) {
        StepOut.line("DRIVE " + s)
    }

    func webView() -> XCUIElement {
        let web = app.webViews.firstMatch
        if !web.waitForExistence(timeout: 15) { XCTFail("no web view on screen") }
        return web
    }

    func testDrive() throws {
        try run(ProcessInfo.processInfo.environment["ACTION"] ?? "")
    }

    func run(_ action: String) throws {
        let words = action.split(separator: " ").map(String.init)
        guard let verb = words.first else { return XCTFail("ACTION is empty") }
        app.activate()
        if !app.wait(for: .runningForeground, timeout: 15) { return XCTFail("shell not in front") }
        switch (verb, words.count) {
        case ("tap", 3):
            guard let x = Double(words[1]), let y = Double(words[2]) else { return XCTFail("tap X Y takes numbers") }
            let web = webView()
            let before = pageState(web)
            web.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)).tap()
            settle(web, from: before)
            say("tapped \(words[1]),\(words[2]) webView=\(rect(web.frame))")
        case ("scroll", 2):
            let web = webView()
            let before = pageState(web)
            switch words[1] {
            case "down": web.swipeUp()
            case "up": web.swipeDown()
            default: return XCTFail("scroll takes up or down")
            }
            settle(web, from: before)
            say("scrolled \(words[1])")
        case ("swipe", 2) where words[1] == "back":
            // An edge pan from the web view's left edge to past its middle, at
            // mid-height, in web-view points as `tap` uses. Only a fast pan
            // registered in spike 5.2 (2 pt in, 0.01 s press, 1500 pt/s), and
            // even then about one in four, so it repeats until the page
            // changes, up to 8 tries, and fails when it never does: no pan
            // registered, or the page is the first entry, with nothing to go
            // back to. Two entries that read the same cannot be told apart, so
            // a pan onto one is missed and the next pan goes a level further.
            let web = webView()
            let origin = web.coordinate(withNormalizedOffset: .zero)
            let midY = web.frame.height / 2
            let from = origin.withOffset(CGVector(dx: 2, dy: midY))
            let to = origin.withOffset(CGVector(dx: web.frame.width * 0.6, dy: midY))
            let before = pageSignature(web)
            for attempt in 1...8 {
                from.press(forDuration: 0.01, thenDragTo: to, withVelocity: XCUIGestureVelocity(1500), thenHoldForDuration: 0)
                sleep(1)
                if pageSignature(web) != before {
                    return say("swiped back on try \(attempt) webView=\(rect(web.frame))")
                }
            }
            XCTFail("page unchanged after 8 pans: no pan registered, or nothing to go back to")
        case ("swipe", 3) where words[1] == "back" && words[2] == "hold":
            // The same fast edge pan as `swipe back`, stopped at the middle
            // and held while the shell takes its screenshot. One try only:
            // the shell repeats it, since only a screenshot shows whether a
            // held pan registered. iOS may finish or cancel a pan let go at
            // the middle, so the page is read again after the release.
            let web = webView()
            let origin = web.coordinate(withNormalizedOffset: .zero)
            let midY = web.frame.height / 2
            let from = origin.withOffset(CGVector(dx: 2, dy: midY))
            let to = origin.withOffset(CGVector(dx: web.frame.width * 0.5, dy: midY))
            let before = pageSignature(web)
            say("holding")
            from.press(forDuration: 0.01, thenDragTo: to, withVelocity: XCUIGestureVelocity(1500), thenHoldForDuration: 3)
            sleep(1)
            say(pageSignature(web) != before ? "released: the page went back" : "released: the page stayed")
        case ("dump", 1):
            say(try dump(webView()))
        case ("press", 2...):
            press(words.dropFirst().joined(separator: " "))
        case ("hold", 2...):
            hold(words.dropFirst().joined(separator: " "))
        case ("signin", 3):
            try signIn(email: words[1], password: words[2], declinePush: false)
        case ("signin", 4) where words[3] == "decline-push":
            try signIn(email: words[1], password: words[2], declinePush: true)
        case ("signout", 1):
            signOut()
        default:
            XCTFail("unknown ACTION: \(words.joined(separator: " "))")
        }
    }

    // A button is found by its label alone, so a check can press one without
    // a `dump` first to learn where it is. Exactly that label: "Delete" must
    // not press "Delete photo". A button can be in the page before it can be
    // tapped (covered by a dialog still closing, or below the fold), so the
    // wait is for one XCUITest calls hittable.
    func press(_ label: String) {
        let buttons = app.webViews.buttons.matching(NSPredicate(format: "label == %@", label))
        let end = Date().addingTimeInterval(15)
        repeat {
            if let button = buttons.allElementsBoundByIndex.first(where: { $0.exists && $0.isHittable }) {
                button.tap()
                return say("pressed \(label)")
            }
            usleep(250_000)
        } while Date() < end
        XCTFail("no button labelled \"\(label)\" to press: none showed that could be tapped in 15 s")
    }

    // An element is found by its label alone, as `press` finds a button: a
    // note's words are a text, a picture a button. Exactly that label, and one
    // XCUITest calls hittable. The hold, 1.5 s, outlasts both the page's own
    // press and hold (0.5 s) and iOS's long press, which is what would start
    // the system's text selection. The system's menu shows outside the web
    // view, so it is read from the whole app, less the page's own menu items
    // (the web view's), which are not the system's.
    func hold(_ text: String) {
        let web = app.webViews.firstMatch
        let match = NSPredicate(format: "label == %@", text)
        let end = Date().addingTimeInterval(15)
        repeat {
            let candidates = web.staticTexts.matching(match).allElementsBoundByIndex
                + web.buttons.matching(match).allElementsBoundByIndex
            if let element = candidates.first(where: { $0.exists && $0.isHittable }) {
                element.press(forDuration: 1.5)
                sleep(1)
                say("held \"\(text)\"")
                let pageItems = Set(web.descendants(matching: .menuItem).allElementsBoundByIndex.map(\.label))
                let systemItems = app.menuItems.allElementsBoundByIndex.map(\.label)
                    .filter { !pageItems.contains($0) }
                return say("system menu: " + (systemItems.isEmpty ? "none" : systemItems.joined(separator: ", ")))
            }
            usleep(250_000)
        } while Date() < end
        XCTFail("no text or button labelled \"\(text)\" to hold: none showed that could be pressed in 15 s")
    }

    // SpringBoard's alert writes Don't with either apostrophe.
    func declineNotificationAlert() {
        let names = ["Don't Allow", "Don\u{2019}t Allow"]
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let button = springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier IN %@ OR label IN %@", names, names)).firstMatch
        if button.waitForExistence(timeout: 20) {
            button.tap()
            say("tapped Don't Allow")
        } else {
            say("no permission alert to decline (an app that has already answered is not asked again: sim permission reset)")
        }
    }

    func signIn(email: String, password: String, declinePush: Bool) throws {
        let field = app.webViews.textFields.firstMatch
        guard field.waitForExistence(timeout: 20) else {
            return XCTFail("login form not shown: already signed in, or the page did not load")
        }
        let secret = app.webViews.secureTextFields.firstMatch
        // A failed attempt leaves its text in the fields, and typing inserts
        // wherever the cursor lands (long text overflows, so no tap reaches
        // its end); a relaunch shows the form empty. It also swaps in a live
        // update the shell has queued, as backgrounding would.
        if holdsText(field) || holdsText(secret) {
            app.terminate()
            app.activate()
            guard field.waitForExistence(timeout: 20) else {
                return XCTFail("login form not shown after relaunching the shell")
            }
            say("relaunched the shell to empty the login form (a queued live update swaps in now)")
        }
        field.tap()
        field.typeText(email)
        secret.tap()
        // Return submits the form, so the keyboard cannot hide the button.
        secret.typeText(password + "\n")
        // Before any other query of the app: the first interaction after the
        // alert shows would make XCUITest answer it Allow.
        if declinePush { declineNotificationAlert() }
        // Made directly, not with expectation(for:): under Serve this test case
        // is not the one running, and only the running one may own expectations.
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: secret)
        if XCTWaiter.wait(for: [gone], timeout: 20) != .completed {
            let texts = app.webViews.staticTexts.allElementsBoundByIndex.prefix(40).map(\.label)
            return XCTFail("still on the login form: " + texts.joined(separator: " | "))
        }
        say("signed in as \(email)")
        let home = app.webViews.buttons["Home"]
        pastWelcome(to: home)
        if !home.waitForExistence(timeout: 10) { XCTFail("signed in, but the Home button never showed") }
    }

    // The welcome splash covers the app after some sign-ins and after every
    // restart, hiding the dock; its Continue reaches Home. Waits up to 20 s
    // for `target`, tapping Continue whenever the splash shows.
    func pastWelcome(to target: XCUIElement) {
        let welcome = app.webViews.staticTexts["Welcome to Your App"]
        for _ in 0..<20 where !target.exists {
            if welcome.exists {
                app.webViews.buttons["Continue"].tap()
                say("dismissed the welcome splash")
            }
            sleep(1)
        }
    }

    // Settings is the header's gear in the bottom dock and the capsule's sixth
    // button in the column form; both are labelled "Settings".
    func signOut() {
        let settings = app.webViews.buttons["Settings"].firstMatch
        pastWelcome(to: settings)
        guard settings.waitForExistence(timeout: 15) else {
            return XCTFail("no Settings button: signed out already, or the page did not load")
        }
        settings.tap()
        let signOut = app.webViews.buttons["Log out"].firstMatch
        // The button sits below the fold on Settings' top page; swipe until it shows.
        for _ in 0..<8 where !signOut.isHittable {
            if !signOut.exists { _ = signOut.waitForExistence(timeout: 2) }
            if signOut.isHittable { break }
            app.webViews.firstMatch.swipeUp()
        }
        guard signOut.isHittable else { return XCTFail("no Log out button in Settings") }
        signOut.tap()
        if !app.webViews.textFields.firstMatch.waitForExistence(timeout: 20) {
            return XCTFail("tapped Log out, but the login form never showed")
        }
        say("signed out")
    }

    // What tells one page from another for `swipe back`: its first three
    // texts, which hold the page's title. Texts with digits are left out,
    // since they change by themselves (Home's ticking countdown), and so are
    // buttons, whose labels change without navigation (a badge, a row's value
    // filling in).
    func pageSignature(_ web: XCUIElement) -> [String] {
        let texts = web.staticTexts.allElementsBoundByIndex.map(\.label)
            .filter { $0.rangeOfCharacter(from: .decimalDigits) == nil }
        return Array(texts.prefix(3))
    }

    // What the web view shows, as a picture: comparing two tells whether the
    // page moved between them. A picture, not the element tree, because a
    // snapshot of the tree takes about a second and a picture a fraction of it.
    func pageState(_ web: XCUIElement) -> Data {
        web.screenshot().pngRepresentation
    }

    // After a tap or a scroll, waits for the page to settle rather than a fixed
    // second: it returns once the web view's picture differs from BEFORE and
    // the last two pictures, taken one after the other, match; or after 1 s
    // when it still matches BEFORE (a tap that changes nothing, or one whose
    // change has not begun, waits the second it always did). A page that
    // never stops moving ends the wait at 3 s.
    func settle(_ web: XCUIElement, from before: Data) {
        let start = Date()
        var last = pageState(web)
        while Date().timeIntervalSince(start) < 3 {
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
            let now = pageState(web)
            if now != before ? now == last : Date().timeIntervalSince(start) >= 1 { return }
            last = now
        }
    }

    // An empty web field may report its placeholder as its value.
    func holdsText(_ field: XCUIElement) -> Bool {
        let value = field.value as? String ?? ""
        return !value.isEmpty && value != field.placeholderValue
    }

    // The web view's descendants from one snapshot; frames are relative to the
    // web view's origin, so a frame's centre can be passed back to `tap`.
    func dump(_ web: XCUIElement) throws -> String {
        let root = try web.snapshot()
        let origin = root.frame.origin
        var out: [[String: Any]] = []
        func walk(_ node: XCUIElementSnapshot) {
            for child in node.children {
                let value = child.value.map { "\($0)" } ?? ""
                if child.elementType != .other || !child.label.isEmpty || !value.isEmpty {
                    var item: [String: Any] = [
                        "type": typeName(child.elementType),
                        "label": child.label,
                        "frame": box(child.frame, minus: origin),
                    ]
                    if !value.isEmpty && value != child.label { item["value"] = value }
                    out.append(item)
                }
                walk(child)
            }
        }
        walk(root)
        let doc: [String: Any] = ["webView": box(root.frame, minus: .zero), "elements": out]
        let data = try JSONSerialization.data(withJSONObject: doc, options: [.sortedKeys])
        return String(decoding: data, as: UTF8.self)
    }

    func box(_ r: CGRect, minus o: CGPoint) -> [String: Double] {
        let n = { (v: CGFloat) in (Double(v) * 10).rounded() / 10 }
        return ["x": n(r.minX - o.x), "y": n(r.minY - o.y), "w": n(r.width), "h": n(r.height)]
    }

    func rect(_ r: CGRect) -> String {
        "\(Int(r.minX)),\(Int(r.minY)) \(Int(r.width))x\(Int(r.height))"
    }

    func typeName(_ t: XCUIElement.ElementType) -> String {
        switch t {
        case .staticText: return "text"
        case .button: return "button"
        case .link: return "link"
        case .textField: return "textField"
        case .secureTextField: return "secureTextField"
        case .textView: return "textView"
        case .image: return "image"
        case .switch: return "switch"
        case .slider: return "slider"
        case .tab: return "tab"
        case .tabBar: return "tabBar"
        case .navigationBar: return "navigationBar"
        case .cell: return "cell"
        case .table: return "table"
        case .scrollView: return "scrollView"
        case .webView: return "webView"
        case .alert: return "alert"
        case .dialog: return "dialog"
        case .menu: return "menu"
        case .menuItem: return "menuItem"
        case .radioButton: return "radioButton"
        case .checkBox: return "checkBox"
        case .other: return "other"
        default: return "type\(t.rawValue)"
        }
    }
}
