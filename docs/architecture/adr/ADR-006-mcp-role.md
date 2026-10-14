# ADR-006: MCP's role — integration protocol for external tools, not the internal capability contract

**Status:** Proposed (M0b). Spike S6b validates host hardening. Confirms the audit (ADOPT MCP SDK).

## Context
MCP offers a large ecosystem of tool servers. It is tempting to make it the universal internal tool interface. C0rva needs governed operations with risk, scope, verification and authorisation semantics that MCP does not provide ([CAPABILITY_SYSTEM](../CAPABILITY_SYSTEM.md) §8).

## Decision
1. **ADOPT** the MCP TypeScript SDK (behind the MCP adapter, inside the MCP host worker).
2. C0rva is an **MCP host/client** for **explicitly installed** external servers.
3. Each external tool is adapted into a C0rva operation `ext.<server>.<tool>` with an **adapter-owned descriptor**: default risk **R3**, side effect `external-write` unless a C0rva-curated profile or the user lowers it with narrow grants, verification **unverifiable by default**, output **untrusted**. Server hints (read-only/destructive) can only **raise** risk.
4. **Lifecycle controls:** explicit registration; version/hash pin; tool definition hashing and **disable-on-change**; descriptions treated as untrusted data; **sampling disabled** by default, elicitation shown as untrusted UI; no auto-install; scrubbed environment; per-server grants; process supervision and kill; all calls audited.
5. **Exposing C0rva as an MCP server** is future work with its own principal type and threat model.
6. The internal protocol is **not** MCP ([ADR-003](ADR-003-ipc.md)).

## Alternatives considered

| Option | Assessment |
|---|---|
| MCP as the internal capability contract | Safety then depends on server-declared metadata; no scope, verification or digest semantics |
| Ignore MCP; build all integrations | Forfeits the ecosystem; slow |
| Auto-discover and auto-install MCP servers | Supply-chain and prompt-injection exposure |
| Run MCP clients in core (no worker) | Mixes supervision of untrusted processes with the policy owner |
| Trust popular reference servers by default | They have broad privileges; examples, not trust anchors |

## Reasoning
MCP is excellent for **breadth** (email, calendars, SaaS, databases). C0rva gets that breadth without lowering its safety floor by treating MCP as one untrusted provider source and keeping the contract C0rva-owned.

## Consequences
- Every MCP tool is "unknown external effect" until the user or a curated profile says otherwise; expect approval prompts at first, reduced by narrow standing grants.
- C0rva must maintain a small curated-profile mechanism later (data, not code) if popular servers warrant it.
- Verification of MCP actions needs independent read paths or an "unverified" label.
- MCP spec and SDK changes are contained in the adapter; the licence transition (MIT→Apache-2.0) is recorded **[LR L4]**.

## Future reconsideration criteria
Revisit if MCP standardises risk/scope/verification metadata that C0rva can verify (not merely trust); if curated profiles prove valuable; if C0rva should expose capabilities via MCP; if the SDK's dependency or maintenance profile degrades.
