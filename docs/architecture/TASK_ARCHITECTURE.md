# C0rva Task Architecture

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-015](adr/ADR-015-task-lifecycle.md) |
| Companion | [VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md) · [TASK_LIFECYCLE](../product/TASK_LIFECYCLE.md) (what the user sees) |

The task is the central product object. This document defines its model, state machine, planning approach and operational semantics.

---

## 1. Design position

The sequence suggested in the brief (requested → understanding → planning → permission → approval → execution → observation → verification → recovery → completed) is a good *narrative* but not a good *state machine*:

- Permission checks and approvals are not a one-time stage. They recur for every consequential invocation, and sometimes for the plan.
- Observation and verification happen after **each step**, and again for the whole task.
- Recovery is not a stage; it is a transition out of a failed step or failed verification.
- Waiting (for the user, an approval, an OS permission, a resource) can happen in almost every state and has different resume targets.

So C0rva uses **two nested machines**: a coarse **task machine** that users see, and a **step machine** that repeats inside Running. Waiting is a *state with a reason*, not a dozen states.

## 2. Task data model

| Object | Contents | Mutability |
|---|---|---|
| **Task** | id, principal and channel, raw request, attachments/context references (for example "the selected files"), state, priority, mode (foreground/background), budgets, timestamps | State changes only via transitions |
| **Brief** | Interpreted goal, constraints, assumptions, **success criteria** (as draft expectations), scope hints, open questions, relevant memory ids | Versioned; changes are events |
| **Plan** | Version; ordered **steps** with `dependsOn`; assumptions; preflight summary (capabilities, scopes and maximum risk expected) | Versioned; every revision is an event |
| **Step** | id, intent (what and why), capability hints, expected outcome (draft expectation), optional/required, state, attempt count | |
| **Invocation** | Concrete operation call produced by step resolution: operation, resolved arguments, scopes, digest, decision, approval reference, result, observations | Immutable once recorded |
| **Approval** | Requested/granted/denied/expired, bound to a digest | Single-use |
| **Evidence / Verification** | Observation artifacts and verification results | Append-only |
| **Report** | Final account: what was requested, done, verified, changed, left incomplete, and how to undo | Generated at end |
| **Event log** | Everything above as events | Append-only |

IDs are time-sortable (ULID-style) for tasks, steps, invocations, events and approvals.

## 3. Planning model

### 3.1 Plan, then adapt
1. **Understand** produces the Brief (and may ask the user questions).
2. **Plan** produces step *intents* with expected outcomes — not concrete tool calls. The plan is data the user can read.
3. **Preflight**: C0rva code (not the model) analyses the plan for capabilities needed, scopes likely required and the highest risk class. This lets C0rva request grants up front ("this needs write access to ~/Developer/cleaning-site and permission to run build commands") rather than interrupting mid-task for each, and lets the user approve the plan as a whole when policy or preference requires it.
4. **Step resolution** (just in time, per step): given the current observed state, the model proposes concrete invocations. Each proposal goes through the enforcement path. The plan states intent; resolution states action.
5. **Replan** is allowed at defined points (after a failed step, a refuted verification, new information, or user feedback). A revision is diffed, re-preflighted, and needs fresh approval if it widens scope or raises risk beyond what was granted.

### 3.2 Why not a fixed upfront script, or a free-running agent loop
- A fixed script cannot adapt to what is observed and encodes stale assumptions.
- A free-running loop gives the model control of the sequence with no inspectable plan and no preflight.
- The hybrid gives a reviewable plan, up-front permission requests, and adaptive execution — while every action still passes policy.

### 3.3 Plan structure rules
- Sequential by default; `dependsOn` allows ordering constraints. Parallel execution is limited to independent **read-only** steps in early milestones.
- Each step either names an expected outcome or is explicitly marked "not verifiable" (acknowledged, audited).
- Steps may be optional; failure of an optional step does not fail the task.
- A plan cannot contain operations that do not exist or are unavailable here (the planner is given the live registry).

## 4. Task state machine

### 4.1 States

| State | Meaning | User-visible label (see TASK_LIFECYCLE) |
|---|---|---|
| `Requested` | Request received and persisted; principal and channel recorded | Received |
| `Understanding` | Interpreting the goal, recalling relevant memory, forming the Brief | Understanding |
| `Planning` | Producing and preflighting the plan | Planning |
| `Ready` | Plan accepted and waiting for scheduling or resources | Queued |
| `Running` | Executing steps (step machine, §5) | Working |
| `Verifying` | Verifying task-level success criteria and preparing the report | Checking |
| `Waiting` | Cannot proceed without something external; has a **reason** and a **resume target** | Needs you / Paused / Blocked |
| `Cancelling` | Cancellation in progress (in-flight work being stopped) | Stopping |
| `Succeeded` | Success criteria verified | Done |
| `PartiallySucceeded` | Some outcomes verified, some not achieved or not verifiable | Partly done |
| `Failed` | Could not achieve the goal; safe stop reached | Couldn't finish |
| `Cancelled` | Stopped at the user's (or policy's) request | Cancelled |

Terminal: `Succeeded`, `PartiallySucceeded`, `Failed`, `Cancelled`. A terminal task is immutable; follow-up work is a new task referencing it.

**Waiting reasons:** `user_input` (clarification or a decision), `plan_approval`, `step_approval`, `os_permission` (a missing OS permission the user must grant), `resource` (lock or worker unavailable), `schedule` (not yet due), `paused` (user pause), `budget` (limit reached, user may extend), `anomaly` (policy or safety stop awaiting a decision).

### 4.2 Transitions

| From | To | Trigger | Guard / effect |
|---|---|---|---|
| — | Requested | Client submits intent | Principal authenticated; event `task.requested` |
| Requested | Understanding | Scheduler picks up | |
| Understanding | Waiting(user_input) | Ambiguity or missing information | Question stored; resume → Understanding |
| Understanding | Planning | Brief complete | Brief validated |
| Understanding | Failed | Request impossible or denied by hard rule | Reason surfaced; no side effects |
| Planning | Waiting(plan_approval) | Policy or user preference requires plan review | Plan displayed with preflight |
| Planning | Ready | Plan valid and approved (or no approval needed) | Grants requested/obtained for preflight scopes |
| Planning | Waiting(user_input) / Failed | Cannot plan with available capabilities | Honest limits explained |
| Ready | Running | Resources available and priority allows | Locks acquired |
| Running | Waiting(step_approval) | Step policy returns Ask | Approval bound to digest |
| Running | Waiting(os_permission / resource) | Provider probe fails | Resume re-probes |
| Running | Verifying | All required steps done | |
| Running | Planning | Replan requested (recovery, new info) | Revision reason recorded |
| Running | Waiting(budget) / Waiting(anomaly) | Budget exhausted / loop or anomaly detected | |
| Running | Failed | Unrecoverable failure or required step failed after recovery | Safe-stop procedure |
| Verifying | Succeeded | All required criteria verified | |
| Verifying | PartiallySucceeded | Some criteria unmet or unverifiable but progress made | Report lists remainder |
| Verifying | Running / Planning | Verification refuted a claim and recovery applies | |
| Verifying | Failed | Refuted and unrecoverable | |
| Waiting(*) | resume target | Input/approval/permission/resource arrives | **Re-validate**: grants, availability and observed state may have changed; re-run policy for pending invocations |
| Waiting(approval) | Running/Failed | Denied → step skipped, replanned or task stopped per policy and user choice | A denial is final for that action |
| any non-terminal | Cancelling | User/policy cancel | Cancel signal to in-flight invocations |
| Cancelling | Cancelled | In-flight work stopped or abandoned and recorded | Report lists effects already made and undo options |
| Waiting(paused) | previous | Resume | Same re-validation rule |

### 4.3 Invariants
1. No invocation runs without a recorded policy decision (and approval if required).
2. A terminal state is never exited.
3. State and its event are written in one transaction.
4. A task holds only the resource locks its current step needs, and releases them on wait.
5. Denial is respected: recovery never reattempts a denied action through another route.
6. Success states require verification evidence or an explicit, user-visible "unverified" label (Succeeded requires verified criteria; otherwise `PartiallySucceeded`).

## 5. Step machine (inside `Running`)

```
 Pending ─► Resolving ─► PolicyCheck ─┬─► Invoking ─► Observing ─► Verifying ─► Done
              (model                  │      (provider    (validate, label,   (expectations via
               proposes)              │       executes)    redact, store)     independent reads)
                                      ├─► AwaitingApproval ─► (approved→Invoking | denied→Skipped/Replan)
                                      └─► Denied (hard rule or policy) ─► Replan | Skip | Stop
 Any of Invoking/Observing/Verifying failing ─► Recovering ─► (Resolving | Failed | Skipped)
```

| Step state | Notes |
|---|---|
| `Pending` | Waiting on dependencies |
| `Resolving` | Model proposes concrete invocations; a malformed proposal returns to the model within the repair limit |
| `PolicyCheck` | Pure deterministic evaluation |
| `AwaitingApproval` | Task is `Waiting(step_approval)` |
| `Invoking` | Provider running; progress events flow; timeouts and heartbeats supervised |
| `Observing` | Output validation, taint labelling, redaction, artifact storage |
| `Verifying` | Expectations evaluated; result recorded with assurance level |
| `Recovering` | Failure classified; strategy chosen ([VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md)) |
| `Done` / `Skipped` / `Failed` / `Cancelled` | Terminal step states |

A step may require several invocations (for example "run tests, read failures, edit a file, rerun"); the step holds the intent, invocations are its audit trail.

## 6. Foreground, background and long-running tasks

| Aspect | Design |
|---|---|
| **Foreground** | The task the user is watching; may use interactive capabilities; has priority for exclusive resources |
| **Background** | Runs without the UI focus; may not take exclusive input resources from a foreground task; approval requests become notifications and wait (with expiry) rather than proceeding |
| **Scheduling** | A small in-core scheduler with a concurrency cap and per-resource locks. No external queue or broker. |
| **Long-running** | Progress events and heartbeats; per-step and per-task timeouts; checkpointing at every step boundary; budgets (time, steps, model cost, replans) with `Waiting(budget)` rather than overrun |
| **Core restart** | On startup the Task Manager reloads non-terminal tasks. `Waiting` tasks stay waiting. Steps that were `Invoking` have an **unknown outcome**: they move to verification against their expectation (or, if not verifiable, to `Waiting(user_input)` with an honest "I'm not sure whether X happened"). Non-idempotent operations are never retried blindly. |
| **Routines/scheduled tasks** | A `schedule` principal triggers tasks; they carry only the grants the user attached to the routine and cannot widen scope. Not in early milestones. |

## 7. Pause, resume, cancel

- **Pause** takes effect at the next safe point (step boundary). If an in-flight invocation can be cancelled safely (per descriptor) it may be cancelled and the step re-resolved on resume; otherwise pause waits for it to finish.
- **Resume** always re-validates: grants (may have been revoked), provider availability, and the observed state the plan assumed. If the world drifted, the step re-resolves or the plan is revised.
- **Cancel** is cooperative then forceful per descriptor semantics. The task ends `Cancelled` with a report of effects already applied and available undo actions. Cancellation is never reported as "nothing happened" unless verified.

## 8. Retries, partial completion, human approval

| Topic | Rule |
|---|---|
| **Retries** | Per step: only for transient or verified-not-done failures, with a cap (initial default 2), backoff, and idempotency respected ([VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md)) |
| **Partial completion** | A first-class outcome. The report lists verified outcomes, unmet outcomes, side effects performed, and how to continue or undo |
| **Human approval** | A state, not a UI detail: `Waiting(step_approval)` with a typed ApprovalRequest; expires; survives restarts; approvable from any authorised client |
| **Blocked actions** | A policy denial yields a `Denied` step with the rule id; the planner is told "not allowed" (without the ability to argue) and may propose a permitted alternative or ask the user |
| **Failures** | Classified and handled per the recovery model; surfaced honestly |

## 9. Persistence and audit

- Task, plan, step, approval and invocation state are rows in `core.db`, updated in the same transaction as the corresponding event in the audit log.
- The audit log is the explanation source; task tables are the current-state projection. This is **not** full event sourcing: a missing projection can be rebuilt from events if needed, but runtime reads use the tables.
- Artifact references (screenshots, logs, downloads) are by id and hash.

## 10. What the task layer does not do

- Does not choose providers or models (router/host).
- Does not decide permissions (policy engine).
- Does not execute anything (capability host).
- Does not store memory (memory service; it may *propose* memory).
