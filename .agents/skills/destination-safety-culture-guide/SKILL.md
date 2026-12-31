---
name: destination-safety-culture-guide
description: Safety invariants, 203-country verified emergency datasets, multi-nationality consular matching, 28-country Tier-1 offline culture & Web Speech TTS phrasebooks, and Tier-2 online fallback rules for Global Travel Pro. Use whenever editing DestinationGuidePanel.tsx, destinationGuideService.ts, scripts/build_global_emergency_data.py, or src/data/global/culture-*.json and emergency/embassy datasets.
---
# Destination Safety, Embassies & Culture Guide

## 1. P0 Life-Safety & Zero-Fabrication Invariants
- **Never Default Unknown Countries to `911`**: `getEmergencyInfoForCountry(code, dataset)` in `src/services/destinationGuideService.ts` must return `{ found: false, police: [], fire: [], ambulance: [], dispatch: [] }` when a territory is missing from `src/data/global/global-emergency-numbers.json`. The UI displays an explicit unverified warning and GSM `112` guidance—never a guessed `911`.
- **Mandatory Attribution & Verification Date**: Every emergency record carries `source` (official government portal or upstream open dataset) and `verifiedAt` (`YYYY-MM-DD`). Always render both in the Emergency card footer.
- **Never Fabricate Embassy Phone Numbers**: `src/data/global/global-embassies.json` only stores numbers verified from official government portals (`.gov`, `.gov.cn`, `.gov.uk`, `.gov.au`, `.gov.sg`, `.gov.tw`, `.go.jp`, `.go.kr`). For destination × passport combinations without a pre-bundled local mission, render the verified 24/7 home-country hotline + Official Embassy Directory URL + Google Maps nearby search link instead of guessing local numbers.
- **Dual-Nationality Support**: `appState.userProfile.homePassports` supports multi-select across 10 core passports (`HK, TW, CN, GB, US, CA, AU, SG, JP, KR`). Each passport defines `consularOwner` (e.g., `HK` maps local overseas embassies to `CN` missions while prioritizing HK ImmD `+852 1868` as its primary 24/7 hotline).
- **Local-First Private Insurance Card**: `appState.userProfile.insurance` (`provider`, `hotline`, `policyNo`, `medicalNote`) is normalized in `src/utils/storage.ts` and persisted strictly locally (IndexedDB + `localStorage`) for instant offline SOS access.

## 2. Dataset Build & Maintenance (`scripts/build_global_emergency_data.py`)
- Sources merged into `src/data/global/global-emergency-numbers.json` (**203 countries**):
  1. `openpol-world/openpol` (`CC-BY-SA-4.0`, official-source police/fire/ambulance/dispatch records).
  2. `EmergencyNumbersAPI/data` (`ODbL-1.0`, broad baseline coverage).
  3. Audited overrides for top travel destinations (`JP, KR, TW, HK, MO, CN, TH, SG, MY, VN, ID, PH, GB, FR, IT, CH, DE, ES, NL, GR, IS, AT, US, CA, AU, NZ, AE, TR`) fixing known upstream bugs (e.g., `AU=000`, `NZ=111`, `VN=113/114/115`, `PH=911`, `TH` ambulance `1669`) and adding tourist multilingual hotlines (`JP` JNTO `+81-50-3816-2787` & `#9110`, `KR` `1330`, `TH` `1155`, `TW` `1990`).
- **Sanity Assertions**: Reject any empty/`"0"` emergency strings and assert `AU === '000'` and `NZ === '111'` whenever regenerating datasets.

## 3. Tier-1 Regional Culture Packs & Tier-2 Online Fallback
- **Lazy Chunk Split**: All datasets under `src/data/global/` (`global-emergency-numbers.json`, `global-embassies.json`, and the 4 regional packs `culture-east-asia.json`, `culture-se-asia.json`, `culture-europe.json`, `culture-americas-oceania-mea.json`) must be imported exclusively via dynamic `import()` in `src/services/destinationGuideService.ts` so Vite splits them out of the main bundle and Workbox `globIgnores` (`**/global-*.js`, `**/culture-*.js`) keeps PWA install precache small while caching them `CacheFirst` on demand.
- **Tier-1 Schema (28 major destinations)**: Each country entry must provide `flag`, 5-language `names`, BCP-47 `speechLang`, `langLabel`, `quickFacts` (`plug`, `tipping`, `water`, `payment`, `taxFree`), `>= 3` `attractions` with valid numeric `lat`/`lng`, `>= 3` `foods`, `>= 2` `souvenirs`, `etiquette` (`dos`/`donts`), and `>= 3` `phrases`. Never leave raw markdown (`**`) in JSON text fields.
- **Japan Phrasebook Parity**: `mergeCountryPhrases('JP', ...)` automatically merges all 22 cards from `src/data/phrasebookData.ts` with `culture-east-asia.json` so existing Japanese dining/allergy/shopping/transit/emergency cards remain intact.
- **Tier-2 Fallback (remaining ~175 countries)**: `fetchOnlineCountryGuide()` queries keyless CORS-open REST Countries (`restcountries.com/v3.1/alpha/{code}`) + Wikipedia REST summary using Safari-safe `createTimeoutController` (`src/utils/http.ts`) with a 7-day `localStorage` cache (`gtp_online_guide_v1_*`), degrading cleanly when offline.

## 4. Web Speech TTS & Modal Rules
- Guard pronunciation behind `isSpeechSynthesisSupported()` and `speakLocalPhrase(text, speechLang)` in `src/services/destinationGuideService.ts`; hide speaker buttons if unsupported so zero runtime errors occur on restricted browsers.
- Render both the Full-Screen Point-and-Speak Phrase Modal (`#guide-phrase-modal`) and Full-Screen Emergency SOS Card Modal (`#guide-sos-modal`) via `createPortal(..., document.body)` so TopBar (`z-index: 2200`) and MobileBottomNav never clip them.
- Sanitize `tel:` links with `sanitizeTelHref()` preserving `+`, digits, `#`, and `*` (required for short codes like Japan `#9110`).
