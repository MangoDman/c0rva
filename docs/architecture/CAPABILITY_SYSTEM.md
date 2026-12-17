# C0rva Capability System

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Companion | [CAPABILITY_DESIGNS](CAPABILITY_DESIGNS.md) (per-capability design) · [ADR-004](adr/ADR-004-capability-abstraction.md) · [ADR-006](adr/ADR-006-mcp-role.md) |

**The capability interface belongs to C0rva, not to the underlying open-source dependency.** This document defines that interface.

---

## 1. Why capabilities are more than functions

A function signature says what can be called. C0rva also needs to know, before anything runs:

- what could go wrong and how bad it is (risk, side effects, reversibility),
- what permission it needs and over which resources (scopes),
- whether it can be stopped, retried or undone,
- how to confirm that it worked (verification),
- whether it works on this machine right now (platform, availability).

Therefore the unit of the system is the **operation descriptor**: a typed, self-describing contract that the Capability Host can enforce *without knowing which library implements it*.

## 2. Vocabulary

| Term | Definition |
|---|---|
| **Capability** | A named domain of related operations (for example `files`, `browser`). A namespace and an ownership unit — not a class an implementation must extend. |
| **Operation** | One action with a contract, identified as `capability.operation` plus a contract version (for example `files.write@1`). |
| **Operation descriptor** | The declarative contract for an operation (§3). Owned by C0rva. |
| **Provider** | A concrete implementation of **a subset of operations** of one or more capabilities. A provider declares which operations it implements and where it runs (in core or in a worker). |
| **Platform adapter** | The OS-specific part of a provider or Platform Service. |
| **Capability Host** | Core module holding the registry and executing the enforcement path. |

A capability is therefore an *interface plus metadata*, many providers can implement an operation, and a provider may implement only part of a capability. Availability is per operation, per platform, per moment.

## 3. The operation descriptor

Every field below is part of the contract. A descriptor is rejected at registration if a required field is missing.

| Field | Meaning | Used by |
|---|---|---|
| **id / version** | `capability.operation@major`; breaking changes bump major | Registry, planner, tests |
| **title, description** | Human and planner-facing text written by C0rva (for external MCP tools this text is *untrusted data*; see §8) | Planner, approval UI |
| **inputSchema** | Zod schema; arguments are validated before anything else | Host, model tool definitions |
| **outputSchema** | Zod schema; results are validated on return | Host |
| **scopeTemplates** | The resources the operation touches, expressed as templates over the arguments, for example `fs.read:{path}`, `net.origin:{url}`, `app:{bundleId}`, `exec:{program}` | Scope resolution, policy, grants |
| **requiredPermissions** | Permission kinds the principal must hold for these scopes | Policy |
| **sideEffect** | `none` · `local-write` · `process-exec` · `external-write` · `communicate` · `system-change` | Policy, UI |
| **defaultRisk** | Floor risk class R0–R4. Policy may raise it from arguments; nothing may lower it. | Policy |
| **reversibility** | `reversible` (built-in undo) · `compensable` (undo recorded, may be partial) · `irreversible` | Policy, recovery |
| **dataEffects** | Data classes read/written (S0–S3) and **egress** (does data leave the machine, to whom) | Policy, egress control |
| **idempotency** | `idempotent` · `idempotent-with-key` · `non-idempotent` | Recovery (retry safety) |
| **cancellation** | `none` · `cooperative` · `safe-abort` · `kill-ok`, with expected cleanup | Task manager |
| **timeouts** | Default and maximum execution time; idle limit | Host |
| **concurrency** | Resource locks required (for example `input-device`, `foreground-window`) | Task manager |
| **observations** | What evidence the operation emits (artifacts, state snapshots) | Verifier |
| **verification** | Default expectation templates (for example "file exists with hash H") and a note if *unverifiable* | Verifier |
| **failureModes** | Enumerated error codes mapped to the failure taxonomy, each with `sideEffectState` (`none`/`partial`/`unknown`/`complete`) | Recovery |
| **platformSupport** | Per OS: `supported` · `partial(reason)` · `unsupported` | Registry, UI |
| **availabilityProbe** | A cheap check reporting live availability (permissions, binaries, session type) | Host, UI |
| **trustOfOutput** | Whether the output carries untrusted content (default: yes for anything from outside C0rva) | Taint labelling |

A descriptor is **data**; the same descriptor drives schema validation, model tool definitions, approval rendering, policy, verification and documentation. Provider code never self-reports risk.

## 4. Provider interface (conceptual)

A provider offers four things; the exact signatures are decided in M1.

| Member | Purpose |
|---|---|
| `describe()` | Returns the descriptors of the operations it implements, with platform support |
| `probe()` | Live availability and health, including missing OS permissions |
| `invoke(authorisedInvocation, context)` | Executes one operation; emits progress, output and observation events; returns a typed result or a classified error |
| `cancel(invocationId, mode)` | Cooperative or forced cancellation with an outcome report |

A provider runs **either in core or inside a worker**. The Capability Host treats both identically; location is metadata.

## 5. Multiple implementations behind one operation

For an operation, the host builds the candidate list: providers that declare it, on this platform, with a passing probe. It ranks by:

1. **Policy obligations** — a provider that can satisfy required obligations (for example "run sandboxed") beats one that cannot.
2. **Least privilege** — the less powerful method is preferred (structured API before accessibility before raw input before vision).
3. **User preference** — explicit user or settings choice.
4. **Reliability record** — recent success from audit data.
5. **Locality/cost** — local before remote where equivalent.

The chosen provider and the reasons are recorded in the audit. Policy is re-evaluated per provider because providers can differ in effective risk (for example one sends data off-machine).

All providers of an operation must return the **same output schema**. Provider-specific extras go in a clearly separate `extensions` field that the core never depends on. A shared **contract test suite** per capability (run against every provider and against a fake) is what keeps "swappable" true.

Examples (not exhaustive):

```
files.*          ── in-core provider (Node fs + path policy)
browser.*        ── Playwright provider (deterministic) 
                 └─ Stagehand provider (resolves fuzzy intent into *proposed* actions / extraction)
computer.apps.*  ── macOS adapter · Windows adapter · Linux adapter
computer.input.* ── nut.js-fork provider · (future) native per-OS providers
computer.gui.*   ── (future) vision-model proposal providers (UI-TARS, provider computer-use models)
terminal.*       ── process provider (execa) · PTY provider (node-pty)
code.agent.*     ── Codex · Goose · opencode · Open Interpreter · Claude Agent SDK
ext.*            ── MCP adapter provider (each external tool becomes an operation)
```

## 6. Initial capability set

The audit and brief offered a long list of example names. The correct initial abstraction is smaller and chosen by **risk and ownership**, not by library:

| Capability | Operations (initial intent) | Runs in | Notes |
|---|---|---|---|
| `files` | stat, list, search, read, create, write, move, copy, **trash**, restore-from-trash, watch | Core | Permanent deletion is a separate R4 operation, denied by default |
| `terminal` | `run` (argv, no shell), `runShell` (explicit shell string, higher risk), session open/write/read/close (PTY) | Terminal worker | PTY sessions are higher risk than `run` |
| `git` | status, diff, log, branch, add, commit, fetch, pull, push, worktree create/remove, clone | Terminal worker | Typed operations over the system `git`, **not** a raw command passthrough; destructive variants are separate R3/R4 operations |
| `browser` | session open/close, navigate, observe (accessibility snapshot, text, screenshot), click, type, select, scroll, wait, extract, download, upload, tabs | Browser worker | See [CAPABILITY_DESIGNS](CAPABILITY_DESIGNS.md) §4 |
| `computer` | Groups: `apps` (list, open, openUrl, focus, quit), `windows`, `screen` (screenshot, read), `input` (keyboard, mouse, scroll), `clipboard`, later `ui` (accessibility-tree observe/act) | Computer worker | One capability, groups with sharply different risk; a provider may implement only some groups |
| `code.agent` | run a coding task in a scoped workspace, stream events, report diff | Terminal worker | Delegation to an external agent; its output is a *proposal of changes* C0rva reviews |
| `memory` | recall, propose, commit, inspect, correct, delete, export | Core | Core-native; writes follow memory policy |
| `notify` | show notification, request-attention | Core (delegates to shell or OS adapter) | Also the channel for background approval prompts |
| `web` | HTTP fetch and search without scripting or cookies | Browser worker | **Deferred to M6**; reuses domain policy and SSRF guard |
| `ext.*` | One operation per adapted external MCP tool | MCP host worker | **Not a peer capability**; see §8 |

**Not capabilities:**
- **Voice** is an *interaction channel* for Corva (speech in/out), not something the planner invokes. Its engines sit behind `VoiceActivityDetector`, `SpeechRecognizer`, `SpeechSynthesizer` and (future) `WakeWordDetector` interfaces in the voice worker.
- **Models** are reached through the separate `ModelProvider` API ([MODEL_ARCHITECTURE](MODEL_ARCHITECTURE.md)), not the capability host, because they carry different concerns (egress, cost, data policy).
- **A generic `MCPCapability`** is rejected: it would make "whatever the server says" a first-class peer. MCP is a provider *source* (§8).

### Why `computer` is split into groups
Listing windows, opening an app, typing a password into the frontmost window and reading the whole screen differ by orders of magnitude in risk and in OS permission needs. Groups let policy, grants, availability probes and providers be expressed at the right granularity while still presenting one capability to the user ("computer control").

## 7. The Capability Host

The host is the only caller of providers. Besides the enforcement path ([SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) §7) it provides:

| Function | Description |
|---|---|
| **Registry** | Descriptors, providers, platform support, live availability; queried by the planner so it plans only with what exists on this machine |
| **Tool definition export** | Derives model-facing tool definitions from descriptors (JSON Schema from Zod). The model sees only descriptor-defined operations, never raw provider APIs. |
| **Digest** | Canonical hash of an invocation (operation, resolved arguments, scopes, provider class) used to bind approvals and authorisations |
| **Authorisation** | Mints and verifies `AuthorizedInvocation` tokens (single-use, short-lived, HMAC with a per-worker-launch key) |
| **Output handling** | Validates output, labels provenance/taint, redacts secrets, moves bulk data to the artifact store |
| **Locks and quotas** | Resource locks (for example one controller of mouse/keyboard), rate limits, concurrency caps |
| **Health** | Worker/provider liveness; availability changes emit events |

## 8. MCP versus C0rva capability

**MCP is an integration protocol. A C0rva capability is a governed, verifiable operation contract.** They are different things, and MCP does not become the internal contract.

### 8.1 Why MCP is not the internal contract

| Needed by C0rva | In MCP? |
|---|---|
| Risk class, side-effect class, reversibility | Only advisory hints (`readOnlyHint`, `destructiveHint`), supplied by the server and therefore untrusted |
| Scope templates (which path/origin/app) | No — arguments are opaque to the protocol |
| Verification expectations | No |
| Cancellation semantics and cleanup | Limited |
| Platform availability and OS-permission probes | No |
| Trusted descriptions | Descriptions are server-authored and can carry injected instructions ("tool poisoning") |
| Contract stability pinned by us | Servers can change tool definitions between sessions |

Using MCP internally would mean C0rva's safety properties depend on what each tool's author chose to declare.

### 8.2 The boundary

```
C0rva Capability / Operation   =  governed contract: owned descriptor, policy, verification, provider-agnostic
MCP Tool                       =  a remote procedure advertised by an external server
MCP adapter provider           =  the translator: MCP Tool ──► C0rva operation (ext.<server>.<tool>) with an
                                  adapter-owned descriptor whose risk fields come from C0rva, not the server
```

### 8.3 Lifecycle of an MCP tool

| Phase | What happens | Control |
|---|---|---|
| **Registration** | The user explicitly adds a server (command, args, version/hash pin, env allowlist). No auto-install, no discovery from the internet. | Explicit user action; server recorded with a trust level (`untrusted` by default) |
| **Connection** | The MCP host worker launches/supervises the server process with a scrubbed environment (and, later, an OS sandbox profile). Server-initiated **sampling** (the server asking C0rva's model to generate) is **disabled by default**; elicitation is shown as untrusted UI. | Worker isolation; capability flags off by default |
| **Discovery** | Tool list fetched; each tool's name, description and schema are hashed and **pinned**. Any later change flags the server "definition changed" and disables its tools until the user re-approves (defence against rug-pulls). | Pinning and diff |
| **Registration as operations** | Each tool becomes `ext.<server>.<tool>` with an adapter-built descriptor: input schema from the server (validated structurally), `defaultRisk = R3` (unknown external effect), `sideEffect = external-write` unless the user/curated profile says otherwise, `verification = unverifiable by default`, output `trustOfOutput = untrusted`. Server hints may *raise* risk, never lower it. | Ratchet rule |
| **Permissioning** | Policy treats `ext.*` like any operation. Defaults: ask on first use per task; the user may grant a standing grant for *that server version and tool*, optionally with argument constraints. | Grants |
| **Invocation** | Through the enforcement path. Arguments validated against the pinned schema; output size and time capped. | Host + worker |
| **Monitoring** | Every call audited; anomaly signals: unexpected definition change, output flood, unusual error rate, process exit; the server can be killed and disabled. | Audit + supervisor |
| **Verification** | Cannot be verified through MCP itself. For R2+ operations the plan must name an independent verification via another capability (for example read the file the tool claims to have written) or the result is reported as "unverified"; R3+ unverified results need user confirmation of outcome. | Verifier |

Descriptions from servers are shown to the model as **delimited untrusted data**, never concatenated into system instructions. MCP resources and prompts are data, not instructions. Roots are never granted wider than the task scope.

### 8.4 Future: C0rva as an MCP server
Allowed in principle for external agents to request C0rva operations. It would be a client of the same enforcement path with its own principal type and a dedicated threat model. **Not in scope before the core is proven.**

## 9. Platform support and availability

| Concept | Rule |
|---|---|
| `platformSupport` | Static per descriptor/provider/OS |
| `availabilityProbe` | Dynamic, includes missing OS permissions and unsupported sessions (for example Wayland) |
| Planner | Receives only available operations plus a list of *known unavailable* ones with reasons so Corva can explain limits honestly |
| UI | Shows capability status and how to fix it (for example "grant Screen Recording") |

## 10. Rules for adding a capability or provider

1. Write the descriptor first; get it reviewed against §3 (risk, scopes, verification, failure modes).
2. Add contract tests and a fake provider.
3. Implement the provider behind the descriptor in an adapter package; third-party imports stay inside it.
4. Document the dependency under the [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md) gates.
5. Add threat-model entries if it can execute, write, send or control.
6. A capability without a milestone that needs it is documented, not coded.
