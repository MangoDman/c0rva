# C0rva Memory Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-011](adr/ADR-011-memory-ownership.md) |

Memory is C0rva-owned. It must be transparent and controllable: the user can **inspect, correct, delete and export** everything C0rva persistently remembers. Every persistent item exists for a stated reason.

Memory is **not implemented** in M0b. It is scheduled for M5; early milestones only reserve the seams (recall in the Context Builder, `memory` capability, event types).

---

## 1. Layers

| Layer | What it holds | Lifetime | Controlled by |
|---|---|---|---|
| **L0 — Task context** | Brief, plan, observations, tool outputs, conversation turns of one task | Task, then retention policy | Task record |
| **L1 — Working memory** | The assembled slice of L0 + recalled memory placed in a model's context for one call | One call | Context Builder (never stored as such) |
| **L2 — Persistent memory** | User-approved items: preferences, facts about the user, project/context notes, procedures ("how I like X done") | Until changed or deleted by the user | Memory Service with consent rules |
| **L3 — Activity history** | Factual record of past tasks, outcomes, files touched, approvals (derived from the audit/event log and task tables) | Retention setting; user-clearable | Audit + task stores; searchable index |

L2 is *what C0rva has learned about the user and their work*. L3 is *what happened*. They are separate: history is searchable but is not automatically turned into beliefs about the user.

## 2. Memory item model

| Field | Purpose |
|---|---|
| `id` | Stable identifier |
| `kind` | `preference` · `fact` · `project` · `procedure` · `entity` |
| `content` | Short, human-readable statement (the item is meant to be read and edited by the user) |
| `reason` | **Why it exists** — for example "You told me this on 2026-10-14" or "Inferred from 3 tasks; you approved" |
| `provenance` | Source type (`user_statement`, `user_confirmed_suggestion`, `observed`), originating task/message ids, timestamp |
| `trust` | `user_authored` · `user_confirmed` (never `untrusted`; untrusted-derived content cannot be stored without user confirmation) |
| `sensitivity` | S0–S2 (S3 secrets are refused) |
| `scope` | `global` · `project:<id>` · `app:<id>`; limits where it may be recalled |
| `confidence` | For inferred items |
| `created`, `updated`, `lastUsed`, `useCount` | Lifecycle and relevance |
| `expires` | Optional TTL; stale items are surfaced for review |
| `supersedes` | Link to the item it replaces |
| `status` | `active` · `archived` · `deleted` (the row is removed; only a suppression hash may remain, §6) |

Every item is displayable as one plain sentence plus its reason and source.

## 3. How memory is written

Models never write memory directly. They **propose**; C0rva code decides.

| Path | Rule |
|---|---|
| **Explicit user instruction** ("remember that I prefer Linear-style interfaces") | Created immediately as a `user_statement`; echoed back to the user; editable |
| **Suggested by C0rva** (from patterns or task outcomes) | Stored as a *suggestion* in a review queue; becomes memory only when the user confirms (individually or in a batch review) |
| **From untrusted content** (web page, email, document, tool output) | Cannot create memory automatically. At most a suggestion that shows its source and requires explicit confirmation. This defends against **memory poisoning**. |
| **Secrets and sensitive data** | A secret scanner and a classifier block credentials, keys, tokens, payment details and government identifiers from being stored. Blocked writes are refused with an explanation. |
| **Third-party personal data** | Stored only with explicit user instruction and flagged (S2) |

## 4. How memory is read

| Aspect | Design |
|---|---|
| **Recall** | Triggered by the Context Builder per model call. Retrieval is **lexical (FTS)** plus structured filters (kind, scope, recency, use count) in early milestones. Embeddings are an optional later enhancement behind the same interface; any vector extension or embedding model passes the dependency gates first. |
| **Budget** | Fixed token budget; most relevant and most recently used first |
| **Presentation to the model** | Each recalled item is labelled as user-approved memory with its scope; recalled text is treated as *data about the user*, not as instructions with authority above the user's current request |
| **Egress** | Recall respects the same egress rules as other data: S2 items go only to providers allowed for S2 |
| **Transparency** | The ids of memories used by a task are recorded; the UI can show "memories used in this task" |
| **Scope** | A project-scoped memory is not recalled for unrelated projects |

## 5. Inspection, correction, deletion, export

| Right | Design |
|---|---|
| **Inspect** | A Memory view lists all items with reason, source, scope, last used; filter by kind/scope; "why was this used?" links to tasks |
| **Correct** | Edit content/scope/expiry; the edit creates an `updated` event; the previous version is not retained by default |
| **Delete** | Hard delete of the row, its FTS entries and any embeddings, within one transaction; confirmation event in audit without copying content. "Delete everything" is available. |
| **Export** | A single action produces a portable bundle (JSON plus a readable Markdown rendering) of all L2 items with provenance; history export is separate |
| **Suppression** | After deletion the user may mark "don't suggest this again": a one-way hash prevents re-suggestion without retaining the content |
| **Disable** | A global switch turns memory recall and suggestions off |

## 6. Storage

- L2 and the suggestion queue live in `core.db` tables with an FTS index. L3 is derived from task tables and the audit store.
- Memory content is **not** copied into the audit log; events reference ids and record the action.
- No secrets in memory tables by construction. The database file is protected by OS file permissions and sits on the **protected-paths list**.
- Encryption at rest beyond OS disk encryption is not in the first design; a per-profile key held in the OS credential store is a possible later addition (recorded as an open item, not a commitment).

## 7. Interaction with the rest of the system

| Component | Interaction |
|---|---|
| Understanding | Recalls relevant preferences and project context into the Brief |
| Planner | Preferences influence plans (for example design style) |
| Policy | Memory can inform *defaults* but **can never grant permissions or loosen policy** ("remember that deleting is fine" is not a grant; grants are a separate system) |
| Audit | Memory writes/edits/deletes are events (without copying content) |
| Capability `memory` | `recall`, `propose`, `commit`, `inspect`, `correct`, `delete`, `export`; `commit` from a task requires one of the write paths in §3 |

## 8. External memory libraries

mem0, Letta and similar remain **STUDY** (audit preserved). They may be evaluated later as *implementation components* (for example for retrieval ranking) behind the `MemoryStore` interface, provided: C0rva keeps the schema, provenance and deletion semantics; data stays local; and deleted items are provably gone from the component. They may not become the system of record.

## 9. Not in scope yet
Automatic long-term summarisation of history into beliefs; cross-device sync; shared/team memory; screen-recording style passive capture; learned "skills" that act without review.
