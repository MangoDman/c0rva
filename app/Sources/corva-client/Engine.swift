import AppKit
import AVFoundation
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

    // MARK: Voice (push to talk), the same pipeline as the Corva Mac app: the microphone streams 24 kHz PCM to the brain,
    // which transcribes it and starts the task. Releasing sends the end marker. Replies can be spoken with the system voice.
    static let mic = MicStreamer()
    static var listening = false
    static var seq: UInt32 = 0
    static var lastLevel = Date.distantPast

    static func voice(_ state: String, level: Double? = nil, note: String? = nil) {
        var d: [String: Any] = ["state": state]
        if let level { d["level"] = (level * 100).rounded() / 100 }
        if let note { d["note"] = note }
        if let data = try? JSONSerialization.data(withJSONObject: ["type": "engine.voice", "data": d]), let line = String(data: data, encoding: .utf8) { emit(line) }
    }

    static func voiceStart(_ s: ClientSession) {
        guard !listening else { return }
        s.stopSpeaking()  // talking silences Corva at once
        switch MicStreamer.permission {
        case .denied, .restricted: voice("denied", note: "Microphone access is off for Corva. Turn it on in System Settings > Privacy & Security > Microphone."); return
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .audio) { ok in DispatchQueue.main.async { if ok { voiceStart(s) } else { voice("denied", note: "Microphone access was not allowed.") } } }
            return
        default: break
        }
        s.resumeInput()
        seq = 0
        mic.onChunk = { c in seq &+= 1; s.sendAudio(c, seq: seq) }
        mic.onLevel = { lv in
            let now = Date()
            guard now.timeIntervalSince(lastLevel) > 0.066 else { return }
            lastLevel = now
            DispatchQueue.main.async { if listening { voice("listening", level: lv) } }
        }
        do { try mic.start(); listening = true; voice("listening") } catch { voice("error", note: "The microphone could not start: \(error.localizedDescription)") }
    }

    static func voiceStop(_ s: ClientSession) {
        guard listening else { return }
        mic.stop(); listening = false
        s.endAudio()
        voice("thinking")
    }


    // MARK: Dictation: speech into the message box. The microphone records, Apple's on-device recognizer (the same path
    // push to talk falls back to) turns it into text, and the text goes to the interface. Nothing is sent to the brain or
    // to a server, and nothing is started: the person reads, edits and sends it.
    static var dictating = false
    static var dictated = Data()
    static let recognizer = AppleOnDeviceSpeech()

    static func dictation(_ state: String, text: String? = nil, level: Double? = nil, note: String? = nil) {
        var d: [String: Any] = ["state": state]
        if let text { d["text"] = text }
        if let level { d["level"] = (level * 100).rounded() / 100 }
        if let note { d["note"] = note }
        if let data = try? JSONSerialization.data(withJSONObject: ["type": "engine.dictation", "data": d]), let line = String(data: data, encoding: .utf8) { emit(line) }
    }

    static func dictateStart(_ s: ClientSession) {
        guard !dictating, !listening else { return }
        s.stopSpeaking()
        switch MicStreamer.permission {
        case .denied, .restricted: dictation("denied", note: "Microphone access is off for Corva. Turn it on in System Settings > Privacy & Security > Microphone."); return
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .audio) { ok in DispatchQueue.main.async { if ok { dictateStart(s) } else { dictation("denied", note: "Microphone access was not allowed.") } } }
            return
        default: break
        }
        let locale = SpeechFallback.locale(voiceLanguage: "")
        guard recognizer.supportsOnDevice(locale) else { dictation("error", note: "This Mac cannot turn speech into text on the device for this language. Voice settings can pick a speech model."); return }
        dictated = Data()
        mic.onChunk = { c in if dictated.count < SpeechFallback.maxBytes { dictated.append(c) } }
        mic.onLevel = { lv in
            let now = Date()
            guard now.timeIntervalSince(lastLevel) > 0.066 else { return }
            lastLevel = now
            DispatchQueue.main.async { if dictating { dictation("listening", level: lv) } }
        }
        do { try mic.start(); dictating = true; dictation("listening") } catch { dictation("error", note: "The microphone could not start: \(error.localizedDescription)") }
    }

    static func dictateStop() {
        guard dictating else { return }
        mic.stop(); dictating = false
        let pcm = dictated; dictated = Data()
        guard pcm.count > 24_000 / 2 else { dictation("done", text: ""); return }  // under a quarter second: nothing was said
        dictation("transcribing")
        let locale = SpeechFallback.locale(voiceLanguage: "")
        Task {
            guard await recognizer.authorize() else { DispatchQueue.main.async { dictation("denied", note: "Speech Recognition is off for Corva. Turn it on in System Settings > Privacy & Security > Speech Recognition.") }; return }
            do {
                let text = try await recognizer.transcribe(pcm, locale: locale)
                DispatchQueue.main.async { dictation("done", text: text) }
            } catch OnDeviceSpeechError.nothingHeard {
                DispatchQueue.main.async { dictation("done", text: "") }
            } catch {
                DispatchQueue.main.async { dictation("error", note: "Corva could not make out the words. Try again a little closer to the microphone.") }
            }
        }
    }

    // MARK: Voice mode: a live conversation. The microphone streams continuously to the brain's live model, which answers
    // with transcripts (and, if asked, its own voice). The brain does the work; this only keeps the microphone open.
    static var liveOn = false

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
        case "live.start":
            s.speakLive = d["speak"]?.bool ?? false
            if dictating { dictating = false; mic.stop() }
            s.startLive(provider: d["provider"]?.string)
            liveOn = true
            voiceStart(s)
        case "live.stop":
            s.stopLive()
            if liveOn { liveOn = false; if listening { mic.stop(); listening = false }; voice("idle") }
        case "dictate.start": if !liveOn { dictateStart(s) }
        case "dictate.stop": dictateStop()
        case "engine.stop":
            if listening { mic.stop(); listening = false; voice("idle") }
            if dictating { mic.stop(); dictating = false; dictation("done", text: "") }
            liveOn = false
            s.userStop()
        case "voice.start": voiceStart(s)
        case "voice.stop": voiceStop(s)
        case "speech.set":
            // {"on": true, "engine": "system" | "openai"}: speak Corva's replies aloud.
            if d["on"]?.bool == true {
                let eng: SpeechSettings.Engine = d["engine"]?.string == "openai" ? .openai : .system
                s.setSpeech(SpeechSettings(enabled: true, engine: eng), key: { ProcessInfo.processInfo.environment["OPENAI_API_KEY"] })
            } else { s.setSpeech(nil, key: { nil }) }
        case "speech.stop": s.stopSpeaking()
        default: s.forward(m.type, d)
        }
    }
}
