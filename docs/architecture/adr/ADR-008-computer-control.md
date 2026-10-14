# ADR-008: Computer-control strategy — layered, proposal-only models, nut.js fork as a quarantined baseline

**Status:** Proposed (M0b). Spikes S1, S8, S9 validate. Confirms the audit (nut.js fork WRAP, native adapters later, UI-TARS later as proposal generator).

## Context
Computer control (apps, windows, mouse, keyboard, screen) is the most powerful and riskiest capability: wrong-window actions, credential entry, OS prompt clicking, and **capability laundering** (typing into a terminal or browser to bypass their governance). The preferred community library (nut.js) has governance, packaging and licence-clarity concerns. OS permissions (macOS Accessibility, Screen Recording) attach to the signing identity of the process that uses them. Design detail: [CAPABILITY_DESIGNS](../CAPABILITY_DESIGNS.md) §3.

## Decision
1. **Layered method order (least powerful effective first):** dedicated capability or MCP tool → OS-structured operations (`apps.open`, `apps.openUrl`) → accessibility actions (future) → raw input guided by screenshots (baseline) → GUI-model proposals (future).
2. **Initial implementation:** small C0rva-written per-OS adapters for app/window discovery and opening; **nut.js community fork (WRAP)** behind `InputDriver` and `ScreenObserver` interfaces for baseline input/screen, quarantined in the computer worker, pinned, with native-binary review; build-from-source fallback; **gated by spike S1**.
3. **Future:** native providers per OS (macOS Accessibility, Windows UI Automation, Linux AT-SPI) as the preferred long-term path.
4. **GUI models (UI-TARS, provider computer-use models)** are `GuiAgentProvider`s that **only propose** actions; C0rva policy and execution apply; they are never the security boundary.
5. **Safety design:** target binding and focus re-check; sensitive-target blocks (password managers, OS security dialogs, credential fields); laundering rule (typing into terminal/browser-class targets is governed as terminal/browser); exclusive input lock; global stop hotkey; visible indicator; pause on user activity; rate limits; no credential entry by models; honest availability probes (Wayland, elevated Windows windows, missing macOS permissions).
6. The computer worker has a **stable signed helper identity** that holds the OS permissions.

## Alternatives considered

| Option | Assessment |
|---|---|
| UI-TARS (the app or SDK) as the computer-control system | Executes directly; becomes the security boundary; vendor/model coupling |
| nut.js only | Supply-chain and governance risk; coordinate-based, weak verification |
| Build native adapters first | Best long-term; slower to a first working baseline across three OSes |
| pyautogui or similar | Stale, Python |
| Provider-hosted computer-use environments as the default | Contradicts local-first and exposes screen contents |
| Disable computer control in v1 | Possible fallback if S1 fails; would limit the product vision |

## Reasoning
Raising the method ladder from coordinates to semantics improves reliability, verification and safety. A small baseline gets value early; native adapters remove dependence on a single-maintainer library; proposal-only models allow capability growth without delegating authority.

## Consequences
- Several OS permission prompts at first use; guided onboarding is a UX task, not just code.
- Computer control will be **partial on Linux Wayland** and cannot drive elevated windows on Windows; availability probes make this visible.
- Verification may start at V1 (model-judged screenshots) for some GUI tasks; labelled honestly until accessibility providers arrive.
- `computer.apps.openUrl` covers many "open in my browser" requests without any input synthesis.

## Future reconsideration criteria
Replace the nut.js fork if S1 shows unacceptable risk or if native adapters are ready; adopt UI-TARS or a provider computer-use model only after S9 confirms strict proposal-only operation and licences are cleared **[LR L6]**; relax/tighten sensitive-target rules from incident data; revisit exclusive lock semantics for multi-display and background tasks.
