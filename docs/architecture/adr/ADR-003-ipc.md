# ADR-003: IPC — closed UI intents, relay through main, authenticated local channels, signed invocations

**Status:** Proposed (M0b). Details validated by spike S5.

## Context
Renderer, core and workers need typed, authenticated, validated communication that supports requests, streaming, cancellation, timeouts, approvals, crashes and replay protection, and that cannot turn arbitrary renderer messages into operating-system actions. Full design: [IPC_ARCHITECTURE](../IPC_ARCHITECTURE.md).

## Decision
1. **Renderer → Shell main** via Electron IPC through a context-isolated preload that exposes only `send(intent)` and `subscribe`. The renderer sends **UI intents** from a closed set; none names a capability or executes an operation.
2. **Shell main → Core** over a per-user **Unix domain socket / named pipe** (owner-only permissions) with a per-launch token; framed JSON; Zod-validated. The shell is a relay with no logic. The CLI and future clients use the same Client Gateway.
3. **Core → Workers** over **child-process stdio pipes**; handshake with nonce and a per-launch session key; framed JSON.
4. **Invocation authorisation:** core mints single-use, expiring `AuthorizedInvocation` tokens bound to the invocation digest and HMAC-ed with the worker's session key; workers recompute the digest and verify.
5. **Message envelope** (versioned) with request/response ids, `traceId`, `taskId`, `stepId`, `invocationId`, `seq`, `deadline`; cancellation, heartbeat, progress and output streams; bulk data by artifact reference; structured errors carrying `sideEffectState`.
6. **Validation everywhere** with Zod at every boundary; strict limits; repeated malformed messages cause disconnect/kill.
7. **Approvals** are bound to the digest, single-use, expiring; R3+ approved only through a **trusted surface** owned by the shell main.

## Alternatives considered

| Option | Assessment |
|---|---|
| Renderer ↔ core over loopback WebSocket/HTTP | Network surface (other local processes, DNS rebinding); bypasses Electron's IPC protections |
| gRPC/HTTP microservices/message broker | Weight and attack surface for no benefit locally |
| MCP as internal protocol | Lacks risk, scope, verification, authorisation semantics ([ADR-006](ADR-006-mcp-role.md)) |
| Electron IPC all the way to workers | Ties workers and core to Electron; no headless use |
| Shared memory / in-process | No isolation |
| Trusting the policy decision alone (no signed invocations) | A confused or compromised worker could execute something other than what was approved |

## Reasoning
- A closed intent set is the strongest guard against a compromised renderer turning messages into effects.
- Pipes bound to a spawned child give implicit authentication; sockets with OS permissions plus a token authenticate local clients without opening a network port.
- Digest-bound tokens defeat "approve A, execute B" and replay, and give workers an independent check (defence in depth).
- JSON-RPC-style framing is simple, debuggable, and similar to what MCP tooling uses, without adopting MCP semantics.

## Consequences
- The `protocol` package becomes a central, carefully versioned artefact; golden message fixtures protect compatibility.
- Slightly more code than naive IPC; worth it because every boundary doubles as a test seam.
- Large payloads must use the artifact store; the transport is not a bulk pipe.
- Remote clients (mobile) later need a new transport and device authentication but not a new protocol.

## Future reconsideration criteria
Move to a different framing/transport (for example MessagePack) if profiling shows JSON overhead matters; introduce OS-native approval authentication (biometric/OS prompt) for the highest risk; revisit socket vs pipe details per OS after S5; revisit if a remote client needs a different trust model.
