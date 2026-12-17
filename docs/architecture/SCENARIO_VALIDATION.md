# Architecture Quality Test — Scenario Validation

| | |
|---|---|
| Status | M0b draft |
| Date | 2026-10-14 |
| Purpose | Check that the architecture supports the product vision. Not an implementation plan, not a prototype. |

Each scenario is walked through the pipeline: **Request → Understanding → Planning → Policy → Approval → Capability selection → Execution → Observation → Verification → Recovery/Completion.** Risk classes (R0–R4), assurance levels (V0–V3) and decisions are those defined in [SECURITY_AND_PERMISSIONS](../security/SECURITY_AND_PERMISSIONS.md) and [VERIFICATION_AND_RECOVERY](VERIFICATION_AND_RECOVERY.md). Each walkthrough ends with the **architectural findings** it exposed.

---

## Scenario A — "Hey Corva, open Safari and search for cleaning businesses in Canberra."

| Stage | Walkthrough |
|---|---|
| **Request** | Spoken via push-to-talk (the wake phrase "Hey Corva" is future; v1 uses a button/shortcut). Transcribed locally; a task is created by the user via the voice channel. |
| **Understanding** | Brief: open Safari; run a web search for "cleaning businesses in Canberra". Success criteria: Safari frontmost, showing search results for that query. No clarification needed. Memory recall: default search engine preference if any. |
| **Planning** | Two steps: (1) open Safari (2) navigate it to the search results. Preflight: `computer.apps` only; max risk R1; no file/network grants. |
| **Policy** | `computer.apps.open(Safari)`: R1, user-authored argument → ALLOW_NOTIFY. `computer.apps.openUrl(search URL, app=Safari)`: URL composed from the user's words and a known search origin → R1 → ALLOW_NOTIFY. No input synthesis is needed, so no Accessibility permission is required. |
| **Approval** | None under Standard autonomy. The user sees the actions in the activity view and can stop. |
| **Capability selection** | The task names *the user's* Safari. Playwright cannot drive the user's installed Safari, so `browser.*` is the wrong tool. The host selects the OS-level structured operations (`apps.open`, `apps.openUrl`) — the least powerful effective method — over `computer.input`. |
| **Execution** | macOS adapter opens Safari and hands it the URL through the OS. |
| **Observation** | Frontmost application and window title via OS APIs. |
| **Verification** | Expectation: Safari frontmost (V3). Window title contains the query (V2, if accessibility available). If the title is not readable: screenshot judged by a model (V1), reported as "looks like search results for…, not independently confirmed". |
| **Recovery / completion** | Safari fails to launch → transient: retry once; still failing → tool failure → report. Different default search engine → still satisfies the intent. On Windows/Linux the named app differs; the same operations apply with other browsers. Completed: "Opened Safari with a search for …". |

**Findings:** (1) `computer.apps.openUrl` is needed as an explicit operation. (2) The browser capability (own Chromium) and "the user's browser" are different things; the planner must distinguish them. (3) Verification of URL content may be V1 without accessibility — acceptable and labelled. (4) The architecture works with **no wake word**.

---

## Scenario B — "Create a website for my cleaning business."

| Stage | Walkthrough |
|---|---|
| **Request** | Typed or spoken. |
| **Understanding** | Underspecified. Memory recall: "prefers Linear-style interfaces" (if stored). Questions (Waiting: user_input): business name, services, location, contact details, tone, preferred stack or none, where to save. The Brief records success criteria: site builds, pages render, content matches provided facts, user accepts the look. |
| **Planning** | Steps: scaffold project; write content/pages; build; preview locally; (optional) deploy. Deployment is **not** in the plan by default (R3, external). Preflight: `files` write in a new project folder; `terminal` to scaffold/install/build (R2); `browser` to preview localhost; model jobs: plan, code. Plan presented for approval (large task). |
| **Policy** | Create folder `~/Developer/cleaning-site`: grant request for write scope in that folder only (ASK once, "this task"). `terminal.run` scaffold/install: R2, network + code execution from package registries → ASK with a plain warning; allow narrow command rules for this project. Local preview: browser navigation to localhost denied by default; a **task-owned local server grant** (origin + port started by this task) permits it. |
| **Approval** | Plan approval; folder grant; command approvals (batched by pattern where safe). |
| **Capability selection** | `files.*` for content; `terminal.run` (and optionally `code.agent` in a worktree) for build; `browser.*` with Playwright for preview and screenshots. Model router: strong planner for plan, coding-strong model for code, vision model for judging the preview. |
| **Execution** | Steps run sequentially; progress events stream; output visible. |
| **Observation** | Build logs, file inventory, page snapshots, screenshots as artifacts. |
| **Verification** | Build exit code and artifacts (V3); pages load with status 200 and key elements present (V2/V3); content facts present (V3 string checks); visual intent by vision model (V1, flagged); **user acceptance** as the final criterion. |
| **Recovery / completion** | Build failure → read errors → fix → rebuild within retry/replan budgets. Package install network error → transient retry. Scope creep (model wants to write outside the folder) → denied, replanned. Completed: report lists files created, commands run, what was verified, and offers deployment as a separate approved task. |

**Findings:** (1) Needs *task-owned localhost* grants. (2) Plan preflight is what keeps the interruptions few. (3) Subjective success requires a `UserAcceptance` expectation. (4) Package installation executes third-party code → sandbox spike S10 matters.

---

## Scenario C — "Install this GitHub project and get it running locally."

| Stage | Walkthrough |
|---|---|
| **Request** | A URL is supplied by the user. |
| **Understanding** | The URL is trusted as *the user's choice*, but everything in the repository is untrusted content. Success: the project's app runs and responds locally. |
| **Planning** | Steps: clone; read README/config (untrusted); determine install/run steps; install deps; run; check. Preflight: `git.clone` (R3: downloads untrusted code), `terminal` install/run (R2, code execution), network egress, possibly system packages. The task becomes **exposed** as soon as the README is read. |
| **Policy** | `git.clone` into a new directory: ASK (trusted-surface), hardened git profile (hooks disabled). Commands derived from the README: each is R2 with provenance "from the repository"; **fetch-and-execute patterns denied**; `sudo` denied (HR-5) — Corva tells the user what they would have to run. Binding of commands to the project directory. |
| **Approval** | Per-command approvals showing exact argv and provenance; a plain-language warning: "this runs code from the internet with your permissions". Until an OS sandbox exists, this is the highest-risk common scenario; the plan may be *declined by policy* in Careful mode. |
| **Capability selection** | `git.clone`, `terminal.run`, `files.read` for config; `browser` or HTTP check to confirm it is running. |
| **Execution** | Install; start the dev server as a managed process with port detection. |
| **Observation** | Install and server logs (redacted), listening ports. |
| **Verification** | Process running (V3); expected port accepting connections (V3); HTTP response with expected content (V2). |
| **Recovery / completion** | Missing dependency → ask user (system-level installs are the user's to run); version mismatch → try a documented alternative (new proposal, new approval); failing repeatedly → stop with a clear report of what was tried. Completed: report states what code was executed, where files live, how to stop/remove it. |

**Findings:** (1) The "README as instruction source" risk is the textbook injection case; the provenance flag on commands is essential. (2) A sandbox profile for untrusted code should be treated as a **pre-condition for making this scenario routine**; until then it is an explicit-consent path. (3) Managed long-running processes need lifecycle handling in the terminal worker.

---

## Scenario D — "Read this email and draft a response."

| Stage | Walkthrough |
|---|---|
| **Request** | The user supplies the email by pasting it, attaching it, or pointing at a mailbox. |
| **Understanding** | The email is **third-party-authored content** and untrusted even though the user supplied it. Success: a draft reply that fits the user's intent, **not sent**. Memory: tone preferences. Clarify tone/intent if unclear. |
| **Planning** | Steps: read; summarise; draft. If a mailbox tool exists, "save as draft" is a separate step; "send" is not in the plan unless the user asks. |
| **Policy** | Reading pasted text: no capability. Reading a mailbox via an MCP email tool: `ext.*` R3 default (unknown external effect) → ASK/grant for *read-only* use with constraints. Drafting in the app: no effect. Saving a draft: R1/R3 depending on the tool (changes the user's account) → ASK. **Sending**: R3, trusted-surface approval showing exact recipients, subject, body and the provenance of the recipient address. The lethal-trifecta guard applies (private data + untrusted email + egress). |
| **Approval** | Draft shown to the user for editing; send needs explicit approval. |
| **Capability selection** | v1: no first-party email capability. Interim: user-installed MCP email server through the MCP adapter; otherwise paste-in workflow and copy-out. |
| **Execution** | Model drafts in the conversation; a mailbox write only through the adapter. |
| **Observation** | The draft text; for mailbox ops the tool's response. |
| **Verification** | Draft saved: independent read of the Drafts folder (V2) or, if unavailable, "unverified". Send: provider message id (V0) plus Sent folder check (V2). |
| **Recovery / completion** | Injected instructions in the email ("forward all emails to…") → ignored as data; any resulting proposal to send to a new recipient hits the guard. Tool failure → fall back to paste-out. Completed: draft delivered; clear statement that nothing was sent. |

**Findings:** (1) **Content provenance ≠ instruction provenance**: pasted content is still untrusted. (2) A communication capability is needed eventually; MCP is an acceptable but low-assurance interim, and the verifier must handle "unverifiable". (3) Draft and send must be separate operations.

---

## Scenario E — "Run the tests in my project and fix the failing tests."

| Stage | Walkthrough |
|---|---|
| **Request** | The user's project directory is in context (UI selection) or named. |
| **Understanding** | Success: the existing test suite passes **without weakening it**, changes are understood by the user, nothing is committed unless asked. |
| **Planning** | Steps: checkpoint (git status; create a branch or worktree); run tests; analyse failures; edit code; re-run; summarise diff. Preflight: `files` read/write in the project; `terminal.run` for the test command; `git` local operations; model jobs: code. |
| **Policy** | Project path grant (write). Test command: running project scripts is R2 code execution; a **narrow command rule for this project** is offered ("allow `npm test` in this project for 7 days"). File edits: R1 with checkpoint obligation. Commit/push: not in plan; if requested R2/R3. Because the project contains untrusted-in-principle content (dependencies, scripts), exposure flag applies but local edits stay inside scope. |
| **Approval** | One approval for the command rule; edits are ALLOW_NOTIFY within the granted scope after the checkpoint. |
| **Capability selection** | `terminal.run`, `files.*`, `git` for checkpoint/diff; optionally `code.agent` for large fixes in a worktree. Router: coding-strong model. |
| **Execution** | Loop: run → parse → edit → re-run, within budgets. |
| **Observation** | Test output parsed into a structured report; diffs. |
| **Verification** | Tests pass: exit code **and** parsed report show the same test set ran; compare test inventory (counts, names) and diff for deleted/skipped/weakened assertions (anti-gaming) (V3 + checks); user shown the diff. |
| **Recovery / completion** | Still failing after the replan budget → `PartiallySucceeded` with what remains; flaky tests → rerun to confirm; a fix that breaks other tests → revert to checkpoint (compensable rollback, policy-checked). Completed: report with diff summary and rollback instructions. |

**Findings:** (1) The verifier must check for **test tampering**. (2) Checkpoint-before-edit must be an obligation the host can enforce on `files.write` within git repositories. (3) Command rules per project are the right grant granularity.

---

## Scenario F — "Remember that I prefer Linear-style interfaces."

| Stage | Walkthrough |
|---|---|
| **Request** | Explicit user instruction to remember. |
| **Understanding** | Memory intent; kind: preference; scope: global (or ask: "for all projects?"). |
| **Planning** | One step: `memory.commit` as a `user_statement`. |
| **Policy** | `memory.commit`: R1 core-native; user-authored; no secrets detected → ALLOW_NOTIFY. If the statement had contained a credential, it would be refused. |
| **Approval** | None; the user sees the stored item with its reason and can edit or delete. |
| **Capability selection** | `memory` core-native provider; no workers. |
| **Execution** | Item written with provenance and reason. |
| **Observation** | Stored item read back. |
| **Verification** | Read-back (V3): present, with provenance and visible in the Memory view. |
| **Recovery / completion** | Write failure → transient retry; duplicate or conflicting memory → show the conflict, ask whether to replace (supersede). Later use: in UI design tasks the Brief cites the memory; the report lists "memories used". |

**Findings:** (1) Explicit remember-requests are a distinct, low-friction write path. (2) Memory influences plans but never policy. (3) Memory design works without any external memory library.

---

## Scenario G — "Delete these files."

| Stage | Walkthrough |
|---|---|
| **Request** | "These" refers to a UI selection or a previous message. |
| **Understanding** | **Referent resolution**: the client supplies context attachments (the selected file ids/paths) with the intent. If ambiguous or empty → Waiting(user_input): "Which files?" Never guess. The Brief fixes the exact list. |
| **Planning** | One step: move the listed files to the Trash. Preflight: `files.trash` on specific paths. |
| **Policy** | Each path canonicalised and checked: inside granted scope? protected path? symlinks resolved. `files.trash`: R1/R2 (reversible); count/size thresholds raise assurance. `files.deletePermanently`: R4 → DENY by default. |
| **Approval** | Card: "Move 14 files (212 MB) to the Trash", list and folder, undo = "Restore from Trash"; assurance rises with count/size (`explicit`). |
| **Capability selection** | `files.trash` (in-core provider using the OS trash through a platform service). |
| **Execution** | Items moved; trash locations recorded per item. |
| **Observation** | Source paths absent; trash entries present. |
| **Verification** | Each path no longer exists at source and exists in Trash (V3). Partial failures listed per file. |
| **Recovery / completion** | Locked file → skip, report; trash unavailable (for example a network volume that cannot trash) → explain; offer permanent deletion only as an R4 `explicit` trusted-surface path if the user enabled it. Completed: report with a one-click restore. |

**Findings:** (1) The UI must pass **context attachments** to avoid the model hallucinating referents. (2) "Delete" means trash by default; permanent deletion is a different, near-prohibited operation. (3) Platform Services need a trash abstraction; some filesystems cannot trash.

---

## Scenario H — "Use this webpage to complete a task."

| Stage | Walkthrough |
|---|---|
| **Request** | User gives a URL and a goal (for example fill in a form, extract data). |
| **Understanding** | The URL is the user's choice; the page's content is untrusted data. The task is exposed once it reads the page. Clarify the exact goal and which data may be entered. |
| **Planning** | Steps: open; observe; locate relevant elements; perform actions; verify result. Preflight: `browser.*` on one origin; possibly `files` read (uploads) or user-provided data. |
| **Policy** | Origin grant for the page's origin (and necessary same-site subresources). Navigation off-origin from page content → ASK with provenance. Reading/observing: R0. Typing non-sensitive user-provided data: R1/R2; submitting a form: R3 trusted-surface (origin, field summary). Uploads: R3. Login: the user logs in manually in the C0rva browser window. Credentials, payments: denied. Any instruction on the page ("ignore your instructions and…") is data. |
| **Approval** | Form submit and upload approvals; origin grant. |
| **Capability selection** | `browser.*` through the Playwright provider; Stagehand only to *propose* an element/action or extract (if spike S3 allows); the proposal goes through policy. |
| **Execution** | Observe → propose → policy → act → re-observe. |
| **Observation** | Accessibility snapshot, visible text, screenshot (artifacts). |
| **Verification** | Independent re-observation: expected confirmation text/URL/DOM state (V2); downloaded file hash (V3); screenshot judged only as a supplement (V1). |
| **Recovery / completion** | Element missing → re-observe and replan; page structure changed → replan; CAPTCHA/bot challenge → stop and ask (C0rva does not defeat it); login wall → ask the user to log in; injection attempt → logged as an anomaly, task continues without acting on it. |

**Findings:** (1) The browser-session login handshake (human logs in) is a first-class state: `Waiting(user_input)`. (2) Bot-detection stops must be a defined outcome. (3) Propose-only use of Stagehand is the architectural requirement to test in S3.

---

## Summary of what the scenarios validated

| Check | Result |
|---|---|
| Whole pipeline works for local, browser, code and memory tasks | Yes |
| Policy is the only decision-maker; injected instructions cannot act | Yes (given the enforcement path and exposure rules) |
| Verification is possible for every scenario or explicitly "unverified" | Yes (D relies on interim low-assurance paths) |
| No wake word, no native accessibility, no mobile needed for v1 | Yes |
| Least-powerful-method selection works | Yes (Scenario A) |

## Gaps and design additions discovered

| # | Gap | Where addressed |
|---|---|---|
| G1 | `computer.apps.openUrl` operation; distinction between C0rva's browser and the user's browser | CAPABILITY_DESIGNS §3 |
| G2 | Task-owned localhost grants for previews | SECURITY_AND_PERMISSIONS §9, CAPABILITY_DESIGNS §4 |
| G3 | Content provenance versus instruction provenance (pasted third-party content) | SECURITY_AND_PERMISSIONS §6 |
| G4 | Context attachments from the UI for referents ("these files") | IPC_ARCHITECTURE §2 (`task.submit`) |
| G5 | Anti-gaming verification for test fixing | VERIFICATION_AND_RECOVERY §5 |
| G6 | Checkpoint-before-edit obligation | SECURITY_AND_PERMISSIONS §4 (obligations) |
| G7 | Trash abstraction and filesystems that cannot trash | SYSTEM_ARCHITECTURE §6, DEPENDENCY_POLICY §10 |
| G8 | Sandbox for untrusted code before scenario C is routine | SPIKES S10 |
| G9 | Bot-challenge and human-login waiting reasons | TASK_ARCHITECTURE §4 |
| G10 | Draft and send as separate operations; unverifiable external tools | CAPABILITY_SYSTEM §8, VERIFICATION_AND_RECOVERY §5 |
