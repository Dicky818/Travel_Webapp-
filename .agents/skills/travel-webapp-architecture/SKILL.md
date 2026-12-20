---
name: travel-webapp-architecture
description: Core architecture, Local-First state schema, Leaflet map pane & SVG pin rules, Desktop Split vs Mobile-First layout invariants, and pre-deploy verification checklist for JP Travel Pro (Dicky818/Travel_Webapp-). Use whenever modifying core panels, map overlays, CSS layout breakpoints, or deploying updates.
---
# JP Travel Pro Architecture & Verification

## 1. Core Stack & Layout Invariants
- **Stack**: React 19 + Vite 8 (`base: './'`) + pure Leaflet 1.9.4 + Chart.js + Lucide Icons + Vanilla CSS (`src/styles/index.css`). Never introduce TailwindCSS unless requested.
- **Persistence**: Local-First tiered persistence managed by `src/utils/storage.js` and Dexie.js (`src/utils/db.js`, DB `jp_travel_pro_db` with `kv`, `snapshots`, `routeCache`, `mediaBlobs`, `ocrCache` tables): dual-write to IndexedDB + `localStorage` (`jp_travel_pro_state_v1`), automatic hydration/migration via `hydrateAppStateFromIdb()`, `navigator.storage.persist()`, JSON backup/restore, and `vite-plugin-pwa` (Workbox, prompt update banner via `virtual:pwa-register`, replacing hand-written `public/sw.js`).
- **Default Currency & Languages**: Base currency `HKD`, default spending currency `JPY`; 5 languages `zh-HK`, `en`, `ja`, `zh-CN`, `ko`.
- **Desktop (`> 820px`)**: Left Planning Pane (`520px`, toggleable to expanded) + Right Persistent Leaflet Map.
- **Mobile (`<= 820px`)**: Single-hand thumb-zone 5-tab bottom navigation (`MobileBottomNav.jsx`), compact TopBar, horizontal KPI strip, slide-up bottom-sheet drawers (`max-height: 84dvh`).
- **Scroll & Modal Rules**:
  - Flex scroll containers inside split panes must set `min-height: 0` so inner lists scroll reliably.
  - Complex modals (e.g., Gourmet add/import modal, `PrivateSyncModal`, `ShareTripModal`, `#shared-trip-import-modal`, receipt preview lightbox) must render via `createPortal(..., document.body)` so TopBar (`z-index: 2200`) / BottomNav never clip them; `.modal-card > form` must remain a flex column with scrollable `.modal-body`; mobile inputs use `>= 16px` font-size to prevent iOS Safari auto-zoom.
- **Itinerary Reordering**: `@dnd-kit` drag-handle sorting & cross-day moves (`ItineraryPanel.jsx`) coexist with one-hand Up/Down buttons for quick mobile edits.
- **Zero-Server Collaboration**: L1 (`src/utils/shareLink.js` + `ShareTripModal.jsx`) compresses trips into `#share=` URL hashes with lazy `qrcode` SVG; L2 (`src/services/yjsSync.js`) runs bidirectional `yjs` CRDT merges against GitHub Contents API (`trips-crdt.yjs.json`) with HTTP 409 retry.
- **Safari Compatibility**: Never rely on `AbortSignal.timeout()` directly; use the shared `createTimeoutController` in `src/utils/http.js` (`AbortController` + `setTimeout`), used across `osmPoiApi.js`, `fxApi.js`, and `routingApi.js`.
- **Large Data Chunking**: Always place nationwide JSON datasets under `src/data/nationwide/` and load via lazy dynamic `import()` so Vite code-splits them into `./dist/assets/*.js` chunks (excluded from Workbox precache via `globIgnores` and cached runtime `CacheFirst`). Optional heavy libs (`@tmcw/togeojson`, `fflate`, `src/utils/icsExporter.js`, `supercluster`, `tesseract.js`, `exifreader`, `@react-pdf/renderer`, `yjs`, `qrcode`) must also remain strictly lazy-loaded via dynamic `import()`.

## 2. Leaflet Map Rules (Inspired by JP InfoMap Pro)
- **Z-ordered panes**: `nationwideRailPane` (412, Canvas renderer) -> `routePane` (430, also renders imported KML/KMZ/GPX tracks & cached OSRM real road routes) -> `poiToiletPane` (446) -> `poiCafePane` (448) -> `poiDrugstorePane` (450) -> `poiKonbiniPane` (452) -> `poiStationPane` (456) -> `gourmetPane` (465) -> `photoFootprintPane` (468, local EXIF camera pins) -> `railHighlightPane` (470) -> `railStationDotPane` (474) -> `railStationLabelPane` (476) -> `itineraryPane` (480) -> `measurePane` (495).
- **Per-Day Layers**: Each itinerary Day owns an independent `L.layerGroup()` toggled via `visibleDayIds` (auto-syncing when left Day tab changes, while allowing multi-day overlay comparison). Road-routable legs (`walk`/`drive`/`taxi`) can fetch real OSRM geometry via `src/services/routingApi.js` and cache results in Dexie `routeCache`.
- **5 Independent OSM Layers & Distinct Visuals**: `konbini`, `drugstore`, `cafe`, `station`, `toilet` each have their own `L.layerGroup()` and dedicated `AbortController` signal, rendered via `buildOsmPoiPinSpec` (including 7-Eleven/FamilyMart/Lawson brand coloring on `konbini`). All 5 layers are **local-first across Japan** via bundled Geofabrik/OSM PBF datasets (138,180 POIs + 9,248 stations = 147,428 real POIs) and fall back to Overpass API only outside Japan. Dense POIs support lazy-loaded `supercluster` clustering below `zoom < 15` (`#osm-cluster-toggle`). `DetailDrawer.jsx` uses `@turf/nearest-point` (`findNearestJapanFacilities`) for offline nearest station/konbini/toilet lookups.
- **Zoom Thresholds & Clean-Start Overlays**: Auxiliary overlays (`showGourmet`, nationwide rail layers, OSM POIs) start `false` by default. OSM POI layers activate at `zoom >= 12` (station `zoom >= 11`), with a one-click `#osm-zoom-in-btn` (`Z14`) helper, live green count pills, and retry button with failure tooltip.
- **SVG Pins Only**: Always build pins with `buildNumberedStopPinHtml`, `buildOsmPoiPinSpec`, or `buildVectorPinHtml` in `src/utils/mapPinIcons.js`. Never use traditional emoji map markers.
- **2-Stage Popup -> Detail Drawer**: Every map popup must render `.jp-popup-detail-footer` + `.jp-popup-detail-btn` and sanitize user strings via `escapeHtml()`. Clicking the detail button opens `DetailDrawer.jsx`.
- **ResizeObserver & Hidden-Container Safety**: Never call raw `map.fitBounds()` or `map.flyTo()` when `.map-pane` is hidden (`0x0` on mobile cold start, where subtracting padding causes `getBoundsZoom` to return `NaN` -> `Invalid LatLng object: (NaN, NaN)`). Always route through `safeFitBounds` / `safeFlyTo` with `pendingViewportRef`, and flush after `map.invalidateSize()` via `ResizeObserver` and visibility hooks.

## 3. Mandatory Pre-Commit & Deploy Checklist
1. `npm run lint` (`oxlint -A all -D no-undef src/`) -> must exit 0.
2. `npm run check:i18n` -> must pass all 5 locale key parity checks.
3. `npm run build` -> must build `./dist` cleanly.
4. **Mobile Cold-Start Browser Check**: Always test a fresh page load directly at `390x844` (not just resizing down from desktop) to ensure hidden `.map-pane` initialization never throws Leaflet `NaN` errors.
5. **Skill Audit**: Follow `release-changelog-manager` to audit all `.agents/skills/` before every release.
6. Deploy workflow: `.github/workflows/deploy.yml` builds and publishes `./dist` to GitHub Pages on push to `main`.
