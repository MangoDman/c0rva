# C0rva Roadmap

| | |
|---|---|
| Status | Updated in M0b — aligned with the README milestones; pending owner approval |
| Date | 2026-10-14 |

This file replaces the earlier four-phase outline, which conflicted with the README milestones (M0–M9) and included multi-user scope that is not part of the personal desktop product. Each milestone needs explicit scope, exclusions, acceptance criteria and tests before it starts, and review before the next begins.

## Sequence

| Milestone | Name | Status |
|---|---|---|
| **M0** | Product specification and architecture | Product vision, README, open-source audit done |
| **M0b** | **Architecture ratification** — ADRs, capability/IPC/task/model/memory/security architecture, threat model, dependency policy, spike plan | **Drafted — pending owner approval** |
| **M0c** | **Foundation spikes** — S4 database, S5 core runtime and process architecture, S6 secure credential storage, S12 packaging/signing skeleton | Proposed; needs owner approval to install spike dependencies |
| **M1** | Technical foundation | Not started |
| **M2** | Desktop interface | Not started |
| **M3** | Local capability foundation | Not started |
| **M4** | Initial orchestration | Not started |
| **M5** | Memory and continuity | Not started |
| **M6** | Browser and application integrations | Not started |
| **M7** | Voice companion | Not started |
| **M8** | Cross-platform expansion | Not started |
| **M9** | Secure mobile companion | Not started |

## Milestone intent and architecture dependencies

| Milestone | Core deliverables (summary) | Architecture constraints from M0b | Spikes needed first |
|---|---|---|---|
| **M1 Technical foundation** | Workspace skeleton; `protocol` schemas; Electron shell skeleton with sandboxed renderer and intent relay; standalone core skeleton with Client Gateway, SQLite repositories, event/audit service, secret store interface; worker supervisor with a dummy worker; CI on three OSes with dependency gates (licence, pinning, scripts, import boundaries, SBOM) | SR-1, SR-2, SR-3, SR-7, SR-8, SR-12 | S4, S5, S6, S12 |
| **M2 Desktop interface** | App shell, design system, task/activity/approval views bound to real core state; trusted-surface approval dialog | Renderer holds no OS access; approvals digest-bound | — |
| **M3 Local capability foundation** | Capability Host, descriptors and contract tests; **policy engine, grants and audit before the first side-effect capability**; in-core `files` provider (read, create, trash); terminal worker with structured commands (if S10 conclusions allow) | SR-4, SR-5, SR-6, SR-9, SR-11 | S10 (for terminal) |
| **M4 Initial orchestration** | Understanding, planning, step resolution, verification, recovery; Model Router and first adapters; task state machine with crash recovery; reports | SR-10; V0–V3 verification; budgets | S11, S13, S14 |
| **M5 Memory and continuity** | Memory service, review queue, Memory view, recall in the Context Builder, export and delete | SR-15; memory never grants permissions | — |
| **M6 Browser and application integrations** | Browser worker (Playwright, Stagehand propose-only), MCP host worker with hardening, `computer.apps` baseline, `web` | SR-13, SR-14 | S3, S6b, S1 |
| **M7 Voice companion** | Push-to-talk, VAD, STT, TTS, visible states; wake-word feasibility evaluated against the ADR-009 gate | Voice rules; no voice approvals for R2+ | S7, S2 |
| **M8 Cross-platform expansion** | Platform adapters validated on macOS, Windows, Linux; native accessibility providers; documented capability differences | SR-14 per OS | S8 |
| **M9 Secure mobile companion** | Device pairing, authenticated transport into the Client Gateway, remote task submission and status | Clients as principals with limited grants | — |

## Principles for changing this roadmap

- Order may change when a spike invalidates an assumption; record the change in an ADR.
- No milestone ships a side-effect capability before the policy engine, grants, approvals and audit it depends on exist.
- Capabilities without a milestone that needs them stay documented, not coded.
- "Not implemented" is stated plainly in the README status table until it is true.

## Explicitly out of scope for the near term

Multi-user and team features, cloud sync, plugin marketplace, wake word, financial transactions, exposing C0rva as an MCP server.
