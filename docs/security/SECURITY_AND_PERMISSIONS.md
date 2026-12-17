# C0rva Security, Policy and Permission Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-012](../architecture/adr/ADR-012-security-and-policy-model.md) |
| Companion | [THREAT_MODEL](THREAT_MODEL.md) · [IPC_ARCHITECTURE](../architecture/IPC_ARCHITECTURE.md) §6, §15 |

This document defines the C0rva-owned **policy layer**: how C0rva decides whether an action may happen. It replaces the generic scaffold text that previously occupied this file.

**Foundation:** the AI model is not the security boundary. Policy is enforced by deterministic C0rva code on every effect.

---

## 1. Security posture

| Principle | Meaning |
|---|---|
| Deny by default | No rule, no action |
| Least privilege | Scopes are as narrow as the task needs |
| Model as untrusted proposer | Model output is a proposal; it never carries authority |
| Ratchet | Signals from models or untrusted content can only tighten decisions |
| Single enforcement path | All effects go through one pipeline ([SYSTEM_ARCHITECTURE](../architecture/SYSTEM_ARCHITECTURE.md) §7) |
| Defence in depth | Policy in core; authorisation checked again by workers; process isolation; later OS sandboxing |
| Explicit consent, trusted surface | Approvals come from the user through a surface the model cannot spoof |
| Everything explainable | Every decision records inputs, rule ids and outcome |
| Honest limits | Documented residual risks (see THREAT_MODEL §10) |

## 2. Policy inputs

The engine is a pure function of these inputs; it never calls a model.

| Input | Description |
|---|---|
| **Principal** | The user (via client and channel), a routine, an external client. A model is never a principal. |
| **Channel and instruction authority** | Typed by user, spoken (push-to-talk), scheduled, remote client. Only user channels and system configuration carry **instruction authority**. |
| **Operation** | Descriptor: capability, operation, side-effect class, default risk, reversibility, data effects, platform |
| **Resolved arguments and scopes** | Canonical paths, origins, argv, recipients, application identities (not the model's raw strings) |
| **Data involved** | Sensitivity classes (S0–S3) read/written; egress destination (none / local model / named cloud provider / external origin) |
| **Provenance of values** | Whether sensitive arguments (path, URL, recipient, command) were supplied by the user or are traceable to untrusted content |
| **Task exposure state** | Whether the task context has ingested untrusted content (§6) |
| **Grants** | Standing and task-scoped permissions in force |
| **Autonomy setting** | User's chosen level (§8) |
| **Environment** | OS permission state, platform, active controllers (for example is computer control already locked), time and rate counters |
| **History signals** | Prior denials of the same action, loops, anomalies |

## 3. Risk classes

Risk is assigned from the operation descriptor (floor) and raised from arguments by C0rva code.

| Class | Name | Definition | Examples |
|---|---|---|---|
| **R0** | Observe | Reads within granted scope; no egress; no persistent effect | List a folder, read a granted file, observe the frontmost window, git status |
| **R1** | Reversible local change | Local effect with a recorded undo | Create a file in a task folder, move to trash, open an app, openUrl, git commit on a checkpointed branch |
| **R2** | Consequential local | Local effect that is hard to undo, or executes code | Overwrite a file without backup, run project scripts or arbitrary programs, install software, type into applications, change local config |
| **R3** | External or sensitive | Leaves the machine, affects other parties, or uses sensitive/credential-adjacent data | Send a message, submit a form, push, upload, call an external MCP tool, send private data to a cloud model beyond existing grants |
| **R4** | Critical / irreversible | Permanent loss, security-relevant, financial or privileged | Permanent delete, force-push, system security changes, privilege escalation, payments, credential entry |

## 4. Decisions

| Decision | Meaning |
|---|---|
| **ALLOW** | Proceed; logged |
| **ALLOW_NOTIFY** | Proceed, with a visible and interruptible notice (the useful part of "monitor") |
| **ASK** | Requires approval at an **assurance level**: `standard` (in-app prompt), `explicit` (full detail plus deliberate confirmation), `trusted-surface` (native dialog or hardened window; required for R3+) |
| **DENY** | Never proceeds; reason shown; the planner is told it is not permitted |

Each decision can attach **obligations**: run sandboxed, take a backup first, dry-run first, redact output, rate-limit, require verification, require the user to be present.

### Relationship to "Safe / Monitor / Ask / Block"
The audit noted a four-level model in another project. C0rva's final model keeps the idea but separates **risk class** (a property of the action) from **decision** (a function of risk plus context). "Safe" is R0 within scope; "Monitor" becomes `ALLOW_NOTIFY`; "Ask" is `ASK` with assurance levels; "Block" is `DENY`. This allows the same R1 action to be allowed in one context and asked in another (for example after exposure to untrusted content).

## 5. Default decision table

(Defaults at the *Standard* autonomy setting; users can only move toward more asking for classes marked "fixed".)

| Class | Within an existing grant | Outside any grant | After exposure to untrusted content |
|---|---|---|---|
| R0 | ALLOW | ASK (offer to create a scoped grant) | ALLOW within scope; egress of the data still checked |
| R1 | ALLOW_NOTIFY | ASK | ASK unless the action is purely inside the task's own created scope |
| R2 | ASK (standing grants may reduce to ALLOW_NOTIFY for narrow, named scopes) | ASK (explicit) | ASK (explicit); destructive arguments traced to untrusted content → DENY unless the user supplied them |
| R3 | ASK (trusted-surface), **per action** | ASK (trusted-surface) | ASK (trusted-surface) with provenance shown; **fixed** |
| R4 | DENY by default; optional per-action `explicit` trusted-surface approval that must be enabled deliberately in settings | DENY | DENY; **fixed** |

## 6. Task exposure to untrusted content ("taint")

C0rva cannot reliably track data flow through a model's reasoning. It therefore combines precise tracking where possible with a coarse, conservative signal:

| Mechanism | Description |
|---|---|
| **Instruction authority** | Only user channels and C0rva's own configuration may instruct. Content from files, web, email, tools, MCP and memory-from-untrusted-sources is **data**. |
| **Content labels** | Every observation is labelled with its origin and trust. Pasted text is labelled "user-supplied, third-party authored" — the user chose to supply it, but it still cannot instruct. |
| **Value provenance (best effort)** | When an argument's value is found verbatim in untrusted content and not in the user's request (for example a URL or email address from a page), it is marked derived-from-untrusted. Such values escalate sensitive parameters. |
| **Task exposure flag** | Once a task's model context includes untrusted content, the task is **exposed**. The flag tightens policy for the rest of the task (table above). It never resets within the task. |
| **Lethal-trifecta guard** | If a task combines (a) access to private data, (b) exposure to untrusted content, and (c) an egress path (message, upload, form submit, external tool, new-origin navigation), every egress action requires `trusted-surface` approval showing the data to be sent and where it came from — regardless of grants. |

This is deliberately conservative; it trades some convenience for resistance to prompt injection.

## 7. Hard rules (non-overridable)

No setting, grant, approval or model output can enable these. Changing them requires a product change and an ADR.

| ID | Rule |
|---|---|
| HR-1 | Secrets and credential-store contents never enter model context, events, memory or logs. |
| HR-2 | No capability may read or write C0rva's own policy, grants, audit, secrets or configuration stores. |
| HR-3 | A model cannot enter passwords, payment details or other credentials into any field. |
| HR-4 | C0rva does not interact with OS permission prompts, authentication dialogs or password-manager windows. |
| HR-5 | No privilege escalation (`sudo`, UAC elevation) is performed by C0rva. |
| HR-6 | No financial transaction or purchase in v1. |
| HR-7 | Downloaded or generated executables are not executed without an explicit R2 approval naming the file. |
| HR-8 | A denied action is never retried by another route (capability laundering is blocked). |
| HR-9 | Approvals are never accepted from model output, content, or voice alone for R2+. |
| HR-10 | Policy changes and grant creation come only from user-initiated, validated UI actions, never from a task. |
| HR-11 | An action requires a recorded policy decision; there is no bypass mode. |
| HR-12 | Protected paths (credential stores, SSH/GPG keys, browser credential databases, vaults, system directories, C0rva data) are not writable by capabilities, and readable only by per-action explicit approval for non-secret diagnostics where defined. |

## 8. Autonomy settings

A user-facing control with three named levels that adjust only *within the soft cells* of the table:

| Level | Effect |
|---|---|
| **Careful** | Ask more often (for example R1 outside task scope; plan approval always) |
| **Standard** (default) | Table in §5 |
| **Trusted** | Allows narrow standing grants and plan auto-approval for user-listed projects/routines; still never changes hard rules, R3 per-action approval, or R4 |

Autonomy is stored in settings and audited when changed; it can be lowered immediately by any client, raised only from the trusted UI.

## 9. Grants

| Aspect | Design |
|---|---|
| **Kinds** | Path (read/write/trash), origin/domain, application (computer control), command rule (program + argument pattern + directory), MCP tool (server version + tool + optional argument constraints), model egress (provider × data class), routine-attached grants |
| **Duration** | Once · this task · this session · N days · until revoked |
| **Creation** | Only from approvals the user gives or settings the user edits (HR-10). A model cannot create a grant. |
| **Narrowness** | Default offers the narrowest useful form; broad grants (for example the whole home directory) are discouraged, warned and require `explicit` assurance |
| **Visibility** | A Permissions view lists active grants, their last use, and a one-click revoke |
| **Audit** | Creation, use, expiry, revocation are events |
| **Revocation effect** | Immediate; pending and future invocations re-evaluated; in-flight work is cancelled where the descriptor allows |

## 10. Approvals

### 10.1 Content of an approval request (generated by core, not by a model)

| Element | Source |
|---|---|
| Operation title and plain-language description | Descriptor template filled with resolved arguments |
| Exact arguments in readable form | Resolved scopes (paths, command argv, recipients, origin, amount of data) |
| Risk class, reversibility, undo plan | Descriptor + policy |
| Data egress | What leaves the machine and to whom |
| Provenance flags | "This address came from a web page"; "Task has read untrusted content" |
| Reason | The model's stated rationale, shown clearly labelled as Corva's explanation |
| Options | Approve once · Approve for this task (when scope-safe) · Approve always for this narrow scope (when allowed) · Deny · Deny and stop task |
| Binding | The invocation **digest**; approval is single-use and expires |

### 10.2 Channels and assurance
- `standard`: in-app prompt in the renderer.
- `explicit`: full-detail panel with deliberate confirmation (for example type the count of files).
- `trusted-surface`: shell-owned native dialog or hardened window with no task-derived HTML (R3+).
- Background tasks: notification prompts; decision still made in a trusted surface.
- Remote clients (future) may approve only classes their client type is allowed.

### 10.3 What an approval never does
It does not alter the policy rules, create hidden standing permissions, apply to a different digest, or survive expiry.

## 11. Per-capability policy summary

| Capability | Key policy rules |
|---|---|
| **files** | Scope roots; canonical paths; protected paths; trash not delete; backup before overwrite; bulk thresholds |
| **terminal** | Structured argv; program/argument classification; project scripts = R2; destructive/escalation patterns denied or R4; scrubbed environment; scoped directories |
| **git** | Typed operations; remote and destructive variants separated; untrusted-repo hardened profile |
| **browser** | Origin grants; new-origin navigation from content gated; forms R3; downloads quarantined; no credential entry; no script evaluation |
| **computer** | Application grants; target binding; sensitive-target blocks; laundering rule; exclusive lock; kill switch |
| **code.agent** | Isolated worktree; reduced environment; diff review before merge/push; agent's own approvals not trusted |
| **ext (MCP)** | Untrusted by default; R3 by default; pinned definitions; per-version grants |
| **memory** | User-confirmed writes; no secrets; untrusted-origin needs confirmation; memory never grants permission |
| **models (egress)** | Provider × data-class grants; local-only mode enforceable; manifest recorded |

## 12. Policy as data and code; testing

- Rules are typed data structures plus small deterministic predicates in `core`. No embedded scripting engine, no model evaluation, no remote policy in v1.
- Every rule has an id referenced in decision events ("denied by HR-4").
- **Policy test vectors**: a table of (inputs → expected decision) is the primary test artifact; it includes adversarial vectors (laundering, taint escalation, protected paths, symlink escapes, argument smuggling). A change to a rule requires changing vectors.
- A **decision explain** facility reproduces any past decision from its recorded inputs.

## 13. Operational safeguards

- Global stop (hotkey and UI) cancels tasks and revokes locks.
- Blast-radius counters per task force approval when exceeded.
- Anomaly events (unexpected tool definition change, authorisation mismatch, malformed worker messages, repeated denials) can pause the task and notify.
- Security-relevant settings changes require trusted-UI confirmation and are audited.

## 14. Out of scope for policy
Policy does not try to detect "malicious intent" in user requests, assess legal permissibility of tasks, or defend against malware already running as the user (see THREAT_MODEL §10).
