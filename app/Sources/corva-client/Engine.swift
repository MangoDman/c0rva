import AppKit
import CorvaClient
import CorvaCore

/// `corva-client engine`: the full client stack (screen capture, input, accessibility, safety, the on-screen
/// pointer and drawings) driven by an interface over standard input and output, one JSON object per line.
///
///   out: every frame the brain sends, as is (`session.created`, `computer.commands`, `confirm.request`, ...),
///        plus `{"type":"engine.closed","data":{"why":"..."}}` when the link ends.
///   in:  `input.text.append`, `confirm.reply`, `task.activate|dismiss|finish`, `live.start|stop`,
///        `engine.stop` (stop everything now), and any other brain event, which is passed on.
/// Logs go to standard error. Confirmation questions are the interface's to ask (`deferConfirm`).
enum Engine {
    static var session: ClientSession?
    static var overlay: OverlayController?
    static let out = FileHandle.standardOutput

    static func emit(_ line: String) {
        out.write(Data((line + "\n").utf8))
    }

    struct Incoming: Decodable { var type: String; var data: JSONValue? }

    static func run(_ args: Args) {
        let app = NSApplication.shared
        app.setActivationPolicy(.accessory)
        var cfg = SessionConfig()
        if let b = args.options["brain"] {
            let s = b.contains("/v1/") ? b : b.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + "/v1/session"
            guard let u = URL(string: s) else { fail("bad --brain URL") }
            cfg.brainURL = u
        }
        cfg.mode = args.mode(default: .dryRun)
        if cfg.mode == .drive { fail("engine refuses drive mode; it needs the app's consent flow") }
        cfg.targetApp = args.app
        guard let capture = CaptureMode.resolve(args.options["capture"], targetApp: args.app) else { fail("unknown capture (screen|app)") }
        if capture == .app && args.app == nil { fail("--capture app needs --target-app NAME") }
        cfg.captureMode = capture
        cfg.capture.maxFPS = Double(args.options["fps"] ?? "4") ?? 4
        cfg.capture.cropToTarget = !args.flags.contains("full-display")
        cfg.captureEnabled = !args.flags.contains("no-capture")
        cfg.confirmations = true
        cfg.deferConfirm = true
        cfg.flyToTargets = !args.flags.contains("no-overlay")
        cfg.sendsMicrophone = false
        if let o = args.options["owner-token"] ?? ProcessInfo.processInfo.environment["CORVA_OWNER_TOKEN"] { cfg.ownerToken = o }
        if !args.flags.contains("no-overlay") {
            let o = OverlayController()
            o.show()
            overlay = o
        }
        let s = ClientSession(config: cfg, overlay: overlay)
        s.events.log = { FileHandle.standardError.write(Data(($0 + "\n").utf8)) }
        s.events.disconnected = { why in
            let line = (try? JSONSerialization.data(withJSONObject: ["type": "engine.closed", "data": ["why": why]])).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
            emit(line)
            exit(why.contains("1000") ? 0 : 3)
        }
        session = s
        s.start()
        // Hand every frame the brain sends to the interface, then to the client as usual.
        let handled = s.connection.onEvent
        s.connection.onEvent = { env in
            if let line = try? env.encoded() { emit(line) }
            handled?(env)
        }
        Thread.detachNewThread {
            while let line = readLine(strippingNewline: true) {
                guard let d = line.data(using: .utf8), let msg = try? JSONDecoder().decode(Incoming.self, from: d) else { continue }
                DispatchQueue.main.async { handle(msg, s) }
            }
            DispatchQueue.main.async { s.close(); exit(0) }  // the interface closed our input: it is gone
        }
        app.run()
    }

    static func handle(_ m: Incoming, _ s: ClientSession) {
        let d = m.data ?? [:]
        switch m.type {
        case "session.create": break  // the engine made the session already
        case "input.text.append": if let t = d["text"]?.string { s.sendText(t) }
        case "confirm.reply": if let id = d["confirm_id"]?.string { s.answerConfirm(id, approved: d["approved"]?.bool ?? false) }
        case "task.activate", "task.dismiss", "task.finish":
            if let id = d["task_id"]?.string ?? d["task_id"]?.int.map(String.init) { s.taskAction(m.type, id: id) }
        case "live.start": s.startLive(provider: d["provider"]?.string)
        case "live.stop": s.stopLive()
        case "engine.stop": s.userStop()
        default: s.forward(m.type, d)
        }
    }
}
