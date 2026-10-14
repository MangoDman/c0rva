# C0rva Model Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-005](adr/ADR-005-model-provider-abstraction.md) |

C0rva is model-agnostic. The orchestration core never names a vendor, never imports a provider SDK and never sees an SDK type. Different tasks may use different models, local or remote.

---

## 1. Layers

```
Task (needs a model call for some job)
   │  TaskProfile: job kind, sensitivity, required features, budget, latency
   ▼
Context Builder ── assembles content, applies redaction + egress policy, records manifest
   ▼
Model Router ── candidate selection from the Model Registry using routing table + constraints
   ▼
ModelProvider (C0rva interface) ── adapter per provider family
   ▼
SDK / HTTP client (AI SDK, Ollama HTTP, direct SDK) ── third-party, inside the adapter only
   ▼
Model (cloud or local)
```

## 2. Why this separation

| Concern | Owner | Reason |
|---|---|---|
| What data may go to which provider | **Context Builder + policy** | Egress is a privacy and security decision, not a convenience of the SDK |
| Which model for which job | **Model Router** | Product intelligence; must be testable and explainable |
| How to talk to a provider | **Adapter** | Replaceable; absorbs SDK churn |
| Whether a proposed action is allowed | **Policy engine** (never the model) | Model is not a security boundary |

## 3. Core C0rva-owned types (conceptual)

| Type | Contents |
|---|---|
| **Message / ContentPart** | Roles; parts: text, image (artifact reference), tool call, tool result. Every part carries a **provenance label** (user, system, untrusted-data) that adapters render into clearly delimited regions. |
| **ModelRequest** | Messages, tool definitions (derived from operation descriptors), optional response schema, generation limits, deadline, cancellation token, task/step ids |
| **ModelEvent stream** | Text delta, tool-call delta, usage, finish reason, provider notices |
| **ModelResult** | Final message(s), tool calls, usage (tokens, time), cost estimate, provider/model actually used |
| **ModelError** | Taxonomy: `auth`, `rate-limit`, `context-too-long`, `content-refused`, `unavailable`, `timeout`, `invalid-response`, `unsupported-feature`, `quota`. Each marks `retryable` and maps to the failure taxonomy. |
| **ModelDescriptor** | Provider, model id, **capabilities** (text, vision, tool use, structured output, streaming, reasoning), context window, max output, locality (`local`/`cloud`), data-handling declaration (retention, training use — `unknown` allowed), cost and speed tiers, per-job-kind quality ratings, licence/terms note for local weights |
| **ProviderDescriptor** | Endpoint kind, auth method (via `secretRef`), data-policy defaults, health |

Adapters translate to and from these. SDK types, SDK error classes and SDK message formats stay inside the adapter package.

## 4. Provider interface (conceptual)

| Member | Purpose |
|---|---|
| `describe()` | Provider and available models with their descriptors |
| `health()` | Reachability, auth validity, model availability (for local servers: installed models) |
| `generate(request)` | Streaming generation with tool calls and optional structured output |
| `countTokens(request)` (optional) | Budgeting |
| `embed(texts)` (optional, later) | Memory retrieval upgrade |

Speech models (STT/TTS) use the voice interfaces, not `ModelProvider`; vision-language models are ordinary `ModelProvider` models with image input.

## 5. Implementation choices

| Option | Position |
|---|---|
| **Vercel AI SDK** | **WRAP.** First adapter family: gives uniform streaming/tool-call handling across Anthropic, OpenAI, Google and OpenAI-compatible servers (including Ollama and llama.cpp servers). Pinned exact version. Because it has frequent major versions, nothing outside the adapter may depend on its types, and a provider conformance suite guards upgrades. |
| **Direct provider SDKs** | **Allowed per adapter** where a provider feature is needed that the AI SDK lags or hides (for example provider-native computer-use tools, prompt-cache controls, batch endpoints). Same interface. |
| **Ollama** | **WRAP** via its HTTP API as a local-model provider. C0rva detects it, lists installed models, never auto-downloads without consent, and checks weight licences against the model register. |
| **llama.cpp** | **WRAP later.** Its OpenAI-compatible server is reachable through the same adapter; a bundled option adds only a lifecycle manager. Not needed for early milestones. |
| **LiteLLM** | **AVOID** (audit preserved). |
| **Agent frameworks** | Not used for orchestration (audit preserved). |

Rationale: building eight vendor integrations ourselves is commodity work with a large maintenance tail; the real risk is *leaking* the SDK, which the interface and boundary rule remove. If the AI SDK becomes a liability, the replacement is a set of direct adapters behind the same interface.

## 6. Model roles (job kinds)

The router chooses by **job kind**, so that cheap, strong, private and specialised models can coexist.

| Job kind | Used for | Typical needs |
|---|---|---|
| `classify` | Intent type, risk hints, routing | Cheap, fast, structured output |
| `understand` | Produce the Task Brief, clarifying questions | Good instruction following |
| `plan` | Plan and replan | Strongest reasoning available that policy allows |
| `resolve` | Step resolution (concrete proposals with tool calls) | Reliable tool calling |
| `extract` | Structured extraction from pages/documents | Structured output |
| `summarise` / `report` | Final report, explanations | Mid-tier |
| `code` | Software changes (directly or through a coding agent) | Coding-strong |
| `vision-observe` | Reading screenshots/pages | Vision input |
| `gui-propose` | Proposed GUI actions | Vision + computer-use tuned model |
| `verify-judge` | Model-judged verification of subjective outcomes | Independent from the model that acted where possible |
| `memory-triage` | Suggest memory candidates (never auto-commit) | Cheap |
| `embed` (later) | Retrieval | Embedding model |

## 7. Routing

### 7.1 Inputs
A **TaskProfile**: job kind; data sensitivity (highest class present, S0–S3); privacy mode (`local-only`, `approved-cloud`, `any`); required features (vision, tool use, structured output, minimum context); latency target; remaining budget (tokens, cost, time); user preference overrides; task exposure to untrusted content.

### 7.2 Algorithm (deterministic first)
1. **Filter** by hard constraints: required features, context window, health, the egress rule (§8). Constraints are never relaxed silently.
2. **Rank** survivors by the routing table (data, user-editable) for the job kind, then by fit (quality rating vs. need), cost, latency, locality preference.
3. **Select** the top candidate and an ordered **fallback list**.
4. **Record** the decision and reasons in the audit.
5. If **no candidate satisfies** the constraints, the router returns "no route" with reasons. The task asks the user (for example "this contains confidential data and only a cloud model can plan it — allow?") rather than downgrading privacy or quality silently.

No model is used to route in early milestones. A cheap classifier may later *suggest* a profile, but suggestions can only tighten constraints (ratchet rule).

### 7.3 Example default routing table (illustrative, user-editable)

| Job kind | First choice | Fallback |
|---|---|---|
| classify | Small local model | Cheap cloud model |
| plan | Strong cloud reasoning model | Strong local model if the user has one; else ask |
| resolve | Reliable tool-calling model | Next in list |
| code | Coding-strong model / coding agent | General model |
| gui-propose | Vision model with computer-use support | None (feature unavailable; say so) |
| any with S2 data and `local-only` | Local model | **Ask — never silent cloud** |

### 7.4 Failover
Provider failure moves down the fallback list only if the next candidate still satisfies the constraints and policy. A failover is an audit event. Retries use backoff with a cap; rate-limit errors prefer failover over waiting when a compliant alternative exists.

## 8. Egress and the Context Builder

Everything sent to a model is built by the Context Builder, in core, never by a model or adapter.

| Step | Rule |
|---|---|
| **Classify content** | Each item has a sensitivity class and provenance (user, memory, file, web, tool output) |
| **Redact** | Known stored secrets and credential patterns are removed; secrets never enter context by design |
| **Check egress** | Policy: is *this* provider allowed to receive *this* data class for *this* task? Local providers are treated as not leaving the machine; unknown providers as cloud |
| **Label** | Untrusted data is placed in delimited regions with provenance labels; system and user instructions are separate. This reduces injection success but **is not a security control** |
| **Budget** | Fit within context and cost limits; summarise or drop low-priority material by rule |
| **Manifest** | Record what categories and which artifact/memory ids were sent, to which provider, under which decision. Content itself is not duplicated into the audit log. |
| **Memory recall** | Only items allowed by memory policy and relevance, each with provenance, within a budget; the ids used are recorded |

"Local-only mode" is enforceable: with it set, the router has no cloud candidates and the Context Builder refuses cloud destinations, regardless of what any model proposes.

## 9. Tool calling and structured output

- Tool definitions given to a model are **generated from operation descriptors** (Zod → JSON Schema; conversion fidelity per provider is verified in spike S14). Models see only C0rva operations, never provider internals.
- A model's tool call is converted to a `ProposedInvocation` and enters the enforcement path. It is never executed directly by an adapter or SDK. The AI SDK's built-in automatic tool execution loops are **not used**.
- Structured outputs (Brief, Plan, extraction) are validated with Zod. On failure the error is returned to the model for a bounded number of repair attempts (initially two); then the task replans or asks the user.
- Provider-side safety refusals are surfaced as such and handled by recovery (they are not retried blindly).

## 10. Prompts as owned assets

Prompts, system messages and few-shot examples are versioned C0rva assets with tests (replay fixtures and an evaluation harness). Prompt text is never trusted as an access control. Changing a prompt is a reviewed change with regression evaluation, including prompt-injection corpora (spike S13).

## 11. Local models

| Topic | Design |
|---|---|
| Detection | Ollama endpoint health and installed models appear in the registry automatically; manual OpenAI-compatible endpoints are supported |
| Weights | A **model register** records each model's licence and terms; downloads require user consent; C0rva does not redistribute weights |
| Capability honesty | A small local model may be unreliable at planning or tool use. Descriptors carry quality ratings per job kind; the router will not assign a job to a model that is not rated for it and will tell the user what degrades |
| Privacy | Local models receive S2 data without egress approval; S3 secrets still never enter context |
| Hardware | Resource checks inform routing (memory, GPU) in a later milestone |

## 12. Cost, usage and limits

Per-task and per-day budgets (tokens, money, time) are enforced in core. Usage is recorded per call. Exhaustion produces a `Waiting(user_input)` or controlled stop, never silent overrun.

## 13. Authentication to providers

API keys live in the `SecretStore` and are passed to adapters by reference at call time. Consumer-subscription authentication for third-party tools (including the Claude Agent SDK) is **not assumed**; it needs legal review (audit item L2) before any design depends on it.

## 14. What must never happen

- The orchestration core importing a provider SDK or SDK type.
- A model call whose content was assembled outside the Context Builder.
- A model response executed without the enforcement path.
- A privacy downgrade (cloud fallback for local-only data) without a user decision.
- Provider selection hard-coded in orchestration logic.
