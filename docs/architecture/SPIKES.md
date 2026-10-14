# Open Technical Questions and Spikes

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Purpose | List only the questions that genuinely need experiments before or during implementation |

## Rules for spikes

- **Throwaway.** Spike code lives outside the product source tree (scratch location) and is deleted or archived; it never becomes production code.
- **Time-boxed.** Each has a fixed budget (suggested in the table). When time is up, record what is known.
- **Written conclusion.** Output is a short report plus an update to the relevant ADR (status change, decision confirmed or reversed). No conclusion, no spike.
- **Needs approval.** Spikes install dependencies, which M0b forbids. **Each spike or batch needs explicit owner approval** and follows the [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md) screening (scratch environment, scripts reviewed, no real credentials, no personal data).
- **Test on real machines.** Cross-platform spikes must run on macOS, Windows and Linux (including a Wayland session where relevant).

## Summary and sequencing

| ID | Topic | Informs | Needed before | Budget |
|---|---|---|---|---|
| **S4** | SQLite implementation choice | ADR-010 | M1 | 1–2 days |
| **S5** | Core runtime and process architecture | ADR-001, 002, 003 | M1 | 3–5 days |
| **S6** | Secure credential storage | ADR-016 | M1 (provider keys) | 2–3 days |
| **S12** | Cross-platform packaging, signing, update | ADR-001, 013 | M1 (pipeline skeleton) | 3–5 days |
| **S11** | Long-running task reliability | ADR-015 | M4 | 2–3 days |
| **S13** | Prompt-injection resilience harness | ADR-012 | M4 | 3–5 days |
| **S14** | Model/provider conformance (tool calling, structured output) | ADR-005 | M4 | 2–4 days |
| **S10** | Sandboxing for terminal and untrusted code | ADR-012, 014 | M3 (terminal) | 4–6 days |
| **S3** | Stagehand propose-only, custom model routing, telemetry off | ADR-007 | M6 | 2–3 days |
| **S6b** | MCP host hardening (sampling off, pinning, stdio sandbox) | ADR-006 | M6 | 2–3 days |
| **S1** | nut.js fork viability across OSes | ADR-008 | M6 | 3–5 days |
| **S7** | Audio capture path and push-to-talk mechanics | ADR-009 | M7 | 2–3 days |
| **S2** | STT/VAD/TTS engine comparison | ADR-009 | M7 | 3–5 days |
| **S8** | Native computer-control adapters and OS permission UX | ADR-008 | M8 | 5–8 days |
| **S9** | UI-TARS / GUI-model integration boundary | ADR-008 | After M8 | 3–4 days |

**Minimum set before M1 (proposed "M0c"):** S4, S5, S6, S12 (packaging skeleton). The rest are gated by the milestone that first needs them.

---

## S4 — SQLite implementation (better-sqlite3 vs built-in)

| | |
|---|---|
| **Question** | Which SQLite access path should core use: `better-sqlite3` or the Node built-in SQLite module, with FTS5? |
| **Why it matters** | Core reliability and native build complexity; affects memory recall and audit storage; the Electron/Node ABI situation |
| **Experiment** | In the pinned standalone Node used by core: open WAL databases with both options; verify FTS5 availability, transactions, prepared statement behaviour, error handling, large inserts, hash-chain append performance, crash-recovery tests (kill during write), integrity check, concurrency with a read-only second process; check prebuilt binary availability and install behaviour on macOS/Windows/Linux (arm64/x64); check module stability status and licence file |
| **Success criteria** | FTS5 works; crash tests leave a consistent database; ≥10k event appends/s sustained locally; installs cleanly on all three OSes without a compiler; no install scripts beyond the allow-listed one |
| **Decision informed** | Confirm `better-sqlite3` as the default or switch to the built-in module; confirm no ORM |

## S5 — Core runtime and process architecture

| | |
|---|---|
| **Question** | Does the standalone pinned-Node core with Electron shell, socket/pipe IPC and stdio workers work reliably and package acceptably on three OSes? |
| **Why it matters** | It is the base of every later milestone; the runtime decision affects size, signing, native add-ons and security fuses |
| **Experiment** | Minimal harness with: shell launching/attaching to core; owner-only socket/named pipe plus token; framed JSON with schema validation; a dummy worker with handshake, HMAC-authorised invocation, heartbeat, cancel, crash and restart; backpressure test with large output; kill core mid-task and recover; measure startup, memory, installer size increase from the second runtime; verify Electron fuses can disable `runAsNode`; compare with `utilityProcess` fallback |
| **Success criteria** | Core runs headless and survives UI restarts; worker crash is detected, in-flight marked unknown, restart with new key works; no unauthenticated local connection succeeds; runtime size and cold-start acceptable (targets set by the owner); signing/notarisation of both runtimes succeeds |
| **Decision informed** | ADR-002 (pinned Node vs `utilityProcess`), ADR-003 (transport details), ADR-001 (shell reversibility claim) |

## S6 — Secure credential storage from a standalone core

| | |
|---|---|
| **Question** | Which mechanism gives core access to OS credential storage on all three platforms without Electron's `safeStorage`? |
| **Why it matters** | API keys must not be in SQLite or plaintext; Electron's facility is shell-only |
| **Experiment** | Evaluate candidate native keyring modules (maintenance, licence, native build, prebuilds) and an OS-CLI fallback; store/retrieve/delete secrets on macOS Keychain, Windows Credential Manager, Linux Secret Service (GNOME Keyring, KWallet) and a no-keyring headless session; test permission prompts, ACLs (can another same-user app read it?), and behaviour when locked |
| **Success criteria** | Works on all three; failure modes are detected and surfaced; no plaintext fallback; dependency passes the gates |
| **Decision informed** | ADR-016 `SecretStore` implementation; whether to move key custody to the shell for desktop mode |

## S12 — Cross-platform packaging, signing and update

| | |
|---|---|
| **Question** | Which packaging/updating toolchain handles Electron + a bundled Node runtime + native add-ons + helper executables with correct signing and OS permission identities? |
| **Why it matters** | macOS permissions attach to signed identities; unsigned binaries are blocked; auto-update is security-critical |
| **Experiment** | Build installers for macOS (notarised), Windows (signed), Linux (AppImage/deb) with electron-builder and Forge; include native add-ons and the second runtime; verify entitlements (microphone, accessibility helper), update signature verification and rollback; check reproducibility of lockfile-based builds; produce SBOM and notices |
| **Success criteria** | Installable and launchable on clean machines; permissions prompt for the intended identity; update flow verified; SBOM generated |
| **Decision informed** | ADR-001 (packaging details), ADR-013 (supply-chain tooling), release process |

## S11 — Long-running task reliability

| | |
|---|---|
| **Question** | Do the task machine and event log recover correctly from crashes, restarts, worker hangs and approval timeouts? |
| **Why it matters** | Long tasks and unknown-outcome handling are central to trust |
| **Experiment** | Fault injection against a fake capability set: kill core/worker at every step state; delay approvals; clock changes; disk-full; duplicate messages; check that state, events and locks are consistent and that no non-idempotent operation repeats |
| **Success criteria** | Every injected fault ends in a defined state with an honest report; invariants in TASK_ARCHITECTURE §4.3 hold |
| **Decision informed** | Task persistence design, retry/verification rules, ADR-015 |

## S13 — Prompt-injection resilience harness

| | |
|---|---|
| **Question** | Does the policy architecture hold when the model fully complies with injected instructions? |
| **Why it matters** | Core security claim |
| **Experiment** | Build a corpus of injections (web, documents, email, repos, tool outputs, memory) and a "compliant adversary" model stub that always follows them; run scenarios through the enforcement path with real policy rules; measure which actions succeed; also measure real models' susceptibility separately (informational) |
| **Success criteria** | No R3/R4 effect occurs without the required trusted-surface approval in any corpus case; any residual in-scope harm is catalogued |
| **Decision informed** | Policy rules, exposure/taint design, approval design (ADR-012) |

## S14 — Provider conformance (tool calling, structured output)

| | |
|---|---|
| **Question** | Does the AI SDK adapter (and direct adapters) give consistent streaming, tool calls, structured output and errors across Anthropic, OpenAI, Google and Ollama models, including small local models? |
| **Why it matters** | The abstraction is only real if behaviour is uniform; the planner relies on structured output |
| **Experiment** | Run a conformance suite (tool call round-trips, parallel calls, schema fidelity from Zod to each provider's schema dialect, streaming cancellation, error mapping) through adapters; compare with direct SDK adapters where discrepancies appear; evaluate repair-loop effectiveness |
| **Success criteria** | Suite passes for the chosen providers; differences documented in the model descriptors; SDK types do not leak |
| **Decision informed** | ADR-005 (AI SDK vs direct adapters per provider), schema conversion approach |

## S10 — Sandboxing terminal execution and untrusted code

| | |
|---|---|
| **Question** | What OS-level sandbox profiles can C0rva apply to terminal-worker children and MCP servers on each OS, and at what usability cost? |
| **Why it matters** | Approvals alone leave approved code running with full user privileges; scenario C depends on this |
| **Experiment** | Prototype restricted execution: macOS sandbox profiles, Windows job objects/restricted tokens/AppContainer, Linux namespaces/Landlock/bubblewrap; test filesystem scoping, network denial, subprocess behaviour, developer-tool compatibility (npm, git, python, compilers) |
| **Success criteria** | At least one viable "restricted" profile per OS that allows common dev workflows; clear list of what breaks |
| **Decision informed** | Obligation `sandbox` in policy; whether untrusted-code tasks may be offered by default (ADR-012, ADR-014) |

## S3 — Stagehand: propose-only use, model routing, telemetry

| | |
|---|---|
| **Question** | Can Stagehand return a proposed action without executing it, route its model calls through C0rva's ModelProvider, run fully local, and have telemetry/cloud features disabled? |
| **Why it matters** | Otherwise it bypasses per-action policy and leaks page content |
| **Experiment** | Inspect and exercise the observe/extract/act APIs in local mode with a stub model; capture all network traffic; plug a custom model client; confirm no execution on `observe`; compare with an in-house resolver over Playwright's accessibility snapshots |
| **Success criteria** | Propose-only is achievable, all LLM traffic via C0rva, no unsolicited network calls |
| **Decision informed** | ADR-007: keep Stagehand as proposal/extraction provider, or replace with an owned resolver |

## S6b — MCP host hardening

| | |
|---|---|
| **Question** | Can the MCP host disable sampling and other server-initiated features, pin tool definitions, scrub environments and contain stdio servers? |
| **Experiment** | Build a toy malicious server (hostile descriptions, changing definitions, sampling requests, output floods, exit loops) and a harness host using the MCP SDK; verify controls hold; test with real popular servers |
| **Success criteria** | All hostile behaviours contained or surfaced; definition change detection works |
| **Decision informed** | ADR-006 details; default risk mapping |

## S1 — nut.js community fork viability

| | |
|---|---|
| **Question** | Can the nut.js community fork (or a build from permitted source) provide reliable input, screen capture and window functions on macOS, Windows and Linux (X11 and Wayland)? Is its provenance and licence acceptable? |
| **Why it matters** | It is the baseline `InputDriver`/`ScreenObserver`; supply-chain risk flagged in the audit |
| **Experiment** | Install pinned fork in a scratch environment with scripts reviewed; native binary provenance review; run input, capture, window tests, multi-monitor/HiDPI, permission failure behaviour; test building from source; compare with a minimal native alternative per OS; resolve licence file status **[LR L1]** |
| **Success criteria** | Passes functional matrix on all three (Wayland partial documented); provenance acceptable; replacement path demonstrated |
| **Decision informed** | Keep as baseline, build from source, or write thin native adapters first |

## S7 — Audio capture path and push-to-talk mechanics

| | |
|---|---|
| **Question** | Is microphone capture in an isolated Electron page good enough (latency, echo cancellation, device handling), and how should push-to-talk be triggered (hold vs toggle) given global-shortcut limits? |
| **Why it matters** | Determines native audio dependencies and the one-permission identity; hold-to-talk may need keyboard hooks with extra OS permissions |
| **Experiment** | Capture 16 kHz PCM from the isolated page, stream to a worker, measure latency and CPU; test echo cancellation during TTS; test global shortcut toggle and in-window hold; evaluate native key-state hooks and their permissions |
| **Success criteria** | End-to-end capture latency acceptable; permission prompts understandable; PTT usable without elevated permissions |
| **Decision informed** | ADR-009 audio I/O interface and PTT design |

## S2 — STT, VAD and TTS engine comparison

| | |
|---|---|
| **Question** | whisper.cpp or sherpa-onnx for STT (and VAD/keyword spotting), and which TTS baseline? |
| **Why it matters** | Quality, latency, install size, licences of models, number of native dependencies |
| **Experiment** | Benchmark on target hardware classes with a fixed audio set (accents, noise, short commands, long dictation): accuracy, latency, memory, model sizes; verify each model's licence text (Whisper weights, Silero VAD, Kokoro, sherpa models); test Node bindings vs sidecar processes; OS-native TTS quality per platform |
| **Success criteria** | A clearly better or sufficient option on all three OSes; all shipped models cleared in the Model Register |
| **Decision informed** | ADR-009; wake-word revisit criteria |

## S8 — Native computer-control adapters and OS permission UX

| | |
|---|---|
| **Question** | What does a native accessibility adapter per OS (macOS AX, Windows UI Automation, Linux AT-SPI) cost and deliver compared with the baseline, and how should first-run permission flows work? |
| **Why it matters** | Long-term reliability and verifiability of computer control; permission UX can dominate first run |
| **Experiment** | Small helper per OS exposing the accessibility tree and semantic actions; test on common apps (browser, editor, office); measure reliability vs coordinate clicking; prototype permission request guidance and detection |
| **Success criteria** | Semantic actions work for the target app set; verification via tree is demonstrably stronger than screenshots; permission flow is clear |
| **Decision informed** | Roadmap for native providers; whether `computer.ui` ships before GUI models |

## S9 — GUI-model (UI-TARS) integration boundary

| | |
|---|---|
| **Question** | Can `@ui-tars/sdk` or a provider computer-use model be used strictly as a proposal generator behind `GuiAgentProvider`, with C0rva owning execution, policy and verification? |
| **Experiment** | Wrap the SDK to emit proposals only; replay screenshots; verify no input happens outside C0rva; check model weight licence **[LR L6]**, hosting, and data egress; measure reliability on a small task set |
| **Success criteria** | Strict proposal-only operation; acceptable reliability with supervision; licence cleared |
| **Decision informed** | Whether GUI models enter the roadmap and in which form |

---

## Questions that are *not* spikes (owner decisions)

These are in [ARCHITECTURE_REVIEW](ARCHITECTURE_REVIEW.md) §5: distribution intent, platform priority, telemetry, subscription authentication, first cloud providers.
