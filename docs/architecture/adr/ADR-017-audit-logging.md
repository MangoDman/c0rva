# ADR-017: Audit and event model — structured, hash-chained, redacted events with explanation projections

**Status:** Proposed (M0b)

## Context
C0rva must explain what the user requested, what it understood, the plan, permissions requested, approvals, capability calls, what actually happened, what was verified, what failed and what recovery occurred — without logging secrets or unnecessary sensitive data. The same events drive UI updates and replay.

## Decision
1. **One structured event model** feeds the audit log, UI streams and explanation views.
2. **Event envelope:** id (time-sortable), seq, timestamp, task/step/invocation ids, actor (user, Corva, core, worker kind, model provider/id), type, typed payload, sensitivity class, `prevHash` and `hash` (chain).
3. **Event types** include: `task.requested`, `understanding.completed`, `plan.created/revised`, `policy.evaluated` (decision, rule ids, reasons), `approval.requested/granted/denied/expired`, `grant.created/used/revoked`, `invocation.started/progress/completed/failed`, `observation.recorded`, `verification.completed`, `recovery.attempted`, `model.called` (provider, model, usage, **egress manifest** — categories and ids, not content), `memory.proposed/committed/edited/deleted`, `settings.changed`, `worker.started/crashed`, `security.anomaly`.
4. **Content by reference:** large or sensitive bodies (prompts, file contents, screenshots) live in the **artifact store** with retention and sensitivity classes; events carry ids and hashes.
5. **Redaction at write:** secret scanners and field allowlists; no environment dumps, cookies, tokens or passwords.
6. **Storage:** `audit.db`, append-only; only core writes; protected path; hash chain verified on startup and on demand; user-requested pruning writes a checkpoint record (chain re-anchored) rather than silently rewriting.
7. **Explanation projections** (human narrative) built from events answer the questions in the brief; "Why?" for any step reproduces the policy decision from recorded inputs.
8. **Diagnostics log** is separate (technical, rotated, redacted).
9. **Honest limits:** the chain detects accidental corruption and tampering by C0rva components or model-driven file operations; it does **not** stop a privileged same-user attacker.

## Alternatives considered

| Option | Assessment |
|---|---|
| Plain text logs only | Unstructured; cannot explain or replay; secret-leak prone |
| Log full prompts/outputs inline | Privacy and size problems |
| Full event sourcing as the source of truth | Extra complexity; projections suffice |
| External telemetry/observability platforms | Contradicts local-first/privacy; optional later |
| Blockchain-style or remote-anchored audit | Over-engineered |

## Reasoning
A single well-designed event stream serves audit, UI, replay and explanation, keeps sensitive content out of the log, and gives users the transparency the product promises.

## Consequences
- Event schemas are part of the `protocol` package and versioned; migrations of audit data need care.
- Retention policies for artifacts and history are product decisions (defaults to be set by the owner).
- A user's right to delete history conflicts with immutability; resolved by explicit pruning with checkpoints.
- Performance budget needed for event volume (validated in S4).

## Future reconsideration criteria
Add signed checkpoints anchored in the OS keychain for stronger tamper evidence; export to external SIEM for enterprise; add selective encryption of sensitive event payloads; revise retention defaults based on usage and privacy review.
