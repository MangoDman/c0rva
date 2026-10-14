# C0rva Architecture Decisions

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Purpose | Index of architecture decisions, the ratified open-source position, and what is deferred |

All ADRs below are **Proposed**. They become **Accepted** when the owner approves M0b. Until then, the audit remains the baseline and nothing is implemented.

## 1. Decisions carried over from the earlier scaffold

These four principles pre-date M0b and are preserved; they now have concrete mechanisms.

| Principle | Realised by |
|---|---|
| Local-first by default | Local core, local storage, egress policy and Context Builder, local-only mode, local models ([MODEL_ARCHITECTURE](MODEL_ARCHITECTURE.md)) |
| Capability-based composition | Operation descriptors, providers, capability host ([ADR-004](adr/ADR-004-capability-abstraction.md)) |
| Explicit control and permissioning | Policy engine, grants, approvals ([ADR-012](adr/ADR-012-security-and-policy-model.md)) |
| Observability over opacity | Event/audit model and explanation views ([ADR-017](adr/ADR-017-audit-logging.md)) |

## 2. ADR index

| ADR | Decision (one line) | Spike |
|---|---|---|
| [001](adr/ADR-001-desktop-framework.md) | **Electron** as a thin, replaceable shell; Tauri not chosen (core is Node regardless) | S5, S12 |
| [002](adr/ADR-002-process-architecture.md) | Sandboxed renderer ↔ shell relay ↔ **standalone Node core** ↔ **five workers** (browser, computer, terminal, voice, MCP host); files/memory/model adapters in core | S5 |
| [003](adr/ADR-003-ipc.md) | Closed **UI intents**; relay through main; owner-only socket/pipe; stdio to workers; **digest-bound signed invocations**; Zod at every boundary | S5 |
| [004](adr/ADR-004-capability-abstraction.md) | **Operation descriptors** + providers + one enforcement path; voice/models/MCP are not peer capabilities | — |
| [005](adr/ADR-005-model-provider-abstraction.md) | C0rva `ModelProvider`, deterministic router, Context Builder; **AI SDK wrapped** in adapters; direct adapters allowed | S14 |
| [006](adr/ADR-006-mcp-role.md) | MCP SDK **adopted** as integration protocol; tools adapted to R3-by-default operations; **not** the internal contract | S6b |
| [007](adr/ADR-007-browser-architecture.md) | **Playwright executes; Stagehand proposes/extracts only**; dedicated profile; origin-scoped | S3 |
| [008](adr/ADR-008-computer-control.md) | Layered method ladder; nut.js fork quarantined baseline; native adapters later; **GUI models propose only** | S1, S8, S9 |
| [009](adr/ADR-009-voice-strategy.md) | **Push-to-talk first**; wake word deferred behind a gate; whisper.cpp/sherpa-onnx decided by spike; OS-native TTS | S2, S7 |
| [010](adr/ADR-010-database.md) | **SQLite**, single writer, `better-sqlite3` provisional, two files, no ORM yet | S4 |
| [011](adr/ADR-011-memory-ownership.md) | **C0rva-owned memory**; models propose; user consent; hard delete; no memory-based permissions | — |
| [012](adr/ADR-012-security-and-policy-model.md) | Deterministic policy engine; risk classes ≠ decisions; ratchet; exposure tightening; hard rules; trusted-surface approvals | S10, S13 |
| [013](adr/ADR-013-dependency-governance.md) | 10-point adoption gate; licence allow/deny lists; registers; supply-chain controls | — |
| [014](adr/ADR-014-terminal-architecture.md) | Structured commands; proposed vs authorised; staged sandboxing; typed git | S10 |
| [015](adr/ADR-015-task-lifecycle.md) | Nested task/step machines; Waiting-with-reason; plan-then-adapt; V0–V3 verification; taxonomy-driven recovery | S11 |
| [016](adr/ADR-016-config-and-secrets.md) | OS credential store via `SecretStore`; never plaintext; secrets by reference | S6 |
| [017](adr/ADR-017-audit-logging.md) | One structured, hash-chained, redacted event model with explanation projections | S4 |

## 3. Summary of the ratified architecture

1. C0rva owns intelligence, orchestration, policy, verification, memory, task model and product experience; open source is replaceable capability underneath C0rva interfaces.
2. C0rva is a **proprietary commercial product**; dependencies must fit that.
3. The UI is a **thin sandboxed renderer** in an Electron shell; **core is a headless-capable Node service**.
4. Risky capabilities run in **separate workers that hold abilities but no authority**.
5. **One enforcement path** governs every effect; the **model only proposes**.
6. Capabilities are **governed operation contracts** (descriptors), implemented by interchangeable providers.
7. **MCP is a provider source**, not the contract.
8. Tasks are **nested state machines** with first-class **verification** (assurance-levelled) and **recovery** (taxonomy-driven).
9. Memory is **user-controlled**, consent-based and C0rva-owned.
10. Security rests on policy, scoped grants, exposure tightening, hard rules and trusted-surface approvals — **not** on model behaviour.
11. Dependencies pass a **gate** and sit behind interfaces; the model register covers weights.
12. Wake word, mobile, native accessibility, GUI models, communication, OS sandboxing and embeddings are **deliberately later**.

## 4. Open-source position (baseline: the audit)

**No audit classification has been changed.** M0b adds *constraints on how* certain dependencies are used, shown as refinements. Full per-project reasoning remains in [OPEN_SOURCE_REUSE_AUDIT](../research/OPEN_SOURCE_REUSE_AUDIT.md) and [DEPENDENCY_DECISION_MATRIX](../research/DEPENDENCY_DECISION_MATRIX.md).

### ADOPT
| Project | Where it lives | M0b note |
|---|---|---|
| MCP TypeScript SDK | MCP adapter in the MCP host worker | Integration only; sampling off; not the internal contract (ADR-006) |
| Playwright | Browser worker | Execution foundation (ADR-007) |
| Zod | `protocol` and all boundaries | Also generates JSON Schema for model tool definitions (conversion fidelity checked in S14) |
| node-pty | Terminal worker (interactive sessions) | Native add-on, gated |
| xterm.js | UI only | Read-only mirror of output |
| execa | Terminal worker | argv-only execution |
| SQLite driver (`better-sqlite3` provisional; `node:sqlite` alternative) | Core persistence layer | S4 decides |
| Electron | Shell | Thin host (ADR-001) |
| Silero VAD model | Voice worker | Licence to verify before shipping |
| OS-native TTS | Voice worker | Baseline |

### WRAP
| Project | Interface | M0b note |
|---|---|---|
| Vercel AI SDK | `ModelProvider` adapters | First adapter family; direct adapters allowed (ADR-005) |
| Ollama | `ModelProvider` | Local models |
| llama.cpp | `ModelProvider` via server | Later |
| Stagehand | `BrowserCapability` proposal/extraction | **Propose-only**; telemetry/cloud off (S3) |
| whisper.cpp / sherpa-onnx | `SpeechRecognizer` (and VAD/KWS for sherpa) | S2 chooses; both wrapped |
| nut.js community fork | `InputDriver`, `ScreenObserver` | Quarantined in computer worker; S1 gate; **[LR L1]** |
| UI-TARS SDK | `GuiAgentProvider` | Later, proposal-only (S9) |
| System `git` | `git` capability | Typed operations; hardened profile |
| Coding agents (Codex, Goose, opencode, Open Interpreter, Claude Agent SDK) | `code.agent` | External processes in isolated worktrees; Claude Agent SDK **[LR L2]** |
| Peekaboo | macOS `ScreenObserver` helper | Later; STUDY now |

### FORK
None. Any fork requires an ADR and licence review (DEPENDENCY_POLICY §2).

### STUDY
Dodaios, OpenDex (`aviarytech/jarvis`), jev-voice, OpenClaw, mem0, Letta, LangGraph JS, Mastra, browser-use, trycua/cua, Terminator, Playwright MCP, isomorphic-git, Tauri (alternative), Kokoro (spike candidate), Drizzle (optional), MCP reference servers, UI-TARS desktop *app*, openWakeWord training approach. Clean-room rule applies (DEPENDENCY_POLICY §4.7).

### AVOID
`awesome-jev` (not applicable), `134ertel/jarvis` (no licence), Screenpipe (commercial licence), LiteLLM, pyautogui, Piper (archived), `piper1-gpl` (GPL-3.0), openWakeWord **pretrained models** (non-commercial), Porcupine as the default (proprietary engine, vendor key). Unchanged from the audit.

### Refinements to how the audit's choices are used
| # | Audit position | M0b refinement |
|---|---|---|
| 1 | SQLite driver: `better-sqlite3` or `node:sqlite` | `better-sqlite3` is the provisional default; S4 decides |
| 2 | Model SDK: AI SDK or direct SDKs | AI SDK wrapped first; direct adapters permitted per provider |
| 3 | Stagehand WRAP as AI browser layer | Constrained to propose/extract; execution by Playwright |
| 4 | Node runtime "Electron-bundled for the shell; same major for the daemon" | Core runs on its **own pinned Node**; Electron fuses keep `runAsNode` off; `utilityProcess` is the fallback |
| 5 | Drizzle optional | Not adopted initially |
| 6 | Audit §12.2 showed UI↔main IPC and main↔core JSON-RPC | Renderer sends **closed intents** to main; main relays to core; the shell is not a logic layer |
| 7 | nut.js WRAP | Quarantined in the computer worker with a replacement plan; computer capability grouped by risk |

### New dependency needs not covered by the audit
See [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md) §10: native keyring access, trash support, audio capture path, logging, packaging/updater, SBOM/licence tools, sanitisers. None is chosen.

## 5. Deliberately deferred

| Item | Revisit at |
|---|---|
| Wake word | After the ADR-009 gate is satisfied |
| Mobile companion and remote transport | M9 |
| Native accessibility providers | After S8 |
| GUI models | After S9 |
| Communication capability | After core proven; MCP interim |
| `web` capability | M6 |
| OS-level sandboxing | After S10 |
| Embeddings/vector memory | After M5 with evidence |
| Routines/scheduled tasks | After M4 |
| C0rva as an MCP server | After core proven |
| At-rest encryption beyond OS | If threat model requires |
| Telemetry, auto-update policy, crash reporting | Owner decision; default off |
| Plugin/third-party provider SDK | Not planned |

## 6. ADR template

Each ADR contains: **Status · Context · Decision · Alternatives considered · Reasoning · Consequences · Future reconsideration criteria.** A new ADR is required for: adding a T1 dependency, changing a boundary, relaxing a hard rule, any FORK, or any exception to the dependency policy.
