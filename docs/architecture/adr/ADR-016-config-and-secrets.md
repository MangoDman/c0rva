# ADR-016: Configuration and secrets — OS credential store via a C0rva `SecretStore`; plaintext never

**Status:** Proposed (M0b). Implementation library unresolved; spike S6 decides.

## Context
C0rva needs to store settings, provider configuration, API keys, OAuth tokens, permissions, the database, logs, task history and memory. Secrets must not live in plain SQLite, config files, logs, prompts or memory. Electron's `safeStorage` exists only in Electron's main process, whereas core is a standalone Node process by design ([ADR-002](ADR-002-process-architecture.md)).

## Decision
1. **Locations** by OS as defined in [SYSTEM_ARCHITECTURE](../SYSTEM_ARCHITECTURE.md) §9: config, data, logs, cache, runtime; profile-aware paths; these directories are **protected paths**.
2. **Non-secret settings** in schema-validated JSON in the config directory; **grants, tasks, memory** in `core.db`; **audit** in `audit.db`; **artifacts** as files.
3. **`SecretStore` is a C0rva interface** backed by the **OS credential store** (macOS Keychain, Windows Credential Manager/DPAPI, Linux Secret Service). No plaintext fallback; if unavailable the user is told and may opt into a clearly labelled alternative (for example an explicit environment-variable reference).
4. **Secrets by reference:** capabilities and adapters receive `secretRef`s resolved at the last moment inside an authorised call; values never enter model context, events, memory, diagnostic logs or IPC messages to renderers.
5. **Scanners** at the Context Builder, event writer and memory writer catch accidental secret content.
6. **Implementation options** (S6): a native keyring module in core; shell-held key custody for desktop mode (via `safeStorage`) with core asking the shell; an OS-CLI fallback. Preference: native keyring module in core, because it preserves headless operation.
7. **Provider credentials and OAuth tokens** are stored per provider/profile; OAuth flows run in the system browser or shell, never typed by models.

## Alternatives considered

| Option | Assessment |
|---|---|
| Secrets in SQLite (even encrypted with an app key) | The key location becomes the weak point; contradicts requirement |
| Environment variables or dotfiles | Easy leakage to child processes and logs |
| Electron `safeStorage` only | Ties secrets to the shell; breaks headless/core independence |
| Cloud secret manager | Contradicts local-first |
| Prompt the user for keys on each run | Poor UX; keys held in memory anyway |

## Reasoning
OS credential stores are the best available user-space protection, are what users expect, and keep secrets out of files the model-driven capabilities might touch.

## Consequences
- A new dependency category (keyring access) must pass the gates; the long-popular package is archived, so candidates need fresh review.
- Linux without a Secret Service is a degraded case with explicit UX.
- Same-user malware can request credentials on some platforms; accepted ([THREAT_MODEL](../../security/THREAT_MODEL.md) §10).
- Secret rotation and revocation UX is needed with provider settings.

## Future reconsideration criteria
Move key custody to the shell if S6 shows no acceptable native module; add hardware-backed keys where available; add per-secret access prompts for high-value credentials; add encrypted export/import of configuration without secrets.
