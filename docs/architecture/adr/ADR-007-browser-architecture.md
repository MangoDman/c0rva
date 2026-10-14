# ADR-007: Browser architecture — Playwright executes; Stagehand proposes; C0rva decides

**Status:** Proposed (M0b). Spike S3 determines whether Stagehand can be used propose-only. Confirms the audit (Playwright ADOPT, Stagehand WRAP) and constrains how Stagehand is used.

## Context
Browser tasks combine deterministic automation with fuzzy, language-driven resolution ("click the login button"). Web content is hostile: it can inject instructions, phish, and trigger unintended actions. Stagehand's natural-language `act` can resolve **and execute** actions with its own model call, which would bypass per-action policy and send page content to a model C0rva did not route. Design detail: [CAPABILITY_DESIGNS](../CAPABILITY_DESIGNS.md) §4.

## Decision
1. **`BrowserCapability` is C0rva-owned** with operations for sessions, navigation, observation, element actions, extraction, downloads, uploads and tabs.
2. **Playwright (ADOPT)** is the execution foundation inside the **browser worker**, using a dedicated C0rva browser profile (ephemeral by default).
3. **Stagehand (WRAP)** is used in **propose/extract modes only**: it returns a candidate concrete action (element reference, method, arguments) or read-only extraction; **C0rva policy decides, and Playwright executes**. If S3 shows propose-only is not achievable, Stagehand is restricted to extraction and C0rva implements its own resolver over Playwright accessibility snapshots.
4. All model calls made on behalf of a browser task go through C0rva's `ModelProvider` and Context Builder. Stagehand's cloud/Browserbase features and telemetry are disabled.
5. **Security rules:** origin-scoped grants; new-origin navigation from page content gated when the task is exposed; blocked schemes and private-network targets by default; no model-driven credential entry; no model-driven JavaScript evaluation; forms/uploads are R3; downloads quarantined; page content is untrusted data and marks the task exposed; humans log in manually in the C0rva browser.
6. **Verification** re-observes state independently (URL, DOM, response, download hash).

## Alternatives considered

| Option | Assessment |
|---|---|
| Stagehand as the browser capability | Fuzzy actions would bypass policy; vendor-cloud gravity; model calls outside C0rva control |
| Playwright only, own resolver | Cleanest security; more work for fuzzy resolution — the fallback if S3 fails |
| Playwright MCP server | Extra process/protocol; tool surface not under C0rva's descriptor control |
| browser-use (Python) | Language mismatch; separate agent loop |
| Drive the user's real browser profile | Exposes the user's sessions and cookies; Safari/Chrome automation is limited and risky |
| Remote cloud browsers | Contradicts local-first |

## Reasoning
Execution must be deterministic and policy-gated; fuzzy intelligence is valuable only as a source of *proposals*. The layering is "propose → decide → execute" and keeps the model outside the trust boundary even when it is very capable.

## Consequences
- Observation formats (accessibility snapshot, visible text) are C0rva-defined and independent of Stagehand's.
- The user's everyday browser is not controlled by this capability; "open in Safari" uses `computer.apps.openUrl` ([ADR-008](ADR-008-computer-control.md)).
- CAPTCHAs/bot challenges stop the task and ask the user.
- Chromium engine updates and patching become part of the release process (T35).

## Future reconsideration criteria
If Stagehand (or another library) provides a safe propose-only API and reliable results, deepen the integration; if S3 fails, rely on the owned resolver; if user demand justifies it, add an optional extension-based bridge to the user's browser with its own threat model; revisit headless vs headed defaults.
