# C0rva — Dependency Decision Matrix

| | |
|---|---|
| Date | 2026-10-14 |
| Companion | [OPEN_SOURCE_REUSE_AUDIT.md](OPEN_SOURCE_REUSE_AUDIT.md) |
| Status | Draft for review. Nothing here is installed or approved. |

**Reading guide.**
- **Decision** is one of ADOPT, WRAP, FORK, STUDY, AVOID.
- **Maturity** is a short judgement from GitHub and npm data collected on 2026-10-14: *High* (production-grade, active, widely used), *Medium* (active but young, narrow, or single-vendor), *Low* (stale, tiny, or unclear).
- **Commercial use** reflects the licence text read or the licence field published. *Yes* does not remove attribution duties. **[LR]** means it needs legal review.
- **(verify)** marks facts not confirmed from a file read in this audit.
- The matrix does not cover transitive dependencies.

---

## 1. Named in the brief

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| fatwang2/awesome-jev | Directory of projects built on TypeSafe's "Jev" API | MIT | n/a (a list) | n/a | Yes | **AVOID** | Not a software component. Concerns a proprietary decision API, not assistants. Confirm it was the intended list. |
| kevinbadi/jev-voice | macOS voice control: whisper.cpp, one cloud decision call, macOS actions | MIT | Low–Medium (115 stars, no releases) | macOS (Apple Silicon) | Yes | **STUDY** | Good pattern ("code proposes, model selects, code executes"). Depends on a proprietary cloud model and Python; macOS-only. |
| Dodaios/Dodaios | Open-source "agent OS": voice, wake word, computer use, agents, memory, plugins, risk check | Apache-2.0 (≥2.0.0); MIT (≤1.6.0) | Medium (5 months old, very active, ~1.7 GB, 77 issues) | Windows, macOS, Linux | Yes; trademark not licensed | **STUDY** | Closest comparable. Study safety, approvals, memory, installer engineering. Not a base: Python-centred, its own product identity, rapid churn, conflicts with C0rva owning the core. |
| aviarytech/jarvis (fork of wassgha/opendex) | Electron voice-first assistant on Vercel AI SDK | MIT | Low–Medium (68 stars, v1.1.14) | Win, macOS, Linux | Yes | **STUDY** | Nearest TS/Electron voice-loop reference. Themed UI and assistant-style design do not match C0rva. |
| 134ertel/jarvis | Windows Electron + FastAPI assistant | **None** | Low (3 stars, no releases) | Windows | **No right granted** | **AVOID** | No licence means all rights reserved. Nothing unique to learn. |
| bytedance/UI-TARS-desktop (app) | Agent TARS stack and UI-TARS GUI agent desktop app | Apache-2.0 | High-Medium (v0.3.1, 39k stars, 482 issues) | Win, macOS, Linux | Yes | **STUDY** | Whole app is not a base. Learn from event-stream viewer, operator design, MCP integration. |
| bytedance/UI-TARS-desktop (`@ui-tars/sdk`, `action-parser`, operators) | GUI-agent loop with pluggable operators | Apache-2.0 | Medium (v1.2.3, 5 deps) | Per operator | Yes. Model weights separate (verify) | **WRAP** (later milestone) | One implementation of GuiAgentProvider. Must run in proposal-only mode so C0rva's policy engine approves actions. |
| nut-tree/nut.js (source) | Mouse, keyboard, screen, window, image-match automation | Apache-2.0 per package.json; **no root LICENSE file** | Low–Medium (upstream stale since 2024-05; npm packages removed) | Win, macOS, Linux | Probably yes **[LR L1]** | **WRAP** (behind InputDriver / ScreenObserver) | Capable baseline, real governance risk. Isolate, plan native adapters, keep ability to build from source. |
| `@nut-tree-fork/nut-js` 4.2.6 | Community-published build of nut.js | Apache-2.0 (npm field) | Low–Medium (single maintainer; npm entry last modified 2025-03) | Win, macOS, Linux | Probably yes **[LR L1]** | **WRAP** | The practical install path today. Pin exact version; review the native add-on and its provenance. |
| browserbase/stagehand | SDK for AI-driven browser tasks (`act`, `extract`, `observe`, agent) | MIT | High–Medium (v4.2.1, active daily, 391 issues) | Win, macOS, Linux | Yes | **WRAP** | AI layer for BrowserCapability, local mode only; route its LLM calls via ModelProvider; verify telemetry and Browserbase hooks can be disabled. |
| openinterpreter/openinterpreter | Rust terminal coding agent (fork of OpenAI Codex), low-cost-model harnesses | Apache-2.0 | Medium–High (68k stars, 14 issues, active) | macOS, Linux, Windows | Yes | **WRAP** (as external coding agent) / not for computer control | No longer a computer-control library. Usable as an optional CodingAgentProvider. |

---

## 2. Computer control, desktop automation

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| openclaw/Peekaboo | macOS CLI/MCP for screenshots, accessibility, VQA | MIT | Medium (Swift, active daily) | macOS | Yes | **STUDY** now; possibly **WRAP** later as macOS ScreenObserver helper | Best reference for AX-tree capture on macOS. Single-OS by design. |
| mediar-ai/terminator | Rust Windows UI Automation for agents | MIT | Medium (last push 2026-06) | Windows (primarily) | Yes | **STUDY** | Reference for UIA adapter. Slower cadence. |
| trycua/cua | Computer-use agent infrastructure and sandbox VMs | MIT | Medium–High (29k stars, active) | macOS, Linux, Windows | Yes | **STUDY** | Relevant for later isolated execution; too large to adopt for v1. |
| asweigart/pyautogui | Python mouse/keyboard automation | BSD-3-Clause | Low (stale since 2024-08) | Win, macOS, Linux | Yes | **AVOID** | Python and stale; nut.js plus native adapters cover this. |
| Platform-native accessibility (macOS AX, Windows UIA, Linux AT-SPI) | Structured UI inspection and control | OS APIs | High | Per OS | Yes | **Build thin adapters** (C0rva-owned) | Preferred long-term path; most reliable and verifiable. Use libraries only as scaffolding. |

---

## 3. Browser

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| microsoft/playwright (`playwright` 1.64.0) | Deterministic browser automation | Apache-2.0 | High | Win, macOS, Linux | Yes. Downloaded browser binaries have their own licences | **ADOPT** (inside BrowserCapability worker) | Production-grade; accessibility-tree snapshots suit model-facing representations. |
| microsoft/playwright-mcp | Playwright exposed as an MCP server | Apache-2.0 | High | Win, macOS, Linux | Yes | **STUDY** (users may connect it as an external server) | Extra process boundary not needed for first-party browser capability. |
| browser-use/browser-use | Python AI browser agent | MIT | Medium–High (118k stars) | Cross-platform | Yes | **STUDY** | Python mismatch; good agent-prompt and DOM-representation ideas. |

---

## 4. Protocol, models, agents

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| `@modelcontextprotocol/sdk` 1.32.1 | MCP client/server library | MIT (npm); repo text: MIT→Apache-2.0 transition | High (spec still evolving) | Node | Yes **[LR L4, low]** | **ADOPT** (inside ToolProvider adapter) | De facto standard; unlocks the tool ecosystem. Not the internal capability contract. |
| modelcontextprotocol/servers | Reference MCP servers (filesystem, git, fetch, ...) | MIT→Apache-2.0 transition | Medium (examples) | Node/Python | Yes | **AVOID as defaults** (STUDY) | Broad privileges. If used, treat as untrusted code behind the policy engine. |
| vercel/ai (`ai` 7.0.140) | Multi-provider model SDK with streaming/tool calling | Apache-2.0 | High (fast major-version churn) | Node | Yes | **WRAP** | Useful inside one ModelProvider adapter; do not leak its types. Alternative: direct provider SDKs. |
| BerriAI/litellm | Python multi-provider proxy | MIT with separate `enterprise/` licence | High | Python | MIT part yes | **AVOID** | Extra Python process; mixed licence; unnecessary for a TS core. |
| ollama/ollama | Local model server | MIT | High | Win, macOS, Linux | Yes. **Model weights separately licensed** | **WRAP** (over HTTP) | Lowest-friction local models. User-installed. |
| ggml-org/llama.cpp | Local inference engine | MIT | High | Win, macOS, Linux | Yes. **Weights separately licensed** | **WRAP** (later) | Option to bundle later; not for v1. |
| langchain-ai/langgraphjs | Graph-based agent runtime | MIT | Medium–High | Node | Yes | **STUDY** | Durable-execution ideas; would take ownership of the loop C0rva must own. |
| mastra-ai/mastra | TS agent framework | Apache-2.0 core; separate `ee/` licence | Medium–High (`@mastra/core` ~30 deps) | Node | Core yes; exclude `ee/` | **STUDY** | Heavy and opinionated; mixed licence. |
| mem0ai/mem0 | LLM memory layer | Apache-2.0 | Medium–High | Python | Yes | **STUDY** | C0rva memory must be inspectable and user-owned; borrow retrieval ideas only. |
| letta-ai/letta | Stateful agents with memory | Apache-2.0 | Medium | Python | Yes | **STUDY** | Same as mem0. |
| screenpipe/screenpipe | Continuous screen/audio capture memory | **Commercial licence** | Medium | Cross-platform | Restricted **[LR L3]** | **AVOID** | Custom licence; privacy-heavy; outside scope. |

---

## 5. Coding agents and agent products

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| openai/codex | Terminal coding agent (Rust) | Apache-2.0 | High (129k stars, 22k issues) | Cross-platform | Yes | **WRAP** (external process) | Runs under C0rva-scoped worktree and approvals. |
| aaif-goose/goose | MCP-based local agent (Rust) | Apache-2.0 | High | Cross-platform | Yes | **WRAP** (external process) / STUDY | As above; good MCP-agent reference. |
| anomalyco/opencode | Terminal coding agent | MIT | High | Cross-platform | Yes | **WRAP** (external process) | As above. |
| `@anthropic-ai/claude-agent-sdk` 0.3.299 | Claude agent runtime | **Proprietary** (Anthropic commercial terms) | High | Node | Per terms **[LR L2]** | **WRAP** (optional provider) | Valuable provider, not open source. Confirm authentication and usage terms before shipping. |
| openclaw/openclaw | Multi-channel personal assistant gateway | MIT | Medium–High (392k stars, ~9.6k issues, created 2025-11) | Cross-platform | Yes | **STUDY** | Reference for communication channels, device pairing, skills. Very large surface; not a base. |

---

## 6. Voice

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| ggml-org/whisper.cpp | Local speech-to-text | MIT | High | Win, macOS, Linux | Yes. Whisper weights are MIT **(verify)** | **WRAP** | Strong transcription; sidecar process. One of two STT candidates. |
| k2-fsa/sherpa-onnx (`sherpa-onnx-node` 1.13.8) | STT, TTS, VAD, keyword spotting, Node bindings | Apache-2.0 | High–Medium | Win, macOS, Linux (+ mobile) | Yes. Each model has its own licence **(verify)** | **WRAP** (pending spike S2) | Possible single voice runtime. Needs evaluation of quality, latency, custom wake phrase. |
| Silero VAD | Voice activity detection model | MIT **(verify)** | High | Cross-platform (ONNX) | Yes **(verify)** | **ADOPT** as a model (after verify) | Small; also bundled by Dodaios. |
| rhasspy/piper | Local TTS | MIT | **Archived 2025-08** | Cross-platform | Yes | **AVOID** | Unmaintained; voices vary in licence. |
| OHF-Voice/piper1-gpl | Piper successor | **GPL-3.0** | Medium | Cross-platform | Only under GPL | **AVOID** | Copyleft conflicts with a distributable product. |
| `kokoro-js` 1.2.1 (Kokoro) | Local neural TTS | Apache-2.0 (weights: verify) | Medium | Cross-platform (ONNX/WebGPU) | Yes **(verify weights)** | **STUDY** (spike candidate) | Possible optional high-quality TTS. |
| OS-native TTS (macOS, Windows, Linux speech-dispatcher) | Baseline TTS | OS-provided | High | Per OS | Yes | **ADOPT** as baseline | No model or licence burden. espeak-ng is GPL: external program only **[LR]**. |
| dscripka/openWakeWord | Open wake word | Code Apache-2.0; **pretrained models CC BY-NC-SA 4.0** | Medium (last push 2025-12) | Cross-platform | **Code yes; models no** **[LR L5]** | **AVOID** pretrained models; **STUDY** training approach | Non-commercial model licence. Self-training possible but training data must be auditable. |
| Picovoice/porcupine (`@picovoice/porcupine-node` 4.0.2) | Wake word (proprietary engine) | Wrapper Apache-2.0; AccessKey required | High | Cross-platform | Needs Picovoice commercial terms **[LR L5]** | **AVOID as default** | Dependence on a vendor key and console for custom phrases; conflicts with R1. Possible optional provider later. |
| Push-to-talk (global hotkey) | Activation without wake word | Own | High | All | Yes | **Build** (first activation method) | Private, reliable, no model licence. |

---

## 7. Terminal, Git, filesystem

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| microsoft/node-pty (`node-pty` 1.1.0) | Interactive pseudo-terminal | MIT | High | Win, macOS, Linux | Yes | **ADOPT** (in Terminal worker) | VS Code lineage. Native add-on; build matrix cost. |
| xtermjs/xterm.js | Terminal renderer | MIT | High | Browser/Electron | Yes | **ADOPT** (UI only) | Standard. |
| sindresorhus/execa | Process execution without a shell | MIT | High | Cross-platform | Yes | **ADOPT** | argv-only execution supports command policy. |
| System `git` binary | Git operations | GPL-2.0 (external program) | High | Cross-platform | Yes (invoked as external program, not linked) | **WRAP** | Full fidelity incl. worktrees. Execute via allowlist. |
| isomorphic-git/isomorphic-git | Pure JS Git | MIT | Medium–High | Cross-platform | Yes | **STUDY** (fallback for read-only) | Feature gaps versus real Git. |
| Node `fs` + C0rva path policy | File operations | Node (MIT) | High | Cross-platform | Yes | **Build** (FileCapability) | No library needed; the value is the policy layer (canonicalisation, scopes, trash-not-delete). |

---

## 8. Shell, storage, validation, tooling

| Project | Purpose | Licence | Maturity | Platform | Commercial Use | Decision | Reason |
|---|---|---|---|---|---|---|---|
| electron/electron (44.7.2) | Desktop shell | MIT | High | Win, macOS, Linux | Yes. Aggregate Chromium/Node notices | **ADOPT** (proposed; confirm via ADR) | Ecosystem fit; needs security hardening and upgrade policy. |
| tauri-apps/tauri | Rust desktop shell | Apache-2.0 / MIT (dual, verify) | High | Win, macOS, Linux | Yes | **STUDY** (alternative) | Would still require a Node sidecar for most reusable components. |
| WiseLibs/better-sqlite3 (13.0.3) | SQLite driver | MIT | High | Native per platform | Yes | **ADOPT** (or `node:sqlite`; ADR/S4) | Native add-on rebuild burden under Electron. |
| Node `node:sqlite` (built-in) | SQLite without native add-on | Node (MIT) | Medium (verify status in chosen runtime) | Cross-platform | Yes | **Evaluate** (S4) | Removes a native dependency if stable enough. |
| drizzle-team/drizzle-orm | Typed SQL / migrations | Apache-2.0 | High | Node | Yes | **STUDY** / optional | Not needed for first milestones. |
| colinhacks/zod (4.6.7) | Schema validation | MIT | High | Node | Yes | **ADOPT** | Boundary validation everywhere (IPC, capability I/O, model output). |
| Vitest, Playwright Test | Testing | MIT / Apache-2.0 (verify Vitest) | High | Cross-platform | Yes | **ADOPT** (dev only) | Standard choices; confirm in test-strategy ADR. |
| electron-builder / Electron Forge | Packaging | MIT (verify) | High | Cross-platform | Yes | **Evaluate** (ADR) | Signing, notarization, updates are required regardless. |

---

## 9. Summary counts

| Decision | Count | Projects |
|---|---|---|
| ADOPT | 10 | MCP SDK, Playwright, node-pty, xterm.js, execa, Zod, better-sqlite3 (or `node:sqlite`), Electron, Silero VAD (after verify), OS-native TTS |
| WRAP | 15 | `@ui-tars/sdk`, nut.js and fork, Stagehand, Open Interpreter, Vercel AI SDK, Ollama, llama.cpp, Codex, Goose, opencode, Claude Agent SDK, whisper.cpp, sherpa-onnx, system git, (Peekaboo later) |
| FORK | 0 | None recommended |
| STUDY | 22 | Dodaios, OpenDex, jev-voice, UI-TARS-desktop app, OpenClaw, Peekaboo, Terminator, cua, Playwright MCP, browser-use, LangGraph JS, Mastra, mem0, Letta, isomorphic-git, Kokoro, Tauri, Drizzle, MCP reference servers, openWakeWord training approach, … |
| AVOID | 9 | awesome-jev, 134ertel/jarvis, Screenpipe, LiteLLM, pyautogui, Piper, piper1-gpl, openWakeWord pretrained models, Porcupine (as default) |

*Counts are approximate groupings for orientation; the rows above are authoritative.*

---

## 10. Gates before any dependency is installed

1. An approved ADR names the dependency, its interface, and its replacement plan.
2. Licence confirmed from the file in the pinned version, plus transitive scan.
3. Model/asset entries added to the model register, if applicable.
4. Postinstall scripts and native binaries reviewed.
5. Contract test exists for the C0rva interface that wraps it.
6. Owner and upgrade policy recorded.
