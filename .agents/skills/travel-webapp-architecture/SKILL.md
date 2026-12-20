---
name: travel-webapp-architecture
description: Core architecture, Local-First state schema, MapLibre GL JS GPU layer & SVG pin rules, Desktop Split vs Mobile-First layout invariants, and pre-deploy verification checklist for JP Travel Pro (Dicky818/Travel_Webapp-). Use whenever modifying core panels, map overlays, CSS layout breakpoints, or deploying updates.
---
# JP Travel Pro Architecture & Verification

## 1. Core Stack & Layout Invariants
- **Stack**: React 19 + Vite 8 (`base: './'`) + **MapLibre GL JS** (lazy-loaded single WebGL vector engine; Leaflet removed in `v2.0.0`) + Chart.js + Lucide Icons + Vanilla CSS (`src/styles/index.css`). Never introduce TailwindCSS unless requested.
- **Persistence**: Local-First tiered persistence managed by `src/utils/storage.js` and Dexie.js (`src/utils/db.js`, DB `jp_travel_pro_db` with `kv`, `snapshots`, `routeCache`, `mediaBlobs`, `ocrCache` tables): dual-write to IndexedDB + `localStorage` (`jp_travel_pro_state_v1`), automatic hydration/migration via `hydrateAppStateFromIdb()`, `navigator.storage.persist()`, JSON backup/restore, and `vite-plugin-pwa` (Workbox, prompt update banner via `virtual:pwa-register`, replacing hand-written `public/sw.js`).
- **Default Currency & Languages**: Base currency `HKD`, default spending currency `JPY`; 5 languages `zh-HK`, `en`, `ja`, `zh-CN`, `ko`.
- **Desktop (`> 820px`)**: Left Planning Pane (`520px`, toggleable to expanded) + Right Persistent MapLibre Map.
- **Mobile (`<= 820px`)**: Single-hand thumb-zone 5-tab bottom navigation (`MobileBottomNav.jsx`), compact TopBar, horizontal KPI strip, slide-up bottom-sheet drawers (`max-height: 84dvh`).
- **Scroll & Modal Rules**:
  - Flex scroll containers inside split panes must set `min-height: 0` so inner lists scroll reliably.
  - Complex modals (e.g., Gourmet add/import modal, `PrivateSyncModal`, `ShareTripModal`, `#shared-trip-import-modal`, receipt preview lightbox) must render via `createPortal(..., document.body)` so TopBar (`z-index: 2200`) / BottomNav never clip them; `.modal-card > form` must remain a flex column with scrollable `.modal-body`; mobile inputs use `>= 16px` font-size to prevent iOS Safari auto-zoom.
- **Itinerary Reordering**: `@dnd-kit` drag-handle sorting & cross-day moves (`ItineraryPanel.jsx`) coexist with one-hand Up/Down buttons for quick mobile edits.
- **Zero-Server Collaboration**: L1 (`src/utils/shareLink.js` + `ShareTripModal.jsx`) compresses trips into `#share=` URL hashes with lazy `qrcode` SVG; L2 (`src/services/yjsSync.js`) runs bidirectional `yjs` CRDT merges against GitHub Contents API (`trips-crdt.yjs.json`) with HTTP 409 retry.
- **Safari Compatibility**: Never rely on `AbortSignal.timeout()` directly; use the shared `createTimeoutController` in `src/utils/http.js` (`AbortController` + `setTimeout`), used across `osmPoiApi.js`, `fxApi.js`, and `routingApi.js`.
- **Large Data Chunking**: Always place nationwide JSON datasets under `src/data/nationwide/` and load via lazy dynamic `import()` so Vite code-splits them into `./dist/assets/*.js` chunks (excluded from Workbox precache via `globIgnores` and cached runtime `CacheFirst`). Optional heavy libs (`maplibre-gl`, `@tmcw/togeojson`, `fflate`, `src/utils/icsExporter.js`, `supercluster`, `tesseract.js`, `exifreader`, `@react-pdf/renderer`, `yjs`, `qrcode`) must also remain strictly lazy-loaded via dynamic `import()`.

## 2. MapLibre GL JS Map Rules (`v2.0.0`)
- **Coordinate Order Invariant**: MapLibre / GeoJSON strictly use `[lng, lat]`, whereas app state keeps `{ lat, lng }`. Always convert via pure helpers in `src/utils/mapStyleBuilder.js` (`toLngLat`, `latLngPathToCoords`, `build*GeoJson`).
- **Ordered GPU Vector Sources & Layers** (re-created & re-synced on every `style.load`): `jp-nationwide-rail-solid` -> `jp-nationwide-rail-shinkansen` -> `jp-imported-tracks` -> `jp-itinerary-routes-solid` -> `jp-itinerary-routes-dashed` -> `jp-rail-highlight-casing` / `jp-rail-highlight-line` -> `jp-measure-line` / `jp-measure-points` -> `jp-user-location`.
- **Z-Ordered SVG DOM Markers (`maplibregl.Marker`)**: `osm` (`toilet` 10 -> `cafe` 12 -> `drugstore` 14 -> `konbini` 16 -> `station` 18) -> `gourmet` (22) -> `photoFootprints` (25) -> `railStationDots` (28) -> `railStationLabels` (30–32, anti-collision via `map.project()`) -> `itineraryStops` (35, selected 60 updated in-place).
- **Basemaps & 3D**: Defaults to **OpenFreeMap 3D** (`https://tiles.openfreemap.org/styles/liberty`, with automatic one-shot fallback to OSM raster on initial style error) + GSI Pale/Standard & OSM raster styles. Toolbar includes `#map-3d-toggle-btn` (`pitch: 52, bearing: -18`). `registerOptionalPmtilesProtocol()` reserves `pmtiles://` support.
- **Per-Day Layers & Routing**: Each Day toggles via `visibleDayIds`. Road-routable legs (`walk`/`drive`/`taxi`/`bus`) use cached OSRM geometry (`src/services/routingApi.js` + Dexie `routeCache`).
- **5 Independent OSM Layers**: `konbini`, `drugstore`, `cafe`, `station`, `toilet` each have dedicated marker arrays and `AbortController` signals, local-first across Japan (147,428 real POIs) with Overpass fallback outside Japan. Lazy `supercluster` clusters dense POIs below `zoom < 15`.
- **SVG Pins Only**: Always build pins with `buildNumberedStopPinHtml`, `buildOsmPoiPinSpec`, or `buildVectorPinHtml` in `src/utils/mapPinIcons.js`. Never use traditional emoji map markers.
- **2-Stage Popup -> Detail Drawer**: Every map popup (`.maplibregl-popup-content`) must render `.jp-popup-detail-footer` + `.jp-popup-detail-btn` and sanitize user strings via `escapeHtml()`. Clicking opens `DetailDrawer.jsx`.
- **WebGL Recovery & Hidden-Container Safety**: Check `isWebglSupported()`, listen for `webglcontextlost`/`webglcontextrestored` (with `#map-webgl-lost-banner` reload button), and always route viewport moves through `safeFitBounds` / `safeFlyTo` with `pendingViewportRef` + `ResizeObserver` so `0x0` mobile cold starts never fail.

## 3. Mandatory Pre-Commit & Deploy Checklist
1. `npm run lint` (`oxlint -A all -D no-undef src/`) -> must exit 0.
2. `npm run check:i18n` -> must pass all 5 locale key parity checks.
3. `npm run build` -> must build `./dist` cleanly.
4. **Mobile Cold-Start Browser Check**: Always test a fresh page load directly at `390x844` (not just resizing down from desktop) to ensure hidden `.map-pane` initialization & MapLibre WebGL mount cleanly with 0 errors.
5. **Skill Audit**: Follow `release-changelog-manager` to audit all `.agents/skills/` before every release.
6. Deploy workflow: `.github/workflows/deploy.yml` builds and publishes `./dist` to GitHub Pages on push to `main`.
