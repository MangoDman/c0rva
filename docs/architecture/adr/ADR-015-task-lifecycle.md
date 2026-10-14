# ADR-015: Task lifecycle, verification and recovery — nested state machines, assurance-levelled verification, taxonomy-driven recovery

**Status:** Proposed (M0b). Spikes S11 (reliability) validates. Detail: [TASK_ARCHITECTURE](../TASK_ARCHITECTURE.md), [VERIFICATION_AND_RECOVERY](../VERIFICATION_AND_RECOVERY.md).

## Context
The brief proposes a linear lifecycle (requested → … → completed) and asks for tasks that are foreground/background, long-running, cancellable, pausable, retryable, approval-gated, partially completable, verifiable and auditable. Verification must not trust model claims; failures must be classified and recovered or safely surfaced.

## Decision
1. **Two nested machines:** a coarse **task machine** (Requested, Understanding, Planning, Ready, Running, Verifying, Waiting(reason), Cancelling, and terminal Succeeded / PartiallySucceeded / Failed / Cancelled) and a **step machine** inside Running (Pending, Resolving, PolicyCheck, AwaitingApproval, Invoking, Observing, Verifying, Recovering, terminal step states). Approvals and permission checks are step-level events, not a global stage.
2. **Waiting is one state with a reason** (user_input, plan_approval, step_approval, os_permission, resource, schedule, paused, budget, anomaly) and a resume target; resuming **re-validates** grants, availability and observed state.
3. **Plan then adapt:** plans are step *intents* with expected outcomes and a C0rva-computed preflight; concrete invocations are resolved just in time; revisions are versioned and re-preflighted.
4. **Persistence:** state tables updated in the same transaction as audit events (projection model, not full event sourcing); crash recovery treats in-flight invocations as **unknown outcome** and verifies before retry.
5. **Verification** is first-class: typed expectations, independent observation paths, four results (VERIFIED / REFUTED / INCONCLUSIVE / UNVERIFIABLE), **assurance levels V0–V3**; V0 never counts as verified; R3+ needs V2+ or user confirmation; model-judged (V1) only for subjective outcomes; anti-gaming checks (for example tests).
6. **Recovery** classifies failures (transient, tool, permission, invalid model action, unexpected state, external service, verification failure, unrecoverable) with `sideEffectState`, and chooses among retry (only if safe), alternate provider, replan, ask, rollback (only if recorded undo exists), or safe stop; bounded by budgets, loop detection and blast-radius caps; **denials are final**.
7. **Background tasks** cannot take exclusive resources from foreground tasks and wait for approvals rather than proceeding.

## Alternatives considered

| Option | Assessment |
|---|---|
| Single linear lifecycle | Cannot represent recurring approvals/verification or waiting reasons |
| Free-form agent loop (no plan) | No preflight, no reviewable plan, hard to bound |
| Fixed upfront script | Cannot adapt to observed state |
| Adopt LangGraph/Mastra for the state machine | Cedes core orchestration; extra dependency (audit: STUDY) |
| Full event sourcing | More complexity than needed; audit log plus projections suffices |
| Trust the model's self-assessment | Violates the verification principle |

## Reasoning
The nested model matches what actually happens and keeps the user-visible states few. Treating verification and recovery as data-driven subsystems (expectations, taxonomy, budgets) makes them testable and prevents ad hoc behaviour per capability.

## Consequences
- Every operation must declare failure modes, idempotency and verification templates (enforced by descriptors).
- The report is a core deliverable; "unverified" is a legitimate, visible outcome.
- Some tasks end `PartiallySucceeded` honestly rather than claiming success.
- State-machine and fault-injection tests are first-class.

## Future reconsideration criteria
Introduce parallel step execution beyond read-only steps; add scheduled/routine tasks; add richer plan graphs/conditionals; revisit step retry defaults and budgets from measured outcomes; add resumable long-running remote tasks for the mobile companion.
