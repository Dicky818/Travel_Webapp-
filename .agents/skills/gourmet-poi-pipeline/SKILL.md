---
name: gourmet-poi-pipeline
description: Guidelines and data schema for Japan gourmet recommendations, JSON single/batch import, Tabelog reference links, all-Japan local OSM PBF POI datasets, and Overpass fallback in JP Travel Pro. Use whenever editing src/data/gourmetData.js, src/components/GourmetPanel.jsx, src/services/osmPoiApi.js, or scripts/extract_japan_pois.py.
---
# Japan Gourmet & OSM POI Pipeline

## 1. Zero-Fee Compliant Gourmet Architecture
- Do **not** scrape `tabelog.com` HTML or bypass rate/bot checks.
- Store curated structured restaurant metadata in `src/data/gourmetData.js` and generate external deep links dynamically via `buildGourmetLinks(item)` (Tabelog, Google Maps, OpenRice, Instagram).

## 2. Gourmet Entry Schema & JSON Import
Each curated or custom entry must provide:
- `id`: unique string (`gm_<city>_<n>` or `gm_custom_<ts>[_<idx>]`)
- `city`: one of `tokyo`, `kyoto`, `osaka`, `sapporo`, `fukuoka`, `nagoya`, `okinawa`
- `cuisine`: one of `ramen`, `sushi`, `yakiniku`, `izakaya`, `kaisen`, `tonkatsu`, `cafe`, `regional`
- `jpName` & localized `name`: `{ 'zh-HK', en, ja, 'zh-CN', ko }`
- `lat`, `lng`: WGS84 decimal degrees verified within Japan bounds (`24°–46°N`, `122°–146°E`)
- `tabelogScore`: numeric reference score (e.g., `3.74`)
- `hyakumeiten`: boolean
- `priceJpy`: typical average per-person spend in JPY
- `mustOrder`: localized 5-language object
- **User-Only Gourmet List (`v2.1.0`)**:
  - Built-in `CURATED_GOURMET` is no longer displayed in the UI; `App.jsx` renders **only** `appState.customGourmet` (user-added or JSON-imported restaurants), and `buildDefaultState()` initializes `savedGourmetIds: []` / `visitedGourmetIds: []`.
  - Legacy curated IDs in `savedGourmetIds`/`visitedGourmetIds` are filtered via `validGourmetIdSet` before passing counts to KPIs, panels, and drawers.
- **Custom Input, Edit/Delete, Export & JSON Batch Import (`GourmetPanel.jsx`)**:
  - Modal renders via `createPortal(..., document.body)` with two tabs: **Form Input** (`#gourmet-mode-form-btn`) and **JSON Import** (`#gourmet-mode-json-btn`).
  - JSON import (`parseGourmetJsonInput`) accepts a single object `{...}`, an array `[{...}, {...}]`, or wrapped `{ items: [...] }` / `{ customGourmet: [...] }` exports; preserves valid `row.id`; provides a `.json` file picker (`#gourmet-json-pick-file-btn`), **Load Sample** (`GOURMET_JSON_SAMPLE`), & **Copy Sample**; supports plain string or localized object for `name`/`mustOrder`; and auto-extracts coords from `gmapsUrl`.
  - Each restaurant card supports **Edit** (populates form mode) and **Delete** (confirmation dialog). Header provides **Export JSON** (`#gourmet-export-json-btn`).
  - Deduplication on merge uses `mergeGourmetLists()` in `src/utils/storage.js` (by `id` and `jpName|lat|lng` fingerprint).
  - Private GitHub Repo sync (`githubSyncApi.js` & `yjsSync.js`) reads and writes a dedicated `gourmet.json` alongside `trips-data.json` / `trips-crdt.yjs.json`.
  - Saving resets active filters (`city`, `cuisine`, `minScore`, `onlyVisited`, `query`) so newly added restaurants are immediately visible.

## 3. All-Japan Local OSM PBF POI Datasets & Overpass Fallback (12 Facility Layers)
- **Bundled Local-First Japan OSM Tag Contract** (do not add extra unapproved tags to the bundled 4 PBF JSONs):
  - `konbini`: `shop=convenience` (7-Eleven / FamilyMart / Lawson / Seicomart auto-colored in `mapPinIcons.js`)
  - `drugstore`: `shop=chemist` + `amenity=pharmacy` (no `shop=medical_supply`)
  - `cafe`: `amenity=cafe`
  - `toilet`: `amenity=toilets` (plural)
  - `station`: bundled 9,248 real OSM Japan stations from `src/data/nationwide/jp-all-stations.json`
- **7 Additional Overpass-Backed Facility Layers (`v2.1.0`, SVG pins only)**:
  - `mall`: `shop=mall` + `shop=department_store`
  - `attraction`: `tourism~"^(attraction|viewpoint|museum|theme_park)$"`
  - `shrine`: `amenity=place_of_worship` + `historic=castle`
  - `supermarket`: `shop=supermarket`
  - `parking`: `amenity=parking`
  - `restaurant`: `amenity~"^(restaurant|fast_food)$"`
  - `locker`: `amenity~"^(luggage_locker|locker|left_luggage)$"` + `vending=luggage_locker`
  - All 7 are also registered in `scripts/extract_japan_pois.py` for future PBF extractions.
- **Local-First Nationwide Datasets (`src/data/nationwide/jp-poi-*.json`)**:
  - Extracted via `python3 scripts/extract_japan_pois.py` (uses `osmium-tool`; supports `--region japan` via fast `openstreetmap.fr` mirror, `--region japan-geofabrik`, `--region hokkaido`, or `--pbf <path>`). Never commit raw `.osm.pbf` files to Git.
  - Compact tuple format `[lat, lng, name, brand, hours, wheelchair]` (trailing empty strings stripped, 5-decimal coords, sorted by `lat` ascending).
  - Loaded lazily per category via Vite dynamic `import()` in `src/services/osmPoiApi.js` and queried in `O(log N)` via `lowerBoundLat`, returning up to `85` nearest POIs within the viewport.
- **Outside Japan & Extra-Category Overpass Fallback**:
  - `isWithinJapanBounds(south, west, north, east)` checks `20°–46.5°N, 122°–154.5°E`.
  - Inside Japan, the 4 PBF categories + `station` always serve instantaneously from local datasets (0ms, zero Overpass rate limits).
  - Outside Japan (and for the 7 extra Overpass-backed categories), queries live Overpass API using simple CORS POST requests (`Content-Type: application/x-www-form-urlencoded`, no custom `Accept` header to avoid Safari/Firefox preflight issues), 6-mirror two-pass retry with pacing, and `getLastOverpassError()` surfaced in the retry tooltip.
- **Place Search Autocomplete (`searchJapanPlace` in `src/services/osmPoiApi.js`)**:
  - Uses Komoot Photon (`photon.komoot.io`) as primary with coordinate bias, `lang` restricted to `'en' | 'default'` (Photon rejects `ja`/`zh-HK`), in-memory cache, and 300ms debounced `AbortController` cancellation in `StopEditorModal.jsx` and `GourmetPanel.jsx`. Automatically falls back to Nominatim on failure or empty results.
