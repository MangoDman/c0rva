# ADR-014: Terminal architecture — structured commands, proposed-vs-authorised separation, staged sandboxing

**Status:** Proposed (M0b). Spike S10 informs sandboxing. Confirms the audit (node-pty, execa, xterm.js ADOPT; system git WRAP).

## Context
Executing programs is the most direct path from a model suggestion to arbitrary effect. C0rva must distinguish "the model wants to run this" from "this exact command is approved and permitted", handle working directories, environments, secrets, lifecycle, streaming, cancellation, timeouts, exit codes, dangerous commands, and OS differences (PowerShell/cmd/sh, ConPTY, signals). Detail: [CAPABILITY_DESIGNS](../CAPABILITY_DESIGNS.md) §2.

## Decision
1. **Terminal worker** hosts `terminal.*`, `git.*` and `code.agent.*` providers.
2. **Structured command model:** program, argument array, working directory, environment references, timeout, output limit. **No shell string by default**; `terminal.runShell` is a distinct, higher-risk operation.
3. **Two states:** `ProposedInvocation` (untrusted) and `AuthorizedInvocation` (digest-bound, signed). The worker recomputes the digest and refuses mismatches; it also re-checks that the working directory is inside the granted scope.
4. **Libraries (behind provider interfaces):** `execa` for non-interactive processes; `node-pty` for interactive sessions; `xterm.js` in the UI as a read-only mirror. **Git** via the system `git` with typed operations and fixed argument templates; hardened profile for untrusted repositories.
5. **Environment:** scrubbed minimal base; secrets only by explicit `secretRef`; output redacted.
6. **Lifecycle:** own process group/job object; chunked streaming with sequence numbers; wall-clock and idle timeouts; cancel = signal, grace, kill the whole tree; report exit code, signal, duration, truncation.
7. **Classification** (can only raise risk): known-safe read-only; known-dangerous (recursive delete, disk tools, privilege escalation, credential tools, fetch-and-execute, remote shells); unknown programs and project scripts = R2 code execution.
8. **Privilege escalation denied** (HR-5). **Sandboxing staged:** process separation + scrubbed env + scoped cwd first; OS profiles later (S10); until then approvals state plainly that code runs with the user's permissions.
9. **Coding agents** run in isolated worktrees with reduced environments; their output is reviewed and verified by C0rva.
10. **Windows specifics:** avoid batch files with untrusted arguments; handle executable resolution and quoting explicitly in the platform layer.

## Alternatives considered

| Option | Assessment |
|---|---|
| Single "run shell command" operation | Cannot analyse arguments; easy to smuggle; poor policy granularity |
| Blocklist of dangerous commands | Bypassable; wrong default |
| Always interactive PTY | Higher risk and harder verification |
| Docker/VM per command | Heavy, platform-specific; possible later as an obligation |
| Trust the coding agent's own sandbox and approvals | Third-party permission models are not our boundary |
| Allow `sudo` with approval | Escalation path too risky for v1; user can do it themselves |

## Reasoning
Structured argv plus digest-bound authorisation turns approvals into precise, checkable statements. The classification reduces prompts for obvious safe reads and blocks obvious dangers, while "unknown = ask" keeps the default safe.

## Consequences
- Some complex pipelines need `runShell` (higher risk) or decomposition into multiple structured calls.
- Project scripts (`npm test`) require a per-project command rule or approvals; that grant granularity is part of the UX.
- Process-tree termination and output handling need careful per-OS implementation and tests.
- Untrusted-code tasks (install a GitHub project) remain a **high-residual-risk, explicit-consent** path until S10 delivers a sandbox.

## Future reconsideration criteria
Default to sandboxed execution for untrusted code when S10 yields a usable profile; add container/VM obligations for specific tasks; adopt a more capable command parser; permit escalation with OS-native authentication if a safe design emerges; reconsider interactive PTY exposure to models.
