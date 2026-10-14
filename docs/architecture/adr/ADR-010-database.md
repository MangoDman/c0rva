# ADR-010: Database — SQLite, single writer (core), `better-sqlite3` provisionally, no ORM initially

**Status:** Proposed (M0b). Spike S4 confirms the driver choice. The audit left "better-sqlite3 or node:sqlite" open; this ADR chooses a default and a decision test.

## Context
C0rva needs a local, reliable, inspectable store for tasks, plans, grants, events, memory and settings, with migrations, FTS search, crash safety and portability across macOS/Windows/Linux. Core is a standalone Node process on a pinned runtime ([ADR-002](ADR-002-process-architecture.md)), so native add-ons target the Node ABI rather than Electron's.

## Decision
1. **SQLite** in WAL mode. **Core is the only writer**; workers and the renderer never open the database.
2. Two files: `core.db` (tasks, plans, grants, memory, settings, history index) and `audit.db` (hash-chained events), so memory deletion and audit are independent ([ADR-017](ADR-017-audit-logging.md)).
3. **Driver: `better-sqlite3`** (pinned) behind a **repository layer** that exposes typed methods, not SQL, to the rest of core. `node:sqlite` is the documented alternative if S4 shows it is stable and meets FTS5 and extension needs, because it removes a native dependency.
4. **No ORM now.** Numbered SQL migrations applied transactionally, with a **pre-migration backup copy**; Zod validation of rows at the repository boundary; `foreign_keys` on; startup integrity check.
5. **FTS5** for memory and history search; vector search is deferred (any extension passes the dependency gates).
6. **Concurrency:** one writer connection with serialised transactions; optional read-only connections for diagnostics/CLI.
7. **Secrets never stored** in SQLite ([ADR-016](ADR-016-config-and-secrets.md)).
8. **Backups and export:** automatic snapshot before migration; user-facing export of memory and history.

## Alternatives considered

| Option | Assessment |
|---|---|
| `better-sqlite3` | Mature, synchronous, fast, FTS5 available, prebuilds common. Native add-on needing per-platform builds; sync API blocks the event loop on long queries (mitigated by short transactions). |
| `node:sqlite` (built-in) | No native dependency; status/stability and features in the pinned Node version must be verified (S4) |
| Drizzle ORM / other schema layer | Type safety and migrations helper; extra dependency and abstraction for a small schema; **STUDY/optional** (audit) |
| IndexedDB / JSON files | Weak querying, integrity, and concurrency; poor for audit and memory |
| Embedded server databases (Postgres etc.) | Over-engineered |
| Multi-process access with locks | Complexity and corruption risk without benefit |

## Reasoning
SQLite is the standard local-first store and meets every requirement. A single writer simplifies correctness. Separating audit from operational data prevents deletion semantics from conflicting. A repository layer keeps the choice of driver (and an ORM, if ever adopted) replaceable.

## Consequences
- Native add-on builds (prebuilds or compile) appear in CI and packaging for all OS/arch combinations.
- All persistence code lives behind repositories; schema changes are migrations with tests.
- The database file and its directory are protected paths for capabilities.
- Encryption at rest relies on OS disk encryption initially (see MEMORY_ARCHITECTURE §6).

## Future reconsideration criteria
Switch driver if S4 favours `node:sqlite`; adopt Drizzle if schema complexity grows (rule of thumb: dozens of tables or frequent hand-written query bugs); add SQLCipher-style encryption if the threat model or customers require it; add a vector extension with the memory/embedding milestone; reconsider the two-file split if cross-database queries become common.
