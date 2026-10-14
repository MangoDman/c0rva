# C0rva IPC Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-003](adr/ADR-003-ipc.md) |
| Companion | [SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) §5 · [THREAT_MODEL](../security/THREAT_MODEL.md) |

This document defines how Renderer → Shell → Core → Workers communicate. It states design rules and message structure; schemas are written in M1.

---

## 1. Channels

| # | Channel | Parties | Transport | Trust of the far side |
|---|---|---|---|---|
| C1 | **UI bridge** | Renderer ↔ Shell main | Electron IPC through a context-isolated preload exposing a minimal API | **Untrusted** (renders content derived from untrusted sources) |
| C2 | **Client link** | Shell main ↔ Core (also CLI and future clients ↔ Core) | Unix domain socket (macOS/Linux) or named pipe (Windows) in a per-user directory; length-prefixed JSON frames | Authenticated user client; privileges depend on client type |
| C3 | **Worker link** | Core ↔ each Worker | Child-process stdio pipes (stdin/stdout), length-prefixed JSON frames; stderr is diagnostic only | Worker is **semi-trusted**: C0rva code, but it processes hostile data and can be compromised |
| C4 | **Bulk data** | Any ↔ Core | Files in the per-task artifact directory, passed by **reference (id + hash + size)**, never inline | Content untrusted |

The renderer **never** talks to core or a worker directly. The shell main process is a relay with schema validation and no logic.

```
Renderer ──C1──► Shell main ──C2──► Core ──C3──► Worker
   ▲                │                 │              │
   └──── events ────┴──── events ◄────┴── events ◄───┘
```

## 2. Core principle: renderer messages are intents, never actions

The renderer can send only a **closed set of UI intents**. None of them names a capability, a provider, a path to execute, a command or a worker. Core maps intents to domain actions and authorises them.

| Intent | Effect |
|---|---|
| `task.submit` | Create a task from text/voice transcript plus context references (selection ids, attachments) |
| `task.cancel`, `task.pause`, `task.resume` | Control a task |
| `task.answer` | Answer a clarifying question |
| `approval.respond` | Respond to an approval request by `approvalId` with approve/deny/scope option; core checks it against the pending request |
| `grant.list`, `grant.revoke`, `grant.create` (constrained) | Manage standing permissions (creation limited to user-initiated forms core can validate) |
| `memory.list`, `memory.get`, `memory.correct`, `memory.delete`, `memory.export`, `memory.confirmSuggestion` | Memory control |
| `settings.get`, `settings.update` (validated keys only) | Settings; security-relevant keys need elevated confirmation |
| `task.list`, `task.get`, `events.subscribe(cursor)` | Read state |
| `voice.start`, `voice.stop` | Push-to-talk control (audio frames travel on a dedicated stream, not intents) |

**There is no intent that executes an operation.** User-initiated direct actions in the UI (for example "restore from trash") are intents that core translates into a normal, policy-checked invocation with the user as principal.

## 3. Message model

All messages on C2 and C3 share one envelope, defined as a Zod schema in the `protocol` package. Messages that fail validation are rejected.

| Field | Meaning |
|---|---|
| `v` | Protocol version (major.minor); incompatible majors are refused at handshake |
| `kind` | `request` · `response` · `event` · `cancel` · `ack` · `heartbeat` · `hello` |
| `id` | Message id (time-sortable, unique per sender) |
| `replyTo` | For responses: the request id |
| `traceId` | Correlates all messages from one user action |
| `taskId`, `stepId`, `invocationId` | Context ids where applicable |
| `type` | Message type name, for example `invoke`, `intent.task.submit`, `event.task.updated` |
| `ts` | Sender timestamp |
| `seq` | Per-stream sequence number for events and chunks |
| `deadline` | Absolute deadline for requests (workers and core both enforce it) |
| `auth` | Where required: the authorisation token (§6) |
| `payload` | Type-specific body, validated by the schema for `type` |
| `error` | In responses: structured error (§9) |

### Message catalogue (conceptual)

| Direction | Types |
|---|---|
| Core → Worker | `hello` (handshake), `invoke` (carries the `AuthorizedInvocation`), `cancel`, `probe`, `shutdown`, `config.update` (non-secret) |
| Worker → Core | `hello.ack`, `invoke.result`, `invoke.error`, `event.progress`, `event.output` (stdout/stderr/log chunk), `event.observation` (artifact ref), `heartbeat`, `probe.result`, `event.availability` |
| Client → Core | The UI intents (§2), `events.subscribe`, `stream.audio` (voice frames) |
| Core → Client | `event.task.updated`, `event.plan.updated`, `event.approval.requested`, `event.approval.resolved`, `event.output` (streamed command/model text), `event.memory.suggested`, `event.notice`, `event.availability`, `event.verification`, `event.report` |

## 4. Authentication between processes

| Link | Mechanism |
|---|---|
| **Renderer → Main** | Electron's `contextIsolation` and sandbox; preload exposes only `send(intent)` and `subscribe`. Main validates that the sender is the app's own frame (origin check on the packaged-asset protocol), validates the intent schema, and rejects everything else. No `nodeIntegration`, no `remote`, no webviews, navigation and new windows denied. |
| **Main/CLI/other client → Core** | Socket/pipe lives in a per-user directory with owner-only permissions (0700 directory; 0600 token file; user-only ACL on Windows). The client presents a **random per-core-launch token** read from the token file (or passed by the shell that launched core). Handshake declares client type and protocol version; core records a `clientId` and applies per-client-type privileges. No TCP listener by default. |
| **Core → Worker** | Core spawns the worker, so the pipes are inherently bound to the child. Handshake: core sends `hello` with a one-time nonce and the worker's **session key** (random 256-bit, delivered over the inherited pipe, not argv or environment); worker echoes the nonce with its kind and version. The session key authenticates `AuthorizedInvocation` tokens (§6). A worker that fails the handshake within a timeout is killed. |
| **Worker → Worker** | Not permitted. Workers do not talk to each other; coordination is through core. |
| **Future remote client** | Separate transport with mutual device authentication, designed in M9; terminates in the Client Gateway like any client. |

## 5. Validation and untrusted input

- **Every boundary validates with Zod**: at the shell relay, at core's gateway, at core when receiving worker messages, and at workers when receiving invocations.
- Unknown `type`, unknown fields in strict objects, oversized frames (initial limit: 1 MiB control frames; larger data by artifact reference), invalid UTF-8, excess nesting depth, and out-of-order handshakes are rejected.
- Worker output is **data from a possibly compromised component**: core validates `invoke.result` against the operation's output schema and treats its content as untrusted.
- Repeated malformed messages (initial: 5 within a minute) cause disconnect (clients) or kill/restart plus a security event (workers).

## 6. Authorising invocations (defence in depth)

The core's policy decision alone is not enough if a worker could be tricked into running something else. Therefore:

1. The Capability Host computes the **digest** of the invocation (operation, resolved arguments, scopes, provider class).
2. After policy (and approval), core mints an **AuthorizedInvocation**: `{invocationId, digest, taskId, operation, expiry, decisionId, obligations}` plus an **HMAC** with the worker's session key.
3. The worker verifies the HMAC, the expiry, that it has not executed this `invocationId` before, and **recomputes the digest from the arguments it received**. Any mismatch → refuse, event `security.anomaly`.
4. For terminal and computer workers the worker also re-checks critical scope facts itself (working directory inside the granted scope; target window identity).

Tokens are single-use and short-lived (initial: 60 seconds from minting to start; extended only for queued tasks via re-mint). A compromised renderer cannot mint tokens (no key). A compromised worker cannot forge tokens for another worker (different key).

## 7. Requests, IDs, replay and idempotency

| Concern | Design |
|---|---|
| **Request ids** | Unique per sender; responses carry `replyTo`. Core keeps a short window (initial 10 minutes) of seen ids per connection; a duplicate request returns the cached response or a `DUPLICATE` error and is never re-executed. |
| **Task ids / invocation ids** | Assigned by core. Clients cannot choose them. |
| **Invocation replay** | Worker refuses a previously executed `invocationId` even with a valid token. A **retry is a new invocation with a new id and a fresh authorisation** (so retries re-pass policy). |
| **Idempotency keys** | For idempotent-with-key operations, retries reuse the key so the target system can deduplicate. |
| **Approvals** | Bound to the digest, single-use, expiring (initial: 10 minutes for foreground, longer with an explicit setting for background). Responding twice is ignored. |
| **Event replay** | Events carry per-stream `seq`; clients subscribe with a `cursor` and receive a gap-free replay from the audit log, so a restarted UI reconstructs state. |

## 8. Streaming, progress, backpressure

| Stream | Design |
|---|---|
| **Progress** | `event.progress` with optional fraction and message; coalesced by the sender if too frequent |
| **Output (stdout/stderr, model text)** | Chunked with `seq`; a bounded in-memory ring buffer per invocation; overflow spills to an artifact file and a `truncated` marker; core throttles forwarding to clients (initial: ≤30 updates/s) |
| **Backpressure** | Workers pause reading from child processes when the write buffer for the pipe to core is full; core acknowledges chunks in windows; a stalled consumer triggers drop-oldest for progress and spill-to-file for output |
| **Heartbeats** | Workers send heartbeats during long invocations; missing heartbeats (initial: 3 intervals) mark the invocation hung |
| **Audio** | Voice frames use a dedicated bounded stream with explicit start/stop; never retained unless the user opted in |

## 9. Errors

Structured error object:

| Field | Meaning |
|---|---|
| `code` | Stable machine code (for example `POLICY_DENIED`, `APPROVAL_EXPIRED`, `WORKER_CRASHED`, `TIMEOUT`, `PROTOCOL_ERROR`, `VALIDATION_FAILED`, `UNAVAILABLE`, `CANCELLED`) |
| `class` | Failure taxonomy class ([VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md)) |
| `message` | Safe, user-presentable text (no secrets, no paths beyond what the user already knows) |
| `retryable` | Whether automatic retry is reasonable |
| **`sideEffectState`** | `none` · `partial` · `unknown` · `complete` — the most important field for recovery |
| `details` | Redacted diagnostic data; never shown verbatim to a model without the Context Builder |

## 10. Cancellation and timeouts

| Mechanism | Design |
|---|---|
| **Cancel** | `cancel{target, mode: cooperative|force, graceMs}`. Worker replies with an outcome: `not_started`, `aborted_clean`, `aborted_partial`, `completed_before_cancel`. No reply within the grace period → core kills the process or process tree and records `sideEffectState: unknown`. |
| **Deadlines** | Requests carry an absolute `deadline`. Core enforces it independently; a worker that ignores it is killed. |
| **Three timers** | Queue wait, execution deadline, idle (no progress/heartbeat) |
| **Approval timeouts** | Pending approvals expire; expiry is an event and resolves the step according to policy (task waits or the step is skipped) |
| **Shutdown** | `shutdown` message with grace; then kill |

## 11. Worker crash and restart

1. Supervisor detects exit, signal, hang (missing heartbeats) or protocol violation.
2. In-flight invocations resolve with `WORKER_CRASHED` and `sideEffectState: unknown`.
3. The Task Manager moves the step to verification (or to recovery) — **never an automatic blind retry of a non-idempotent operation**.
4. The worker restarts with a **new session key** (old tokens become invalid) and re-probes; restarts back off; repeated crashes within a window mark the provider unavailable and notify the user.
5. Resource locks held by the dead worker are released after cleanup (for example input state reset).

## 12. Core availability and client reconnection

- The shell launches core if none is running (single-instance lock in the runtime directory) or attaches to the running one.
- If core dies, the shell shows a clear state, relaunches it, and the UI resubscribes by cursor.
- Core can run without any client. Tasks needing approval wait and notify.

## 13. Versioning and compatibility

`v` in every message; additive minor changes allowed; major changes require both sides to support the version. The `protocol` package is the single source of truth, and golden-message fixtures protect compatibility across releases.

## 14. Why not alternatives

| Alternative | Why not |
|---|---|
| Renderer connects directly to core over a loopback WebSocket | Exposes a network surface (other local processes, DNS rebinding); loses the sandbox benefit of Electron's IPC |
| gRPC / message broker / HTTP microservices | Weight and surface area with no benefit for a local desktop product; contrary to the simplicity principle |
| MCP as the internal protocol | Lacks risk, scope, verification and authorisation semantics ([CAPABILITY_SYSTEM](CAPABILITY_SYSTEM.md) §8) |
| Shared memory / in-process workers | No isolation, shared crash domain |

JSON-RPC-style framing is used because it is simple, debuggable, and familiar to MCP tooling, without adopting MCP's semantics.

## 15. Trusted approval surface

A compromised renderer could click "approve". Controls:
- The renderer **displays** approval requests but the request content comes from core, derived from the structured invocation, never from model text.
- Risk classes **R3 and above** require approval through a **trusted surface** owned by the shell main process (native dialog or a dedicated minimal window with no task-derived HTML), initiated by core's request and bound to the digest.
- Approvals carry a **user-presence** signal from the shell (real input event) that core checks.
- Policy can require a second factor for the highest classes (for example OS authentication) as a later enhancement.
