---
name: travel-webapp-architecture
description: >-
  Core architecture, Local-First state schema, Leaflet map pane & SVG pin rules,
  Desktop Split vs Mobile-First layout invariants, and pre-deploy verification checklist
  for JP Travel Pro (Dicky818/Travel_Webapp-). Use whenever modifying core panels,
  map overlays, CSS layout breakpoints, or deploying updates.
---

# JP Travel Pro Architecture & Verification

## 1. Core Stack & Layout Invariants
- **Stack**: React 19 + Vite (`base: './'`) + pure Leaflet 1.9.4 + Chart.js + Lucide Icons + Vanilla CSS (`src/styles/index.css`). Never introduce TailwindCSS unless requested.
- **Persistence**: Local-First in `localStorage` (`jp_travel_pro_state_v1`) managed by `src/utils/storage.js`, with JSON backup/restore and PWA service worker (`public/sw.js`).
- **Default Currency & Languages**: Base currency `HKD`, default spending currency `JPY`; 5 languages `zh-HK`, `en`, `ja`, `zh-CN`, `ko`.
- **Desktop (`> 820px`)**: Left Planning Pane (`520px`, toggleable to expanded) + Right Persistent Leaflet Map.
- **Mobile (`<= 820px`)**: Single-hand thumb-zone 5-tab bottom navigation (`MobileBottomNav.jsx`), compact TopBar, horizontal KPI strip, slide-up bottom-sheet drawers (`max-height: 84dvh`).

## 2. Leaflet Map Rules (Inspired by JP InfoMap Pro)
- **Z-ordered panes**: `nationwideRailPane` (412, Canvas renderer) -> `routePane` (430) -> `poiToiletPane` (446) -> `poiCafePane` (448) -> `poiDrugstorePane` (450) -> `poiKonbiniPane` (452) -> `poiStationPane` (456) -> `gourmetPane` (465) -> `railHighlightPane` (470) -> `railStationDotPane` (474) -> `railStationLabelPane` (476) -> `itineraryPane` (480) -> `measurePane` (495).
- **Nationwide Japan Rail Layers & High-Z Station Labels**: Lazy-loaded via Vite dynamic chunks from `src/data/nationwide/jp-all-railways.json` and `src/data/nationwide/jp-all-stations.json` in `src/services/japanRailService.js`. Shared Tokyo-origin corridors are auto-completed for Hokuriku, Joetsu, Yamagata, and Akita Shinkansen, and all 15 curated Express/Shinkansen trains compose real sliced OSM track segments (`resolveExpressRealSegments`). Station dots (`474`) and collision-avoided clickable station name pills (`476`) ALWAYS render strictly above all route polylines.
- **Per-Day Layers**: Each itinerary Day owns an independent `L.layerGroup()` toggled via `visibleDayIds` (auto-syncing when left Day tab changes, while allowing multi-day overlay comparison).
- **5 Independent OSM Layers & Distinct Visuals**: `konbini`, `drugstore`, `cafe`, `station`, `toilet` each have their own `L.layerGroup()` and dedicated `AbortController` signal, rendered via `buildOsmPoiPinSpec` (including 7-Eleven/FamilyMart/Lawson brand coloring on `konbini`).
- **Real Station Data Only**: Station popups & `DetailDrawer` fetch real OSM platforms (`railway=platform`) & passing routes via Overpass (`fetchStationPlatformsAndLines`) and link to live Yahoo! Transit / NAVITIME / Jorudan / Google Maps timetables (never fabricate synthetic schedules).
- **SVG Pins Only**: Always build pins with `buildNumberedStopPinHtml`, `buildOsmPoiPinSpec`, or `buildVectorPinHtml` in `src/utils/mapPinIcons.js`. Never use traditional emoji map markers.
- **2-Stage Popup -> Detail Drawer**: Every map popup must render `.jp-popup-detail-footer` + `.jp-popup-detail-btn` and sanitize user strings via `escapeHtml()`. Clicking the detail button opens `DetailDrawer.jsx`.
- **Clean-Start Overlays**: Auxiliary overlays (`showGourmet`, nationwide rail layers, OSM POIs) start `false` by default; OSM Overpass queries require `zoom >= 13`.
- **ResizeObserver & Hidden-Container Safety**: Never call raw `map.fitBounds()` or `map.flyTo()` when `.map-pane` is hidden (`0x0` on mobile cold start, where subtracting padding causes `getBoundsZoom` to return `NaN` -> `Invalid LatLng object: (NaN, NaN)`). Always route through `safeFitBounds` / `safeFlyTo` with `pendingViewportRef`, and flush after `map.invalidateSize()` via `ResizeObserver` and visibility hooks.

## 3. Mandatory Pre-Commit & Deploy Checklist
1. `npm run lint` (`oxlint -A all -D no-undef src/`) -> must exit 0.
2. `npm run check:i18n` -> must pass all 5 locale key parity checks.
3. `npm run build` -> must build `./dist` cleanly.
4. **Mobile Cold-Start Browser Check**: Always test a fresh page load directly at `390x844` (not just resizing down from desktop) to ensure hidden `.map-pane` initialization never throws Leaflet `NaN` errors.
5. Deploy workflow: `.github/workflows/deploy.yml` builds and publishes `./dist` to GitHub Pages on push to `main`.
