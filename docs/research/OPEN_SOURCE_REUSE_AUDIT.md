# C0rva — Open-Source Reuse & Architecture Audit

| | |
|---|---|
| Status | Draft for review — research only, no implementation |
| Date | 2026-10-14 |
| Companion document | [DEPENDENCY_DECISION_MATRIX.md](DEPENDENCY_DECISION_MATRIX.md) |
| Scope | Open-source reuse, abstraction strategy, architecture, stack, security |

## 0. How to read this document, and its limits

**Evidence base.** Repository facts (licence, last push, stars, open issues, release tags, README claims, package names and versions) were collected on 2026-10-14 from the GitHub API and the npm registry. READMEs of the named repositories were read. Licence files were read where GitHub could not classify them.

**What was not done.**
- No repository was cloned, built or executed, and no source code was reviewed line by line.
- Transitive dependency trees and their licences were not scanned. This needs a tool such as `license-checker` or `scancode` once a candidate set is approved.
- Security claims about third-party projects come from their documentation, not from testing.
- Model and asset licences (Whisper weights, Silero VAD, Kokoro, UI-TARS weights, Piper voices) are marked **(verify)** where they come from general knowledge rather than a file I read.

**Legal caution.** Nothing here is legal advice. Where a licence situation is ambiguous it is flagged **[LEGAL REVIEW]** and collected in §4.3.

**Confidence markers used below.** *Verified* = read from the source on the date above. *Inferred* = reasoned from verified facts. *Unverified* = from general knowledge, must be checked before relying on it.

---

## 1. Executive summary

**Recommendation: Approach D, delivered incrementally (Approach E in practice).** C0rva should own its orchestration core and a thin set of capability interfaces, and put mature open-source components behind those interfaces. It should not fork or sit on top of an existing assistant.

**Why not reuse a whole assistant.** The nearest existing project is **Dodaios** (Apache-2.0, formerly Personal Jarvis, created 2026-05-31). It already does voice, wake word, computer use, a plugin marketplace, agents, memory and a four-level risk check. It is also a 1.7 GB, Python-centred repository with its own product identity (pets, a 3D "Verse", a marketplace), a trademark file and a licence history that changed from MIT to Apache-2.0. Forking it would mean inheriting its architecture and its security surface, which conflicts with the principle that C0rva owns orchestration, permissions and the Corva experience. It is the most valuable **study** target in this audit, not a base.

**Strongest components to reuse** (all *Verified* unless noted):

| Area | Candidate | Licence | Role |
|---|---|---|---|
| Tool protocol | `@modelcontextprotocol/sdk` | MIT, transitioning to Apache-2.0 | Client for external tool servers |
| Browser | Playwright; Stagehand | Apache-2.0; MIT | Deterministic control; AI-driven act/extract |
| Model SDK | Vercel AI SDK (`ai`) | Apache-2.0 | One interface to many providers |
| Local models | Ollama; llama.cpp | MIT; MIT | Local inference over HTTP |
| Speech | whisper.cpp; sherpa-onnx | MIT; Apache-2.0 | STT, VAD, possibly keyword spotting and TTS |
| Terminal | node-pty + xterm.js; execa | MIT | Interactive PTY and non-interactive processes |
| Desktop input | nut.js (community fork) | Apache-2.0 | Mouse, keyboard, screen, windows |
| Computer-use model loop | `@ui-tars/sdk` | Apache-2.0 | Optional vision-model implementation |
| Shell | Electron | MIT | Desktop shell |

**Findings that change assumptions.**
1. **nut.js is not a normal dependency any more.** The maintainer removed the public npm packages in 2025. Source remains, and a community fork (`@nut-tree-fork/nut-js`, Apache-2.0) is published. The upstream repo has no root LICENSE file although its package says Apache-2.0. This is a single-maintainer, supply-chain and licence-clarity risk. **[LEGAL REVIEW]**
2. **Wake word is a licensing trap.** openWakeWord's code is Apache-2.0 but its pretrained models are CC BY-NC-SA 4.0 (non-commercial). Porcupine's wrapper is Apache-2.0 but its engine needs a Picovoice AccessKey. Neither is a clean base for a custom "Hey Corva" phrase. Needs a spike.
3. **Piper TTS is split.** The MIT repository is archived (2025-08); the successor is GPL-3.0. Voice model licences vary per voice.
4. **"Open Interpreter" is no longer a computer-control project.** The repository is now a Rust coding agent forked from OpenAI Codex.
5. **"awesome-jev" is unrelated.** It lists projects built on TypeSafe's proprietary "Jev" decision model, not Jarvis-style assistants. You may have meant a different list.
6. **Claude Agent SDK is not open source.** Its licence is "see README" (Anthropic commercial terms). Whether a C0rva user may authenticate it with a consumer subscription needs checking. **[LEGAL REVIEW]**
7. **MCP's licence is mid-transition** (MIT to Apache-2.0, per contributor consent). Both are permissive, but the mixed state should be recorded. **[LEGAL REVIEW, low urgency]**

**Estimated reuse payoff.** See §15.4. Reuse removes much of the commodity integration work (browser, protocol clients, speech runtimes, terminals, model SDKs, input) but almost none of what makes C0rva distinct. This is a judgement, not a measurement.

**Recommended next milestone.** Not code yet: an *M0b — Architecture Ratification* step (ADRs, capability-contract spec, threat model, legal review requests), then small time-boxed spikes, then M1. Details in §17.

---

## 2. C0rva requirements (as they constrain reuse)

Distilled from the product specification and README. Each drives selection criteria.

| # | Requirement | Consequence for reuse |
|---|---|---|
| R1 | Local-first; no mandatory C0rva cloud | Reject components that need a vendor cloud to function (e.g. Browserbase-only features, TypeSafe Jev). |
| R2 | Model-agnostic; local models eventually | Reject components hard-wired to one provider. Need a provider abstraction. |
| R3 | Capability-oriented, multiple implementations per capability | Every third-party piece sits behind a C0rva-owned interface. |
| R4 | Model is not the security boundary | Policy enforcement must live in C0rva code, outside any borrowed agent loop. |
| R5 | macOS, Windows, Linux | Reject single-OS components as the *only* implementation. Allow them as one platform adapter. |
| R6 | Verification and recovery are first-class | Borrowed agent loops rarely verify outcomes; C0rva must own this. |
| R7 | Memory is transparent and user-controllable | Reject opaque or cloud memory services. Memory schema must be C0rva-owned. |
| R8 | Possibly commercial (Numbers.com is named) | Avoid GPL/AGPL in distributed code; avoid non-commercial model licences. **Confirm intent (§18).** |
| R9 | Quality bar near Raycast/Linear | Do not adopt another product's UI. |
| R10 | Future phone companion | Core must be able to run as a headless local service, not be fused to a window. |

---

## 3. Repository inventory

### 3.1 Named in the brief

| # | Repository | What it actually is | Verified facts |
|---|---|---|---|
| 1 | `fatwang2/awesome-jev` | A curated list of ~185 projects built on TypeSafe "Jev", a proprietary typed-decision API | MIT; pushed 2026-10-12; 225 stars. Not a software component. |
| 2 | `kevinbadi/jev-voice` | macOS voice control: whisper.cpp → one call to the Jev cloud API → macOS actions | MIT; Python; macOS/Apple Silicon only; 115 stars; pushed 2026-09-23 |
| 3 | `Dodaios/Dodaios` | "Agent OS": voice, wake word, computer use, agents, memory, plugins, risk-check, coding-agent panes | Apache-2.0 (≥2.0.0; ≤1.6.0 MIT); created 2026-05-31; pushed 2026-10-14; 204 stars; 77 issues; 72 forks; ~1.7 GB; Python 3.11+ |
| 4 | `aviarytech/jarvis` | A fork of `wassgha/opendex` ("OpenDex"): voice-first Electron assistant on the Vercel AI SDK | MIT; fork; fork pushed 2026-06-29; upstream `wassgha/opendex` pushed 2026-09-18, release v1.1.14 (2026-07-11), 68 stars |
| 5 | `134ertel/jarvis` | Windows-only Electron + Python/FastAPI assistant | **No licence file**; 3 stars; pushed 2026-07-22 |
| 6 | `bytedance/UI-TARS-desktop` | TS monorepo: Agent TARS (CLI/web agent stack) and UI-TARS Desktop (GUI agent app); SDK with operators | Apache-2.0; pushed 2026-10-09; v0.3.1 (2026-10-08); 39k stars; 482 issues |
| 7 | `nut-tree/nut.js` | Cross-platform mouse/keyboard/screen/window automation for Node | Source Apache-2.0 per `package.json`; **no root LICENSE**; upstream last push 2024-05-01; public npm packages removed; fork `@nut-tree-fork/nut-js` 4.2.6 on npm |
| 8 | `browserbase/stagehand` | SDK for AI browser agents (`act`, `extract`, `observe`, agent) | MIT; pushed 2026-10-14; `@browserbasehq/stagehand` 4.2.1; TS, Python, Go SDKs; 391 issues |
| 9 | `openinterpreter/openinterpreter` | A Rust terminal **coding agent**, fork of OpenAI Codex, tuned for low-cost models | Apache-2.0; pushed 2026-10-11; 68k stars |

### 3.2 Additional projects identified

| Area | Project | Licence (verified) | Last push |
|---|---|---|---|
| Whole assistants | `openclaw/openclaw` (TS, multi-channel gateway) | MIT | 2026-10-14 |
| Computer use | `trycua/cua` (Rust, computer-use agent infrastructure and sandboxes) | MIT | 2026-10-14 |
| macOS automation | `openclaw/Peekaboo` (Swift CLI + MCP, screenshots/AX) | MIT | 2026-10-14 |
| Windows automation | `mediar-ai/terminator` (Rust, UI Automation) | MIT | 2026-06-02 |
| Desktop automation | `asweigart/pyautogui` (Python) | BSD-3-Clause | 2024-08-20 |
| Screen memory | `screenpipe/screenpipe` | **Commercial licence** | 2026-10-14 |
| Browser | `microsoft/playwright`; `microsoft/playwright-mcp` | Apache-2.0 | 2026-10-14; 2026-10-08 |
| Browser agent | `browser-use/browser-use` (Python) | MIT | 2026-10-09 |
| Protocol | `modelcontextprotocol/typescript-sdk`; `…/servers` | MIT→Apache-2.0 transition | 2026-10-14; 2026-10-13 |
| Local inference | `ollama/ollama`; `ggml-org/llama.cpp` | MIT; MIT | 2026-10-14 |
| STT | `ggml-org/whisper.cpp` | MIT | 2026-10-12 |
| Speech toolkit | `k2-fsa/sherpa-onnx` (STT, TTS, VAD, keyword spotting) | Apache-2.0 | 2026-10-14 |
| TTS | `rhasspy/piper` (archived); `OHF-Voice/piper1-gpl` | MIT; **GPL-3.0** | 2025-08-26; 2026-10-11 |
| Wake word | `dscripka/openWakeWord`; `Picovoice/porcupine` | Code Apache-2.0 (models **CC BY-NC-SA**); Apache-2.0 wrapper + AccessKey | 2025-12-30; 2026-10-07 |
| Model SDK | `vercel/ai`; `BerriAI/litellm` | Apache-2.0; MIT + separate `enterprise/` licence | 2026-10-14 |
| Agent frameworks | `langchain-ai/langgraphjs`; `mastra-ai/mastra` | MIT; Apache-2.0 with separately-licensed `ee/` directories | 2026-10-14 |
| Memory | `mem0ai/mem0`; `letta-ai/letta` (Python) | Apache-2.0 | 2026-10-12; 2026-09-10 |
| Coding agents | `openai/codex`; `aaif-goose/goose`; `anomalyco/opencode`; Claude Agent SDK | Apache-2.0; Apache-2.0; MIT; proprietary | 2026-10-14 |
| Shell | `electron/electron`; `tauri-apps/tauri` | MIT; Apache-2.0 (dual with MIT, verify) | 2026-10-14 |
| Terminal/process | `microsoft/node-pty`; `xtermjs/xterm.js`; `sindresorhus/execa` | MIT; MIT; MIT | 2026-10 |
| Git | `isomorphic-git/isomorphic-git` | MIT | 2026-10-12 |
| Data | `WiseLibs/better-sqlite3`; `drizzle-team/drizzle-orm`; `colinhacks/zod` | MIT; Apache-2.0; MIT | 2026-08 to 2026-10 |

---

## 4. Licence analysis

### 4.1 Summary table

"Commercial / modify / redistribute" answers whether the licence permits it. "Obligations" lists what we must do.

| Project | Licence (version) | Commercial | Modify | Redistribute | Obligations and notes |
|---|---|---|---|---|---|
| Dodaios | Apache-2.0 from 2.0.0; MIT up to 1.6.0 | Yes | Yes | Yes | Keep LICENSE and NOTICE; state changes; patent grant. Bundles third-party code (Hermes-agent MIT, T3 Code MIT, Silero VAD model) with own notices. Has `TRADEMARK.md`: names and marks not licensed. |
| OpenDex / aviarytech fork | MIT | Yes | Yes | Yes | Keep copyright and notice. |
| 134ertel/jarvis | **None** | **No right granted** | No | No | No licence means all rights reserved by default. Do not reuse code. |
| jev-voice | MIT | Yes | Yes | Yes | Keep notice. Runtime depends on TypeSafe's proprietary API (separate terms). |
| awesome-jev | MIT | Yes | Yes | Yes | Not relevant as a component. |
| UI-TARS-desktop | Apache-2.0 | Yes | Yes | Yes | NOTICE/attribution; state changes. **UI-TARS model weights have their own licence (verify).** Remote operators may use ByteDance-hosted services (R1). |
| nut.js | Apache-2.0 per package manifest; **no LICENSE file in repo root** | Probably yes | Probably yes | Probably yes | **[LEGAL REVIEW]**: confirm the licence text and the right of the community fork to publish. Native add-on binaries (libnut) carry their own terms. |
| Stagehand | MIT | Yes | Yes | Yes | Cloud features (Browserbase) are separate paid services; the local mode does not require them. |
| Open Interpreter | Apache-2.0 | Yes | Yes | Yes | Derived from OpenAI Codex (Apache-2.0); preserve notices. |
| Playwright / Playwright MCP | Apache-2.0 | Yes | Yes | Yes | Browser binaries downloaded at install have their own licences (Chromium, Firefox, WebKit). |
| MCP SDK / servers | MIT→Apache-2.0 transition; repo LICENSE text states both | Yes | Yes | Yes | Mixed provenance per contribution. Record both texts. **[LEGAL REVIEW, low]** |
| whisper.cpp | MIT | Yes | Yes | Yes | **Model weights are separate files** (OpenAI Whisper weights are MIT, *unverified*). |
| llama.cpp / Ollama | MIT | Yes | Yes | Yes | **Model weights carry their own licences** (Llama, Gemma, Qwen, etc. vary; some restrict use). C0rva must not bundle models without checking each. |
| sherpa-onnx | Apache-2.0 | Yes | Yes | Yes | Each bundled model has its own licence (verify per model). |
| Piper (old) | MIT, **archived** | Yes | Yes | Yes | Unmaintained. Voice models vary. |
| piper1-gpl | **GPL-3.0** | Yes, with copyleft | Yes | Only under GPL | **Strong copyleft.** Avoid in a distributed closed-source product. |
| openWakeWord | Code Apache-2.0; **models CC BY-NC-SA 4.0** | Code yes; **models no** | Yes | Models: share-alike, non-commercial | Pretrained models unusable commercially. Custom training data needs its own audit. |
| Porcupine | Wrapper Apache-2.0; engine proprietary, **AccessKey required** | Needs Picovoice commercial terms | Wrapper only | Restricted | Custom wake phrases require their console. Verify free-tier terms. |
| Vercel AI SDK | Apache-2.0 | Yes | Yes | Yes | NOTICE. |
| LiteLLM | MIT, with `enterprise/` directory under a separate licence | Yes (MIT part) | Yes | Yes | Python proxy; the `enterprise/` code must be avoided. |
| Mastra | Apache-2.0 core; `ee/` directories under a separate licence | Core yes | Core yes | Core yes | Mixed-licence repo. Must exclude `ee/`. |
| LangGraph JS | MIT | Yes | Yes | Yes | None beyond notice. |
| mem0 / Letta | Apache-2.0 | Yes | Yes | Yes | Python; hosted offerings are separate. |
| OpenClaw | MIT | Yes | Yes | Yes | Notice. |
| Peekaboo / Terminator | MIT | Yes | Yes | Yes | Notice. |
| Screenpipe | **Custom commercial licence** | Restricted | Restricted | Restricted | Do not use code. Read terms before even reuse of ideas in a derivative sense. **[LEGAL REVIEW]** |
| Claude Agent SDK | **Proprietary** ("see README"; Anthropic commercial terms) | Per terms | No | Per terms | **[LEGAL REVIEW]** including authentication method and provider usage policies. |
| Codex / Goose / opencode | Apache-2.0 / Apache-2.0 / MIT | Yes | Yes | Yes | Notice. Use as *external processes*, not linked code. |
| Electron | MIT | Yes | Yes | Yes | Chromium and Node bring their own notices; ship an aggregated third-party notices file. |
| Tauri | Apache-2.0 / MIT | Yes | Yes | Yes | Not recommended for other reasons (§12). |
| node-pty, xterm.js, execa, isomorphic-git, better-sqlite3, zod | MIT | Yes | Yes | Yes | Notice. `node-pty` and `better-sqlite3` are native add-ons needing per-platform builds. |
| Drizzle | Apache-2.0 | Yes | Yes | Yes | Optional. |

### 4.2 Cross-cutting licence risks

1. **Models are separate from code.** An MIT runtime does not make its weights MIT. Every model C0rva downloads or recommends needs an entry in a model register.
2. **Copyleft in the voice stack.** The only mature, high-quality open TTS lineage that was MIT (Piper) is archived and its successor is GPL-3.0.
3. **Non-commercial data in "open" models.** openWakeWord's pretrained models are the clearest example.
4. **Mixed-licence monorepos.** Mastra (`ee/`), LiteLLM (`enterprise/`), MCP (transition). Any dependency on one of these needs a path-level exclusion check.
5. **Projects that changed licence.** Dodaios went MIT → Apache-2.0. Releases ≤1.6.0 remain MIT. Pin to an explicit version if ever copied.
6. **Installed-at-runtime binaries.** Playwright browsers, Ollama and models are downloaded by the user, which changes who is the "distributor", but C0rva's installer UX still creates obligations if it fetches them.
7. **Transitive dependencies are unaudited.** Nothing here covers them.

### 4.3 Items for formal legal review

| ID | Item | Why |
|---|---|---|
| L1 | nut.js upstream licence file absent; community fork provenance | Licence text and fork rights unconfirmed |
| L2 | Claude Agent SDK use and authentication model | Proprietary; subscription-auth terms for third-party apps |
| L3 | Screenpipe commercial licence | Custom terms; exclude until reviewed |
| L4 | MCP licence transition | Mixed MIT/Apache-2.0 provenance |
| L5 | Wake-word options (Porcupine terms; openWakeWord models) | Commercial use restrictions |
| L6 | Model register policy (Whisper, Silero, Kokoro, UI-TARS weights, local LLMs) | Weights licences differ from code |
| L7 | Dodaios: trademark file, derived-code policy, if any code is ever ported | Avoid accidental derivation |
| L8 | Brand clearance for the name "C0rva" (already noted in README) | Out of scope here but outstanding |

---

## 5. Technical maturity analysis

Stars are listed only as a secondary signal.

| Project | Activity | Releases | Open issues | Assessment |
|---|---|---|---|---|
| UI-TARS-desktop | Pushed 2026-10-09 | v0.3.1 (2026-10-08); previous stable tag 2025-11-04 | 482 | Active, large, corporate-backed. Agent TARS and the desktop app are separate products in one repo; packages are versioned independently. Moderate fit risk because pieces assume ByteDance model endpoints. |
| nut.js | **Upstream stale since 2024-05** | npm removed; fork 4.2.6 (npm entry modified 2025-03) | 44 | Functionally capable, **governance risk**. The README says it is "still maintained", but the maintainer publicly withdrew free packages. |
| Stagehand | Daily | `@browserbasehq/stagehand` 4.2.1; server v3.7.6 on 2026-08-28 | 391 | Active. Company-backed. Small direct dependency set (Browserbase SDK, OpenTelemetry, Zod). Telemetry/Browserbase hooks need review for R1. |
| Open Interpreter | Active | Frequent | 14 | Now a coding agent (Codex fork). Not a computer-control library. |
| Dodaios | Daily | 3.2.0 (pyproject) | 77 | **Young** (5 months), very fast-moving, huge. Claims broad feature set. Unknown quality of tests and security. High velocity is also high churn. |
| OpenDex | Pushed 2026-09-18 | v1.1.14 (2026-07-11) | 3 | Small, Electron + Vercel AI SDK. Good as a TS/Electron voice reference; few users. |
| jev-voice | Pushed 2026-09-23 | none | 1 | Small demonstration. Pattern valuable; implementation tied to a proprietary API and macOS. |
| 134ertel/jarvis | Pushed 2026-07-22 | none | 0 | Hobby project, Windows-only, no licence. |
| OpenClaw | Daily | npm package | ~9.6k | Enormous, fast-moving, many channels. Broad attack surface. Created 2025-11. |
| Playwright | Daily | 1.64.0 | 185 | Production-grade, Microsoft-backed. |
| MCP SDK | Daily | 1.32.1 | 562 | The de facto standard. Specification and SDK still evolving. |
| whisper.cpp / llama.cpp / Ollama | Daily | Frequent | 352 / 2.5k / 4.3k | Production-grade, widely adopted. |
| sherpa-onnx | Daily | 1.13.8 | 669 | Active, broad (STT/TTS/VAD/KWS), many language bindings including Node. |
| Piper | Archived 2025-08 | – | – | Do not start new work on it. |
| Porcupine | Active | 4.x | 0 | Healthy but proprietary engine. |
| Vercel AI SDK | Daily | `ai` 7.x | 1.4k | Mature and fast. Major versions move quickly; pin and wrap. |
| Mastra / LangGraph JS | Daily | 1.x | 566 / 198 | Active frameworks; heavy opinionated runtime (Mastra pulls ~30 direct deps). |
| Electron | Daily | 44.x | 726 | Mature; rapid major release cadence requires an upgrade policy. |
| node-pty / xterm.js | Active | 1.1.0 / – | 75 / 300 | Mature (VS Code lineage). Native add-on build matrix. |
| better-sqlite3 | Pushed 2026-08 | 13.x | 75 | Mature; native add-on. |

---

## 6. Project-by-project evaluation

Each entry follows: **what it is → what we could reuse → how C0rva would integrate it → what C0rva still builds → verdict.**

### 6.1 Dodaios — STUDY (heavily)
- **Reusable ideas.** A four-level risk check (safe / monitor / ask / block); every run recorded; keys held in the OS credential store; a local "wiki" memory the agent reads, writes and cites; routines; wake phrase configurable; a "keyproxy" directory suggests secret isolation; QA and `AGENTS.md` conventions; installer and release engineering (Homebrew tap, Scoop bucket, signed Windows installs).
- **Why not fork.** Python-centred (installer requires Python 3.11+); ~1.7 GB; product identity and extras conflict with Corva; trademark file; five months old with very fast churn; the core loop is what we want to own. Forking it would make C0rva a downstream of a project with a different roadmap.
- **What C0rva builds anyway.** All of orchestration, policy, verification, memory model, UI.
- **Action.** Read its safety, approvals and memory docs and its risk-check implementation for design ideas; do not copy code. Record a clean-room note in the ADR.

### 6.2 OpenDex (`aviarytech/jarvis` fork of `wassgha/opendex`) — STUDY
- **Reusable ideas.** The nearest TypeScript/Electron/Vercel-AI-SDK voice-first reference. Wake → listen → think with tools → speak loop; local-only voice path; barge-in.
- **Why study only.** Small project, themed UI that we do not want (R9), assistant-style rather than orchestration-style.
- **Note.** The MIT licence would permit reuse, but the architecture does not match ours.

### 6.3 134ertel/jarvis — AVOID
- No licence, so no right to reuse. Windows-only, Python/FastAPI plus Electron, very small. Nothing to learn that Dodaios or OpenDex do not show better.

### 6.4 kevinbadi/jev-voice — STUDY
- **Valuable pattern:** "code produces candidates; the model *selects*; code executes." This supports R4 (model not the security boundary) and reduces hallucinated actions. Also shows a low-latency voice loop (VAD → whisper.cpp → one decision call).
- **Why not reuse.** macOS-only, Python, depends on a proprietary cloud model (violates R1/R2 as a default).

### 6.5 fatwang2/awesome-jev — AVOID (not applicable)
- A directory of projects around TypeSafe's Jev API. It contains SDKs for that service, not assistants. **Question for you (§18): did you intend a different list, such as one for Jarvis-style assistants?**

### 6.6 UI-TARS-desktop — WRAP (selected packages, later milestone) / STUDY (the app)
- **Reusable.** `@ui-tars/sdk` (Apache-2.0, 5 dependencies) provides a GUI-agent loop built around an `Operator` abstraction; `@ui-tars/operator-nut-js`, a browser operator and an Android operator exist; `@ui-tars/action-parser` parses model action output. Agent TARS ships an event-stream viewer and MCP integration.
- **Integration.** Treat "vision model drives the screen" as *one implementation* of ComputerCapability (§10). Wrap the SDK so it receives screenshots and returns *proposed* actions that C0rva's policy engine approves before a real input driver executes them. Do not let the SDK's own operator execute unreviewed.
- **Still C0rva's job.** Policy check on every proposed action, verification, result reporting, stopping and recovery.
- **Cautions.** Operators default to executing directly (a trust boundary problem, see §13). Model weights licence (verify). Some features lean on ByteDance-hosted services. Not mature enough for a first milestone.

### 6.7 nut.js — WRAP (behind an input-driver interface, with a documented replacement plan)
- **Reusable.** Cross-platform keyboard, mouse, scroll, clipboard, screen capture, window listing/focus/resize, image matching via an optional provider.
- **Risk.** Upstream removed public packages; fork provenance; native binary dependency; macOS/Windows permission prompts are our problem (Accessibility, Screen Recording).
- **Mitigation.** Hide behind `InputDriver` and `ScreenCapture` interfaces. Plan platform-native adapters as the long-term primary path: Swift helper on macOS (study Peekaboo), UI Automation on Windows (study Terminator), AT-SPI on Linux. Use nut.js as the fast path to a working cross-platform baseline.
- **Alternative if the fork stops.** Build from source (permitted by the maintainer's README) or drop in a small native module.

### 6.8 Stagehand — WRAP (AI-driven browser tasks) alongside Playwright (deterministic)
- **Reusable.** Natural-language `act`, structured `extract`, `observe`, caching of learned actions, an agent mode. TypeScript SDK with a small dependency set.
- **Integration.** Behind `BrowserCapability`. C0rva calls it for fuzzy tasks; Playwright for exact ones. Use it in *local* mode only; the Browserbase cloud is optional and off by default (R1).
- **Cautions.** Its LLM calls need routing through C0rva's ModelProvider so that C0rva controls which provider sees page content (privacy, prompt injection). Verify that this is possible without patching.
- **Still C0rva's job.** Permission to visit domains; downloads policy; form-submission confirmation; credential handling; treating page content as untrusted.

### 6.9 Open Interpreter — STUDY (and possibly an external coding agent)
- The old computer-control focus is gone. It is now a Codex-derived terminal coding agent. It is **not** a candidate for ComputerCapability.
- It could be launched as an external coding agent via ACP/Codex-compatible exec, the same way as Codex or Goose (§6.13).

### 6.10 OpenClaw — STUDY
- MIT, TypeScript, very popular. A personal gateway with 20+ messaging channels, nodes on several OSes and a skills system. Fine reference for the future communication capability and device pairing (mobile companion).
- **Not a base:** it is a gateway-first design with a very large surface; adopting it would import its security posture and cadence.

### 6.11 Playwright — ADOPT (behind BrowserCapability) ; Playwright MCP — STUDY
- Mature, Apache-2.0, cross-platform, accessibility-tree snapshots are a good model-facing page representation.
- Playwright MCP shows a useful tool surface but running it as a separate MCP server adds a process boundary C0rva does not need for its own first-party browser capability. It remains a fine *external* server users may connect.

### 6.12 MCP (SDK and servers) — ADOPT the SDK; AVOID the reference servers as defaults
- **Adopt.** The TypeScript SDK as the client for *external tool servers*. C0rva is an MCP host. Optionally also expose C0rva capabilities as an MCP server later.
- **Do not make MCP the internal capability contract.** MCP has no native notion of risk class, verification, side-effect declaration, or policy hooks; C0rva needs those (§10). Use an adapter.
- **Reference servers** (filesystem, git, fetch…) are examples. A server with arbitrary filesystem or shell access is exactly what the policy engine must gate. Do not enable by default.

### 6.13 Coding agents (Claude Agent SDK, Codex, Goose, opencode, Open Interpreter) — WRAP as external processes
- **Pattern.** `CodingAgentProvider` interface; C0rva launches the agent as a child process in a scoped working directory (preferably a git worktree), streams events, and applies its own approvals.
- **Why not embed.** They are full agent loops with their own permission models. C0rva must not let them become the security boundary. Run them with reduced privileges and review diffs.
- **Licence.** Codex, Goose, opencode, Open Interpreter: permissive. Claude Agent SDK: proprietary **[LEGAL REVIEW L2]**.

### 6.14 Speech
- **whisper.cpp — WRAP.** Local STT, MIT. Run as a sidecar process or via Node binding; model files managed by a C0rva model register.
- **sherpa-onnx — WRAP (primary candidate for a single voice runtime).** One Apache-2.0 toolkit covering STT, TTS, VAD and keyword spotting, with Node bindings. It could reduce the number of native dependencies. Needs a spike to confirm quality, latency, a custom "Hey Corva" phrase and per-model licences.
- **Silero VAD — likely ADOPT as a model (verify licence).** Dodaios ships it.
- **Piper — AVOID** (archived; successor GPL-3.0).
- **Kokoro (`kokoro-js`, Apache-2.0) — STUDY/spike** as a local neural TTS candidate. OS-native TTS (macOS `say`/AVSpeechSynthesizer, Windows SAPI/OneCore, Linux speech-dispatcher/espeak-ng) is the baseline and has no licence risk. espeak-ng is GPL: use as an OS-provided *external program* only, never linked **[LEGAL REVIEW]**.
- **Wake word.** See §11. No component is cleanly ready.

### 6.15 Local models
- **Ollama — WRAP** over its HTTP API. Easiest for users; separate install.
- **llama.cpp — WRAP (later)** if C0rva ever bundles its own inference server to avoid a second install. Not a first milestone concern.

### 6.16 Model SDK
- **Vercel AI SDK — WRAP.** Gives a uniform streaming/tool-call surface across many providers and local OpenAI-compatible servers. It moves fast (major 7.x), so C0rva's `ModelProvider` interface must not leak SDK types.
- **LiteLLM — AVOID.** Python proxy, extra process, `enterprise/` licence split.
- **Alternative to evaluate.** Direct provider SDKs behind our interface for the two or three we need. Smaller supply chain; more code. Decide in an ADR.

### 6.17 Agent frameworks (LangGraph JS, Mastra) — STUDY, do not adopt
- C0rva's differentiator is orchestration, verification and recovery. Adopting a framework would own the part we want to own, and Mastra's `ee/` split adds licence work. LangGraph's durable-execution and checkpointing ideas are worth reading for the task lifecycle. Neither is adopted.

### 6.18 Memory (mem0, Letta, Screenpipe) — STUDY; Screenpipe AVOID
- mem0 and Letta are Python and tuned for LLM-managed memory. C0rva memory must be inspectable, correctable, exportable and deletable (R7), so the schema and write path belong to C0rva. Read their retrieval and consolidation designs.
- Screenpipe records the screen continuously and has a commercial licence. Out of scope for now; privacy-heavy. AVOID.

### 6.19 Terminal and Git
- **node-pty — ADOPT (inside a TerminalCapability worker).** Interactive PTY. Native add-on, per-platform builds.
- **xterm.js — ADOPT (UI only).** Renders terminal output in the app.
- **execa — ADOPT.** Safe argv-style process execution without a shell (no string concatenation).
- **Git — WRAP the system `git` binary** via execa with an allowlisted command set. **isomorphic-git — STUDY / fallback only**: it lags full Git behaviour, and C0rva needs worktree and hooks fidelity.

### 6.20 Database and validation
- **SQLite — ADOPT.** Via `better-sqlite3` or Node's built-in `node:sqlite` where the Electron-bundled Node version supports it (decide in an ADR; fewer native add-ons is better).
- **Drizzle — optional.** Small schema/migration benefit; adds a dependency. Defer.
- **Zod — ADOPT.** Schema validation at every boundary (IPC, capability I/O, MCP tool arguments, model output).

### 6.21 Shell: Electron vs Tauri
- See §12.1. Recommended: Electron, for ecosystem fit.

### 6.22 Others briefly
- **browser-use (Python, MIT) — STUDY.** Excellent agent-in-browser ideas; Python mismatch.
- **trycua/cua (Rust, MIT) — STUDY.** Computer-use agent infrastructure and sandbox VMs; relevant later for isolated execution.
- **Peekaboo (Swift, MIT) — STUDY now, possibly WRAP later** as macOS adapter helper (screenshots, AX tree).
- **Terminator (Rust, MIT) — STUDY** for Windows UIA design; last push 2026-06 shows slower cadence.
- **pyautogui — AVOID.** Python, stale since 2024.

---

## 7. Classification (summary)

| Class | Projects |
|---|---|
| **ADOPT** (direct dependency) | MCP TypeScript SDK; Playwright; Zod; node-pty; xterm.js; execa; SQLite driver; Electron |
| **WRAP** (behind C0rva interface) | Vercel AI SDK (or direct provider SDKs); Ollama; llama.cpp (later); Stagehand; nut.js fork; whisper.cpp; sherpa-onnx (pending spike); `@ui-tars/sdk` (later); system `git`; coding agents (Codex, Goose, opencode, Open Interpreter, Claude Agent SDK) as external processes; Peekaboo (later, macOS) |
| **FORK** | **None recommended.** No candidate justifies the maintenance burden. The nearest case is nut.js if the fork stalls: build from permitted source at that point. |
| **STUDY** | Dodaios; OpenDex; jev-voice; OpenClaw; Agent TARS app; UI-TARS desktop app; browser-use; trycua/cua; Terminator; mem0; Letta; LangGraph JS; Mastra; Playwright MCP; isomorphic-git; Kokoro (spike) |
| **AVOID** | 134ertel/jarvis (no licence); awesome-jev (not applicable); Screenpipe (commercial); LiteLLM; pyautogui; Piper (archived) and piper1-gpl (GPL-3.0); openWakeWord pretrained models (non-commercial); Porcupine as the default (proprietary engine, AccessKey) |

Full per-project reasoning is in [DEPENDENCY_DECISION_MATRIX.md](DEPENDENCY_DECISION_MATRIX.md).

---

## 8. Recommended reusable components (consolidated)

| Capability area | Primary | Secondary / fallback | Notes |
|---|---|---|---|
| Tool protocol client | MCP SDK | – | C0rva also gains the whole MCP server ecosystem |
| Browser (deterministic) | Playwright | – | |
| Browser (AI-driven) | Stagehand local mode | C0rva's own loop over Playwright | Route LLM calls via ModelProvider |
| Desktop input / screen | nut.js fork | Native adapters per OS | Long-term: native first |
| Computer-use model | `@ui-tars/sdk` (proposal-only) | Provider vision models (Claude / OpenAI computer use) | Later milestone |
| STT | whisper.cpp or sherpa-onnx | Cloud STT by user choice | Spike decides |
| VAD | Silero (verify) | sherpa-onnx VAD | |
| TTS | OS-native | Kokoro (spike), cloud TTS by choice | No GPL |
| Wake word | **Open question** | sherpa-onnx keyword spotting; push-to-talk | Spike |
| Model access | Provider interface; Vercel AI SDK inside one adapter | Direct provider SDKs | |
| Local models | Ollama | llama.cpp | |
| Terminal | node-pty (+ xterm.js UI) | – | In a separate worker process |
| Process execution | execa | – | argv only, no shell strings |
| Git | System git via execa | isomorphic-git for read-only | |
| Coding agents | External processes via adapter | – | |
| Storage | SQLite | – | |
| Validation | Zod | – | |
| Notifications | Electron `Notification` | OS-native helpers | No extra library needed |
| Packaging | electron-builder or Electron Forge (decide in ADR) | – | Code signing and notarization are required work |

---

## 9. Recommended C0rva-owned components

These carry the product's distinct value and must not be borrowed.

| Component | Why owned |
|---|---|
| **Task lifecycle and orchestrator** | State machine (understood → planned → approved → executing → verifying → recovering → complete/failed), cancellation, resumption. Frameworks would own this loop. |
| **Planner and plan model** | Plan as data the user can inspect, with typed steps, capabilities used, risk, and expected observable outcome. |
| **Capability registry and discovery** | Knows what actually works on *this* machine and says so honestly (README principle). |
| **Policy engine** | Deny-by-default decisions, risk classes, scopes, approvals, taint rules. The model never decides this. |
| **Verifier** | Per-step postconditions evaluated by deterministic code first (file exists, hash matches, test passed), model-based judgement second. |
| **Recovery manager** | Retry rules per error class, rollback hints, escalate to user. |
| **Model router** | Chooses provider/model per task by capability, privacy, cost and availability. |
| **Memory model and store** | Schema, provenance, retention, inspect/correct/export/delete. |
| **Audit trail** | Append-only, tamper-evident, user-readable. |
| **Corva interaction layer** | Personality, conversational turn handling, confirmation phrasing, voice states. |
| **UI/UX** | The visible product. |
| **Cross-capability coordination** | Data hand-off and context between capabilities. |
| **Model register and licence ledger** | Operational answer to §4.2 item 1. |

**One recommended change to the spec's framing.** "Model selection" and "planning" are separate. Plans should be generated by a model but *validated, normalised and risk-classified by C0rva code* before anything runs. The planner proposes; the policy engine disposes.

---

## 10. Proposed abstraction layer

### 10.1 Principle
Every third-party component is reached through a C0rva-owned interface. Interfaces describe *what C0rva needs*, not what a library offers. Each carries metadata that MCP and most libraries lack: **side-effect class, risk class, required scopes, and postcondition hints.**

### 10.2 Core contract (conceptual, not code)

| Concept | Meaning |
|---|---|
| **CapabilityProvider** | A registered implementation of a capability on a platform, with `isAvailable`, declared actions, health and platform support. |
| **Action descriptor** | Name, typed input schema, typed output schema, **side-effect class** (read / write-local / write-external / destructive / communicate), **default risk**, **scopes required** (path, domain, app), **idempotency**, **verification hints**. |
| **Execution context** | Task id, user-approved scope, trace id, cancellation token, **taint labels** on any data derived from untrusted sources. |
| **Result** | Typed output, observations (evidence), error class, partial-completion info. |
| **Event** | Everything emits structured events for UI, audit and verification. |

### 10.3 Capability interfaces

| Interface | Responsibilities | Candidate implementations |
|---|---|---|
| **ComputerCapability** (split below) | Applications, windows, input, screen | See next rows |
| ↳ **AppDiscovery / WindowManager** | List installed/running apps, focus, window geometry | nut.js; native per OS |
| ↳ **InputDriver** | Mouse, keyboard, clipboard | nut.js fork; native per OS |
| ↳ **ScreenObserver** | Screenshots, accessibility tree | nut.js; Peekaboo (mac); UIA (win); AT-SPI (linux) |
| ↳ **GuiAgentProvider** | Proposes the next GUI action from an observation | UI-TARS SDK; provider computer-use models |
| **BrowserCapability** | Navigate, read, interact, extract, download | Playwright; Stagehand |
| **FileCapability** | Search, read, write, move, trash-not-delete, watch | Node fs behind path policy (no library needed) |
| **TerminalCapability** | Run command (argv), interactive PTY, cancel, capture | execa; node-pty |
| **GitCapability** | Status, diff, branch, worktree, commit, push | System git |
| **CodingAgentProvider** | Run an external coding agent in a scoped workspace | Codex; Goose; opencode; Open Interpreter; Claude Agent SDK |
| **VoiceCapability** (split) | | |
| ↳ **WakeWordDetector** | Detect the wake phrase | TBD (spike) |
| ↳ **SpeechRecognizer** | Streaming and batch STT | whisper.cpp; sherpa-onnx; cloud |
| ↳ **SpeechSynthesizer** | TTS | OS-native; Kokoro; cloud |
| **MemoryCapability** | Store, retrieve, inspect, correct, export, delete | C0rva SQLite store; optional embedding provider |
| **NotificationCapability** | Notify, with action buttons for approvals | Electron; OS-native |
| **CommunicationCapability** (later) | Email, chat | Per-service adapters; OpenClaw as reference |
| **ModelProvider** | Chat, tool calling, vision, embeddings, transcription; reports capabilities, locality, cost, data-handling policy | Vercel AI SDK adapter; direct SDKs; Ollama |
| **ToolProvider** | External tool server | MCP adapter; internal tools |
| **SecretStore** | Store/read credentials | Electron `safeStorage` / OS keychain |
| **Clock / IdGen / FS abstractions** | For deterministic tests | Internal |

### 10.4 Why not use MCP as the internal contract
MCP is a good *interop* protocol and C0rva should speak it. As an internal contract it misses risk metadata, verification hooks, cancellation semantics and platform availability. Wrapping MCP tools in a `ToolProvider` adapter lets C0rva (a) assign risk to tools the server does not describe, (b) pin tool descriptions against later change, and (c) deny by default.

---

## 11. Conflicts and duplication

| Problem | Contenders | Recommendation |
|---|---|---|
| **Computer control** | UI-TARS, nut.js, OS APIs, Peekaboo, Terminator, provider computer-use models | **Layered.** Prefer structured methods first (application APIs, MCP, accessibility tree), then input drivers, then vision-model GUI control as the last resort. Support multiple implementations behind `InputDriver`, `ScreenObserver` and `GuiAgentProvider`. nut.js for the baseline; native adapters over time; UI-TARS and provider models as pluggable GUI agents. |
| **Browser** | Playwright, Stagehand, browser-use, Playwright MCP, UI-TARS browser operator | **Playwright primary, Stagehand as AI layer.** Avoid more than these two in v1. |
| **Voice runtime** | whisper.cpp vs sherpa-onnx | **Choose one by spike**, wrap anyway. sherpa-onnx wins if it covers STT + VAD + KWS adequately (fewer native deps); whisper.cpp wins on transcription quality and familiarity. |
| **TTS** | Piper, piper1-gpl, Kokoro, OS-native | **OS-native baseline, Kokoro optional, no GPL.** |
| **Wake word** | openWakeWord, Porcupine, sherpa-onnx KWS, push-to-talk | **Push-to-talk first** (always available, private, no model licence). Wake word is a spike with an explicit licence gate (§13.3 and §16 R-6). |
| **Model access** | Vercel AI SDK, LiteLLM, direct SDKs, Ollama | **One internal interface, one adapter initially.** Vercel AI SDK adapter or two direct SDK adapters; decide in an ADR. |
| **Agent loop** | LangGraph, Mastra, Codex/Goose loops, Stagehand agent, UI-TARS loop | **C0rva's own.** Borrowed loops may run *inside* a capability (e.g. Stagehand inside BrowserCapability) but never above the policy engine. |
| **Memory** | mem0, Letta, Dodaios wiki, C0rva store | **C0rva store**, borrow retrieval ideas. |
| **Coding agents** | Codex, Goose, opencode, Open Interpreter, Claude Agent SDK, Dodaios panes | **Multiple external providers** behind `CodingAgentProvider`; users choose. |
| **Shell** | Electron, Tauri | Electron (§12.1). |

---

## 12. Proposed technology stack

> These are **recommendations for review**, not decisions. Each should become an ADR before use.

### 12.1 Desktop shell: Electron
- **Why.** The reusable ecosystem is overwhelmingly TypeScript/Node: MCP SDK, Playwright, Stagehand, nut.js, UI-TARS SDK, node-pty, Vercel AI SDK. With Electron, C0rva's core and capability workers run on one runtime that the shell already ships. Mature auto-update, signing, tray, global shortcuts, notifications, `safeStorage`.
- **Costs.** Larger install (~100+ MB) and memory; security discipline required (context isolation, sandboxed renderer, strict CSP, Electron Fuses); frequent major releases need an upgrade policy.
- **Tauri alternative.** Smaller and Rust-based, with a strong security model. But nearly every integration above is Node-based, so Tauri would still need a bundled Node sidecar, adding a runtime without removing one. Revisit only if footprint becomes a hard requirement.
- **Note.** The README listed Electron as a candidate. This audit supports it but does not treat it as pre-decided.

### 12.2 Process architecture (the most important structural recommendation)
Do **not** run C0rva's logic in the Electron main process or the renderer.

```
┌───────────────────────── Electron shell (UI only) ─────────────────────────┐
│ Renderer (sandboxed, no Node)  ◄── typed IPC (Zod) ──►  Main (window,      │
│ React UI, Corva, approvals                                tray, hotkeys)    │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ local authenticated channel
                         ┌──────────▼───────────┐
                         │  C0rva Core (daemon) │  headless Node process
                         │  Orchestrator        │  – tasks, planner, router
                         │  Policy engine       │  – permissions, taint, audit
                         │  Verifier / Recovery │  – memory, SQLite
                         └───┬───────┬───────┬──┘
        JSON-RPC over stdio  │       │       │ (each worker: least privilege)
         ┌───────────────────▼┐ ┌────▼─────┐ ┌▼───────────┐ ┌───────────────┐
         │ Browser worker     │ │ Computer │ │ Terminal / │ │ Voice worker  │
         │ Playwright/Stage-  │ │ worker   │ │ Git worker │ │ STT/TTS/VAD   │
         │ hand               │ │ (input,  │ │ (node-pty, │ │               │
         │                    │ │  screen) │ │  execa)    │ │               │
         └────────────────────┘ └──────────┘ └────────────┘ └───────────────┘
         ┌────────────────────┐ ┌──────────────────┐ ┌─────────────────────┐
         │ MCP host (external │ │ Model providers  │ │ Coding agents       │
         │ tool servers)      │ │ cloud/local      │ │ (external processes)│
         └────────────────────┘ └──────────────────┘ └─────────────────────┘
```

**Why.**
1. The core can be restarted, run headless, and later accept a paired phone (R10) without a UI.
2. Workers hold the dangerous powers. The core holds policy. The renderer holds none.
3. A crash in a native add-on (node-pty, nut.js) does not take down task state.
4. Each worker can later get OS-level sandboxing without touching the others.

### 12.3 The rest

| Area | Recommendation | Why |
|---|---|---|
| Language | TypeScript, strict | Matches ecosystem; one language across core/UI/workers. Use Rust or Swift only for small native helpers if needed. |
| Frontend | React with a small, owned design system; no heavy component kit | Quality bar (R9). Avoid generic UI-kit look. |
| Runtime | Node.js (Electron-bundled for the shell; same major version for the daemon) | One runtime to ship and test. |
| Database | SQLite (WAL), single local file per profile; migrations from day one | Local, inspectable, exportable. |
| IPC | UI↔main: Electron IPC with Zod-validated, sender-checked channels. Main↔core and core↔workers: JSON-RPC 2.0 over stdio or a local socket with per-launch token | Process isolation; debuggable; MCP-compatible style. |
| AI provider architecture | `ModelProvider` interface; adapters for cloud and local; **routing table is data**, not code | R2. |
| Local model support | Ollama first (HTTP); llama.cpp bundle later | Lowest user friction first. |
| Voice stack | Push-to-talk + VAD + STT (whisper.cpp or sherpa-onnx, spike) + OS-native TTS; wake word after spike | Cleanest licence path; always works. |
| Computer control | Layered (§11): structured → input drivers → GUI model | Reliability and safety. |
| Browser control | Playwright primary + Stagehand | |
| MCP | C0rva as host; external servers run as child processes under the worker sandbox; **no auto-install**; version/hash pinned; tool descriptions pinned and diffed | MCP servers are code execution. |
| Memory | SQLite tables + FTS; embeddings optional and later (a vector extension needs its own licence check) | Transparent, deletable. |
| Security | See §13 | |
| Testing | Vitest for unit; contract tests every capability implementation must pass; Playwright Test for UI; fake providers and virtual clock; replay fixtures of model outputs; prompt-injection regression corpus; per-OS CI matrix | |
| Packaging | electron-builder or Forge (ADR); code signing + notarization (macOS) and signing (Windows); reproducible lockfiles; SBOM generation; third-party notices file | |
| Supply chain | Lockfile, `npm audit`/OSV in CI, licence allow-list check, pinned native add-on builds | |

---

## 13. Security findings

**Rule:** The model is not the security boundary. Everything below is enforced in C0rva code.

### 13.1 Threat table

| Capability | Principal risks | Required control |
|---|---|---|
| Command execution (node-pty, execa, coding agents) | Arbitrary command execution; model-generated destructive commands; shell injection; credential theft from environment | argv arrays only (never shell strings); allowlist plus risk class per binary; scrubbed environment; working directory confined; timeouts and output caps; interactive PTY classed high risk; destructive commands always ask |
| Filesystem | Reading secrets (`~/.ssh`, keychains, browser profiles); deleting data; path traversal and symlink escape | Allow-listed roots; canonicalise paths and resolve symlinks before checks; **trash, never unlink**; deny-list of sensitive locations; size limits |
| Desktop control (nut.js, UI-TARS) | Clicking "Allow" in OS prompts; typing into password fields; acting on the wrong window; screenshot data leakage to a cloud model | Per-application scope; block interaction with security prompts and password managers; confirm focus target before input; screenshots redacted or restricted per provider locality; user-visible "agent is controlling" indicator and a global stop hotkey |
| Browser (Playwright, Stagehand) | **Prompt injection from pages**; credential exposure; unintended purchases/posts; downloads | Page content labelled untrusted; domain scopes; separate browser profile with no saved logins by default; downloads quarantined; submission/purchase/post require confirmation; no cross-site cookie access |
| Messaging (later) | Sending on the user's behalf; data exfiltration | Always confirm with exact recipient and body; draft-then-send; rate limits |
| Credentials | Exposure in prompts, logs, memory | OS keychain via `safeStorage`; secrets never enter model context; log redaction; scoped tokens |
| Git | Force-push, history rewrite, pushing secrets | Allowlisted subcommands; destructive operations ask; secret scanning on commits |
| MCP servers | **Tool poisoning** (malicious descriptions), rug-pull updates, over-broad servers | Explicit install and approval; pinned versions; description pinning and diffing; run in worker sandbox; default deny of tools until classified |
| Coding agents | Own tool permission models; may bypass C0rva | Run in worktree; reduced environment; review diffs; C0rva approves branch/merge/push |
| Electron shell | Renderer XSS → Node access; unvalidated IPC | Context isolation; sandbox; no `nodeIntegration`; strict CSP; Fuses; validate every IPC sender and payload; no remote content in privileged windows |
| Local API (for phone or scripts) | Unauthenticated local ports; DNS rebinding | Unix socket/named pipe where possible; per-launch token; origin checks; no listening on all interfaces by default |
| Models and updates | Malicious model files; unsigned updates | Hash-verified downloads from a register; signed updates |

### 13.2 Structural defences

1. **Policy engine in the core, deny by default.** Risk classes: *observe*, *reversible local write*, *irreversible local write*, *external communication*, *financial or credential-adjacent*. Each action descriptor declares a default; the engine may only raise it.
2. **Taint tracking ("untrusted content labels").** Anything from web pages, documents, emails, tool output and MCP results carries an *untrusted* label. Untrusted data may inform a plan but **cannot authorise, widen scope, or supply a destructive argument without confirmation.**
3. **Break the "lethal trifecta".** Do not allow one task to combine (a) private data access, (b) exposure to untrusted content, and (c) an external communication channel without an explicit user gate.
4. **Confirmations are rendered by trusted UI** from the structured action (exact path, exact recipient, exact command), never from model-written prose.
5. **Plan validation before execution.** Typed plan steps are schema-checked, scope-checked and risk-classified; the model cannot add steps at runtime that skip this.
6. **Least-privilege workers.** Each worker gets only its scopes, with OS sandboxing introduced progressively (macOS sandbox profiles, Windows job objects/AppContainer, Linux namespaces/Landlock or bubblewrap). Start by splitting processes; harden later.
7. **Audit log.** Append-only, hash-chained, redacted, user-readable; includes the plan, approvals, tool inputs and outputs (redacted), and verification evidence.
8. **Kill switches.** Global stop; per-task cancel; "pause on anomaly".
9. **Provider data transparency.** Before any content goes to a cloud model the UI can say what is sent, to whom, and why. Local-only mode must be enforceable, not advisory.
10. **No silent escalation.** A capability that needs a new OS permission (Accessibility, Screen Recording, Microphone) explains why and fails honestly if refused.

### 13.3 Per-candidate security remarks
- **UI-TARS operators** default to direct execution; C0rva must intercept proposals before execution.
- **Stagehand** sends page content to an LLM; route through ModelProvider; review telemetry settings.
- **Dodaios and OpenClaw** are broad "do everything" agents; their breadth is the attack surface. Study their approval models, not their capability sets.
- **Wake word and always-on microphone** are privacy risks: visible listening state, local processing, no retention by default.

---

## 14. Dependency risks

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| D1 | nut.js fork abandoned or removed | Medium | High for GUI control | Interface isolation; native adapters; ability to build from source |
| D2 | Vercel AI SDK major-version churn | High | Medium | Narrow adapter; pin; contract tests |
| D3 | MCP spec or SDK breaking changes | Medium | Medium | Adapter; pin; integration tests |
| D4 | Native add-ons (node-pty, better-sqlite3, nut.js/libnut) break on Electron upgrades | High | Medium | CI matrix; prebuilds; consider `node:sqlite` |
| D5 | Electron major cadence | High | Medium | Upgrade policy; security patch SLA |
| D6 | Stagehand/Browserbase product direction (cloud emphasis) | Medium | Medium | Local-only usage; Playwright fallback |
| D7 | Model licences change or restrict use | Medium | High | Model register; replaceable models |
| D8 | Wake-word licensing | High | Medium | Push-to-talk first; spike; own-trained model with auditable data |
| D9 | Transitive licence surprises | Medium | High | Automated licence scanning in CI; allow-list |
| D10 | Supply-chain compromise of npm packages | Medium | Very high | Lockfiles, provenance checks, minimal dependencies, review of postinstall scripts |
| D11 | Vendor cloud lock-in via defaults | Medium | Medium | Local-first defaults; telemetry audit |
| D12 | Dodaios and similar products moving into C0rva's space | High | Strategic | Differentiate on verification, policy and quality; do not compete on breadth |

---

## 15. Build-vs-buy analysis

### 15.1 Approaches compared

| | **A. Build everything** | **B. Fork an AI desktop assistant** | **C. Thin layer over one agent** | **D. Orchestration layer over specialised components** | **E. Hybrid** |
|---|---|---|---|---|---|
| Idea | Write all capabilities | Fork Dodaios or OpenDex | Wrap Codex, Claude or Agent TARS | Own the core, wrap best-of-breed parts | D, started small; own more over time where wrappers hurt |
| Speed to demo | Slowest | Fastest | Fast | Moderate | Moderate |
| Control of core | Total | Low to medium (inherits design) | Low | High | High |
| Model/provider independence | High | Depends on fork | Low (tied to one agent) | High | High |
| Security posture | Fully ours (also fully our mistakes) | Inherits fork's, hard to audit | Agent's permission model | Ours, with isolation | Ours |
| Licence risk | Lowest | Moderate (trademark, history) | Depends (proprietary agents) | Moderate, manageable with register | Moderate |
| Maintenance burden | Very high | High (merge upstream or diverge) | Low initially, high on API changes | Medium | Medium |
| Product differentiation | High but slow | Low | Very low | High | High |
| Cross-platform | Costly | Inherits | Inherits | Designed in | Designed in |
| Long-term lock-in | None | High | Very high | Low | Low |
| Main failure mode | Never ships; reinvents solved problems | Becomes downstream of someone else's product | Becomes a skin | Interface design over-engineered before use | Interfaces drift from reality |

### 15.2 Recommendation
**Approach D, executed as E:** define the smallest useful interfaces, put one real implementation behind each, and widen only when a second implementation actually arrives. Reasons: it satisfies R1–R7 and R10, keeps the differentiating layer ours, and uses the large TypeScript ecosystem.

**Why not B.** Dodaios's strengths (breadth, installers, community) are also the reason it cannot be C0rva: its direction is its own. A fork is a decision to follow it.

**Why not C.** C0rva "is not a wrapper around a single LLM"; wrapping one agent would make that false.

### 15.3 Over-engineering guardrail
Abstraction has a cost. **Rule:** an interface is introduced when a second implementation is plausible *within the roadmap*, and its first version is shaped by the *single* implementation we actually build. Interfaces for capabilities without a milestone (communication, mobile) stay as notes in docs, not code.

### 15.4 How much work does reuse eliminate?
Judgement-based and approximate; no measurement exists.

| Area | Share of that area's effort avoided by reuse | Comment |
|---|---|---|
| Browser automation | ~80–90% | Playwright/Stagehand do the heavy lifting |
| Terminal/PTY/process | ~80% | node-pty, execa, xterm.js |
| Speech runtimes (STT/VAD/TTS) | ~80% | Models and engines exist; integration and UX remain |
| Model access and streaming | ~60–70% | SDKs; routing and policy remain ours |
| MCP/tool ecosystem | ~85% | Protocol and ecosystem |
| Desktop input/screen | ~50–60% | Baseline reused; accessibility depth and permissions UX remain |
| GUI-agent loop | ~50% | Optional, later |
| Orchestration, policy, verification, recovery | ~0–10% | Ideas only |
| Memory | ~10–20% | Retrieval ideas |
| UI/UX and Corva | ~0–5% | Libraries only |
| Packaging, signing, updates | ~50% | Tooling exists; per-OS work is real |

**Overall:** of the engineering effort to reach a credible first public version, roughly **35–50%** is commodity integration that reuse substantially reduces. The remaining half-plus is the differentiating core, UI, security hardening and cross-platform polish, which reuse barely touches. Treat these as planning figures with wide error bars.

---

## 16. Recommended implementation strategy

1. **Ratify before building (M0b).** Convert §10 to a capability-contract spec, §13 to a threat model, §12 to ADRs.
2. **Small, vertical, safe first slice.** The first runnable system should exercise the whole loop on the *least dangerous* capabilities: files (read-only plus create in a scoped folder) and a fake/real model provider, with policy, approval UI, audit log and verification all real.
3. **Capability-contract tests.** A shared test suite each implementation must pass. This is what makes "swap the implementation" true rather than aspirational.
4. **Add capabilities in order of risk:** read-only files → scoped writes → terminal (allowlisted) → git → browser → desktop input → GUI model → communication.
5. **Voice late but designed early.** Interfaces and event states early (listening/processing/acting); engines in M7 as already planned.
6. **Spikes before commitments.** Time-boxed, throwaway, in a scratch location, each with a written conclusion:
   - S1: nut.js fork builds and works on macOS, Windows, Linux with Electron's Node ABI.
   - S2: sherpa-onnx vs whisper.cpp: latency, accuracy, install size, custom wake phrase feasibility.
   - S3: Stagehand local mode with a custom ModelProvider; telemetry off.
   - S4: `node:sqlite` vs `better-sqlite3` under the chosen Electron.
   - S5: Core-daemon/worker split with stdio JSON-RPC and a crash test.
7. **Continuous licence and supply-chain checks** from the first dependency.
8. **Tracking competitors.** Re-read Dodaios and OpenClaw at each milestone for ideas and risks.

### Roadmap adjustments suggested for review
The existing README roadmap is broadly consistent. Suggested changes:
- Insert **M0b: Architecture Ratification** before M1.
- Move **policy engine and audit log** into M1/M3 explicitly: they must exist before the first side-effect capability.
- Keep **voice at M7** but treat **push-to-talk** as an earlier, low-risk addition if a demo is wanted.
- Add **model register and licence ledger** as an M1 deliverable.

---

## 17. Recommended first milestone

**Next milestone: M0b — Architecture Ratification (documentation only; no application code).**

| Deliverable | Content |
|---|---|
| ADR-001…ADR-008 | Shell (Electron); process architecture; IPC; model provider approach; database; MCP's role; voice approach (push-to-talk first); licence policy |
| Capability contract spec | Action descriptor, risk classes, scopes, events, errors, verification hints (§10) |
| Threat model | Assets, trust boundaries, abuse cases from §13 |
| Policy spec | Risk classes, taint rules, approval UX requirements |
| Licence and model register | Allow-list; exclusions (GPL, non-commercial); open L1–L8 |
| Spike plan | S1–S5 with success criteria and time-boxes |
| M1 scope | Explicit inclusions, exclusions, acceptance criteria and tests |

**Acceptance criteria:** every decision above is either recorded as an ADR or consciously deferred with an owner; the legal review list is submitted; M1 has measurable acceptance criteria.

**Exit gate:** your approval of the ADR set and the spike plan. Then M1 (technical foundation) can start, and S1–S5 can run as the first activity within it.

---

## 18. Open questions

1. **Distribution and licensing intent.** Will C0rva be proprietary/commercial, source-available, or open source? This decides whether GPL/AGPL and non-commercial assets are excluded outright (this audit assumes yes).
2. **Is "awesome-jev" the list you intended?** It concerns TypeSafe's Jev API, not Jarvis-style assistants.
3. **Electron confirmation.** Are you comfortable treating Electron as the planned shell, subject to spike S5?
4. **Cloud model default.** Which provider(s) should be first-class initially? This affects the first adapter and the Claude Agent SDK legal question.
5. **Subscription authentication.** The README mentions "supported authentication and access methods" for development. Is C0rva itself expected to let users sign in with consumer AI subscriptions? (Dodaios advertises this; the policy position needs legal confirmation.)
6. **Wake word priority.** Is "Hey Corva" a launch requirement, or is push-to-talk acceptable at first?
7. **Initial platform priority.** All three at once, or macOS first with Windows/Linux following? The audit assumes cross-platform design from day one but not equal polish on day one.
8. **Telemetry.** Is any usage telemetry acceptable? (Stagehand and others emit some by default.)
9. **Communication capability.** Confirmed out of scope until after M6?
10. **Mobile.** Confirmed as design-aware only (core runs headless), no code until M9?
11. **Competitive stance.** Dodaios occupies adjacent space. Is differentiation on verification, safety and craft the intended position?

---

## 19. Risks and unknowns

| ID | Risk / unknown | Notes |
|---|---|---|
| R-1 | Abstraction layers drift from reality or become over-engineered | Guardrail §15.3; contract tests |
| R-2 | Unverified licences (model weights, nut.js text, Silero, Kokoro, UI-TARS weights) | Verify before any bundling |
| R-3 | Transitive dependency licences and vulnerabilities not scanned | CI scanning required |
| R-4 | Third-party code quality unreviewed | This audit did not read source |
| R-5 | macOS/Windows OS permission UX (Accessibility, Screen Recording, Microphone) can dominate first-run experience | Needs design, not just code |
| R-6 | No cleanly licensed custom wake-word option confirmed | Spike S2; fall back to push-to-talk |
| R-7 | Vision-based GUI control reliability is not yet production-grade for unattended work | Treat as last-resort and supervised |
| R-8 | Fast-moving market: competitors ship weekly | Re-audit periodically |
| R-9 | Electron footprint and security upkeep | Process split, Fuses, upgrade policy |
| R-10 | Local model quality for planning is limited | Router must handle capability gaps honestly |
| R-11 | Claude Agent SDK/subscription terms | Legal review L2 |
| R-12 | Name clearance for "C0rva" | Already acknowledged in README |
| R-13 | Star counts and activity figures change daily | Data as of 2026-10-14 |

---

## 20. Sources and repository links

All accessed 2026-10-14 via the GitHub API and npm registry.

**Named in the brief**
- https://github.com/fatwang2/awesome-jev
- https://github.com/kevinbadi/jev-voice
- https://github.com/Dodaios/Dodaios
- https://github.com/aviarytech/jarvis (fork of https://github.com/wassgha/opendex)
- https://github.com/134ertel/jarvis
- https://github.com/bytedance/UI-TARS-desktop
- https://github.com/nut-tree/nut.js
- https://github.com/browserbase/stagehand
- https://github.com/openinterpreter/openinterpreter

**Additional**
- https://github.com/openclaw/openclaw
- https://github.com/openclaw/Peekaboo
- https://github.com/mediar-ai/terminator
- https://github.com/trycua/cua
- https://github.com/browser-use/browser-use
- https://github.com/microsoft/playwright
- https://github.com/microsoft/playwright-mcp
- https://github.com/modelcontextprotocol/typescript-sdk
- https://github.com/modelcontextprotocol/servers
- https://github.com/ggml-org/whisper.cpp
- https://github.com/ggml-org/llama.cpp
- https://github.com/ollama/ollama
- https://github.com/k2-fsa/sherpa-onnx
- https://github.com/rhasspy/piper
- https://github.com/OHF-Voice/piper1-gpl
- https://github.com/dscripka/openWakeWord
- https://github.com/Picovoice/porcupine
- https://github.com/vercel/ai
- https://github.com/BerriAI/litellm
- https://github.com/langchain-ai/langgraphjs
- https://github.com/mastra-ai/mastra
- https://github.com/mem0ai/mem0
- https://github.com/letta-ai/letta
- https://github.com/screenpipe/screenpipe
- https://github.com/openai/codex
- https://github.com/aaif-goose/goose
- https://github.com/anomalyco/opencode
- https://github.com/anthropics/claude-agent-sdk-typescript
- https://github.com/electron/electron
- https://github.com/tauri-apps/tauri
- https://github.com/microsoft/node-pty
- https://github.com/xtermjs/xterm.js
- https://github.com/sindresorhus/execa
- https://github.com/isomorphic-git/isomorphic-git
- https://github.com/WiseLibs/better-sqlite3
- https://github.com/drizzle-team/drizzle-orm
- https://github.com/colinhacks/zod
- https://github.com/asweigart/pyautogui

**npm facts used** (version, licence field): `@modelcontextprotocol/sdk` 1.32.1 MIT; `@anthropic-ai/claude-agent-sdk` 0.3.299 "see README"; `@nut-tree-fork/nut-js` 4.2.6 Apache-2.0; `node-pty` 1.1.0 MIT; `ai` 7.0.140 Apache-2.0; `@mastra/core` 1.76.0 Apache-2.0; `@langchain/langgraph` 1.5.0 MIT; `@browserbasehq/stagehand` 4.2.1 MIT; `playwright` 1.64.0 Apache-2.0; `@ui-tars/sdk` 1.2.3 Apache-2.0; `better-sqlite3` 13.0.3 MIT; `zod` 4.6.7 MIT; `kokoro-js` 1.2.1 Apache-2.0; `sherpa-onnx-node` 1.13.8 Apache-2.0; `@picovoice/porcupine-node` 4.0.2 Apache-2.0; `electron` 44.7.2 MIT.
