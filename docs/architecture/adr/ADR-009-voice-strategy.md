# ADR-009: Voice strategy — push-to-talk first; engines behind interfaces; wake word deferred

**Status:** Proposed (M0b). Spikes S2 (engines) and S7 (audio path/PTT) validate. Preserves the audit (wake-word options AVOID as defaults).

## Context
The vision includes "Hey Corva". The audit found no cleanly licensed custom wake-word option: openWakeWord's pretrained models are non-commercial (CC BY-NC-SA); Porcupine's engine is proprietary with an AccessKey; Piper TTS is archived and its successor is GPL-3.0. Voice also raises privacy risks (always-on mic, ambient commands). Design detail: [CAPABILITY_DESIGNS](../CAPABILITY_DESIGNS.md) §5.

## Decision
1. **Initial activation is push-to-talk** (UI control and global shortcut; toggle or hold per spike S7). Wake word is a **future capability**; the interface `WakeWordDetector` is reserved but **no dependency or implementation is committed**.
2. **Pipeline with C0rva-owned interfaces:** `AudioInput/Output` → `VoiceActivityDetector` → `SpeechRecognizer` → text into the normal task flow; `SpeechSynthesizer` for responses.
3. **Engines (all WRAP):** STT **whisper.cpp or sherpa-onnx** (decided by S2); VAD via the Silero model (licence to verify) through the chosen runtime; **TTS baseline = OS-native**, Kokoro optional later, cloud voices only by explicit user choice; **no GPL TTS** linked.
4. **Audio I/O:** capture and playback through an **isolated audio page in the Electron shell** by default (Chromium handles devices and echo cancellation; one microphone permission identity); native capture alternative for headless later (S7).
5. **Processing local by default**; cloud STT/TTS only with explicit consent and egress disclosure; raw audio not retained by default.
6. **Voice security rules:** push-to-talk only starts tasks; ambient audio cannot; **R2+ approvals never by voice alone**; visible listening/processing/speaking states; no secrets read aloud.
7. **Wake-word gate:** before adoption, all must hold — commercially licensed model and engine, custom phrase feasible ("Hey Corva"), acceptable false-accept/reject rates, local processing, visible state, resource budget acceptable, licence cleared **[LR L5]**.

## Alternatives considered

| Option | Assessment |
|---|---|
| Ship wake word in v1 with openWakeWord or Porcupine | Licensing and vendor-key problems; privacy burden |
| Always-listening transcription with name filter (as one reference project does) | Privacy risk; constant STT cost; ambient-trigger risk |
| Cloud voice stack (cloud STT/TTS as default) | Contradicts local-first; egress |
| Piper / piper1-gpl for TTS | Archived / GPL |
| Native audio capture libraries in the voice worker from the start | Extra native dependencies on three OSes; AEC work |

## Reasoning
Push-to-talk delivers the voice experience reliably and privately without a problematic dependency, and the interface leaves room to add wake word once a clean option exists. Local engines match the product promise.

## Consequences
- "Hey Corva" is not in the first voice release; product messaging must reflect that.
- Hold-to-talk global shortcuts may require key-state hooks with extra OS permissions; toggle mode is the safe default until S7 concludes.
- Voice capture is initially tied to the desktop app (headless voice later).
- A model register entry is required for every shipped speech model.

## Future reconsideration criteria
Adopt a wake-word engine when the gate in point 7 is satisfied (including training our own model on auditable data); switch STT/TTS engines if S2 or later benchmarks favour another option; add native capture for headless operation; consider speaker verification or on-device voice authentication for approvals only after a security review.
