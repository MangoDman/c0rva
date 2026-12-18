import Foundation
import CorvaClient
import CorvaCore

/// `corva-client brain-run --url URL --spec SPEC [--account NAME]... [--env K=V]...`
///
/// Starts the brain the way the Corva Mac app does (the same `BrainProcess`): the installed or bundled Python, the owner
/// token, keys from the Keychain handed to the child only, a log in ~/Library/Logs/Corva/brain.log, a free port when 8765
/// is taken. It prints one JSON line (`{"state":"started","port":8765}`, `already-running` or `failed` with a message) and
/// then stays alive: the brain stops when this command's standard input closes, so closing Corva never leaves one behind.
enum BrainRun {
    static func say(_ o: [String: Any]) {
        if let d = try? JSONSerialization.data(withJSONObject: o), let s = String(data: d, encoding: .utf8) { print(s); fflush(stdout) }
    }

    static func run(_ args: [String]) {
        var url = "ws://127.0.0.1:8765/v1/session", spec = "", language = "", accounts: [String] = [], env: [String: String] = [:]
        var i = 0
        while i < args.count {
            let a = args[i]; let v = i + 1 < args.count ? args[i + 1] : ""
            switch a {
            case "--url": url = v; i += 2
            case "--spec": spec = v; i += 2
            case "--language": language = v; i += 2
            case "--account": accounts.append(v); i += 2
            case "--env":
                if let eq = v.firstIndex(of: "=") { env[String(v[..<eq])] = String(v[v.index(after: eq)...]) }
                i += 2
            default: i += 1
            }
        }
        guard !spec.isEmpty else { say(["state": "failed", "message": "No model was chosen."]); exit(2) }
        let bp = BrainProcess()
        for (k, v) in env { bp.baseEnvironment[k] = v }
        // The OpenAI key also serves push-to-talk speech-to-text and the safety checker, as in the Mac app.
        var names = accounts
        for n in ["OPENAI_API_KEY", "GEMINI_API_KEY"] where !names.contains(n) { names.append(n) }  // speech-to-text, the safety checker and voice mode
        let voice = BrainLaunch.Voice(local: false, language: language, model: "")  // only known language codes pass
        bp.ensure(brainURL: url, providerSpec: spec, arguments: voice.serveArguments, keys: {
            var k: [String: String] = [:]
            for n in names { if let v = KeychainStore.read(account: n), !v.isEmpty { k[n] = v } }
            return k
        }, done: { outcome in
            switch outcome {
            case .started:
                var o: [String: Any] = ["state": "started", "port": bp.listeningPort ?? 0]
                if let u = URL(string: url), let tok = bp.ownerToken(for: u) { o["token"] = tok }  // for the app that started us, over this pipe only
                say(o)
            case .alreadyRunning: say(["state": "already-running"])
            case .failed(let why): say(["state": "failed", "message": why])
            }
        })
        DispatchQueue.global().async {
            while !FileHandle.standardInput.availableData.isEmpty {}
            bp.stop()
            exit(0)
        }
        dispatchMain()
    }
}

/// `corva-client key set|has|delete ACCOUNT`: the Mac app's Keychain entries (service ai.corva.app). The value of `set`
/// comes in on standard input, never as an argument, so it never shows in a process list.
enum KeyCommand {
    static func run(_ args: [String]) {
        guard args.count >= 2 else { print("usage: corva-client key set|has|delete ACCOUNT"); exit(2) }
        let account = args[1]
        switch args[0] {
        case "set":
            let data = FileHandle.standardInput.readDataToEndOfFile()
            let value = (String(data: data, encoding: .utf8) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !value.isEmpty else { print("empty"); exit(1) }
            print(KeychainStore.save(value, account: account) ? "saved" : "failed")
        case "has": print(KeychainStore.has(account: account) ? "yes" : "no")
        case "delete": print(KeychainStore.delete(account: account) ? "deleted" : "none")
        default: print("usage: corva-client key set|has|delete ACCOUNT"); exit(2)
        }
    }
}
