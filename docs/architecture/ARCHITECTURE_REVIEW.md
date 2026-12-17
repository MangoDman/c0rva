# M0b Architecture Review

| | |
|---|---|
| Status | M0b draft — for owner review |
| Date | 2026-10-14 |
| Purpose | Map the documents to the completion criteria, run the final consistency checks, record contradictions and the decisions only the owner can make |

---

## 1. Reader's guide — can a senior engineer answer these?

| # | Question | Answer lives in |
|---|---|---|
| 1 | What is C0rva? | [SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) §1–2; README |
| 2 | What owns orchestration? | SYSTEM_ARCHITECTURE §2, §6 (Task Manager, Planner, Step Resolver, Capability Host in **core**) |
| 3 | What is a capability? | [CAPABILITY_SYSTEM](CAPABILITY_SYSTEM.md) §1–3 (operation descriptor), ADR-004 |
| 4 | How does a task move through the system? | [TASK_ARCHITECTURE](TASK_ARCHITECTURE.md), [TASK_LIFECYCLE](../product/TASK_LIFECYCLE.md), SYSTEM_ARCHITECTURE §7, [SCENARIO_VALIDATION](SCENARIO_VALIDATION.md) |
| 5 | How are permissions handled? | [SECURITY_AND_PERMISSIONS](../security/SECURITY_AND_PERMISSIONS.md), ADR-012 |
| 6 | How are actions verified? | [VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md) Part A |
| 7 | How are failures recovered? | VERIFICATION_AND_RECOVERY Part B |
| 8 | How do models integrate? | [MODEL_ARCHITECTURE](MODEL_ARCHITECTURE.md), ADR-005 |
| 9 | How do open-source dependencies integrate? | SYSTEM_ARCHITECTURE §8, CAPABILITY_SYSTEM §5, [DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md), [ARCHITECTURE_DECISIONS](ARCHITECTURE_DECISIONS.md) §4 |
| 10 | How does the renderer communicate with the core? | [IPC_ARCHITECTURE](IPC_ARCHITECTURE.md) §1–2, ADR-003 |
| 11 | How are risky capabilities isolated? | SYSTEM_ARCHITECTURE §5, ADR-002, [CAPABILITY_DESIGNS](CAPABILITY_DESIGNS.md) |
| 12 | How is memory controlled? | [MEMORY_ARCHITECTURE](MEMORY_ARCHITECTURE.md), ADR-011 |
| 13 | How is the system secured? | [THREAT_MODEL](../security/THREAT_MODEL.md), SECURITY_AND_PERMISSIONS |
| 14 | How does it remain cross-platform? | SYSTEM_ARCHITECTURE §11, CAPABILITY_SYSTEM §9 |
| 15 | What is deliberately NOT being built yet? | SYSTEM_ARCHITECTURE §13, ARCHITECTURE_DECISIONS §5 |
| 16 | What spikes remain? | [SPIKES](SPIKES.md) |

## 2. Final review checklist (brief §34)

| # | Check | Result | Evidence / note |
|---|---|---|---|
| 1 | Follows the product vision | **Pass** | Understand → plan → policy → execute → observe → verify → recover → report is the enforcement path and lifecycle; Corva is a client-side interaction layer over core |
| 2 | Follows the open-source audit | **Pass** | No classification changed; refinements listed in ARCHITECTURE_DECISIONS §4 |
| 3 | Contradictions identified | **Done** | §3 below |
| 4 | Contradictions resolved where possible | **Done** | §3 below |
| 5 | Unresolved contradictions documented | **Done** | §4 below |
| 6 | C0rva owns the important layers | **Pass** | SYSTEM_ARCHITECTURE §2 ownership table; boundary rules (§8) enforced in CI |
| 7 | Third-party dependencies replaceable | **Pass with conditions** | Interfaces and contract tests; nut.js and AI SDK have explicit exit plans; the Electron shell is thin. Condition: contract tests must exist per provider (M1/M3 acceptance) |
| 8 | Model never a security boundary | **Pass** | Policy has no model in the decision path; ratchet; proposals only; SR-10 and S13 test it |
| 9 | Consequential actions governable by policy | **Pass** | Single enforcement path; digest-bound authorisation; hard rules; no bypass mode |
| 10 | Actions can be verified | **Pass with caveat** | V0–V3 model; some external/GUI actions only V1/V0 and labelled; descriptors require verification templates |
| 11 | Failures recoverable or safely surfaced | **Pass** | Taxonomy, `sideEffectState`, budgets, safe stop, unknown-outcome handling |
| 12 | Renderer lacks unrestricted OS access | **Pass** | Sandboxed, context-isolated, closed intents, no Node, no remote content, no path to workers |
| 13 | Core can run without the renderer | **Pass** | Standalone Node core; Client Gateway; background tasks; notifications for approvals |
| 14 | Mobile remains possible | **Pass** | Client protocol is transport-neutral; clients are principals with limited grants; no cloud assumed |
| 15 | macOS/Windows/Linux viable | **Pass with documented gaps** | Per-platform matrix; Wayland and elevated-window limits; Linux secret-store variability |
| 16 | Licensing/commercial distribution documented | **Pass** | SYSTEM_ARCHITECTURE §2, DEPENDENCY_POLICY §4, audit L1–L8; owner confirmation needed (Q1) |

## 3. Contradictions found and how they were resolved

| # | Contradiction | Resolution |
|---|---|---|
| C1 | Scaffold docs wrote "C0RVA"; README and audit write "C0rva" | Normalised to **C0rva** in all rewritten documents. |
| C2 | `docs/product/ROADMAP.md` (Phase 1–4, includes "multi-user scenarios") conflicted with README milestones M0–M9 and the personal single-user product | Rewrote ROADMAP.md to follow README milestones, inserted M0b/M0c, and removed multi-user from near-term scope. |
| C3 | `docs/product/PRODUCT_SPEC.md` said "scale ... to broader desktop workflows" and used "C0RVA" | Updated to match README, added ownership model and non-goals. |
| C4 | Scaffold SYSTEM_ARCHITECTURE listed five generic layers (interface, orchestration, capability, runtime, governance) | Replaced by the concrete process and module architecture; governance is realised as the policy engine and enforcement path, not a separate layer. |
| C5 | Scaffold CAPABILITY_SYSTEM said "permissions assigned at the capability level" | Permissions are assigned at **operation and scope** level (descriptor scope templates and grants). |
| C6 | Brief says "Renderer → Core → Capability Workers"; audit showed UI↔main IPC and main↔core JSON-RPC | Renderer → **shell main (relay)** → core → workers. The main process holds no logic; this is consistent with the brief's intent and the Electron security model. |
| C7 | Audit: "Node.js (Electron-bundled for the shell; same major for the daemon)" vs this design's separate pinned Node | Recorded as refinement 4; Electron-bundled Node remains for the shell only; spike S5 validates; fallback is `utilityProcess`. |
| C8 | Audit proposed ADRs 001–008; the brief lists 13 | 17 ADRs written; superset. |
| C9 | Brief's example list includes `VoiceCapability`, `MCPCapability`, `WebCapability` as peer capabilities; the audit's interface list also had `ModelProvider` | Voice = interaction channel; MCP = provider source; models = separate API; `web` deferred (CAPABILITY_SYSTEM §6). |
| C10 | The README roadmap puts "voice" at M7 but the brief wants push-to-talk early | Push-to-talk stays at M7 by default; the architecture allows an earlier optional PTT addition if the owner wants a demo (low risk). |
| C11 | Audit said notifications via Electron's API; core must run headless | `notify` is a core operation delegating to the shell when attached and to a platform adapter otherwise. |
| C12 | README "Proposed Technology Stack" and `Repository visibility: Private` vs commercial intent | Consistent; ADRs mark Electron ratified-pending-approval. README edits are proposed in §7, not applied. |

## 4. Unresolved contradictions and tensions

| # | Tension | Why unresolved | Owner |
|---|---|---|---|
| U1 | **Hash-chained audit vs the user's right to delete history** | Resolved in principle by checkpointed pruning (ADR-017), but retention defaults are a product decision | Owner |
| U2 | **Local-first vs cloud models by default** | The architecture supports both; which providers are first-class and defaults for sensitive data are product/legal choices | Owner |
| U3 | **Approval fatigue vs safety** (R2/R3 prompts) | Mitigations designed (preflight, narrow grants, plan approval) but real UX data is needed | Product/UX, measured at M4 |
| U4 | **Untrusted code execution (scenario C) without a sandbox** | Cannot be solved before S10; documented as explicit-consent path | Security, S10 |
| U5 | **Voice approvals excluded vs hands-free vision** | Deliberate safety choice; may disappoint "Hey Corva" expectations | Owner |
| U6 | **Linux Wayland computer control** | Platform limitation, not an architectural fault | Accept and communicate |
| U7 | **Consumer-subscription authentication for agents/models** | Legal/policy question (L2) | Legal |
| U8 | **Claimed vs measured numbers** (installer size, latency, token budgets) | Spikes S5, S2, S4 will measure; documents use placeholders labelled "initial" | Engineering |

## 5. Decisions only the owner can make

| ID | Question | Why it matters | Recommended default |
|---|---|---|---|
| **Q1** | Confirm C0rva is a **proprietary commercial product** and the distribution model (direct download, store, enterprise) | Drives the licence allow/deny list and signing/notarisation work | Proprietary; direct download first |
| Q2 | **Platform priority**: macOS first with Windows/Linux following, or equal | Sequencing and CI cost | macOS first for depth; CI on all three from M1 |
| Q3 | **First-class cloud providers** at launch | First adapters and egress defaults | One strong cloud provider plus Ollama |
| Q4 | **Subscription authentication** (using consumer AI subscriptions) expected? | Legal review L2; design of provider auth | Not in v1 |
| Q5 | **Telemetry, crash reporting, update channel** policy | Privacy promise and security | Off by default; signed updates on |
| Q6 | **Retention defaults** for history, artifacts, screenshots | Privacy vs usefulness | Short artifact retention; user-controlled |
| Q7 | **Autonomy default** (Standard) and whether Trusted mode ships in v1 | UX and risk | Standard default; Trusted later |
| Q8 | **Acceptable installer size and memory** targets | Informs ADR-002 fallback | Set after S5 measurement |
| Q9 | **Push-to-talk earlier than M7** for demos? | Roadmap | Optional, low risk |
| Q10 | **Is "awesome-jev" the list you intended?** (audit question, still open) | Possible missing reference projects | Confirm |
| Q11 | **Approve spike batches** (S4, S5, S6, S12 first) and the scratch-install rules | M0b forbids installs | Approve "M0c" |
| Q12 | **Legal review** engagement for L1–L8 | Several dependencies depend on it | Start now |

## 6. Residual architectural risks

| Risk | Mitigation / owner |
|---|---|
| Interface drift or over-engineering | Contract tests; "introduce an interface when a second implementation is plausible" rule; keep descriptors small in M3 |
| Policy usability (too many prompts or too few) | Preflight, grants, measurements at M4 |
| Nut.js fork viability (S1) | Quarantine, native adapters, fallback to disabling baseline input |
| Second Node runtime cost (S5) | Fallback to `utilityProcess` |
| Stagehand cannot be propose-only (S3) | Owned resolver over Playwright snapshots |
| Wake word never reaches a clean licence | Push-to-talk remains first-class; acceptable |
| Model quality for planning on local models | Router honesty, user choice |
| Heavy first-run OS permission flows | Guided onboarding; permission probes |
| Competitors move fast (Dodaios, OpenClaw) | Differentiate on verification, safety, craft; re-audit periodically |

## 7. Proposed edits to files not changed in M0b

The README is the canonical project document and is **not edited by M0b**. Proposed edits for the owner's approval:

1. Status table: "System architecture" → "Drafted in M0b; pending approval"; "Product specification" → "Updated in M0b".
2. Roadmap: insert **M0b — Architecture Ratification** and **M0c — Foundation Spikes (S4, S5, S6, S12)** between M0 and M1; add a security note to M3 ("policy engine and audit log precede the first side-effect capability").
3. Proposed Technology Stack: change "Electron" status from "initial candidate" to "ratified in ADR-001 (pending approval)"; add "standalone Node core", "Zod", "better-sqlite3 (provisional)".
4. Repository structure: add `docs/research/`, `docs/architecture/adr/`, `docs/security/THREAT_MODEL.md`, `docs/DEPENDENCY_POLICY.md`, `docs/product/TASK_LIFECYCLE.md`.
5. Language badge "TypeScript": unchanged.

## 8. Sign-off

| Role | Decision | Date |
|---|---|---|
| Owner | ☐ Approve M0b as written ☐ Approve with changes ☐ Reject | |
| Security reviewer | ☐ | |
| Legal (items L1–L8) | ☐ | |

M0b is complete as a **draft**. The next milestone should start only after review and approval.
