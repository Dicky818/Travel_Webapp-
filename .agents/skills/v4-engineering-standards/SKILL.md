---
name: v4-engineering-standards
description: Engineering standards introduced in Global Travel Pro v4.0.0 — Strict TypeScript conventions, module layout of App/JapanMapCanvas (hooks, map modules), React.lazy code-splitting rules, lazy locale/font loading, Vitest testing conventions, strict oxlint rules and the CI gate order. Use whenever adding/refactoring any .ts/.tsx file, adding a panel/modal, adding tests, or touching package.json scripts, tsconfig.json, vitest.config.ts or .github/workflows/deploy.yml.
---
# v4 Engineering Standards

## 1. Strict TypeScript
- `tsconfig.json` is `strict` + `noEmit` (bundler resolution, `jsx: react-jsx`). `npm run typecheck` must report **0 errors**; never add `any`, `@ts-ignore` or `@ts-expect-error`. Use `unknown` + narrowing; use `as unknown as T` only at documented legacy-boundary casts.
- Shared domain types (`Trip`, `Stop`, `StampRecord`, `PhotoFootprint`, `AppState`, `LangCode`, …) live in `src/types/travel.ts`. Persisted shapes must stay backward compatible (`localStorage` key `jp_travel_pro_state_v1`, Dexie DB `jp_travel_pro_db`); widen optional fields rather than renaming.
- Imports are extensionless (`'./utils/storage'`). Node 22 can import `.ts` directly, so `scripts/check_i18n.mjs` imports `src/locales/*.ts` without a build step.
- `maplibre-gl` has no default export in its types: use `import type * as maplibregl` and `(mod as { default?: typeof maplibregl }).default || mod` for the lazy import.

## 2. Module Layout
- `src/App.tsx` composes state + layout only; logic lives in `src/hooks/{useLocaleReady,useLiveFxWeather,useRealRoutes,useTripActions}.ts` and `src/context/AppContext.tsx`.
- `src/components/JapanMapCanvas.tsx` is the map orchestrator; extracted pieces live in `src/components/map/` (`mapConstants`, `mapLayersSetup`, `mapPopupBuilders`, `mapTypes`, `useRailStationLabels`, `useOsmFacilityLayers`, `useAviationMapLayers`, `MapOverlayControls`). Keep new map logic in this folder, not in the orchestrator.

## 3. Lazy Loading Rules
- Panels, modals/drawers, `JapanMapCanvas` and `TripReplayOverlay` are `React.lazy` + `Suspense` (`PanelSkeleton`). New heavy UI must follow the same pattern.
- Locales other than `zh-HK` and their fonts load on demand (`ensureLocaleLoaded`, `fontLoader`); never statically import `en/ja/zhCN/ko`.
- Heavy libs and big datasets stay dynamic-imported and out of the Workbox precache (`vite.config.js` `globIgnores`). Main `index-*.js` should stay well under ~0.75 MB uncompressed.

## 4. Tests & Lint
- Vitest (`vitest.config.ts`, happy-dom, `pool: 'vmThreads'`) with tests in `src/__tests__/*.test.ts`. Add a test for every new pure util/engine; test real exported APIs (no mocks of the unit under test).
- `npm run lint` = oxlint `-D correctness -D suspicious` with a small documented allow-list in `package.json`; do not widen the allow-list to hide new errors.

## 5. CI Gate Order
`typecheck → lint → check:i18n → test → build` in `.github/workflows/deploy.yml`. Playwright desktop 1280×800 + mobile cold-start 390×844 runs locally before each release.

## 6. Dark Mode, Accessibility & Bundle Discipline (`v4.1.0`)
- Never hardcode light surface/border/text hexes in JSX; use semantic `var(--*)` tokens from `src/styles/index.css` (intentional exceptions: WebGL/MapLibre paint expressions, Chart.js dataset palette colors, QR scanner white quiet zones, SOS emergency solid buttons, and permanently dark-navy passport hero cover).
- Every Portal modal/drawer MUST use `useDialogA11y(open, onClose, dialogRef)` with `role="dialog" aria-modal="true" tabIndex={-1}` and localized `aria-label` on icon-only close buttons.
- Keep `APP_VERSION` in `src/data/appVersion.ts` (never import `src/data/changelogData.ts` from eager shell components) so main `index-*.js` stays under **650 KB** uncompressed.

## 7. Travel Vault Cryptography & Isolation (`v4.2.0`, see `travel-vault-security`)
- Sensitive travel documents (`VaultModal.tsx`, `src/utils/vaultCrypto.ts`) MUST live exclusively in Dexie `version(2)` table `vaultDocs` (config under `kv` key `vault_config_v1`) and MUST NEVER be serialized into `exportStateAsJson`, `#share=` trip URLs, GitHub CRDT sync, or `.gtp-memories.zip`.
- Optional 6-digit PIN encryption uses Web Crypto `PBKDF2-SHA256` (120,000 iterations) wrapping a random 256-bit Master DEK (`AES-GCM-256`) under both PIN and a one-time 12-char Recovery Key (`XXXX-XXXX-XXXX`). Never persist plaintext PINs or raw DEKs to storage; enforce idle auto-lock when unlocked.
- Use `Uint8Array<ArrayBuffer>` (not bare `Uint8Array`) for Web Crypto inputs under strict TypeScript 7 (`tsgo`/DOM libs) and avoid leading underscores in runtime property names (oxlint `no-underscore-dangle`).
