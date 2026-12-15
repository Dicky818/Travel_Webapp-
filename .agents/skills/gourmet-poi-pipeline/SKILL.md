---
name: gourmet-poi-pipeline
description: >-
  Guidelines and data schema for adding or updating Japan gourmet recommendations,
  Tabelog reference links, OSM Overpass POI layers, and Google Maps coordinate
  parsing in JP Travel Pro. Use whenever editing src/data/gourmetData.js or
  src/services/osmPoiApi.js.
---

# Japan Gourmet & POI Pipeline

## 1. Zero-Fee Compliant Architecture
- Do **not** scrape `tabelog.com` HTML or bypass rate/bot checks.
- Store curated structured restaurant metadata in `src/data/gourmetData.js` and generate external deep links dynamically via `buildGourmetLinks(item)` (Tabelog, Google Maps, OpenRice, Instagram).

## 2. Gourmet Entry Schema
Each curated or custom entry must provide:
- `id`: unique string (`gm_<city>_<n>` or `gm_custom_<ts>`)
- `city`: one of `tokyo`, `kyoto`, `osaka`, `sapporo`, `fukuoka`, `nagoya`, `okinawa`
- `cuisine`: one of `ramen`, `sushi`, `yakiniku`, `izakaya`, `kaisen`, `tonkatsu`, `cafe`, `regional`
- `jpName` & localized `name`: `{ 'zh-HK', en, ja, 'zh-CN', ko }`
- `lat`, `lng`: WGS84 decimal degrees verified within Japan bounds (`24°–46°N`, `122°–146°E`)
- `tabelogScore`: numeric reference score (e.g., `3.74`)
- `hyakumeiten`: boolean
- `priceJpy`: typical average per-person spend in JPY
- `mustOrder`: localized 5-language object

## 3. Coordinate Extraction & Nearby OSM POIs
- Custom restaurant forms use `parseGoogleMapsCoords(url)` from `src/utils/geo.js` (`@lat,lng`, `?q=lat,lng`, `!3dlat!4dlng`).
- Live OSM Overpass queries in `src/services/osmPoiApi.js` must stay viewport-bounded, capped at `75` nodes per category, and cached by rounded bbox keys.
