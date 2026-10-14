# ADR-004: Capability abstraction — operation descriptors, providers, one enforcement path

**Status:** Proposed (M0b)

## Context
The brief lists example capabilities (`ComputerCapability`, `BrowserCapability`, ...) and requires that the capability interface belong to C0rva, support multiple implementations, and describe risk, permissions, reversibility, cancellation, verification, platform support and failure modes. See [CAPABILITY_SYSTEM](../CAPABILITY_SYSTEM.md).

## Decision
1. The unit is the **operation descriptor** (declarative data: schemas, scope templates, side-effect class, default risk, reversibility, data effects, idempotency, cancellation, timeouts, concurrency locks, observations, verification templates, failure modes, platform support, availability probe).
2. A **capability** is a namespace of operations; a **provider** implements *a subset of operations*, in core or in a worker; **platform adapters** are the OS-specific parts.
3. Initial capabilities: `files`, `terminal`, `git`, `browser`, `computer` (groups `apps`, `windows`, `screen`, `input`, `clipboard`, later `ui`), `code.agent`, `memory`, `notify`; `web` deferred; `ext.*` created by the MCP adapter.
4. **Voice is an interaction channel, models are a separate API, MCP is a provider source** — not peer capabilities.
5. All effects go through the **Capability Host enforcement path**; providers are never called directly.
6. Provider selection is by availability, policy obligations, least privilege, preference, reliability, locality; all providers of an operation share the output schema; **contract tests** enforce interchangeability.
7. Risk fields are declared by C0rva descriptors, never self-reported by providers or external servers.

## Alternatives considered

| Option | Assessment |
|---|---|
| One class per capability with methods | Cannot carry policy/verification metadata; encourages provider-shaped APIs |
| Monolithic `ComputerCapability` | Mixes list-windows with type-keystrokes; cannot express risk or permissions |
| Mirror the audit's long example list (`VoiceCapability`, `NotificationCapability`, `MCPCapability`, `WebCapability`...) | Voice and models differ in nature; `MCPCapability` makes server claims first-class; `WebCapability` can wait |
| Adopt MCP tool schema as the contract | See ADR-006 |
| Plugin SDK for third parties now | Premature; MCP already covers external tools |

## Reasoning
Descriptors let one host enforce policy, validation, approvals, tool export, verification and documentation uniformly, independent of the library underneath. Splitting `computer` into groups matches risk and OS permission boundaries. Making provider support per-operation reflects reality (a provider may only support apps/windows).

## Consequences
- Descriptors are the highest-leverage review item for every new operation (checklist in CAPABILITY_SYSTEM §10).
- More up-front design per operation than calling a library; fewer incidents later.
- Contract test suites and fakes are required deliverables of each capability milestone.
- The planner sees only operations that exist and are available on this machine.

## Future reconsideration criteria
Revisit grouping if operations proliferate; add a third-party provider SDK only when there is demand and a threat model for untrusted providers; split `files` into a worker when sandboxing exists; introduce capability versioning policies when operations are widely used.
