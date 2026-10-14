# ADR-001: Desktop framework — Electron (thin shell)

**Status:** Proposed (M0b) — becomes Accepted on owner approval. Spike S5 and S12 may refine details.

## Context
C0rva needs a cross-platform desktop shell for a design-led UI (quality bar: Raycast/Linear), a system tray, global shortcuts, native dialogs, notifications, auto-update, microphone access and secure IPC. The audit leaned toward Electron because the reusable ecosystem (MCP SDK, Playwright, Stagehand, nut.js, node-pty, AI SDK, UI-TARS SDK) is TypeScript/Node.

The process architecture ([ADR-002](ADR-002-process-architecture.md)) places C0rva Core and workers in **standalone Node processes**, not inside the shell. That changes the weight of the "ecosystem fit" argument: the Node ecosystem is consumed by core and workers whichever shell is chosen. The shell's job narrows to hosting the UI and OS integration.

## Decision
Use **Electron** for the desktop shell, as a **thin host**: no business logic, no capability access, no secrets, no database. The UI is a web application that speaks only the client protocol, so the shell is replaceable.

## Alternatives considered

| Option | Assessment |
|---|---|
| **Electron** | Chromium everywhere (consistent rendering and behaviour across macOS/Windows/Linux), mature tray/shortcut/notification/updater/protocol APIs, in-house TypeScript skills, audio capture and echo cancellation via Chromium, large community. Costs: install size and memory, security hardening discipline, frequent major releases. |
| **Tauri 2** | Smaller footprint, Rust core, good permission model. Uses the system WebView (WebKit on macOS/Linux, WebView2 on Windows), so rendering and media behaviour vary by OS and Linux WebKitGTK is the weakest; getUserMedia/echo-cancellation behaviour would need validation per OS. Requires Rust skills for the shell. Since core remains Node, Tauri would **add** a runtime rather than remove one. |
| **Native shells per OS (SwiftUI/WinUI/GTK)** | Best fidelity per platform, 3× UI cost; contradicts the single UI codebase and small-team goal |
| **Web app served locally + browser** | Weak desktop integration, trusted-surface approvals and global shortcuts difficult |

## Reasoning
- UI quality needs rendering consistency; Chromium gives it everywhere.
- Desktop integration needed in v1 (tray, shortcuts, notifications, native approval dialogs, update, microphone) is well supported.
- The one-language team (TypeScript) matters for velocity and for sharing `protocol` schemas between shell, UI, core and workers.
- Because core is separate, Electron's footprint is paid once, and the *reversibility* of the choice is high: swapping the shell touches the `shell` package and the preload bridge only.
- Playwright's own browser downloads already make the install large; the incremental cost of Chromium for the UI is comparatively small.

## Consequences
- Electron security configuration is mandatory: context isolation, sandboxed renderer, no `nodeIntegration`, strict CSP, navigation and window-open denial, disabled unneeded fuses (including `runAsNode`), validated IPC senders, signed updates ([THREAT_MODEL](../../security/THREAT_MODEL.md) T53, T58).
- A major-version upgrade policy is needed (Electron releases frequently).
- Native add-ons live in core/workers (single Node ABI), **not** in the Electron main process — avoiding Electron-specific native rebuild work.
- The UI must not assume Node APIs; everything goes through the client protocol.

## Future reconsideration criteria
Revisit if: footprint or memory becomes a hard product requirement; Tauri's WebView consistency and media/audio behaviour become reliable on all three OSes (verify by spike); Electron's security maintenance cost proves too high; or spike S5/S12 shows packaging problems specific to Electron. The thin-shell constraint keeps the migration cost bounded.
