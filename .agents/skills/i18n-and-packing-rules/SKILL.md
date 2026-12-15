---
name: i18n-and-packing-rules
description: >-
  Maintains strict 5-language parity (zh-HK, en, ja, zh-CN, ko) and PackPoint-style
  smart packing heuristics in JP Travel Pro. Use whenever adding UI strings,
  modifying src/locales/*, or tuning src/utils/packingEngine.js.
---

# 5-Language i18n & Smart Packing Rules

## 1. Strict 5-Locale Parity
- Supported codes: `zh-HK` (source of truth), `en`, `ja`, `zh-CN`, `ko`.
- Locale dictionaries live in `src/locales/{zhHK,en,ja,zhCN,ko}.js`.
- Whenever adding a UI key to `zhHK.js`, add corresponding translations to all 4 other locale files in the same edit.
- Always validate with:
  ```bash
  npm run check:i18n
  ```
- Dynamic data objects (gourmet dishes, packing items, phrases, changelog items) use `pickLocalized(obj, lang)` from `src/utils/i18n.js`.

## 2. Smart Packing Rule Engine (`src/utils/packingEngine.js`)
- Inputs: `days`, `weatherMode` (`auto`/`cool`/`hot`/`cold`), `minTempC`, `maxTempC`, `rainProbPct`, `activities`, `laundry`.
- `laundry: true` caps clothing quantities to `Math.min(days, Math.ceil(days / 2) + 1)`.
- Japan-specific essentials always preserved:
  - Visit Japan Web QR screenshot
  - Suica / ICOCA card & JPY Coin Pouch
  - Power bank tagged `carry_on` (aviation rule)
  - Foldable eco shopping bag when `shopping` activity is active (paid plastic bags in Japan)
  - Rain gear auto-included when `rainProbPct >= 35`.
