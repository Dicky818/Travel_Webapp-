---
name: travel-passport-memories
description: Architecture, local-first privacy invariants, customizable SVG Passport Stamp schema, Natural Earth 110m 181-country choropleth, MapLibre native 3D Globe projection, and roadmap contracts (smart EXIF photo clustering, travel calendar, boarding pass wallet, Canvas share cards, photo book PDF) for Global Travel Pro's Digital Travel Passport & Memories subsystem. Use whenever editing TravelPassportPanel.tsx, PassportStampSvg.tsx, passportEngine.ts, scripts/build_world_countries_geojson.py, or src/data/global/global-world-countries.json.
---
# Digital Travel Passport & Memories Pipeline

## 1. Local-First Privacy & Zero-API-Key Invariants
- **100% Client-Side, Zero Sign-Up, Zero Cloud Photo Uploads**: Unlike subscription cloud trackers, all passport stamps, GPS check-in verifications, EXIF photo scans, boarding pass QR screenshots, and stamp thumbnails stay strictly in the user's browser (`localStorage` key `jp_travel_pro_state_v1` + Dexie IndexedDB `jp_travel_pro_db` `mediaBlobs` with cap `MAX_MEDIA_BLOBS = 600` across kinds `'passport_stamp'`, `'photo_footprint'`, `'boarding_pass'`, `'receipt'`). Never upload user photos, EXIF metadata, or GPS coordinates to any third-party server.
- **Zero Paid Reverse-Geocoding APIs**: Never introduce paid Google Places / Mapbox geocoding keys. Prioritize offline bundled datasets (`global-world-countries.json`, `global-airports.json`, `japanCities.ts`, `POPULAR_JAPAN_PRESETS`) for 0ms offline place naming before optional explicit user-clicked rate-limited Photon reverse-geocoding (`<= 1 req/s`, using `createTimeoutController`).
- **Full Stamp Customization**: Never lock users to auto-guessed icons or styles. Every stamp generated from itinerary stops, GPS check-ins, or EXIF photo clustering must remain editable across all 4 frames (`circle` | `oval` | `rect` | `shield`), 6 ink colors (`STAMP_INK_PALETTE`), 32 icons (`STAMP_ICON_IDS`), tilt angle (`-12°..+12°`), title, city, country, date, note, and local photo attachments.

## 2. Backward-Compatible Schema (`storage.ts`, `snapshots.ts`, `passportEngine.ts`, `photoFootprints.ts`)
- **`userProfile` extensions** (gracefully defaulted on legacy states):
  - `homeCountry`: ISO2 string (e.g. `'HK'`), optional.
  - `includeHomeInStats`: boolean (default `false`), controls whether `homeCountry` is included in visited country counts, world coverage `%` (`/ 195`), 3D Globe highlight, Travel Calendar, and future Share Cards.
  - `visitedCountriesManual`: deduplicated ISO2 array of past countries added manually.
- **`trip.stamps[]` item schema**:
  `{ id, title, country, city, date, lat, lng, shape, inkColor, iconId, tiltDeg, gpsVerified, note, photoMediaIds[], sourceStopId }`.
- **`trip.flights[]` boarding pass extensions (`v3.2.0`)**:
  Optional `boardingPassMediaId` (Dexie `kind: 'boarding_pass'`, 1400px JPEG for crisp airport QR/barcode scanning) and `boardingPassNote` (Seat / Boarding Group). Deleting a flight must also call `deleteMediaBlob(flight.boardingPassMediaId)`.
- **Snapshot Integrity**: `cloneTripPayload()` in `src/utils/snapshots.ts` must always include `stamps` and `flights` so trip rollback preserves stamp & flight history.
- **On-Site GPS Verification (`verifyGpsProximity`)**: Uses `haversineKm` with a `500m` default threshold; never fabricates `gpsVerified: true` without an actual geolocation reading.
- **EXIF Clustering & Missing-GPS Temporal Interpolation (`photoFootprints.ts`, `v3.2.0`)**:
  - `interpolateMissingPhotoCoords(photos, maxGapHours = 4)`: interpolates GPS-less photos (e.g. WhatsApp/LINE) linearly between surrounding GPS anchors when within 4h & `<= 120 km` apart, or snaps to the single nearest anchor within 4h (`inferredLocation: true`). Never fabricates coordinates beyond `maxGapHours`.
  - `clusterPhotosIntoTrips(photos, { gapHours: 48, jumpKm: 300, spotRadiusM: 350 })`: splits candidate trips on >48h or >300 km jumps, merges same-day photos within 350m into stamp drafts, and resolves offline country/city/landmark names via `resolveOfflinePlaceForCoords`.

## 3. World Countries Dataset & MapLibre Native 3D Globe (`v3.1.0`)
- **Dataset (`scripts/build_world_countries_geojson.py` -> `src/data/global/global-world-countries.json`)**:
  - Public Domain Natural Earth 110m Admin-0 Countries simplified to 2 decimal places (**181 countries**, ~54 KB gzip), fixing Natural Earth `-99` ISO2 bugs (`FR`, `NO`, `XK`, `TW`, `CY`) and adding compact polygons for key city-states/SARs (`HK`, `MO`, `SG`, `MV`, `MT`, `BH`, `MC`).
  - Named `global-world-countries.json` under `src/data/global/` so Vite code-splits it into a lazy chunk automatically excluded from Workbox precache (`**/global-*.js`) and runtime-cached `CacheFirst` (`global-travel-data-v1`).
- **MapLibre GL JS Native Globe (`JapanMapCanvas.tsx`)**:
  - Uses native `map.setProjection({ type: globeMode ? 'globe' : 'mercator' })` (available in installed `maplibre-gl` v6.x) and re-applies projection inside `map.on('style.load')`, with responsive globe zoom (`1.15` on `<520px` mobile, `2.1` on desktop) and pending-viewport guards so hidden mobile `fitBounds` never override the globe view.
  - GPU vector source `jp-visited-countries` (`jp-visited-countries-fill` + `jp-visited-countries-line`) renders **FIRST** (below rail lines, `jp-flight-arcs`, itinerary routes, and markers), highlighting visited countries in emerald (`#0d9468`) and planned future trip countries in amber (`#d97706`).
- **Modal & Navigation Invariants**:
  - `StampEditorModal`, `PhotoTripDiscoveryModal`, `BoardingPassModal`, and `PassportShareModal` must render via `createPortal(..., document.body)` with `.modal-card` flex column and scrollable `.modal-body`.
  - `passport` tab sits first inside Desktop TopBar Toolbox (`工具箱 ▾`) and Mobile More Drawer (`更多工具`) plus a 1-tap shortcut in `SummaryPanel` so the 5 primary desktop tabs never crowd at `1280px`.

## 4. Implemented Modules (`v3.1.0` – `v3.3.0`)
- **Phase 1 (`v3.1.0`, implemented)**: Digital Travel Passport, 32-icon customizable SVG stamps (curved circular `<textPath>`), 500m GPS verification, 1-tap itinerary stop check-in & import, 181-country Natural Earth overlay, native MapLibre 3D Globe.
- **Phase 2 (`v3.2.0`, implemented)**: `photoFootprints.ts` smart multi-trip EXIF clustering (`48h` / `300km` split, `350m` + same-day landmark merge) + missing-GPS 4-hour temporal interpolation (`inferredLocation: true`) + `PhotoTripDiscoveryModal`, cross-year `TravelCalendarView` (`buildTravelCalendarModel`), offline high-contrast `BoardingPassModal` wallet, and `MAX_MEDIA_BLOBS = 600` + `pruneOrphanMediaBlobs`.
- **Phase 3 (`v3.3.0`, implemented)**:
  - **Canvas 2D Shareable Travel Pass (`shareCardGenerator.ts` + `PassportShareModal.tsx`)**: Pure client-side `1080×1920` (9:16) & `1080×1080` (1:1) PNGs across `navy` & `cream` themes (`passport` mode draws offline 181-country world map + flags + stamps; `trip` mode draws local photo collage + hides expenses by default unless toggled), with PNG download & `Web Share API`.
  - **MapLibre Trip Replay (`TripReplayOverlay.tsx` + `buildTripReplayWaypoints`)**: Smooth camera fly-through across itinerary stops (`1x`/`2x` speed, play/pause, prev/next, synced vintage stamp card) with optional native `MediaRecorder` `.webm` export and graceful Safari fallback.
  - **Memories Photo Book PDF (`exportTripPhotoBookPdf` in `pdfExporter.tsx`)**: Lazy `@react-pdf/renderer` A4 printable photo book embedding Dexie IndexedDB local photos with vintage stamp badges and notes.
  - **Buddy Memories Archive (`memoriesArchive.ts`)**: Lazy `fflate` `.gtp-memories.zip` (`format: 'gtp-memories-v1'`, `manifest.json` + `media/<id>.jpg`) with deduplicated merge (`mergeMemoriesPayload`) and IndexedDB restoration. **Strict Vault Isolation (`v4.2.0`)**: `.gtp-memories.zip` and regular JSON backups MUST strictly exclude sensitive documents stored in Dexie `version(2)` `vaultDocs` (which have their own passphrase-encrypted `.gtp-vault` transfer format via `VaultModal.tsx`).
