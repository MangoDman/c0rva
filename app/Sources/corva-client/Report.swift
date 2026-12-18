import AVFoundation
import CoreGraphics
import Foundation
import CorvaClient
import CorvaCore

/// `corva-client report [--provider NAME] [--mode MODE] [--brain "state at url"]`: the Mac app's own "Copy a report"
/// (DiagnosticReport): versions, permissions, the brain's log tails, with every saved key, the home folder and request text
/// scrubbed. It prints the text; the interface puts it on the clipboard.
enum ReportCommand {
    static func run(_ args: Args) {
        let name = args.options["provider"] ?? "OpenRouter"
        let p = BrainLaunch.provider(named: name)
        let key = p.keyAccount.map { KeychainStore.has(account: $0) ? "saved" : "missing" } ?? "not-needed"
        let mic: InputReadiness.Microphone = switch AVCaptureDevice.authorizationStatus(for: .audio) {
        case .authorized: .allowed
        case .denied: .denied
        case .restricted: .restricted
        default: .notAsked
        }
        let perms = InputReadiness.Permissions(screenRecording: CGPreflightScreenCaptureAccess(), accessibility: AXPermission.trusted, microphone: mic)
        var size = 0; sysctlbyname("hw.model", nil, &size, nil, 0)
        var model = [CChar](repeating: 0, count: max(size, 1)); sysctlbyname("hw.model", &model, &size, nil, 0)
        let facts = DiagnosticReport.Facts(
            appVersion: Corva.version, macOS: ProcessInfo.processInfo.operatingSystemVersionString, macModel: String(cString: model),
            mode: args.options["mode"] ?? "dry-run", captureMode: "screen", provider: name, model: (args.options["model"]).flatMap { $0.isEmpty ? nil : $0 } ?? p.defaultModel,
            modelKey: key, brain: args.options["brain"] ?? "unknown", permissions: perms)
        let log = BrainProcess.defaultLogURL
        let logs: [(name: String, text: String)] = ([log] + BrainLogs.previous(log)).compactMap { u in
            guard let d = try? Data(contentsOf: u) else { return nil }
            return (u.lastPathComponent, String(decoding: d.suffix(64 * 1024), as: UTF8.self))
        }
        var secrets: [String] = []
        for a in BrainLaunch.everyKeyAccount(stored: KeychainStore.accounts()) { if let v = KeychainStore.read(account: a), !v.isEmpty { secrets.append(v) } }
        print(DiagnosticReport.text(facts, logs: logs, secrets: secrets))
    }
}
