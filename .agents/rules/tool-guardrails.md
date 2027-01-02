---
description: Tooling and safety guardrails for Travel_Webapp- (Archify/Graphify on-demand CLI, AES-GCM vault exemptions, and bounded metric-loop rules).
---

# Travel_Webapp- — Tooling & Safety Guardrails

- **Archify on-demand only**: `[archify explainer: on-demand]` and `[archify pr: on-demand]`. Run via standalone CLI only when explicitly requested (e.g., verifying `React.lazy` chunk isolation and Workbox `globIgnores` boundaries).
- **Graphify code AST only**: Use `graphify` (`graphifyy`) strictly on demand before cross-module refactors (`AppContext`, deep-link URL sync, Undo/Redo, or offline data pipelines). Never install an `always_on` Graphify rule; keep `graphify-out/` and `.graphify/` gitignored.
- **Vault crypto & i18n safety exemption**: When running `ponytail-review`, `ponytail-audit`, or `metric-loop`, never apply `shortcut:` deferrals, weaken Web Crypto PBKDF2-SHA256 / AES-GCM-256 (`vaultCrypto.ts`), blur Dexie `vaultDocs` isolation from standard JSON / `.gtp-memories.zip` exports, or bypass 5-language `check:i18n` parity.
- **Metric-loop scope**: Reserve `metric-loop` strictly for measurable bundle-size or 2-opt route performance targets with the full 5-gate CI passing (`typecheck` -> `lint` -> `check:i18n` -> `test` -> `build`).
