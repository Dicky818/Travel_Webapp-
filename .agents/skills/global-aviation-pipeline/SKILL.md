---
name: global-aviation-pipeline
description: Zero-API-Key global aviation data pipeline for Global Travel Pro — covering OurAirports/OpenFlights extraction (scripts/extract_global_airports.py), lazy-loaded 5,341-airport & airline/aircraft indexes, Open-Meteo airport weather risk heuristics, zero-fabrication delay/cancellation policy, IATA-to-ICAO callsign mapping, MapLibre global airports layer, and Phase 4 OpenSky/adsbdb CORS contracts. Use whenever editing AviationHubPanel.jsx, airportService.js, aviationApi.js, scripts/extract_global_airports.py, or src/data/global/global-airports.json & global-aircraft-airlines.json.
---
# Global Aviation & Airports Pipeline

## 1. Zero-API-Key & Zero-Fabrication Invariants
- **Pure Frontend / Zero Secrets**: All aviation lookups on GitHub Pages must work without commercial paid API keys or backend proxies.
- **Never Fabricate Live Delays or Cancellations**: Never invent simulated delay minutes, cancelled flight counts, or gate numbers. Always distinguish:
  1. **Offline Verified Reference Data**: OurAirports commercial airports (`IATA`, `ICAO`, coordinates, runways, elevation, official website/Wikipedia links) and OpenFlights airlines/aircraft specs.
  2. **Keyless Live Weather Indicators**: Open-Meteo real-time airport wind, gusts, visibility, and snowfall evaluated via `evaluateAviationWeatherRisk()` (`low` / `moderate` / `high`) with explicit source attribution and observation timestamp.
  3. **Authoritative Live Delay/Cancellation Deep Links**: Prefilled external links to Flightradar24 (`flightradar24.com/data/airports/{iata_lower}` & `/data/flights/{iata_flight}`), FlightAware (`flightaware.com/live/airport/{icao}` & `/live/flight/{icao_callsign}` & `/live/cancelled/`), Google Flight Status, official airline flight-status portals, and airport official websites (FIDS).
- **Safari-Safe Networking**: Always wrap external `fetch()` requests with `createTimeoutController` from `src/utils/http.js` (never call `AbortSignal.timeout()` directly).

## 2. Offline Dataset Extraction (`scripts/extract_global_airports.py`)
- **Sources**:
  - OurAirports (`airports.csv` + `runways.csv`, Public Domain / CC0)
  - OpenFlights (`airlines.dat` + `planes.dat`, ODbL) + curated multi-language hub aliases (~100 global hubs) + curated Top 50 airlines (`zh` name & verified `statusUrl`) + ICAO Doc 8643 commercial aircraft specifications.
- **Outputs** (strictly under `src/data/global/`, dynamically imported, excluded from Workbox precache via `**/global-*.js`):
  - `src/data/global/global-airports.json`: Compact tuple array sorted ascending by latitude (`[iata, icao, name, city, country, lat, lng, elevFt, size, rwyCount, maxRwyM, homeUrl, wikiUrl]`) for O(log N) viewport bbox queries (~5,341 commercial airports: `L` Large, `M` Medium, scheduled `S` Small).
  - `src/data/global/global-aircraft-airlines.json`: Active 2-letter IATA -> 3-letter ICAO airline map (~783 carriers) + commercial aircraft catalog (~232 ICAO types with wide/narrow/regional body, seats, range, cruise speed, and cabin layout).
- **Regeneration Assertions**: Script must assert key hubs (`HKG=VHHH`, `NRT=RJAA`, `HND=RJTT`, `LHR=EGLL`, `JFK=KJFK`, `SYD=YSSY`) with valid runways (`>= 2500m`), `>= 4,000` commercial airports, and core airline/aircraft mappings (`CX=CPA`, `NH=ANA`, `JL=JAL`, `BA=BAW`, `A359`, `B789`, `B77W`).

## 3. Spatial Query, MapLibre Layer & Callsign Rules (`src/services/airportService.js`)
- **Viewport Filtering (`queryAirportsInBounds`)**: Uses `lowerBoundLat` binary search + zoom-tiered filtering (`zoom < 6.5` -> `L` only; `6.5 <= zoom < 9.5` -> `L + M`; `zoom >= 9.5` -> `L + M + S`, capped at `90` pins) to guarantee 60fps MapLibre rendering.
- **SVG Pin & 2-Way Popup (`JapanMapCanvas.jsx`)**: Render airports exclusively with `buildAirportPinSpec()` in `src/utils/mapPinIcons.js` at `zIndex: 23` (above OSM POIs `10–18`, below itinerary stops `35`). Clicking `.jp-popup-detail-btn` emits `{ kind: 'airport', airport }` so `App.jsx` switches directly to `AviationHubPanel` pre-selected on that airport.
- **IATA -> ICAO Flight Callsign Mapping (`decodeFlightCode`)**: Automatically maps `CX504` -> `CPA504` and `NH860` -> `ANA860` so FlightAware links (and Phase 4 ADS-B/adsbdb lookups) match real ATC callsigns accurately.

## 4. Phase 4 (`v3.0.0`) CORS Live Radar Contract
- **Approved Keyless CORS Endpoints**:
  - `https://opensky-network.org/api/states/all` (live ADS-B aircraft positions; default layer OFF, bbox `<= 4°×4°`, 30s throttle + Dexie cache + graceful HTTP 429 cooldown).
  - `https://api.adsbdb.com/v0/aircraft/{icao24}` & `/v0/callsign/{callsign}` (exact aircraft model, registration, airline, origin/destination route; 24h Dexie cache).
  - `https://api.planespotters.net/pub/photos/reg/{reg}` (optional aircraft thumbnail with photographer credit).
- **Forbidden Browser-Direct Endpoint**: Do NOT call `api.adsb.lol` directly from browser JS (lacks CORS headers).
