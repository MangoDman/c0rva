# ADR-005: Model provider abstraction — C0rva-owned interface, router, Context Builder; AI SDK as a wrapped adapter

**Status:** Proposed (M0b). Spike S14 validates adapter conformance. Refines the audit's "Vercel AI SDK or direct SDKs" choice.

## Context
C0rva must remain model-agnostic, route different jobs to different models (cheap classification, strong planning, local for private data, vision for GUI, coding), avoid leaking SDK types, and control what data leaves the machine. See [MODEL_ARCHITECTURE](../MODEL_ARCHITECTURE.md).

## Decision
1. A C0rva-owned **`ModelProvider` interface** with C0rva-owned types (messages with provenance labels, requests, events, results, errors, descriptors).
2. A **Model Router** selecting provider/model by **job kind**, sensitivity, required features, budget and user routing table; deterministic (no model-based routing initially); fallbacks recorded; "no route" asks the user instead of downgrading privacy.
3. A **Context Builder** that assembles every model input in core: redaction, egress policy, provenance labelling, budget, manifest.
4. **Adapters:** first family built on the **Vercel AI SDK** (wrapped, pinned), covering Anthropic, OpenAI, Google and OpenAI-compatible servers including Ollama and llama.cpp; **direct SDK adapters are permitted** where a provider feature needs it. SDK types never leave adapter packages.
5. **Automatic tool-execution loops in any SDK are not used**; model tool calls become `ProposedInvocation`s into the enforcement path.
6. **Ollama** (WRAP) as the first local provider; **llama.cpp** later (WRAP, via its server); a **model register** tracks weight licences.

## Alternatives considered

| Option | Assessment |
|---|---|
| Direct provider SDKs only | Smallest supply chain, but we re-implement streaming/tool-call differences for several vendors |
| AI SDK used throughout the codebase | Fast, but leaks types and couples orchestration to a fast-moving library |
| LiteLLM (Python proxy) | AVOID (audit); extra process, mixed licence |
| Agent frameworks that own the model loop | Cede orchestration; AVOID/STUDY (audit) |
| Model-based routing from day one | Adds a non-deterministic, un-auditable layer to a security-relevant decision |

## Reasoning
The interface and router are the product value; adapters are commodity. Using the AI SDK *inside* adapters captures breadth now while the interface provides the exit. Treating model tool calls as proposals preserves the "model is not the security boundary" rule. The Context Builder makes privacy enforceable.

## Consequences
- Adapter conformance tests are required; SDK major upgrades are contained to adapters.
- Provider-specific features (prompt caching, computer-use tools) are exposed via descriptors/extensions, not hard-coded in the core.
- Consumer-subscription authentication is not assumed (**[LR L2]**).
- Prompts become versioned assets with tests.

## Future reconsideration criteria
Replace the AI SDK adapter family with direct adapters if its churn, size or behaviour harms us; add model-assisted routing as a *tightening-only* suggestion once evaluation shows value; add embeddings with the memory milestone; revisit bundling llama.cpp for zero-install local models.
