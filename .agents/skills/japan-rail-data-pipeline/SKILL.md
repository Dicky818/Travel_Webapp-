---
name: japan-rail-data-pipeline
description: Guidelines for JP Travel Pro's Japan Rail Explorer, nationwide railway & station datasets (src/data/nationwide/jp-all-railways.json & jp-all-stations.json), real OSM track stitching for Express/Shinkansen trains, high-z station label rendering, and zero-fabrication timetable rules. Use whenever editing src/services/japanRailService.js, src/data/japanRailData.js, src/components/RailExplorerPanel.jsx, or rail layers in JapanMapCanvas.jsx.
---
# Japan Rail Explorer & Nationwide Rail Data Pipeline

## 1. Strict Real-Data-Only Policy
- **Never fabricate train timetables, departure times, or synthetic schedules.**
- Station popups and `DetailDrawer.jsx` may display real OSM station metadata (lines, operator, real OSM `railway=platform` / `public_transport=platform` fetched via `fetchStationPlatformsAndLines`) and provide direct deep links to live official timetables: **Yahoo! Transit**, **NAVITIME**, **Jorudan**, and **Google Maps** (`buildStationTimetableLinks`).

## 2. Nationwide Rail Datasets (`src/data/nationwide/`)
- `jp-all-railways.json` and `jp-all-stations.json` (9,248 real OSM Japan stations) are lazy-loaded via Vite dynamic `import()` in `src/services/japanRailService.js` (never served from `public/data/`).
- **Station tuple index contract**: verify field order carefully (`row[3]` = lines array, `row[4]` = operators array); `normalizeJpQuery` strips Romaji macrons for forgiving bilingual search.
- **Line categories**: Shinkansen, JR, Private Rail (私鐵), Subway/Metro (地鐵), all toggleable independently and defaulting to **OFF** on initial load (`nationwideRailPane`, z-index `412`, Canvas renderer).

## 3. Real Track Stitching for Express & Shinkansen Routes
- All curated Express & Shinkansen services in `src/data/japanRailData.js` must follow **real OSM railway tracks** — never straight point-to-point polylines.
- Use `realTrackLegs`, `resolveExpressRealSegments`, and `sliceLineBetween` in `src/services/japanRailService.js` to compose multi-line corridors cleanly.
- Shared Tokyo-origin corridors are auto-completed for **Hokuriku**, **Joetsu**, **Yamagata**, and **Akita Shinkansen** so routes run completely from Tokyo Station.
- Deduplicate overlapping station markers (e.g., `福井駅`) when merging segments.

## 4. Station Dot & Collision-Avoided Label Layering
- All station markers and station name labels must render **strictly above** every railway polyline so route lines never obscure station names:
  - `railHighlightPane`: z-index `470`
  - `railStationDotPane`: z-index `474`
  - `railStationLabelPane`: z-index `476`
- Apply screen-space collision avoidance for station name pills while keeping each station dot/label clickable to open real platform & timetable links.
- Note Node ESM test imports inside `src/data/japanRailData.js` require explicit `.js` extensions (e.g., `'../utils/geo.js'`).
