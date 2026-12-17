<div align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="assets/corva-logo-dark.svg"><img src="assets/corva-logo-light.svg" alt="Corva" width="240" /></picture>

  <h3>Tell your Mac what you want done. Corva does it, and asks before anything that matters.</h3>

  <p>A voice and screen computer-use agent for macOS, with a calm, native-feeling interface.</p>

  ![Platform](https://img.shields.io/badge/macOS-14%2B-blue)
  ![Brain](https://img.shields.io/badge/brain-Python%203.11%2B-blue)
  ![App](https://img.shields.io/badge/app-Swift%20%2B%20Tauri%202-blue)
  ![UI](https://img.shields.io/badge/UI-React%2019-blue)
  ![License](https://img.shields.io/badge/license-MIT-green)
</div>

---

<div align="center">
  <img src="docs/screenshots/chat-light.png" alt="The Corva window in light mode" width="49%" />
  <img src="docs/screenshots/chat-dark.png" alt="The Corva window in dark mode, with the sidebar note when the brain is offline" width="49%" />
</div>

<div align="center">
  <img src="docs/screenshots/setup-brain.png" alt="Setup, step one: choose a brain" width="32%" />
  <img src="docs/screenshots/setup-permissions.png" alt="Setup, step two: permissions" width="32%" />
  <img src="docs/screenshots/welcome-dark.png" alt="The welcome screen in dark mode" width="32%" />
</div>

## What it is

Corva watches your screen, listens when you hold a key, plans each step, and then clicks, types and scrolls for you. It works in any app, with the model you choose. You can run it fully on your own machine or send only what it needs to a provider you trust.

- **Voice or text.** Hold **Control+Space** and talk, or press **Option+Space** for the ask bar and type.
- **Sees and acts.** It reads your screen, points at what it is about to touch, then operates the mouse and keyboard.
- **Asks first.** Sending, deleting, buying and entering credentials need your OK. Press **Esc twice** to stop everything.
- **Your model, your plan.** ChatGPT plan, OpenAI, Anthropic, Gemini, OpenRouter, Grok, DeepSeek, or a fully local model with Ollama.
- **Practice mode.** Corva shows what it would do without touching your computer. Nothing is sent to be clicked until you switch it on.

## Highlights

| | |
|---|---|
| **Ask bar** | A floating glass pill that appears over any app, with a soft glow while Corva listens and works. |
| **Messages pill** | A second pill that tells you when a permission is missing, with a button that fixes it. |
| **Chat window** | Threads, pinned chats, agents, automations, history and search, in light or dark. |
| **First-run setup** | Four short steps: choose a brain, allow access, set up voice, try a first task. |
| **Own brain** | Corva starts its own brain. Pick a model, paste a key once (kept in your Keychain), and go. |
| **Computer panel** | A live list of what Corva is doing, step by step, with a stop button. |

## Quick start

You need macOS 14 or later, the Xcode Command Line Tools, and Python 3.11+ (or [`uv`](https://docs.astral.sh/uv/), which fetches Python for you).

```bash
git clone https://github.com/MangoDman/c0rva.git
cd c0rva
make app          # builds the brain and the Swift app, and signs it
make open         # opens the app
```

No key yet? Try the scripted demo model in your terminal first:

```bash
make demo
```

### The Corva window (Tauri)

The new interface lives in [`ui/`](ui) and runs in a Tauri 2 shell that talks to the same engine.

```bash
cd ui
npm install
npm run app       # builds, signs with your Apple Development identity, records the brain
open src-tauri/target/debug/bundle/macos/Corva.app
```

On first launch Corva walks you through setup. **Permissions are yours to grant:** Screen Recording, Accessibility and Microphone are turned on in System Settings, and Corva opens the right page for each.

### Choose a brain

| Option | What you need |
|---|---|
| **ChatGPT plan** | The [Codex CLI](https://github.com/openai/codex) (`npm i -g @openai/codex`). Corva starts `codex login` for you and uses your plan. No API key. |
| **OpenAI** | An API key from platform.openai.com. |
| **Anthropic, Gemini, OpenRouter, Grok, DeepSeek** | An API key from that provider. |
| **Fully local** | [Ollama](https://ollama.com) with a vision model, for example `ollama pull qwen3-vl:4b-instruct`. |

Keys are saved in your macOS Keychain and handed to the brain's process only. They are never written to a file or passed on a command line.

> **A note on Claude.** Anthropic does not allow other apps to use a Claude.ai subscription, so Corva uses an Anthropic API key for Claude models, or Claude through OpenRouter.

You can also run the brain yourself, for example:

```bash
corva serve --provider openai:gpt-6-luna
corva serve --provider chatgpt:default
corva serve --provider deepseek:deepseek-flash
CORVA_OPENAI_COMPATIBLE_BASE_URL=https://api.x.ai/v1 corva serve --provider openai-compatible:grok-4
```

## Voice

Hold **Control+Space** anywhere and talk. Let go and Corva starts the task.

1. **Capture.** The Swift engine records the microphone and streams short chunks of audio to the brain. Corva stops speaking the moment you start.
2. **Speech detection.** The brain measures loudness to tell speech from pauses.
3. **Early start.** When you pause, it begins transcribing what you have said so far, so the transcript is usually ready when you let go. If you keep talking it starts over. This is automatic only when speech-to-text stays on your Mac.
4. **Transcription.** You choose where it runs (Settings, Voice, or setup):

| Where | Options | Your voice leaves the Mac? |
|---|---|---|
| On this Mac | A local speech model, or a local Whisper server on `127.0.0.1` | No |
| Hosted | OpenAI, Groq, Gemini or DeepSeek, with your key | Yes, to that provider |

5. **Then the same path as typed text:** cleanup, safety checks, and a confirmation before anything irreversible.

**Dictate.** Press the microphone in the message box, speak, press it again: your words are typed into the box to read and send. They are turned into text on your Mac and nothing is sent.

**Voice mode.** Press the waveform button for a live conversation. Corva listens, answers out loud and works while you talk. It needs a Gemini or OpenAI key (Settings, Models), kept in your Keychain.

Set a language or leave it on auto-detect. Corva can also read replies aloud with the system voice (setup, Voice). The first press asks macOS for Microphone access.

## How it works

```mermaid
flowchart LR
  you([You: voice or text]) --> ui[Corva window and ask bar<br/>React + Tauri]
  ui <--> engine[Swift engine<br/>screen, input, accessibility, safety]
  engine <-- WebSocket, owner proof --> brain[Python brain<br/>plans, models, tools]
  brain --> models[(Your model:<br/>cloud or local)]
  engine --> mac[[Your Mac]]
```

- **Brain** (`src/corva`): the planner. It talks to the model, decides each action, checks it for safety and keeps task state. It listens only on `127.0.0.1` and accepts only non-browser clients, proven with a shared owner token.
- **Engine** (`app/`): native Swift. Captures the screen, drives mouse and keyboard, reads Accessibility, draws the on-screen pointer, and enforces the kill switch.
- **Interface** (`ui/`): React 19 and Vite in a Tauri 2 shell. It never touches your computer directly; it asks the engine, which asks you.
- **Protocol** (`protocol/`): the typed events between them, shared by every client.
- **Other clients** (`clients/`): Rust clients for Windows and Linux.

## Safety and privacy

- **Disclosure first.** Corva says what is sent and to whom before any screen frame leaves your Mac.
- **Kill switch.** Esc twice stops the run and releases held keys. Real mouse or keyboard input pauses the agent.
- **Confirmation** for irreversible actions: sending, deleting, buying, entering credentials.
- **Passwords stay out.** Password fields are blacked out of every frame and their values are never read.
- **No telemetry.** Logs are local files. Nothing is sent except to the model providers you configure.
- **Brain is local-only.** It binds to `127.0.0.1`, rejects browser origins, and checks an owner token.

Read [SECURITY.md](SECURITY.md) and [docs/security](docs/security) for the full model and how to report a vulnerability.

## Develop

```bash
make test          # Python and Swift tests
make test-all      # brain, macOS, Windows and Linux clients, protocol
make ci            # the merge gate: lint, schema, tests with coverage, Rust, Swift, security
make doctor        # check permissions, keys and models, with fixes in plain words
```

```bash
cd ui
npm run dev        # interface in the browser at http://localhost:5173
npm test           # interface tests
npx tsc --noEmit   # type check
```

The repository layout:

```text
src/corva/     Python brain
app/           Swift engine, Mac app and the corva-client tool
ui/            React interface and the Tauri shell (ui/src-tauri)
clients/       Rust clients (brain, Windows, Linux)
protocol/      Event schema shared by every client
docs/          Architecture, security, product and UI notes
scripts/       Install, build, packaging and benchmark scripts
```

More: [Architecture](docs/architecture), [Product spec](docs/product/PRODUCT_SPEC.md), [Roadmap](docs/product/ROADMAP.md), [UI components](docs/ui/COMPONENTS.md), [Benchmarks](BENCHMARKS.md), [Contributing](CONTRIBUTING.md).

## Status

Corva is early. The brain, engine and interface work together, and the test suites pass (Python, Rust and Swift). Known gaps:

- No signed or notarized release yet, so you build it yourself.
- Live voice, reply versions, file attachments and the command palette are not in the new interface yet.
- Windows and Linux clients are built in `clients/` but not wrapped in the new interface.

## License and credits

[MIT](LICENSE). Corva is built on [Freefall](https://github.com/walidboulanouar/freefall) (MIT, Copyright (c) 2026 Freefall contributors), whose copyright and permission notice are kept in [LICENSE](LICENSE) and [NOTICE](NOTICE). The Corva name, logo, interface and new code are this project's own.
