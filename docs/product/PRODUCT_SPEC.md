# C0rva Product Specification

| | |
|---|---|
| Status | Updated in M0b — pending owner approval |
| Date | 2026-10-14 |
| Source of truth | Product vision and context (project brief), README, M0b architecture documents |

## Vision

C0rva is a local-first, cross-platform AI computer orchestration platform. Through its companion, **Corva**, a user states an outcome and C0rva coordinates AI models, applications, tools, files and devices to achieve it — understanding, planning, checking permission, acting, observing, verifying, recovering where safe, and reporting honestly. It does not merely answer; it gets things done on the user's computer.

## Product model

- **Proprietary commercial product.** No open-source licence is selected for C0rva itself (README). Open-source dependencies are used where their licences permit proprietary distribution ([DEPENDENCY_POLICY](../DEPENDENCY_POLICY.md)).
- **C0rva-owned:** orchestration, task system, policy and permissions, verification, memory, capability contracts, model routing, recovery, Corva interaction, UX.
- **Replaceable underneath:** models, automation libraries, speech engines, browser tooling, shell framework.

## Goals

- A single, understandable companion for work spanning apps, files, browsers, terminals and AI models
- Local-first: user data and control stay on the user's computer unless the user chooses otherwise
- Model-agnostic: cloud, local, and per-task routing
- Transparent and controllable: plans, permissions, approvals, memory and history are visible and editable
- Verified outcomes: success means observed evidence, not a model's claim
- Cross-platform: macOS, Windows, Linux with honest capability differences

## Users and needs

- Individual professionals, developers and small-business owners who coordinate work across many tools
- Needs: delegate multi-step work, keep control, understand what happened, trust the results, keep data private

## Product principles

1. Human control stays central
2. Local-first execution is preferred
3. Security and permission boundaries are explicit and enforced by code, not by the model
4. Capabilities are composable, governed and observable
5. Outcomes are verified and reported honestly
6. The system feels fast, calm, useful, private, reliable, minimal and professional
7. Memory is transparent and user-controlled

## What C0rva is not

A normal chatbot; a voice wrapper around one LLM; a collection of hard-coded commands; a cloud-only service; a single-purpose automation script or browser tool; a coding agent only; a fork of another assistant; a replacement for existing applications.

## Initial scope and non-goals

In the first versions (see [ROADMAP](ROADMAP.md)): desktop companion UI; local core with task lifecycle, policy, approvals, audit; files, terminal, git, browser, basic app control; model routing with cloud and local providers; user-controlled memory; push-to-talk voice.

**Deliberately not in the near term:** wake word, mobile companion, communication (email/chat) as a first-party capability, native accessibility control, GUI-model computer use, OS-level sandboxing, plugin marketplace, multi-user/team features, cloud sync, financial transactions, credential entry by AI.

## Where the details are

| Topic | Document |
|---|---|
| System architecture | [SYSTEM_ARCHITECTURE](../architecture/SYSTEM_ARCHITECTURE.md) |
| Capabilities | [CAPABILITY_SYSTEM](../architecture/CAPABILITY_SYSTEM.md), [CAPABILITY_DESIGNS](../architecture/CAPABILITY_DESIGNS.md) |
| Tasks and lifecycle | [TASK_ARCHITECTURE](../architecture/TASK_ARCHITECTURE.md), [TASK_LIFECYCLE](TASK_LIFECYCLE.md) |
| Models | [MODEL_ARCHITECTURE](../architecture/MODEL_ARCHITECTURE.md) |
| Memory | [MEMORY_ARCHITECTURE](../architecture/MEMORY_ARCHITECTURE.md) |
| Security and policy | [SECURITY_AND_PERMISSIONS](../security/SECURITY_AND_PERMISSIONS.md), [THREAT_MODEL](../security/THREAT_MODEL.md) |
| Decisions | [ARCHITECTURE_DECISIONS](../architecture/ARCHITECTURE_DECISIONS.md) |
| Research | [OPEN_SOURCE_REUSE_AUDIT](../research/OPEN_SOURCE_REUSE_AUDIT.md) |
