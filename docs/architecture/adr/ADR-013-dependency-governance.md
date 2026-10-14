# ADR-013: Dependency governance — gated adoption, interface isolation, supply-chain controls

**Status:** Proposed (M0b). Formalises the audit into [DEPENDENCY_POLICY](../../DEPENDENCY_POLICY.md).

## Context
C0rva's strategy depends heavily on open-source components that run with the user's privileges, and C0rva is a proprietary commercial product. The audit found governance hazards (a library whose maintainer withdrew packages, mixed-licence repositories, non-commercial model licences, GPL in the voice stack, proprietary SDKs). Development may also be AI-assisted, which can add dependencies carelessly.

## Decision
1. Adopt the **10-point adoption gate**: licence verification, version pinning, transitive licence review, security review, maintenance review, native binary review, postinstall review, replacement strategy, C0rva interface boundary, contract tests.
2. **No irreplaceable dependency without an explicit ADR.** Third-party imports only inside adapter packages (enforced in CI).
3. **Licence policy** for distributable code: allow-list (MIT, Apache-2.0, BSD, ISC and similar), allowed-with-review (MPL-2.0, LGPL as separately loadable libraries), denied (GPL/AGPL/SSPL/BUSL/non-commercial/no-licence). GPL programs may be *invoked* as external executables but not bundled without review.
4. A **dependency register** and a separate **Model Register** (weights licences, hashes, consent for download).
5. **Supply-chain controls:** exact pins, lockfile, install scripts disabled by default with an allow-list, provenance preferences, ownership-change monitoring, vulnerability scanning, SBOM and third-party notices per release, CI enforcement.
6. **Abandonment criteria** and risk tiers (T1/T2/T3) with extra requirements for critical dependencies.
7. The gate applies to **all contributors, including AI-assisted work**; lockfile diffs are reviewed.
8. **Audit classifications are preserved** (ADOPT/WRAP/FORK/STUDY/AVOID) unless an ADR changes them; FORK needs an ADR.

## Alternatives considered

| Option | Assessment |
|---|---|
| Ad hoc review per PR | Inconsistent; blind to transitive and native risks |
| Vendor (copy) critical dependencies | Control, but maintenance and security patch burden; only per-case via FORK ADR |
| Write everything ourselves | Contradicts the reuse strategy |
| Permissive about licences, fix at release time | Risk of late discovery and rewrites |
| Only trust "popular" packages | Popularity is not security or fit |

## Reasoning
The reuse strategy is only safe if replacing a dependency is cheap, its risks are understood, and its licence fits a proprietary product. A small, automated gate catches problems at adoption time instead of release time.

## Consequences
- Slower dependency additions; faster, safer releases.
- CI work in M1 (licence scan, pin check, boundary check, SBOM).
- Legal review items (L1–L8) must be resolved before the relevant dependencies ship.
- Some convenience libraries are rejected in favour of small owned code.

## Future reconsideration criteria
Revisit gates after the first year of operation; tighten tiering if an incident occurs; consider vendoring or reproducible builds for T1 dependencies; adopt a commercial supply-chain scanner if scale warrants; revisit licence allow-list with counsel.
