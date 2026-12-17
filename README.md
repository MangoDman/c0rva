# C0rva

<div align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="assets/corva-logo-dark.svg"><img src="assets/corva-logo-light.svg" alt="Corva logo" width="260" /></picture>

  <h3>Your computer, working with you.</h3>

  <p>
    A local-first, cross-platform AI computer orchestration platform.
    <br />
    Coordinate AI models, applications, tools, files and devices through one intelligent companion.
  </p>
</div>

<div align="center">

  ![Status](https://img.shields.io/badge/status-early%20development-lightgrey)
  ![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)
  ![Language](https://img.shields.io/badge/language-TypeScript-blue)

</div>

---

## Overview

C0rva is a personal computer orchestration platform designed to help people accomplish work across their computers, applications, files, AI models and connected tools using natural language.

Rather than functioning as another chatbot, C0rva aims to understand what the user wants to achieve, determine which capabilities are best suited to the task, coordinate the necessary tools, verify the outcome and keep the user informed throughout the process.

The long-term vision is a computer companion that understands your working environment, maintains useful context with your permission and helps turn requests into completed, verifiable work.

**Tell Cloudy what you want done. Let C0rva coordinate how to make it happen.**

| | |
|---|---|
| Product codename | C0rva |
| AI companion | Cloudy |
| Parent company | Numbers.com |
| Development stage | Initial planning and architecture |
| Repository visibility | Private |

> C0rva is a working product name and remains subject to brand and trademark clearance.

## The Vision

Imagine being able to tell your computer what you want to accomplish instead of manually coordinating every application and workflow yourself.

```text
"Build a website for my cleaning business."

"Find the project I was working on yesterday."

"Use my coding tools to implement this feature and run the tests."

"Turn these notes into a presentation and save it in the right folder."

"Investigate why this build is failing and help me fix it."

"Start this task and let me monitor its progress from my phone."
```

C0rva should understand the intended outcome, determine the best approach, use the available tools and involve the user whenever clarification or approval is required.

The objective is not simply to answer questions. It is to help accomplish work.

## The Problem

Modern computer workflows are fragmented across AI assistants, development environments, browsers, design tools, documents, terminals and communication applications.

Users repeatedly switch between applications, explain the same context, transfer information manually and coordinate individual steps that could otherwise form a connected workflow.

An effective computer companion needs more than conversational intelligence. It needs to discover available capabilities, plan actions, operate within permissions, observe results and recover when something fails.

C0rva is being designed to bridge that gap.

## Our Approach

C0rva is intended to act as an orchestration layer between the user and their working environment.

A typical workflow should:

1. **Understand** the user's intended outcome.
2. **Gather context** from relevant, permitted sources.
3. **Discover capabilities** available on the current computer.
4. **Plan** a suitable sequence of actions.
5. **Select tools** and AI models based on suitability, permissions, reliability, privacy and cost.
6. **Request approval** when necessary.
7. **Execute** actions through controlled capabilities.
8. **Verify** results using observable evidence.
9. **Recover** from failures where safe, or ask the user for assistance.
10. **Report** what happened, what changed and what remains incomplete.

The orchestration engine should not depend on one AI provider or require an AI model for every operation. Simple actions should use reliable local logic wherever practical, while complex tasks can combine reasoning models, coding agents, application integrations and other tools.

## Core Principles

| Principle | Description |
|---|---|
| Local-first | Keep personal data, task state and execution on-device wherever practical. |
| Model-agnostic | Support replaceable AI providers and tools rather than depending on one model. |
| Capability-driven | Know what the computer can actually do and communicate limitations clearly. |
| User-controlled | Allow users to inspect plans, approve sensitive actions, interrupt execution and cancel tasks. |
| Verifiable | Confirm results through observable evidence rather than trusting generated claims. |
| Secure by design | Enforce permissions, protect credentials and restrict risky operations. |
| Cross-platform | Share core logic while respecting differences between operating systems. |
| Incremental | Build, test and validate one milestone at a time. |

## Planned Features

The following capabilities describe the intended product direction. They are planned features, not a claim that the functionality has already been implemented.

### Computer Awareness

- Discover available applications and supported capabilities.
- Open applications, files and URLs.
- Search approved directories and locate projects.
- Access relevant computer context with explicit permission.
- Understand task history and active work where supported.
- Clearly communicate which capabilities are available on each operating system.

### AI and Tool Orchestration

- Select suitable models and tools for individual tasks.
- Delegate coding work to supported coding agents.
- Combine browser, filesystem, terminal and application capabilities.
- Coordinate multi-step workflows.
- Track execution progress and tool outputs.
- Handle provider failures, timeouts and unavailable integrations.
- Verify outcomes and report incomplete work honestly.

### Files and Projects

- Discover and open existing projects.
- Search permitted locations for files.
- Create and organise files.
- Assist with source code, documents and presentations.
- Run approved development commands.
- Inspect build and test results.
- Maintain context between related tasks.

### Memory and Continuity

C0rva is intended to support user-controlled memory beyond ordinary conversation history.

Potential memory categories include:

- User preferences and working style.
- Projects and relevant context.
- Previous decisions and outstanding work.
- Approved files, applications and integrations.
- Task history and execution results.
- Connected devices and their permissions.

Users should be able to inspect, correct, export and delete retained information.

### Task Management

- View queued, running, completed and failed tasks.
- Inspect plans and individual execution steps.
- See which capabilities and providers are being used.
- Review errors and verification results.
- Retry suitable failed steps.
- Interrupt or cancel running tasks.
- Resume supported work after interruptions.

### Voice Companion

The longer-term vision includes natural voice interaction and a potential wake phrase such as "Hey Cloudy".

Voice functionality will depend on operating-system support, microphone permissions, hardware behaviour and implementation constraints.

The interface should clearly indicate when the system is listening, processing or performing actions.

### Mobile Companion

A future iPhone companion may allow users to securely interact with their paired computer while away from it.

Potential functionality includes submitting requests, monitoring tasks and retrieving results.

Remote access will require secure authentication, device pairing, explicit permissions and a carefully designed communication model.

## Cloudy: The AI Companion

Cloudy is the companion identity and mascot associated with C0rva.

Cloudy represents the approachable, conversational side of the experience. C0rva provides the underlying orchestration runtime, capability system, permissions, memory, task management and integrations.

Cloudy is not an individual AI model and is not the name of the orchestration engine itself.

The longer-term goal is to maintain a consistent companion experience across compatible products and devices while respecting the context and permissions available to each application.

## Cross-Platform Strategy

C0rva is intended to support:

- macOS
- Windows
- Linux

The architecture should separate shared application logic from operating-system-specific functionality.

The shared core will be responsible for orchestration, task state, capability contracts, policy enforcement and persistence. Platform adapters will expose supported native functionality and accurately report availability.

Platform-specific differences in application discovery, filesystem permissions, accessibility, automation and process execution must be handled explicitly.

An iPhone companion is a future extension rather than part of the initial desktop implementation.

## Privacy and Security

Security is a foundational requirement.

The architecture must address:

- Least-privilege filesystem and application access.
- Explicit permission boundaries.
- Approval for consequential or irreversible actions.
- Secure credential and secret storage.
- Input and output validation at capability boundaries.
- Safe process execution and command restrictions.
- Protection against malicious instructions embedded in untrusted content.
- Task cancellation, timeouts and safe retry behaviour.
- Auditable execution history.
- User control over memory and personal context.
- Secure authentication and communication for future remote access.

The AI model must never be the sole enforcement mechanism for permissions. Security checks and execution restrictions must be enforced by application code.

Local-first does not automatically mean risk-free. When an external AI provider is used, the application must communicate what information is sent to that provider.

## Proposed Technology Stack

The following technologies are initial candidates and will be validated during architecture planning.

| Area | Proposed technology |
|---|---|
| Desktop framework | Electron |
| Primary language | TypeScript |
| User interface | React |
| Local persistence | SQLite |
| Data validation | Schema-based validation |
| Testing | Unit, integration and end-to-end tests |
| AI integrations | Replaceable provider and tool adapters |
| Version control | Git and GitHub |
| Development assistance | Claude Code, using supported authentication and access methods |

Technology decisions may change when architecture requirements, platform constraints and implementation trade-offs are evaluated.

## Architecture Overview

The proposed logical architecture is:

```text
User
 |
 +-- Desktop Companion Interface
 |    +-- Text and Voice
 |    +-- Plans and Task Status
 |    +-- Memory and Settings
 |
 +-- Local Orchestration Runtime
      +-- Intent and Planning
      +-- Task Lifecycle
      +-- Permissions and Policies
      +-- Verification and Recovery
      |
      +-- Capability Registry
      |    +-- Files and Projects
      |    +-- Applications and OS
      |    +-- Browser and Web
      |    +-- Terminal and Development
      |    +-- Documents and Integrations
      |
      +-- Provider Adapters
      |    +-- Reasoning Models
      |    +-- Coding Agents
      |    +-- Other Supported Tools
      |
      +-- Local Persistence
           +-- Preferences and Memory
           +-- Task State and History
           +-- Configuration
```

This is a conceptual architecture, not the final implementation structure. Module boundaries, trust boundaries, IPC contracts and execution permissions must be specified before implementation.

## Development Roadmap

Development will proceed through independently verifiable milestones.

### M0 — Product Specification and Architecture

- Define product requirements and non-goals.
- Document module boundaries and data flows.
- Specify the capability contract.
- Define permissions and security requirements.
- Record architectural decisions and unresolved questions.
- Establish the implementation roadmap.

**Completion criteria:** a coherent, implementable specification with explicit requirements, trade-offs, risks and acceptance criteria.

### M1 — Technical Foundation

- Establish the desktop application skeleton.
- Configure the shared TypeScript foundation.
- Define secure communication between desktop and core processes.
- Establish validation, logging and error handling.
- Configure automated tests and reproducible builds.

**Completion criteria:** the application can be built and tested reproducibly with documented security boundaries.

### M2 — Desktop Interface

- Establish the application shell and navigation.
- Implement the agreed design system.
- Provide task status and activity views.
- Connect the interface to real application state.

**Completion criteria:** a functional interface aligned with the approved design direction.

### M3 — Local Capability Foundation

- Implement the capability registry.
- Define permission checks and execution contracts.
- Add a small set of safe local capabilities.
- Implement deterministic verification and automated tests.

**Completion criteria:** supported local actions execute through controlled interfaces and produce verifiable results.

### M4 — Initial Orchestration

- Introduce intent interpretation and task planning.
- Connect an initial supported AI provider or coding integration.
- Execute bounded multi-step workflows.
- Handle failures, cancellation and partial completion.

**Completion criteria:** defined workflows execute reliably with transparent status and appropriate approval controls.

### M5 — Memory and Continuity

- Introduce structured local memory.
- Separate persistent memory from temporary task state.
- Provide inspection, correction and deletion controls.
- Test retrieval and retention behaviour.

### M6 — Browser and Application Integrations

- Add selected browser, application and document capabilities.
- Expand the capability registry.
- Improve verification and recovery for integrated workflows.

### M7 — Voice Companion

- Add voice input and speech output where appropriate.
- Evaluate wake-word feasibility.
- Implement visible listening and execution states.
- Support interruption and microphone permissions.

### M8 — Cross-Platform Expansion

- Validate operating-system-specific adapters.
- Test supported features on macOS, Windows and Linux.
- Document capability differences between platforms.

### M9 — Secure Mobile Companion

- Define device pairing and authentication.
- Establish secure communication.
- Support remote task submission and status.
- Test connectivity, permissions and recovery.

Milestone order and scope may be adjusted following architecture validation. Each milestone must have explicit exclusions, acceptance criteria and tests before implementation begins.

## Project Status

**Current phase: Initial setup and planning.**

| Component | Status |
|---|---|
| Product vision | Defined at a high level |
| Working codename | C0rva |
| Companion identity | Cloudy |
| GitHub repository | Initial setup |
| Product specification | Pending M0 |
| System architecture | Pending M0 |
| Desktop application | Not implemented |
| Capability engine | Not implemented |
| AI orchestration | Not implemented |
| Memory system | Not implemented |
| Voice interaction | Planned |
| iPhone companion | Future direction |

This status table should be updated as the project progresses. Planned capabilities must not be represented as working functionality.

## Repository Structure

The initial repository should remain small and straightforward.

```text
c0rva/
├── README.md
├── .gitignore
├── assets/
│   └── c0rva-logo.png
└── docs/
    ├── product/
    │   ├── PRODUCT_SPEC.md
    │   └── ROADMAP.md
    ├── architecture/
    │   ├── SYSTEM_ARCHITECTURE.md
    │   ├── CAPABILITY_SYSTEM.md
    │   └── ARCHITECTURE_DECISIONS.md
    └── security/
        └── SECURITY_AND_PERMISSIONS.md
```

This is the proposed documentation structure. Application source directories should be introduced once the architecture is approved and implementation begins.

## Development Principles

All development should follow these principles:

1. Inspect the repository before modifying it.
2. Work on one milestone at a time.
3. Define acceptance criteria before implementation.
4. Prefer maintainable solutions over unnecessary abstraction.
5. Enforce permissions in application code.
6. Validate inputs at application boundaries.
7. Test failure cases as well as successful execution.
8. Never claim a test passed unless it was actually run and passed.
9. Document significant architectural decisions and trade-offs.
10. Keep credentials, API keys and private data out of version control.
11. Avoid unrelated refactoring during milestone work.
12. Update documentation when the architecture or project status materially changes.

## Future Direction

C0rva aims to become a dependable personal computer orchestration platform that connects users with the capabilities of their own devices and the tools they choose to use.

The long-term ambition is an environment where users can express an outcome naturally, understand the plan, stay in control and trust the system to carry out supported work with evidence of what happened.

**One companion. Multiple capabilities. Your computer working with you.**

---

## Contributing

The project is currently private and in its initial planning stage.

Development conventions, contribution procedures, branch protection and release practices will be established as the repository and architecture mature.

## License

No open-source licence has been selected at this stage. All rights are reserved by the applicable rights holder unless and until a licence is added.

## The Corva app

This repository now holds the working app, not only the design docs.

| Part | Where | What it is |
|---|---|---|
| Brain | `src/corva` | Python 3.11 agent: planning, safety gate, speech, MCP, local WebSocket server (`corva serve`) |
| macOS app | `app/` | SwiftUI client: capture, input, overlay |
| Windows and Linux clients | `clients/` | Rust clients speaking the same protocol |
| Interface | `ui/` | React 19 + Vite agent workspace (chat, agents, automations, and a Computer pane), light and dark themes |
| Protocol | `protocol/` | JSON Schema for the client-brain wire contract |

Run the app with `corva serve` in one terminal, then `cd ui && npm install && npx tauri dev` (or `npx tauri build` for `Corva.app`).
The brain refuses any client that sends a browser Origin header, so a web page cannot reach it. The native shell in `ui/src-tauri` is a Rust client that connects to loopback addresses only and relays frames to the interface. In a plain browser (`npm run dev`), choose **Try the demo**.

Corva includes MIT-licensed code from an upstream open-source project; see `LICENSE` and `NOTICE`.
