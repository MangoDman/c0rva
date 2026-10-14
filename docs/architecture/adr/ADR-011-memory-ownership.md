# ADR-011: Memory ownership — C0rva-owned schema, consent rules and deletion semantics

**Status:** Proposed (M0b). Implementation scheduled for M5. Preserves the audit (mem0, Letta: STUDY).

## Context
Memory must be transparent and controllable; persistent items need a reason; users must inspect, correct, delete and export; untrusted content must not poison memory; secrets must not be stored. External memory frameworks (mem0, Letta) are Python-centred, designed around LLM-managed memory, and opaque to user control. Design detail: [MEMORY_ARCHITECTURE](../MEMORY_ARCHITECTURE.md).

## Decision
1. Memory is **C0rva-owned**: schema, provenance, write rules, recall, deletion and export are implemented in core on SQLite.
2. **Layers:** task context; working memory (assembled per call, not stored); user-approved persistent memory (L2); activity history (L3, derived from audit and tasks).
3. **Writes:** models only *propose*. Explicit user instructions commit directly; C0rva-inferred items go to a review queue; items from untrusted content require explicit confirmation; secrets and sensitive identifiers are refused.
4. Every item records **reason, provenance, scope, sensitivity, trust**; deleted means hard delete (including FTS/embeddings), with optional one-way suppression hash.
5. **Recall** via FTS plus structured filters in early versions; embeddings later behind the same interface; recalled items are labelled with scope and provenance and respect egress rules.
6. **Memory never grants permission** or loosens policy.
7. External libraries may be evaluated later as *components* (for example ranking) behind a `MemoryStore` interface but never as the system of record.

## Alternatives considered

| Option | Assessment |
|---|---|
| Adopt mem0 or Letta as the memory system | Opaque inference, Python runtime, weak guarantees on deletion and provenance, cloud affinity |
| Store chat history as memory | Not user-meaningful, privacy-heavy, poisoning-prone |
| Fully automatic memory writes | Violates transparency and consent; poisoning risk |
| Passive screen/activity capture (Screenpipe-style) | Privacy-invasive; commercial licence; out of scope |
| Vector DB first | Premature; FTS plus structure covers early needs |

## Reasoning
Trust in a computer companion depends on the user controlling what it knows. Owning the model and write path is what makes inspect/correct/delete/export real and testable.

## Consequences
- More code than integrating a library, but the code is small and central to the product's identity.
- Memory evaluation (retrieval quality) is our responsibility; start simple and measure.
- Policy and memory are separate systems by design; users cannot "teach" C0rva to bypass approvals.

## Future reconsideration criteria
Add embeddings when FTS recall proves insufficient; adopt a library component if it demonstrably improves retrieval without compromising deletion and provenance; add at-rest encryption if required; add cross-device sync only with a dedicated privacy design.
