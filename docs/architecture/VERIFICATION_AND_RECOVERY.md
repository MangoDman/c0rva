# C0rva Verification and Recovery Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-015](adr/ADR-015-task-lifecycle.md) |

> "The model said it succeeded" never means "the task succeeded."

---

# Part A — Verification

## 1. Concepts

| Concept | Definition |
|---|---|
| **Expectation** | A typed, machine-checkable postcondition: subject, predicate, tolerance, timeout/polling window, minimum assurance, evidence needed |
| **Verifier** | C0rva code that evaluates an expectation by gathering evidence |
| **Evidence** | Observations (artifacts and structured state) collected by read-only operations |
| **VerificationResult** | `VERIFIED` · `REFUTED` · `INCONCLUSIVE` · `UNVERIFIABLE`, plus the assurance level and evidence references |
| **Assurance level** | How strong the evidence is (§3) |

## 2. Principles

1. **Independent observation path.** Where possible, verify by a *different* route than the action used. Do not verify "file written" by trusting the write call's return value; stat and hash the file.
2. **Deterministic first.** Prefer state checks, exit codes and parsers. Use model judgement only for outcomes that are inherently subjective, and label it.
3. **Verification uses the same enforcement path.** Verifier reads are ordinary R0 operations, policy-checked and audited. Verification cannot become a back door.
4. **Honesty about the unverifiable.** Some outcomes cannot be verified (for example an action in an opaque external tool). That is stated, not hidden.
5. **Eventual consistency.** Expectations carry a polling window and timeout (for example waiting for a window to appear).
6. **Step-level and task-level.** Each step verifies its expected outcome; the task verifies its overall success criteria from the Brief.
7. **Guard against gaming.** When the "success" signal is under the acting model's influence (for example making tests pass), the verifier also checks for tampering with the signal (§5).

## 3. Assurance levels

| Level | Name | Meaning | Example |
|---|---|---|---|
| **V3** | Deterministic, independent | Direct read of authoritative state or structured result produced by a trusted tool | File exists with expected hash; process exit code 0 plus parsed test report; port accepts connection |
| **V2** | Structured observation | Independent structured observation that is not authoritative | Accessibility tree shows the frontmost window titled X; DOM contains element Y; Sent folder lists a message with the right subject and recipient |
| **V1** | Model-judged | A model interprets an observation (screenshot, free text) | "The page now shows the pricing section"; "The slide deck looks coherent" |
| **V0** | Self-reported | The tool, provider or model claims success | An API returned 200; an external tool said "done" |

**Rules:**
- **V0 never counts as `VERIFIED`.** It is reported as "reported by X, not independently verified".
- **R3 and R4 operations require V2 or better**, or an explicit user confirmation of the outcome.
- **V1 may satisfy only expectations marked subjective** and is always displayed as model-judged. Where a V1 judge is used, prefer a different model from the one that produced the work.
- Subjective deliverables (a website's look, a draft's tone) also end with **user acceptance** as the final criterion.

## 4. The Verification abstraction

| Part | Description |
|---|---|
| `Expectation` kinds | `StateCheck` (file/folder/config state), `ProcessResult` (exit status, parsed report), `UiState` (application/window/element state), `BrowserState` (URL, DOM, response, download hash), `ExternalAck` (message or record exists at the destination), `ArtifactQuality` (structural parse plus optional model judgement), `UserAcceptance` |
| Registration | Verifiers register by kind in the Verifier module; capability descriptors name default expectation templates for their operations |
| Inputs | The expectation, the invocation record and the task context |
| Process | Collect evidence through read operations → evaluate → emit `verification.completed` with evidence refs |
| Output | `VerificationResult` consumed by the step machine (Done / Recovering) and the report |
| Testing | Verifiers are tested against recorded fixtures and failure injection (flaky, partial, spoofed signals) |

Expectations come from three sources: operation descriptor defaults; planner-specified step outcomes; task-level success criteria from the Brief. If an R2+ step has none, planning is rejected back to the planner or the step is explicitly marked `unverifiable` and that mark is audited and shown to the user.

## 5. Verification by action type

| Action | Verification | Assurance | Notes |
|---|---|---|---|
| **Open application** | Application list/frontmost via OS API; window exists; optional title check via accessibility | V3 (process running) to V2 (frontmost/window) | Opening is not "app is ready"; poll with timeout |
| **Open URL in a named browser** | Frontmost app is that browser; window title via OS/accessibility; otherwise screenshot judged | V2, else V1 flagged | URL itself may not be readable without accessibility/scripting |
| **Create file** | Stat, size, hash; content parsed per type (JSON/HTML/Markdown validity); semantic correctness by model only if required | V3 structural, V1 semantic | |
| **Modify file** | New hash differs; diff matches intended change; backup exists | V3 | Diff shown to user for R2 |
| **Move/trash files** | Absent at source; present at destination or in trash with recorded location | V3 | Supports undo |
| **Send message** | Provider message id plus an independent read of the destination (Sent items, thread) | V2 (id alone is V0) | If no independent read exists: report unverified; ask user to confirm |
| **Run command** | Exit code **and** expected state change (files, ports, outputs parsed) | V3 | Exit 0 alone is insufficient when state is the goal |
| **Build software** | Run build; parse results; artifact exists | V3 | |
| **Run tests / fix tests** | Re-run suite; parse report; confirm the **same tests** run and none were removed, skipped or weakened (compare test inventory and assertions heuristically); show diff | V3 plus anti-gaming checks | Deleting a failing test is not a fix |
| **Modify website** | Rebuild; load page in browser; check status code, key DOM elements; screenshot judged for visual intent; user acceptance | V3 + V2 + V1, user acceptance | |
| **Install and run a project** | Process running; expected port listening; HTTP check returns expected content | V3/V2 | |
| **Browser task** | Re-observe final page state independently; check URL/DOM; downloaded file hash | V2 | Page claims are untrusted |
| **MCP/external tool action** | Via an independent read operation or unverified label | V2/V0 | See [CAPABILITY_SYSTEM](CAPABILITY_SYSTEM.md) §8 |
| **Memory write** | Read back item; confirm provenance and visibility to the user | V3 | |

## 6. Task-level verification and reporting

At `Verifying` the system:
1. Evaluates each success criterion from the Brief using step evidence plus fresh checks.
2. Chooses `Succeeded` (all required criteria verified), `PartiallySucceeded` (some verified, some unmet or unverifiable) or `Failed`.
3. Produces the **Report**: what was asked, what was done, what was verified (with assurance level), what changed on the machine (with undo options), what was not done and why, and anything unverified. Language stays plain and does not overstate.

---

# Part B — Recovery

## 7. Failure taxonomy

| Class | Examples | `sideEffectState` typical |
|---|---|---|
| **Transient** | Timeout, network blip, rate limit, busy resource, worker restart | none/unknown |
| **Tool failure** | Provider/library error, crash, malformed output, non-zero exit | none/partial/unknown |
| **Permission failure** | Policy denial, user denial, missing OS permission, expired approval | none |
| **Invalid model action** | Unknown operation, schema-invalid arguments, hallucinated path, repeated identical action | none |
| **Unexpected state** | Element missing, file changed, window moved, different page than expected | none/partial |
| **External service failure** | Remote API/model provider down, auth rejected, quota | none/unknown |
| **Verification failure** | Expectation refuted or inconclusive | complete/partial (effect happened but wrong) |
| **Unrecoverable** | Safety stop, repeated failures, budget exhausted, impossible goal, state corruption | any |

Every provider error maps to one of these via the operation's `failureModes`, with `sideEffectState`. **`unknown` is treated as "something may have happened".**

## 8. Recovery decision procedure

```
1. SAFETY CHECK     Policy denial / hard rule / security anomaly?  ─► stop retrying; surface; never route around.
2. CLASSIFY         failure class + sideEffectState
3. ESTABLISH STATE  if sideEffectState ∈ {unknown, partial}: verify what actually happened (observation) before anything else
4. CHOOSE STRATEGY  per table below, within budgets
5. RE-ENTER ENFORCEMENT PATH  every retry/alternative is a new proposal: validate → policy → approval → …
6. RECORD           recovery event with reason and outcome
```

## 9. Strategy table

| Failure class | First response | Then | Limits |
|---|---|---|---|
| **Transient** | Retry the same invocation after backoff **only if** idempotent or verified-not-done | Alternate provider if the operation has one; then ask | 2 retries per step; exponential backoff with jitter; total time cap |
| **Tool failure** | Establish state; retry once if safe | **Change implementation** (alternate provider for the same operation, policy re-evaluated) or **change strategy** (replan with the failure as an observation) | No more than one provider switch per step by default |
| **Permission failure** | Do **not** escalate privileges. Explain what is needed. | Ask the user (grant, approve, or choose another path); for missing OS permission use `Waiting(os_permission)` with guidance | Denial is final for that action; planner may propose a permitted alternative |
| **Invalid model action** | Return the structured validation error to the model | Up to 2 repair attempts; then replan or ask the user | Repeated identical invalid actions trigger the loop detector |
| **Unexpected state** | Re-observe the current state | Replan from the observed state; ask if the divergence is large or touches user data | Max replans per task (initial 3) |
| **External service failure** | Backoff retry for transient classes | Fail over provider (models) if compliant; otherwise `Waiting` with a retry option | Do not hammer; respect rate limits |
| **Verification failure** | Re-verify through a second path to rule out verifier error | If refuted: retry/replan; if the effect is wrong and reversible, **roll back** if a recorded undo exists and policy allows; else ask | Never mark success on inconclusive evidence |
| **Unrecoverable** | **Stop safely**: cancel in-flight work, release locks, leave a known state, restore from checkpoints where safe | Report honestly with partial results and next options | |

## 10. Rollback

- Rollback is available only for operations whose descriptor is `reversible` or `compensable` and whose undo record was captured (trash location, backup, git checkpoint, previous value).
- Rollback is itself an operation: it goes through policy and is audited.
- Irreversible actions are not "undone"; recovery for them is disclosure and help the user decide.
- Rollback is offered to the user rather than applied silently when the original change was user-approved, unless the task failed in a way that left a harmful partial state and the user has pre-approved automatic cleanup.

## 11. Loops, budgets and anomaly detection

| Mechanism | Behaviour |
|---|---|
| **Loop detector** | Same operation with equivalent arguments repeating, oscillating plan revisions, or no state progress across N steps → `Waiting(anomaly)` |
| **Budgets** | Max invocations, retries, replans, wall time, model cost; hitting a budget → `Waiting(budget)` |
| **Escalation** | Anomaly and budget stops ask the user how to continue; they never silently continue |
| **Blast-radius cap** | Counters for files changed, commands run, external messages sent per task; crossing a cap forces approval |

## 12. Interaction with other layers

- Recovery does not change **policy**. A retry or alternative provider re-enters the enforcement path with fresh evaluation.
- Recovery does not override **denials**.
- Recovery uses **verification** to establish state before retrying anything with uncertain side effects.
- Recovery decisions are **audit events** (`recovery.attempted` with class, strategy, result).
- A model may *suggest* a recovery plan; C0rva code enforces the limits above.
