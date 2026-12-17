# C0rva System Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Supersedes | The generic layered overview in the earlier scaffold of this file |
| Read with | [CAPABILITY_SYSTEM](CAPABILITY_SYSTEM.md) · [TASK_ARCHITECTURE](TASK_ARCHITECTURE.md) · [IPC_ARCHITECTURE](IPC_ARCHITECTURE.md) · [MODEL_ARCHITECTURE](MODEL_ARCHITECTURE.md) · [THREAT_MODEL](../security/THREAT_MODEL.md) · [ADR index](ARCHITECTURE_DECISIONS.md) |

This document describes what C0rva is made of, which parts C0rva owns, how the parts are separated, and where the security boundaries lie. It contains decisions, not code. Nothing described here is implemented.

---

## 1. What C0rva is

C0rva is a local-first, cross-platform AI computer orchestration platform. A user states an outcome by text (and later voice) through the companion **Corva**. C0rva understands the request, plans, chooses capabilities and models, checks policy, asks for approval where needed, executes, observes, verifies, recovers where it safely can, and reports honestly what happened.

C0rva is not a chatbot, a wrapper around one model or agent, a fork of another assistant, or a UI over third-party automation libraries.

## 2. Product and ownership model

**C0rva is a proprietary commercial product.** The repository README states that no open-source licence is selected and all rights are reserved, and no existing document says otherwise. Open-source dependencies are used only where their licences permit proprietary distribution (see [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md)). Copyleft (GPL/AGPL/SSPL) and non-commercial terms are excluded from distributed code. The owner should confirm this commercial intent (open question Q1 in [ARCHITECTURE_REVIEW](ARCHITECTURE_REVIEW.md)).

**Central principle.** C0rva owns the intelligence, orchestration, policy, verification, memory, task model and product experience. Open-source software provides replaceable capabilities underneath C0rva-owned interfaces.

| Owned by C0rva (never delegated) | Rented from open source or providers (always behind a C0rva interface) |
|---|---|
| Task model and lifecycle state machine | Browser automation engines (Playwright, Stagehand) |
| Understanding, planning, step resolution | Desktop input/screen libraries (nut.js fork, native APIs) |
| Policy engine, permissions, grants, approvals | Speech engines (whisper.cpp, sherpa-onnx), VAD models |
| Capability contracts and the capability host | Terminal/PTY and process libraries (node-pty, execa) |
| Verification and recovery | Model SDKs and servers (AI SDK, Ollama, llama.cpp) |
| Model routing and selection, egress control | MCP protocol library and external MCP servers |
| Memory model, provenance, deletion, export | SQLite driver, schema validation library (Zod) |
| Audit/event model | Coding agents (Codex, Goose, opencode, Claude Agent SDK) |
| Task/context assembly and redaction | Shell framework (Electron) |
| Corva interaction layer, UI/UX, design system | OS APIs behind platform adapters |
| Client protocol (UI, CLI, future mobile) | |

## 3. Architectural principles

1. **One enforcement path.** Every side effect passes through one core-owned pipeline (§7). No component may reach an effect another way.
2. **The model proposes; C0rva disposes.** Model output is untrusted input. It never authorises, widens scope or skips a check.
3. **Ratchet rule.** Any model- or content-derived signal can only make a policy decision stricter, never looser.
4. **Interfaces are C0rva's.** Third-party types never cross a package boundary into core. Third-party imports exist only inside adapter packages.
5. **Core is a service, not a window.** Core runs without the UI.
6. **Isolate for a reason.** A separate process exists where it buys crash containment, privilege reduction or untrusted-content containment — not by default (§5.3).
7. **Verify, don't trust.** Success means observed evidence, not a tool's or model's claim.
8. **Local-first, explicit egress.** Data leaves the machine only by a recorded, policy-checked decision.
9. **Explain everything.** Every decision, approval and effect is an event the user can read.
10. **Honest degradation.** If a capability is unavailable or unverifiable on this machine, C0rva says so rather than guessing.
11. **Simple before clever.** No brokers, clusters, plugin marketplaces or frameworks until a milestone needs them.
12. **Replaceable by construction.** For each dependency there is a documented replacement path (§8, [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md)).

## 4. Architecture at a glance

```
 ┌────────────────────────── USER ENTRY POINTS (clients) ──────────────────────────┐
 │  Desktop UI        CLI / scripts        Voice (push-to-talk)      Mobile (future) │
 └─────┬──────────────────┬───────────────────────┬──────────────────────┬─────────┘
       │ Electron IPC     │ local socket          │ via shell/voice      │ future secure
       │ (contextBridge)  │                       │ worker               │ remote link
 ┌─────▼──────────────────┴───────────────────────┴──────────────────────┴─────────┐
 │ ELECTRON SHELL  (thin host, no business logic)                                   │
 │  main: windows · tray · hotkeys · native dialogs · core launcher · IPC relay     │
 │  renderer(s): sandboxed UI · Corva · approvals · task/activity · memory · settings│
 └─────────────────────────────────────┬────────────────────────────────────────────┘
                                       │ authenticated local channel (socket/pipe)
 ┌─────────────────────────────────────▼────────────────────────────────────────────┐
 │ C0RVA CORE  (standalone Node process; runs headless)                              │
 │                                                                                   │
 │  Client Gateway ─ Task Manager ─ Understanding/Planner/Step Resolver              │
 │       │               │                      │                                    │
 │       │          Context Builder ◄── Memory Service        Model Router           │
 │       │           (redaction, egress)                            │                │
 │       ▼               ▼                                          ▼                │
 │  ┌──────────── CAPABILITY HOST: the single enforcement path ───────────┐          │
 │  │ validate → resolve provider → scope → POLICY → approval → authorise │          │
 │  │ → dispatch → observe/taint/redact → VERIFY → recover                │          │
 │  └───────────────┬─────────────────────────────────────────────────────┘          │
 │  Policy Engine · Grant Store · Verifier · Recovery · Audit/Event Service         │
 │  Worker Supervisor · Config · SecretStore(iface) · Platform Services(iface)       │
 │  In-core providers: files · memory · notify                                       │
 └──────┬──────────────┬──────────────┬─────────────┬──────────────┬───────────────┘
        │ stdio JSON   │              │             │              │       Model API
 ┌──────▼─────┐ ┌──────▼─────┐ ┌──────▼─────┐ ┌─────▼──────┐ ┌─────▼──────┐   │
 │ Browser    │ │ Computer   │ │ Terminal   │ │ Voice      │ │ MCP host   │   │
 │ worker     │ │ worker     │ │ worker     │ │ worker     │ │ worker     │   │
 │ (Playwright│ │ (input,    │ │ (execa,    │ │ (VAD, STT, │ │ (MCP SDK;  │   │
 │ Stagehand) │ │ screen, AX)│ │ node-pty,  │ │ TTS)       │ │ ext. server│   │
 │            │ │            │ │ git, agents│ │            │ │ processes) │   │
 └──────┬─────┘ └──────┬─────┘ └──────┬─────┘ └─────┬──────┘ └─────┬──────┘   │
        │              │              │             │              │          │
 ┌──────▼──────────────▼──────────────▼─────────────▼──────────────▼───┐ ┌────▼────────────┐
 │ PLATFORM ADAPTERS + OSS IMPLEMENTATIONS (replaceable)               │ │ MODEL PROVIDERS │
 │ macOS · Windows · Linux · Chromium · whisper.cpp · sherpa-onnx ·    │ │ Anthropic ·     │
 │ OS accessibility APIs · git · external MCP servers · coding agents  │ │ OpenAI · Google │
 └─────────────────────────────────────────────────────────────────────┘ │ · Ollama · other│
                                                                         └─────────────────┘
 ┌────────────── LOCAL STORAGE (core is the only writer) ──────────────┐
 │ SQLite: tasks · plans · events/audit · grants · memory · settings    │
 │ Artifact store (files) · Secrets: OS keychain via SecretStore        │
 └──────────────────────────────────────────────────────────────────────┘
```

Key properties of the diagram:
- The renderer talks only to the shell main process, which relays to core. The renderer never reaches a worker, a model or the operating system.
- Core is the only component that holds policy, secrets and the database.
- Workers hold dangerous *abilities*; they hold no secrets, no policy and no database, and execute only what core has authorised.
- Model providers are called only by core, after the Context Builder has applied redaction and egress rules.

## 5. Process architecture

### 5.1 Processes

| # | Process | Runtime | Responsibilities | Privileges | Lifetime |
|---|---|---|---|---|---|
| 1 | **Shell main** | Electron main | Windows, tray, global shortcuts, native dialogs (including trusted-surface approvals), launch/supervise/attach to core, relay UI intents and events, host audio capture page, auto-update | User account; OS-granted app permissions (microphone). **No capability access, no secrets, no database.** | While app runs |
| 2 | **Renderer** (UI) and **audio page** | Chromium, sandboxed, context-isolated, no Node | Presentation, interaction, approvals, task/activity, memory and settings views. Audio page captures microphone only. | Only the narrow preload bridge. **No OS access, no network to arbitrary hosts, no remote content.** | Per window |
| 3 | **Core** | Pinned Node runtime, standalone | Everything in §6 | User account. Holds policy, secrets, database. Makes outbound model calls. | Independent of UI; may outlive windows for background tasks |
| 4 | **Browser worker** | Node + Chromium (via Playwright) | Web navigation and extraction | User account, **no secrets**, dedicated browser profile, network scoped by domain grants | On demand |
| 5 | **Computer worker** | Node + native add-ons | App/window control, input synthesis, screenshots, accessibility | User account + OS permissions (Accessibility, Screen Recording) held by this helper identity | On demand, exclusive input lock |
| 6 | **Terminal worker** | Node | Process execution, PTY sessions, git, coding-agent runs | User account, scrubbed environment, scoped working directories | On demand |
| 7 | **Voice worker** | Node + native speech engines | VAD, STT, TTS synthesis | Audio data only; no file or network access beyond model files | While voice enabled |
| 8 | **MCP host worker** | Node | Connects to external MCP servers; launches/supervises their processes | Scrubbed environment; per-server env allowlist; per-server secrets only if user binds them | While servers enabled |
| — | External processes | various | Ollama, coding agents, MCP servers, browsers | Not C0rva code; treated as untrusted integrations | Managed by workers |

### 5.2 Why these boundaries

| Boundary | Reason it exists | What it buys | What it costs |
|---|---|---|---|
| UI ↔ core | Core must run headless and survive the window; the UI renders untrusted-derived text | Independence, restart safety, mobile/CLI readiness, a compromised renderer cannot reach capabilities | IPC layer, serialisation |
| Core ↔ browser worker | Chromium parses hostile content; Playwright/Stagehand are large, fast-moving | Contains renderer exploits and library crashes; keeps secrets out | Process management |
| Core ↔ computer worker | Native add-ons (crash-prone), OS permission identity, exclusive device lock | Crash containment; a stable permission identity; kill switch | macOS permission prompts attach to this helper |
| Core ↔ terminal worker | Executes arbitrary programs; PTY native add-on | Crash containment; environment scrubbing; future OS sandboxing | Output streaming |
| Core ↔ voice worker | Real-time CPU load, native engines, privacy of audio | Core latency and stability | Audio plumbing |
| Core ↔ MCP host worker | Supervises untrusted third-party processes | Isolates hangs and misbehaviour; a place to apply sandbox profiles | One more process |

### 5.3 What is deliberately *not* a separate process

| Component | Where it lives | Why not isolated (now) |
|---|---|---|
| File operations | In-core provider | Simple, typed, fully policy-gated; separate process adds latency without OS sandboxing. Protected paths and path canonicalisation are the control. Revisit when OS sandboxing exists. |
| Memory, notify, task manager, planner, router, verifier | In core | Trusted C0rva logic. |
| Model provider adapters | In core | They need the API keys; isolating them would only move the secrets. Egress is controlled by the Context Builder and router. |
| Policy engine | In core | Must be the one place that decides. |

**Principle:** more processes mean more IPC, supervision and failure modes. A process boundary is added only when it contains a crash, a privilege, or untrusted content. See [ADR-002](adr/ADR-002-process-architecture.md).

### 5.4 Runtime decision

Core and workers run on a **pinned, bundled Node.js runtime** that is separate from Electron's. Reasons: core must run without Electron; native add-ons (SQLite driver, PTY, input) then target one ABI; core can restart and update independently; Electron's `runAsNode` fuse can stay disabled. Cost: a second runtime in the installer. Fallback: Electron `utilityProcess`. Validated by spike S5.

## 6. Core modules

| Module | Responsibility |
|---|---|
| **Client Gateway** | Authenticates clients (UI, CLI, later mobile), validates UI intents, serves event subscriptions with replay cursors |
| **Task Manager** | Task state machine, queue, priorities, resource locks, persistence, crash recovery ([TASK_ARCHITECTURE](TASK_ARCHITECTURE.md)) |
| **Understanding / Planner / Step Resolver** | Model-driven; produce Brief, Plan and *proposed* invocations; their output is validated C0rva data |
| **Context Builder** | Assembles model context from task state, observations and recalled memory; applies secret redaction and egress policy; records a manifest of what was sent |
| **Model Router** | Chooses provider and model per task profile ([MODEL_ARCHITECTURE](MODEL_ARCHITECTURE.md)) |
| **Capability Host** | Registry, provider resolution, the enforcement path (§7), authorisation tokens, schema validation, taint/redaction of results |
| **Policy Engine** | Pure, deterministic decisions; grants; approval requirements ([SECURITY_AND_PERMISSIONS](../security/SECURITY_AND_PERMISSIONS.md)) |
| **Grant Store** | Standing and task-scoped permissions, revocable |
| **Verifier** | Expectations, verifiers, evidence ([VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md)) |
| **Recovery Manager** | Failure classification and strategy selection |
| **Memory Service** | C0rva-owned memory ([MEMORY_ARCHITECTURE](MEMORY_ARCHITECTURE.md)) |
| **Audit/Event Service** | Append-only event log, redaction, projections for explanations |
| **Worker Supervisor** | Launch, handshake, heartbeat, restart, kill of workers |
| **Config & Secrets** | Settings; `SecretStore` interface over the OS keychain |
| **Platform Services** | Interfaces implemented per OS (paths, trash, notifier, app discovery, permissions probe, sandbox profiles, audio I/O) |

## 7. The enforcement path (single choke point)

Every effect — whether requested by a model-driven task, a routine, a CLI command or a direct user click — takes the same path inside the Capability Host. There is **no alternative route** to an effect; in-core providers are reachable only through the host, and workers execute only invocations carrying a valid authorisation.

```
Proposal (untrusted)          ← from model, user action, routine, client
  1. Validate        schema check against the operation's input schema
  2. Resolve         pick operation + provider (availability, preference, least privilege)
  3. Scope           canonicalise arguments into concrete scopes (real paths, origins, argv)
  4. Policy          deterministic decision from principal, op, scopes, data, taint, grants
  5. Approval        if required: trusted UI, bound to the invocation digest, single use
  6. Authorise       mint AuthorizedInvocation (digest, task, expiry, decision id, HMAC)
  7. Dispatch        in-core provider or worker; worker re-checks authorisation
  8. Execute         provider runs; progress/output events stream back
  9. Observe         validate output schema; label untrusted data; redact secrets; store artifacts
 10. Verify          run expectations through independent read operations
 11. Recover         classify failures; retry / alternate provider / replan / ask / stop
 (every step emits audit events)
```

Invariants (testable): no invocation without a recorded policy decision; approvals bind to the exact action digest; denied is denied (recovery never re-attempts a denied action by another route); a worker refuses unauthorised or altered invocations.

## 8. Module boundaries and dependency rules

The future repository is expected to be a workspace of packages. This is a **conceptual map**, not a committed layout, and it is finalised in M1.

| Package (conceptual) | Contains | May depend on |
|---|---|---|
| `protocol` | Zod schemas and types for every cross-boundary message, events, task/plan/capability descriptors | Zod only |
| `core` | Modules in §6 | `protocol`, interface packages |
| `capability-api` | Descriptor, provider and host interfaces | `protocol` |
| `providers/*` | Capability implementations (files, browser-playwright, browser-stagehand, terminal, computer-*, mcp-adapter...) | `capability-api`, **one named third-party library each** |
| `model-api` / `models/*` | Model provider interface; adapters (AI SDK, Ollama) | `protocol`; adapters import their SDK |
| `workers/*` | Worker entry points hosting providers | `providers/*`, `protocol` |
| `platform/*` | Per-OS implementations of Platform Services | OS APIs |
| `shell`, `ui` | Electron main/preload and the renderer | `protocol` only (client side) |

Rules enforced by automated checks in CI: third-party packages are imported only inside `providers/*`, `models/*`, `platform/*`, `shell`/`ui` and their documented adapters; `core` imports no provider or SDK; `ui` imports no core; workers import no core internals.

## 9. Data, configuration and secrets

### 9.1 What lives where

| Data | Location | Format | Notes |
|---|---|---|---|
| Settings (non-secret): UI prefs, provider endpoints, routing table, autonomy level | Config dir | JSON, schema-validated | Human-readable and exportable |
| Provider credentials, OAuth tokens, MCP server secrets | OS credential store via `SecretStore` | Opaque | **Never in SQLite, config files, logs, prompts, memory** |
| Permissions and grants | SQLite (`core.db`) | Tables | Audited; edits only through the policy/grant API |
| Tasks, plans, steps, approvals | SQLite (`core.db`) | Tables | Projection of events |
| Event log / audit | SQLite (`audit.db`, separate file) | Hash-chained rows | Separate so memory deletion never touches audit and vice versa |
| Memory (persistent) and history index | SQLite (`core.db`) with FTS | Tables | Inspectable, deletable, exportable |
| Artifacts: screenshots, downloaded files, command logs, page snapshots | Artifact dir | Files, referenced by id + hash | Retention-limited, per sensitivity |
| Diagnostic logs | Log dir | Rotating text | Technical, redacted; distinct from audit |
| Browser profile(s) | Data dir (dedicated) | Chromium profile | Not the user's own browser profile |
| Models (local weights) | Data dir / Ollama's store | Files | Tracked in the model register |

### 9.2 Directory conventions per OS

| Role | macOS | Windows | Linux (XDG) |
|---|---|---|---|
| Config | `~/Library/Application Support/C0rva/config` | `%APPDATA%\C0rva\config` | `~/.config/c0rva` |
| Data (db, memory, artifacts, profiles) | `~/Library/Application Support/C0rva/data` | `%LOCALAPPDATA%\C0rva\data` | `~/.local/share/c0rva` |
| Logs | `~/Library/Logs/C0rva` | `%LOCALAPPDATA%\C0rva\logs` | `~/.local/state/c0rva/log` |
| Cache | `~/Library/Caches/C0rva` | `%LOCALAPPDATA%\C0rva\cache` | `~/.cache/c0rva` |
| Runtime (socket, token) | per-user temp dir, mode 0700 | named pipe + user-only ACL | `$XDG_RUNTIME_DIR/c0rva` |

A **profile** concept (default profile only in v1) is built into paths so multi-profile can be added without migration. These directories are on the **protected-paths list**: no capability may read or write them except through core APIs, so a worker or a model-driven file operation cannot edit grants, audit or secrets.

### 9.3 Secrets

- `SecretStore` is a C0rva interface. Implementation target: the OS credential store (macOS Keychain, Windows Credential Manager/DPAPI, Linux Secret Service). The implementation library is **not yet chosen** (spike S6) because Electron's `safeStorage` is available only inside Electron's main process and core is deliberately standalone.
- Secrets are referenced by id (`secretRef`). Capability arguments may carry `secretRef`s; the host resolves them only at the last moment inside the authorised provider call. Secret values never enter model context, events, or memory.
- Context Builder and event writer run secret scanners (known stored values plus common credential patterns) as a second line of defence.
- Linux without a Secret Service (headless servers): the feature degrades honestly (provider keys via an explicit environment/file reference the user opts into) rather than falling back silently to plaintext.

### 9.4 Database decision (summary)

SQLite, single writer (core), WAL mode. Workers never open the database. Driver: `better-sqlite3`, pinned, behind a repository layer, provisionally; `node:sqlite` is the alternative pending spike S4. No ORM initially: numbered SQL migrations applied transactionally with a pre-migration backup, and Zod validation of rows at the repository boundary. See [ADR-010](adr/ADR-010-database.md).

## 10. Logging and auditability (summary)

Two separate streams. **Audit events** are product-level, structured, hash-chained, redacted and explain the story of every task. **Diagnostic logs** are technical and rotated. Details: [IPC_ARCHITECTURE](IPC_ARCHITECTURE.md) (event envelope) and [ADR-017](adr/ADR-017-audit-logging.md). The hash chain detects accidental corruption and tampering by components without file access; it does not defend against a privileged attacker already running as the user (see [THREAT_MODEL](../security/THREAT_MODEL.md)).

## 11. Cross-platform architecture

### 11.1 Layering
`core` contains no OS-specific code. OS differences sit behind **Platform Services** and capability **providers**. A provider declares, per operation and per platform, whether it is `supported`, `partial` or `unsupported`, and an **availability probe** reports the live state on this machine (for example "Screen Recording permission not granted", "Wayland session: input injection unavailable").

### 11.2 Initial platform position by capability

| Capability | macOS | Windows | Linux | Class |
|---|---|---|---|---|
| Files, memory, notify (core) | ✔ | ✔ | ✔ | Cross-platform |
| Terminal / process | ✔ (zsh/bash) | ✔ (PowerShell/cmd differences, ConPTY) | ✔ | Cross-platform with OS-specific shell handling |
| Git | ✔ if installed | ✔ if installed | ✔ if installed | Cross-platform (external dependency) |
| Browser | ✔ | ✔ | ✔ | Cross-platform |
| Computer: apps/windows | ✔ | ✔ | ✔ (varies by desktop environment) | Per-platform adapters |
| Computer: input/screen baseline | ✔ (needs Accessibility, Screen Recording) | ✔ (cannot control elevated windows) | ◐ X11 yes; **Wayland restricted** | Partially available |
| Computer: accessibility tree actions | Future (AX) | Future (UI Automation) | Future (AT-SPI) | Future, platform-specific |
| Voice: VAD/STT | ✔ | ✔ | ✔ | Cross-platform |
| Voice: TTS | OS-native | OS-native | OS-native (varies) | Per-platform baseline |
| Secrets | Keychain | Credential Manager | Secret Service (may be absent) | Per-platform |
| OS sandboxing of workers | Future | Future | Future | Platform-specific, not initial |
| Wake word | Future | Future | Future | Future work |

### 11.3 Tiering assumption
Design is cross-platform from day one and CI runs on all three from M1. **Assumption (owner to confirm):** macOS is the first platform for feature depth because it is the current development platform; Windows and Linux follow with documented gaps. This is a staffing and sequencing assumption, not an architectural limit.

## 12. Headless operation and the future mobile companion

The Client Gateway exposes one **client protocol** (UI intents and event subscriptions). The desktop UI, a future CLI and a future paired iPhone are all *clients* of that protocol with different authentication and permissions.

```
iPhone (future) ── secure paired link ──► Client Gateway (new transport) ┐
Desktop UI ─────── Electron IPC relay ──► Client Gateway (local)        ├─► Core
CLI / scripts ──── local socket ────────► Client Gateway (local)        ┘
```

Consequences already built into the design:
- Core has no dependency on Electron or any window.
- The client protocol contains no UI-framework concepts.
- Approvals, task control and event streams work for any authenticated client; policy can restrict what a given client may approve (for example a phone cannot approve R4 actions).
- No network listener exists by default. **No cloud architecture is introduced** for mobile; the pairing and transport design is deferred to M9.

## 13. Deliberately not built yet

| Not now | Why |
|---|---|
| Wake word ("Hey Corva") | Licensing and quality unresolved; push-to-talk first ([ADR-009](adr/ADR-009-voice-strategy.md)) |
| Mobile companion, remote access, pairing | M9; only the seams exist |
| Native accessibility adapters (AX/UIA/AT-SPI) | After the baseline works; spike S8 |
| UI-TARS or any GUI-model computer use | Later; proposal-only ([ADR-008](adr/ADR-008-computer-control.md)) |
| Communication capability (email, Teams, Slack) | After the core is proven; MCP is the interim path |
| Plugin marketplace / third-party capability SDK | Premature; MCP covers external tools |
| Exposing C0rva as an MCP server | Future, with its own threat model |
| OS-level worker sandboxing | Process separation first; sandbox spike S10 |
| Embedding/vector memory | FTS and structured recall first |
| Multi-user / multi-profile / cloud sync | Personal single-user desktop product first |
| Agent frameworks (LangGraph, Mastra) | C0rva owns orchestration |
| Financial transactions, purchases, credential entry by a model | Denied by hard rules in v1 |
| Auto-update channel design, telemetry | Needs an owner decision (see review document) |

## 14. Glossary

| Term | Meaning |
|---|---|
| **Client** | Anything that talks to core through the Client Gateway (UI, CLI, mobile) |
| **Principal** | Who a request is attributed to: the user (via a client/channel), a routine, or an external client. A model is never a principal. |
| **Task / Brief / Plan / Step** | The unit of work; its interpreted goal and success criteria; its ordered intents; one intent in the plan |
| **Proposal** | A model- or client-suggested concrete operation call; untrusted |
| **Operation / Capability** | One named action with a contract; a domain grouping of operations |
| **Provider** | A concrete implementation of some operations of a capability |
| **Worker** | A process hosting providers that need isolation |
| **Authorised invocation** | A proposal that passed policy (and approval if needed), bound to its digest |
| **Grant** | A standing or scoped permission |
| **Observation / Expectation / Verification** | Evidence gathered; a typed postcondition; the evaluated result |
| **Taint / provenance** | Marks that data came from an untrusted origin and may not carry instruction authority |
| **Platform adapter** | The per-OS implementation of a Platform Service or provider |
