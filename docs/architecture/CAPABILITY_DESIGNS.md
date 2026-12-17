# C0rva Capability Designs

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Defines | How the initial capabilities behave and where third-party software sits underneath |
| Companion | [CAPABILITY_SYSTEM](CAPABILITY_SYSTEM.md) · ADRs [007 browser](adr/ADR-007-browser-architecture.md), [008 computer](adr/ADR-008-computer-control.md), [009 voice](adr/ADR-009-voice-strategy.md), [014 terminal](adr/ADR-014-terminal-architecture.md) |

Cross-cutting rules that apply to every section below:

- **Propose → decide → execute.** Anything that generates actions (a model, Stagehand, UI-TARS, a coding agent) produces *proposals*. C0rva policy decides. Execution is by C0rva-controlled providers.
- **Capability laundering rule.** A less-governed route must not reach what a more-governed route would block. Typing into a terminal window through `computer.input` is equivalent to `terminal.runShell`; typing into a browser equals a `browser` action. Policy classifies the *target* of input (terminal, browser, password manager, system settings, mail composer) and applies the stricter capability's rules.
- **Least powerful effective method.** Prefer a structured operation over accessibility, accessibility over raw input, raw input over vision-guided control.
- **Untrusted outputs.** Anything read from the world is labelled untrusted data and cannot carry instruction authority.

---

## 1. Files (`files`)

| Aspect | Design |
|---|---|
| Location | In-core provider over Node's filesystem API; no third-party library needed |
| Scope model | Grants are path roots with modes `read`, `write`, `trash`. Default grants: none; the user adds roots (for example a projects folder). Task-created folders are granted automatically to that task. |
| Canonicalisation | Every path is resolved to a real, absolute path with symlinks resolved **before** the policy check **and re-checked at open time** (guards against swap races). Case-insensitivity and Unicode normalisation per OS are handled in the platform layer. |
| Protected paths (never accessible through `files`) | C0rva's own data/config/runtime directories; OS credential stores and keychains; `~/.ssh`, `~/.gnupg`, cloud-credential files, browser profile cookie/login databases, password-manager vaults, shell history, system directories. Overridable only by explicit, per-action, trusted-surface approval where the operation is read-only; never for write. |
| Delete | `files.trash` moves to the OS trash and records the trash location for restore (compensable). `files.deletePermanently` is R4, denied by default. |
| Writes | Create is atomic (temp file + rename). Overwrite/modify of an existing file first records a backup or content hash so the change can be shown and reverted. Size and count limits. |
| Bulk operations | Operations over many files show a count, total size and sample in approvals; thresholds escalate risk. |
| Verification | Existence, type, size, hash; content assertions via parsers for structured files; model-judged only for semantic correctness (flagged). |
| Platform | Cross-platform; trash and path semantics via Platform Services |

## 2. Terminal and process execution (`terminal`)

Full rules in [ADR-014](adr/ADR-014-terminal-architecture.md). Summary:

| Aspect | Design |
|---|---|
| Libraries (all behind provider interfaces) | `execa` for non-interactive processes; `node-pty` for interactive PTY sessions; `xterm.js` only in the UI to render a read-only mirror of output |
| Command model | **Structured**: program, argument array, working directory, environment references, timeout, output limit. No shell string by default. `terminal.runShell` (explicit shell string) is a separate, higher-risk operation. |
| Two distinct states | **Proposed** ("the model wants to run this") versus **Authorised** ("this exact command, in this directory, with this environment, is approved and permitted"). Only an `AuthorizedInvocation` bound to the command's digest can start a process. The worker verifies the digest itself. |
| Working directory | Must lie within a granted scope; checked by the worker too. |
| Environment | Minimal allowlisted base (PATH, locale, home-less temp); secrets only by explicit `secretRef` and never echoed; inherited environment is *not* passed through. |
| Lifecycle | Spawn in its own process group/job object; stream output in chunks with sequence numbers; enforce wall-clock and idle timeouts; cancel = signal, grace period, then kill the **whole process tree**; always report exit code, signal, duration and whether output was truncated. |
| Command classification | Known-safe read-only programs; known-dangerous (recursive deletion, disk/format tools, privilege escalation, credential tools, network-fetch-and-execute patterns, remote shells); **unknown programs and project scripts are code execution (R2) and need approval**. The classifier can only raise risk (ratchet). |
| Privilege escalation | `sudo`/UAC/`runas` are denied; C0rva will tell the user what to run themselves. |
| Secrets | Output passes through secret redaction before it enters model context or events. |
| Sandboxing | Initially process separation, scrubbed environment, scoped directories. OS sandbox profiles are a staged addition (spike S10); for untrusted code (cloned repositories, downloaded scripts) approvals say plainly that code will run with the user's permissions until a sandbox profile exists. |
| OS differences | Windows: ConPTY, PowerShell vs cmd quoting, batch files and argument-parsing hazards (batch files are not run with untrusted arguments), executable resolution; macOS/Linux: process groups, signals, shell variants. Handled in the provider's platform layer. |
| Verification | Exit code and expected state (files created, port listening, parsed test/build reports) — not the absence of an error message |

### 2.1 Git (`git`)
Typed operations executed through the same process runner with fixed argument templates over the system `git` binary. Git is **not** a command passthrough.

- Read operations (status, diff, log): R0 within granted repositories.
- Local writes (add, commit, branch, worktree): R1/R2; edits are preceded by a recorded checkpoint (clean tree or a new branch/worktree) so changes are revertible.
- Remote operations: `fetch`/`pull` R2; `clone` R3 (downloads untrusted code); `push` R3.
- Destructive variants (`reset --hard`, `clean`, force-push, history rewrite, branch deletion): separate operations, R4 or ask-with-strong-assurance, never combined into a "generic" operation.
- Operations on **untrusted repositories** run with a hardened profile: hooks and external helpers disabled, no program-executing config honoured (filters, fsmonitor, custom SSH commands), treating repository content as untrusted.

### 2.2 Coding agents (`code.agent`)
External agents (Codex, Goose, opencode, Open Interpreter, Claude Agent SDK) are launched as child processes by the terminal worker in an **isolated workspace** (preferably a git worktree). C0rva supplies the task text, a scoped directory, and a reduced environment; it does not hand over its secrets or broad permissions. Their output is a *proposed set of changes* (a diff plus a log) that C0rva reviews and verifies (build and tests) before anything is merged, committed or pushed. The agent's own permission model is never relied on; where it asks for approvals C0rva either blocks or maps them to C0rva approvals.

## 3. Computer control (`computer`)

Strategy and decision: [ADR-008](adr/ADR-008-computer-control.md).

### 3.1 Groups

| Group | Operations | Typical risk | OS permission |
|---|---|---|---|
| `apps` | list installed/running, open, **openUrl** (open a URL in a named or default browser through the OS), focus, quit | R0–R2 | None or minimal |
| `windows` | list, get frontmost, focus, move/resize | R0–R1 | Accessibility (macOS) |
| `screen` | screenshot, read text via OS APIs | R1 (privacy) | Screen Recording (macOS) |
| `input` | keyboard, mouse, scroll | R2–R3, higher by target | Accessibility (macOS) |
| `clipboard` | read, write | R1–R2 (may contain secrets) | None |
| `ui` (future) | observe accessibility tree; act on elements semantically | R1–R3 | Accessibility |

### 3.2 Layered strategy (what C0rva tries, in order)

1. A **dedicated capability** (files, browser, terminal, an MCP tool) when the goal can be achieved without touching the GUI.
2. **OS-level structured operations** (`apps.open`, `apps.openUrl`, application scripting where available).
3. **Accessibility** (semantic: "press the button named Save") — future native adapters.
4. **Raw input** guided by screenshots — the baseline provider.
5. **Vision-model proposals** (UI-TARS or provider computer-use models) — future and last resort.

### 3.3 Initial implementation direction
- App/window discovery and opening: small per-OS adapters in C0rva code (macOS `open`/LaunchServices, Windows start-menu/shell, Linux desktop entries).
- Input and screenshots baseline: the nut.js community fork behind `InputDriver` and `ScreenObserver` interfaces, treated as a **supply-chain risk** until spike S1 (maintenance, provenance, licence text, native binary review, three-OS behaviour).
- Native accessibility providers per OS are the long-term primary path (spike S8).
- UI-TARS and similar systems only as `GuiAgentProvider`s that **return proposed actions**; they never drive input themselves.

### 3.4 Safety design

| Control | Design |
|---|---|
| **Proposal-only models** | A vision model sees a screenshot and proposes an action. The proposal goes through the enforcement path like any other. |
| **Target binding** | Each `input` invocation names a target window/application identity (application id, process, window id). The worker checks that the target is frontmost and unchanged immediately before synthesising input; if focus moved, it aborts without acting (guards against acting on the wrong window). |
| **Sensitive-target rules** | Interaction with password managers, OS permission/security dialogs, system settings security panes, and credential entry fields is blocked (hard rule). Terminal-class and browser-class windows are treated under the laundering rule. |
| **No credential typing by a model** | Hard rule in v1. |
| **User presence** | A persistent, unmistakable on-screen indicator while computer control is active; a **global stop hotkey** that revokes the input lock; control pauses when the user touches the mouse or keyboard. |
| **Exclusive lock** | At most one task holds mouse/keyboard control; background tasks cannot take it from a foreground task. |
| **Rate limits** | Maximum actions per minute and per task; loops and repeated identical actions are detected. |
| **Screenshots are data** | Stored as artifacts with retention; may include secrets; sent to a cloud model only if egress policy allows and the user has been told; redaction/region limits where possible. |
| **Verification** | By independent observation: frontmost application/window title via the OS, accessibility state, or (lowest assurance) a model judging a fresh screenshot — flagged as model-judged. |
| **OS limits stated honestly** | Windows cannot drive elevated windows (UI isolation); Wayland restricts input injection and capture (reported as unavailable or partial by probes); macOS requires user-granted permissions that attach to the worker's signed identity. |

## 4. Browser (`browser`)

Strategy and decision: [ADR-007](adr/ADR-007-browser-architecture.md).

### 4.1 Layers

```
C0rva BrowserCapability (operation contracts, policy, verification)
        │
        ├── Playwright provider   — deterministic navigation, observation, actions on resolved elements
        └── Stagehand provider    — natural-language resolution: *proposes* a concrete action or extracts data;
                                    does not execute actions on its own
```

Playwright is the **execution** foundation. Stagehand is used only in modes where it returns a proposal (which element, which method, which arguments) or performs read-only extraction. If spike S3 shows Stagehand cannot be constrained to propose-only, it is limited to extraction and C0rva's own resolution over Playwright's accessibility snapshots covers fuzzy actions.

### 4.2 Operations and key controls

| Area | Design |
|---|---|
| **Sessions and profiles** | A dedicated C0rva browser profile (never the user's everyday profile). Default is a clean ephemeral profile per task; the user may keep a persistent profile for logged-in sites. Sessions are isolated by site grant. |
| **Navigation** | Domain-scoped. Allowed origins come from the task (user-provided URLs, user-granted domains). Navigation to a *new* origin that came from page content requires approval when the task is exposed to untrusted content. Blocked by default: `file:`, browser-internal schemes, loopback/private network ranges (except a task-owned local dev server explicitly granted), and redirects across origins are re-checked. |
| **Observation** | Accessibility-tree snapshot, visible-text extraction, screenshot. Hidden or off-screen text (CSS-hidden, zero-size, comment nodes) is excluded or flagged. All observations are **untrusted data**. |
| **Click/type/select** | Act on element handles from the latest observation; stale handles are rejected. Typing into password fields by a model is denied (hard rule). |
| **Forms** | Submit is R3: the approval shows the destination origin and the field summary. Payments/purchases are denied in v1. |
| **Downloads** | Quarantined into a task directory, hashed, never opened or executed automatically; executable types are flagged. |
| **Uploads** | Treated as egress: file must be in a granted scope and the destination origin is shown; R3. |
| **Authentication and cookies** | The user logs in manually in the C0rva browser window (human-in-the-loop). C0rva never reads cookie stores into model context. Credential autofill from the secret store is a later, origin-bound, R3 operation. |
| **Script execution** | Arbitrary JavaScript evaluation by a model is not an exposed operation. |
| **Prompt injection** | Page content enters model context only inside delimited, labelled untrusted regions. The task is marked **exposed to untrusted content**, tightening policy (§ in [SECURITY_AND_PERMISSIONS](../security/SECURITY_AND_PERMISSIONS.md)). Model "decisions" derived from the page are proposals only. |
| **Verification** | Independent re-observation of URL, DOM/accessibility state, response status, downloaded-file hash; screenshots judged by a model are flagged V1 |
| **Telemetry** | Stagehand/Browserbase telemetry and cloud features disabled; verified by spike S3 |

## 5. Voice (interaction channel)

Strategy and decision: [ADR-009](adr/ADR-009-voice-strategy.md).

### 5.1 Pipeline

```
Microphone ──► Audio I/O ──► VAD ──► Speech-to-text ──► text ──► Client Gateway ──► core / Corva
                                                                              │
Speaker ◄── Audio I/O ◄── Text-to-speech ◄── response text ◄──────────────────┘
```

| Stage | Interface (C0rva-owned) | Initial direction | Notes |
|---|---|---|---|
| Audio I/O | `AudioInput`, `AudioOutput` | Captured by an isolated audio page in the Electron shell (browser audio stack gives device handling and echo cancellation); native capture is a later alternative for headless | One OS microphone permission attached to the app identity. Spike S7. |
| Activation | `ActivationSource` | **Push-to-talk**: UI button and global shortcut (toggle or hold depending on spike S7) | Always user-initiated; visible listening state |
| VAD | `VoiceActivityDetector` | Silero VAD model (licence to verify) via the chosen runtime | End-of-utterance detection |
| STT | `SpeechRecognizer` | whisper.cpp **or** sherpa-onnx — decided by spike S2; both wrapped | Local by default; cloud STT only by explicit user choice |
| TTS | `SpeechSynthesizer` | OS-native baseline; Kokoro and cloud voices optional later; no GPL engines linked | |
| Wake word | `WakeWordDetector` | **Interface reserved, no dependency, no implementation** | Future; see ADR-009 gate |

### 5.2 Voice-specific security rules
- Spoken requests are user instructions only when initiated by push-to-talk. Ambient audio (television, other people) cannot trigger tasks.
- **Approvals for R2 and above are never given by voice alone**; they require a UI interaction (or trusted-surface dialog), because speech can be spoofed or misheard.
- Transcripts are user data: stored only as part of task history under normal retention; raw audio is not retained by default.
- Corva does not read secrets aloud; speech output passes through the same redaction as other output.
- The listening/processing/speaking state is always visible; the microphone is never open without a visible indicator.

## 6. Notifications (`notify`)

Core exposes `notify.show` and a request-attention path. Implementation: the shell uses the Electron notification facility when attached; a platform adapter provides a fallback for headless operation. Approval prompts for background tasks use this channel; a notification only *prompts*, the decision happens in trusted UI. Notification text passes redaction.

## 7. Future capabilities (documented, not designed in detail)

| Capability | Position |
|---|---|
| Communication (email, chat) | Interim: user-installed MCP servers, treated as untrusted tools with R3 on any send. Dedicated provider later. Drafting and sending are separate operations; sending always needs approval showing exact recipients and body. |
| Accessibility-native `computer.ui` | After baseline; spike S8 |
| `web` (HTTP/search) | M6, inside the browser worker |
| Cloud-drive and calendar integrations | Via MCP first |
