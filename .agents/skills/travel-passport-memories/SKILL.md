---
name: travel-passport-memories
description: Architecture, local-first privacy invariants, customizable SVG Passport Stamp schema, Natural Earth 110m 181-country choropleth, MapLibre native 3D Globe projection, and roadmap contracts (smart EXIF photo clustering, travel calendar, boarding pass wallet, Canvas share cards, photo book PDF) for Global Travel Pro's Digital Travel Passport & Memories subsystem. Use whenever editing TravelPassportPanel.jsx, PassportStampSvg.jsx, passportEngine.js, scripts/build_world_countries_geojson.py, or src/data/global/global-world-countries.json.
---
# Digital Travel Passport & Memories Pipeline

## 1. Local-First Privacy & Zero-API-Key Invariants
- **100% Client-Side, Zero Sign-Up, Zero Cloud Photo Uploads**: Unlike subscription cloud trackers, all passport stamps, GPS check-in verifications, EXIF photo scans, and stamp thumbnails stay strictly in the user's browser (`localStorage` key `jp_travel_pro_state_v1` + Dexie IndexedDB `jp_travel_pro_db` `mediaBlobs` with `kind: 'passport_stamp'`). Never upload user photos, EXIF metadata, or GPS coordinates to any third-party server.
- **Zero Paid Reverse-Geocoding APIs**: Never introduce paid Google Places / Mapbox geocoding keys. Prioritize offline bundled datasets (`global-world-countries.json`, `global-airports.json`, `japanCities.js`, Japan offline OSM POIs) before optional keyless rate-limited public endpoints.
- **Full Stamp Customization**: Never lock users to auto-guessed icons or styles. Every stamp generated from itinerary stops, GPS check-ins, or future photo clustering must remain editable across all 4 frames (`circle` | `oval` | `rect` | `shield`), 6 ink colors (`STAMP_INK_PALETTE`), 32 icons (`STAMP_ICON_IDS`), tilt angle (`-12°..+12°`), title, city, country, date, note, and local photo attachments.

## 2. Backward-Compatible Schema (`storage.js`, `snapshots.js`, `passportEngine.js`)
- **`userProfile` extensions** (gracefully defaulted on legacy states):
  - `homeCountry`: ISO2 string (e.g. `'HK'`), optional.
  - `includeHomeInStats`: boolean (default `false`), controls whether `homeCountry` is included in visited country counts, world coverage `%` (`/ 195`), 3D Globe highlight, and future Travel Calendar / Share Cards.
  - `visitedCountriesManual`: deduplicated ISO2 array of past countries added manually.
- **`trip.stamps[]` item schema**:
  `{ id, title, country, city, date, lat, lng, shape, inkColor, iconId, tiltDeg, gpsVerified, note, photoMediaIds[], sourceStopId }`.
- **Snapshot Integrity**: `cloneTripPayload()` in `src/utils/snapshots.js` must always include `stamps` and `flights` so trip rollback preserves stamp history.
- **On-Site GPS Verification (`verifyGpsProximity`)**: Uses `haversineKm` with a `500m` default threshold; never fabricates `gpsVerified: true` without an actual geolocation reading.

## 3. World Countries Dataset & MapLibre Native 3D Globe (`v3.1.0`)
- **Dataset (`scripts/build_world_countries_geojson.py` -> `src/data/global/global-world-countries.json`)**:
  - Public Domain Natural Earth 110m Admin-0 Countries simplified to 2 decimal places (**181 countries**, ~45 KB gzip), fixing Natural Earth `-99` ISO2 bugs (`FR`, `NO`, `XK`, `TW`, `CY`) and adding compact polygons for key city-states/SARs (`HK`, `MO`, `SG`, `MV`, `MT`, `BH`, `MC`).
  - Named `global-world-countries.json` under `src/data/global/` so Vite code-splits it into a lazy chunk automatically excluded from Workbox precache (`**/global-*.js`) and runtime-cached `CacheFirst` (`global-travel-data-v1`).
- **MapLibre GL JS Native Globe (`JapanMapCanvas.jsx`)**:
  - Uses native `map.setProjection({ type: globeMode ? 'globe' : 'mercator' })` (available in installed `maplibre-gl` v6.x) and re-applies projection inside `map.on('style.load')`.
  - GPU vector source `jp-visited-countries` (`jp-visited-countries-fill` + `jp-visited-countries-line`) renders **FIRST** (below rail lines, `jp-flight-arcs`, itinerary routes, and markers), highlighting visited countries in emerald (`#0d9468`) and planned future trip countries in amber (`#d97706`).
- **Modal & Navigation Invariants**:
  - `StampEditorModal` must render via `createPortal(..., document.body)` with `.modal-card > form` flex column and scrollable `.modal-body`.
  - `passport` tab sits first inside Desktop TopBar Toolbox (`工具箱 ▾`) and Mobile More Drawer (`更多工具`) plus a 1-tap shortcut in `SummaryPanel` so the 5 primary desktop tabs never crowd at `1280px`.

## 4. Phased Roadmap Contracts
- **Phase 1 (`v3.1.0`, implemented)**: Digital Travel Passport, 32-icon customizable SVG stamps, 500m GPS verification, 1-tap itinerary stop check-in & import, 181-country Natural Earth overlay, native MapLibre 3D Globe.
- **Phase 2 (`v3.2.0`, planned)**: `photoFootprints.js` smart multi-trip EXIF clustering (`48h` / `300km` split, `350m` spot merge) + missing-GPS 4-hour temporal interpolation (`inferredLocation: true`), cross-year `TravelCalendarView`, and local IndexedDB Boarding Pass Wallet.
- **Phase 3 (`v3.3.0`, planned)**: Pure Canvas 2D `9:16` / `1:1` Shareable Travel Pass PNGs (`Web Share API`), MapLibre Camera Fly-Through Trip Replay (`.webm` optional via `MediaRecorder`), `pdfExporter.jsx` Photo Book mode, and `fflate` `.gtp-memories.zip` buddy exchange.
