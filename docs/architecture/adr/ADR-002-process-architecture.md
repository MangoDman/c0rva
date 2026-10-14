# ADR-002: Process architecture — UI, standalone Core, selective Workers

**Status:** Proposed (M0b). Spike S5 validates the runtime and supervision details.

## Context
Requirements: core must run without the UI (background tasks, CLI, headless, future mobile); the renderer must not have OS access; risky capabilities should be contained; the design should not over-isolate.

## Decision
1. **Renderer** (sandboxed) ↔ **Shell main** (Electron, relay) ↔ **Core** (standalone Node process) ↔ **Workers**.
2. **Core** runs on a **pinned, bundled Node runtime** separate from Electron's. It is launched or attached to by the shell, may outlive windows, enforces a single instance per profile, and can run with no UI.
3. **Workers** exist only where they buy crash containment, privilege reduction or untrusted-content containment: **browser, computer, terminal, voice, MCP host**.
4. **In-core providers**: files, memory, notify, and model adapters. They are reachable only through the Capability Host.
5. Workers hold **no secrets, no policy, no database access**; they execute only `AuthorizedInvocation`s.
6. Workers do not talk to each other; coordination is through core.
7. Process isolation is the first layer; **OS-level sandboxing** is staged later (spike S10).

## Alternatives considered

| Option | Assessment |
|---|---|
| Everything in the Electron main process | Simple; but no headless operation, UI crash kills tasks, native add-ons crash the app, main process becomes the attack surface |
| Core inside Electron `utilityProcess` | Keeps one runtime; but headless use then needs the Electron binary (requires `runAsNode` fuse or an app launch); ties native ABI to Electron; core lifecycle tied to the app. Kept as **fallback**. |
| Core as an OS service/daemon (launchd/systemd/Windows Service) | Strongest background story; heavy install/permissions/UX cost for v1 |
| One process per capability including files and memory | Maximum isolation, but more IPC, supervision and latency with little security gain without OS sandboxing |
| Microservices over HTTP/gRPC | Over-engineered for a desktop product |

## Reasoning
- A standalone core meets the headless/CLI/mobile requirements by construction.
- A bundled Node avoids dependence on the user's Node, gives one native ABI for SQLite/PTY/input add-ons, and lets core update and restart independently.
- Isolating the browser, computer, terminal, voice and MCP workers addresses their distinct hazards: hostile content parsing, crash-prone native add-ons and OS permission identity, arbitrary program execution, real-time audio load, and third-party processes.
- Keeping files/memory/model adapters in-core avoids moving secrets or trusted logic into weaker places and avoids latency for hot paths.

## Consequences
- A second runtime enlarges the installer (to be measured in S5) and must be signed and updated.
- Supervision logic (launch, handshake, heartbeat, restart with new keys, kill trees) is required and must be tested ([IPC_ARCHITECTURE](../IPC_ARCHITECTURE.md)).
- macOS OS permissions (Accessibility, Screen Recording) attach to the computer worker's signed identity; first-run permission UX must account for this.
- A same-user compromise of a worker is **not** prevented by process separation alone; sandboxing and authorisation checks reduce it.
- Core-in-service-mode is possible later without redesign (the client protocol is transport-neutral).

## Future reconsideration criteria
Move the file provider to a worker once OS sandboxing exists and is cheap; split a worker if a provider proves unstable; adopt `utilityProcess` if S5 shows the second runtime is unacceptable; adopt an OS service model if background reliability demands it; reduce workers if measured overhead is high with no benefit.
