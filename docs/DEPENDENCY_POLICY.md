# C0rva Dependency Policy

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Decision | [ADR-013](architecture/adr/ADR-013-dependency-governance.md) |
| Baseline | [OPEN_SOURCE_REUSE_AUDIT](research/OPEN_SOURCE_REUSE_AUDIT.md) and [DEPENDENCY_DECISION_MATRIX](research/DEPENDENCY_DECISION_MATRIX.md) |
| Applies to | Every dependency, tool, model and bundled asset, for every contributor, **including AI-assisted development** |

This policy turns the audit into rules. It is a gate, not a suggestion: a dependency that has not passed the gate is not added. This document is not legal advice; items marked **[LR]** need legal review.

---

## 1. Principles

1. **No irreplaceable dependency without an explicit decision.** Every dependency has a documented replacement path. If replacing it would be infeasible, that is recorded in an ADR before adoption.
2. **C0rva-owned interface first.** A dependency is reached only through a C0rva interface ([SYSTEM_ARCHITECTURE](architecture/SYSTEM_ARCHITECTURE.md) §8).
3. **Prefer fewer, smaller, boring dependencies.** Standard library or a few lines of owned code beats a package where the cost of owning it is low.
4. **Dependencies are untrusted code until proven otherwise.** They run with the user's privileges.
5. **Not because it is popular.** Stars and hype are not criteria.
6. **Licence fit for proprietary commercial distribution** ([SYSTEM_ARCHITECTURE](architecture/SYSTEM_ARCHITECTURE.md) §2).

## 2. Classification (inherited from the audit)

| Class | Meaning | Policy status |
|---|---|---|
| **ADOPT** | Direct dependency | Allowed after gates; still not used outside its documented layer |
| **WRAP** | Behind a C0rva interface | Allowed after gates; interface and contract tests required |
| **FORK** | Maintain a modified copy | **Requires an ADR** and licence review; none planned |
| **STUDY** | Read ideas; do not incorporate code | No dependency; clean-room note if designs are similar; do not copy code or text |
| **AVOID** | Not to be used | Re-opening requires evidence and an ADR |

Current classifications are listed in [ARCHITECTURE_DECISIONS](architecture/ARCHITECTURE_DECISIONS.md) §4 and unchanged from the audit except where that section records a refinement.

## 3. Adoption gate (all items required)

| # | Gate | Evidence recorded in the dependency register |
|---|---|---|
| 1 | **Licence verification** | Licence text read from the *pinned release's* file (not just a badge); SPDX id; commercial/modify/redistribute permitted; obligations; **[LR]** if custom, mixed, absent or changed over time |
| 2 | **Version pinning** | Exact version (no ranges), lockfile committed; integrity hashes; for native binaries, pinned hashes of downloads |
| 3 | **Transitive licence review** | Automated scan of the full tree against the allow-list; manual review of anything flagged or unknown |
| 4 | **Security review** | Known vulnerabilities (advisory databases), history of security issues, install/runtime behaviour, network access, filesystem access, use of `eval`/dynamic code, telemetry; for critical dependencies a code skim of entry points and install scripts |
| 5 | **Maintenance and activity** | Recent releases/commits, issue and PR responsiveness, bus factor, funding/governance, stability of API; **abandonment criteria** in §6 |
| 6 | **Native binary review** | Source of prebuilt binaries, build reproducibility, signing, platform coverage (macOS/Windows/Linux, arm64/x64), toolchain needed to build from source |
| 7 | **Postinstall/lifecycle script review** | Scripts listed and read; allowed only via explicit allow-list entry |
| 8 | **Replacement strategy** | Named alternatives, estimated switching effort, what interface isolates it |
| 9 | **C0rva interface boundary** | The interface and package that confine it; third-party types do not cross it |
| 10 | **Contract tests** (where practical) | Tests written against C0rva's interface that any replacement must pass |

Also recorded: purpose, owner, risk tier, first-use milestone, data/network access, and whether it ships in the product or is development-only.

## 4. Licence policy

### 4.1 Allow-list (distributable code)
MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, Unlicense/CC0 (for code), Zlib, BlueOak-1.0.0, Python-2.0 where relevant.

### 4.2 Allowed with review
| Licence | Condition |
|---|---|
| MPL-2.0 | File-level copyleft; only unmodified use or modifications published for those files; review **[LR]** |
| LGPL (2.1/3.0) | Only as separately loadable libraries with relinking possible; never statically combined; **[LR]**. Note that Chromium/Electron bundle third-party notices which must be shipped. |
| CC-BY | Assets only, with attribution |
| Dual-licensed (for example Apache-2.0 OR MIT) | Choose the permissive option and record it |

### 4.3 Denied
GPL (any version), AGPL, SSPL, BUSL/source-available with commercial restrictions, Commons Clause, CC-BY-NC / CC-BY-SA / any non-commercial or share-alike content in distributed assets or models, custom licences that restrict commercial use or competing products, **and packages with no licence** (all rights reserved).

**GPL programs invoked as separate external executables** (for example the system `git`) are acceptable because they are not linked or distributed by C0rva; **bundling** them with the product is not (it would need review). **[LR]**

### 4.4 Mixed-licence repositories
A dependency may be used only if the *specific package and directories used* are under allowed licences (for example exclude `ee/` or `enterprise/` directories). The register records the paths relied on.

### 4.5 Models, weights and datasets
Separate register (**Model Register**): name, version, source, licence/terms (restrictions on commercial use, attribution, field-of-use limits, redistribution), size, sha256, intended use, whether C0rva *redistributes* it or the user downloads it. Weights are not assumed to follow the code's licence. Downloads require user consent. Defaults ship only models cleared in the register. **[LR]** for any model with custom terms.

### 4.6 Attribution and notices
Each release includes a generated third-party notices file and an SBOM (SPDX or CycloneDX). The application shows open-source notices in an About view.

### 4.7 Clean-room rule for STUDY projects
Study may inform design. Do not copy code, prompts, text or assets. If a design is strongly inspired by a project with a notable licence or trademark policy, note it in the ADR. Respect trademark files (for example do not use another project's names).

## 5. Supply-chain controls

| Control | Policy |
|---|---|
| **Registry** | Official registries only; no git/URL/tarball dependencies without an ADR |
| **Pinning** | Exact versions; lockfile; reproducible install via `ci`-style commands only |
| **Install scripts** | Disabled globally; an allow-list names packages whose scripts are reviewed and permitted (for native builds) |
| **Provenance** | Prefer packages with provenance attestations; verify integrity hashes |
| **Update process** | Updates arrive as reviewed changes: read the changelog and the diff of critical packages; security updates are expedited (target: assess within days) |
| **Ownership monitoring** | Track maintainer/ownership changes and new maintainers on critical packages; unusual publishing patterns trigger review |
| **New-dependency review** | Any change to the lockfile that adds a package triggers the gate for the new transitive additions, not only direct ones |
| **Typosquat guard** | Dependency names are allow-listed by review |
| **Native binaries** | Prefer building from source in CI for critical items; otherwise pinned hash and documented origin |
| **CI enforcement** | Automated checks: licence allow-list, banned-package list, vulnerability scan, unpinned-range detection, install-script detection, import-boundary check (third-party imports only in adapter packages), SBOM generation |
| **Dev-only dependencies** | Same gates for licence and security, lighter on interface/replacement; must not ship in the product |
| **AI-assisted changes** | Contributors and AI tools may not add or upgrade dependencies without the gate; reviewers check the lockfile diff |

## 6. Abandonment and risk criteria

A dependency is flagged **at risk** when any of the following holds; the register's replacement plan is activated and an owner decides:

- Archived upstream, or no release for 12 months with open security issues.
- Maintainer withdrew packages from the registry or changed licence (nut.js's history is the template case).
- Ownership changed to an unknown party without explanation.
- Persistent unfixed vulnerabilities above a severity threshold.
- A platform we support is no longer working.
- Licence changed to a denied type for new versions (stay pinned to the last good version and begin replacement).

## 7. Risk tiers

| Tier | Examples | Extra requirements |
|---|---|---|
| **T1 Critical** (runs with broad access or handles untrusted data) | Electron, Playwright, node-pty, nut.js fork, MCP SDK, model SDKs, SQLite driver, speech engines | Code skim of entry points, pinned hashes for native parts, ownership monitoring, upgrade rehearsals, replacement spike documented |
| **T2 Standard** | Zod, execa, xterm.js | Standard gate |
| **T3 Dev-only** | Test and build tools | Licence and vulnerability checks |

## 8. Dependency register

A versioned file (introduced in M1) lists every dependency with: id, version, SPDX licence and file reference, tier, class (ADOPT/WRAP), purpose, interface/package boundary, replacement path, native components, scripts, owner, first-adopted milestone, last review date, notes/legal flags. It is machine-checked against the lockfile. For models: the Model Register (§4.5).

## 9. Process

1. Propose: open an entry with the gate checklist (no installation yet for spike-class evaluations beyond scratch environments approved by the owner).
2. Review: a second reviewer verifies licence text, scripts, and transitive tree.
3. Decide: record the decision and, for T1 or architectural choices, an ADR.
4. Adopt: install via the lockfile process; add interface and contract tests.
5. Monitor: scheduled reviews (T1 monthly checks of advisories/ownership; all quarterly), CI alerts.
6. Retire: remove cleanly; update register.

## 10. Dependencies identified during M0b not covered by the audit

These are **needs**, not decisions; each must pass the audit-level evaluation before adoption.

| Need | Why | Notes |
|---|---|---|
| Native OS keyring access from a standalone Node core | `SecretStore` implementation (spike S6) | Electron's `safeStorage` is shell-only; the long-standing popular keyring package is archived — candidates need fresh review |
| Move-to-trash / recycle-bin support | `files.trash` must work in core on three OSes | Candidate libraries or small per-OS adapters; platform service |
| Atomic file writes, file watching | Files capability | Likely small owned code or a vetted library |
| Time-sortable ID generation | Ids for tasks/events | Small, ownable |
| Audio capture/playback path | Voice (spike S7) | May be satisfied by Chromium inside the shell |
| Logging library | Diagnostic logs | Minimal; may be owned code |
| Packaging/signing/update tooling (electron-builder or Forge, updater) | Distribution | Spike S12 |
| Test frameworks | Unit/contract/UI tests | Audit proposed Vitest and Playwright Test; confirm |
| SBOM and licence-scanning tools | Policy enforcement | Dev-only |
| HTML/Markdown sanitiser and PDF/document extractors | Safe rendering and content extraction | Later |

## 11. Exceptions
An exception to this policy requires a written ADR stating the risk, the owner, the mitigation and an expiry date. No exceptions to the **Denied** licence list for distributed code without legal sign-off.
