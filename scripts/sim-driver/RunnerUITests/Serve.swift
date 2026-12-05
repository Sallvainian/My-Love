import XCTest

// Where a step's lines go: stdout always (the log of a runner started for one
// step), and while Serve runs a step, that step's log file too, which sim
// reads as the step runs (banner waits for "watching" in it).
enum StepOut {
    static var log: FileHandle?
    // Names the center patches to skip idle waits ("Class,method,method"),
    // given with each request to Serve; a one-step runner reads IDLE_NAMES.
    static var idleNames: String?

    static func line(_ s: String) {
        print(s)
        fflush(stdout)
        log?.write(Data((s + "\n").utf8))
    }
}

// A runner kept running between sim commands, so a check pays xcodebuild's
// start (about 4 s) once instead of once for every step. sim starts it with
// CHANNEL, a folder on the Mac that only this runner reads: it writes
// "ready" (its pid) there, touches "heartbeat" every second, and then runs
// each request sim leaves as "request", one at a time:
//   line 1  request id
//   line 2  Drive or Notify
//   line 3  the step's log file, which its lines are appended to
//   line 4  IDLE_NAMES for center (may be empty)
//   line 5  the step's ACTION, as the one-step runner takes it from the
//           environment
// It renames the request to "ack-ID" when it takes it, appends each failure
// to the log in xcodebuild's own form ("FILE:LINE: error: -[...] : failed -
// ..."), which sim's finish_step reads as before, and writes "done-ID" with
// 0 or 1. It ends after IDLE seconds (default 300) with no request, or as
// soon as its folder is gone (sim removes it when it stops this runner).
// A failure inside a step is collected, never raised, so the next step
// starts clean.
final class Serve: XCTestCase {
    private var issues: [XCTIssue] = []
    private var collecting = false

    override func record(_ issue: XCTIssue) {
        if collecting {
            issues.append(issue)
            return
        }
        super.record(issue)
    }

    func testServe() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        guard let dir = env["CHANNEL"], !dir.isEmpty else { return XCTFail("CHANNEL is empty") }
        let idle = TimeInterval(env["IDLE"] ?? "") ?? 300
        let fm = FileManager.default
        let base = URL(fileURLWithPath: dir)
        let beat = base.appendingPathComponent("heartbeat")
        let pulse = Thread {
            while fm.fileExists(atPath: dir) {
                try? Data("\(Date().timeIntervalSince1970)\n".utf8).write(to: beat)
                Thread.sleep(forTimeInterval: 1)
            }
        }
        pulse.start()
        try Data("\(getpid())\n".utf8).write(to: base.appendingPathComponent("ready"), options: .atomic)
        let request = base.appendingPathComponent("request")
        var last = Date()
        while fm.fileExists(atPath: dir) {
            guard let data = try? Data(contentsOf: request) else {
                if Date().timeIntervalSince(last) > idle { return }
                RunLoop.current.run(until: Date().addingTimeInterval(0.05))
                continue
            }
            var text = String(decoding: data, as: UTF8.self)
            if text.hasSuffix("\n") { text.removeLast() }
            let lines = text
                .split(separator: "\n", maxSplits: 4, omittingEmptySubsequences: false).map(String.init)
            guard lines.count == 5, !lines[0].isEmpty else {
                try? fm.removeItem(at: request)
                continue
            }
            let id = lines[0]
            // Taken: sim waits for this rename to know the runner is alive.
            guard (try? fm.moveItem(at: request, to: base.appendingPathComponent("ack-" + id))) != nil else { continue }
            let failed = run(kind: lines[1], log: lines[2], idleNames: lines[3], action: lines[4])
            try? Data((failed ? "1" : "0").utf8).write(to: base.appendingPathComponent("done-" + id), options: .atomic)
            last = Date()
        }
    }

    // Runs one step and reports whether it failed.
    func run(kind: String, log: String, idleNames: String, action: String) -> Bool {
        if !FileManager.default.fileExists(atPath: log) { FileManager.default.createFile(atPath: log, contents: nil) }
        let handle = FileHandle(forWritingAtPath: log)
        handle?.seekToEndOfFile()
        StepOut.log = handle
        StepOut.idleNames = idleNames.isEmpty ? nil : idleNames
        issues = []
        collecting = true
        let method = ["Drive": "testDrive", "Notify": "testStep"][kind] ?? "testServe"
        do {
            switch kind {
            case "Drive": try Drive(selector: #selector(Drive.testDrive)).run(action)
            case "Notify": try Notify(selector: #selector(Notify.testStep)).run(action)
            default: XCTFail("unknown step class: \(kind)")
            }
        } catch {
            XCTFail("caught error: \"\(error)\"")
        }
        collecting = false
        for issue in issues {
            let at = issue.sourceCodeContext.location
            let place = at.map { "\($0.fileURL.path):\($0.lineNumber): " } ?? ""
            StepOut.line("\(place)error: -[RunnerUITests.\(kind) \(method)] : \(issue.compactDescription)")
        }
        StepOut.log = nil
        StepOut.idleNames = nil
        try? handle?.close()
        return !issues.isEmpty
    }
}
