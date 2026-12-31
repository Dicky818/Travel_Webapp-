---
name: i18n-and-packing-rules
description: >-
  Maintains strict 5-language parity (zh-HK, en, ja, zh-CN, ko) and PackPoint-style
  country-aware smart packing heuristics in Global Travel Pro. Use whenever adding UI strings,
  modifying src/locales/*, or tuning src/utils/packingEngine.ts.
---

# 5-Language i18n & Smart Packing Rules

## 1. Strict 5-Locale Parity
- Supported codes: `zh-HK` (source of truth), `en`, `ja`, `zh-CN`, `ko`.
- Locale dictionaries live in `src/locales/{zhHK,en,ja,zhCN,ko}.ts`. Only `zhHK` is bundled synchronously; `en/ja/zhCN/ko` are lazy chunks loaded via `ensureLocaleLoaded(lang)` (`src/utils/i18n.ts`, UI gated by `useLocaleReady`), and CJK/Latin web fonts are injected per language by `src/utils/fontLoader.ts` (no eager Google Fonts `<link>` in `index.html`).
- Whenever adding a UI key to `zhHK.ts`, add corresponding translations to all 4 other locale files in the same edit.
- Always validate with:
  ```bash
  npm run check:i18n
  ```
- Dynamic data objects (gourmet dishes, packing items, phrases, destination guides, changelog items) use `pickLocalized(obj, lang)` from `src/utils/i18n.ts` with safe `zh-HK` / `en` fallback.

## 2. Country-Aware Smart Packing Rule Engine (`src/utils/packingEngine.ts`)
- Inputs: `days`, `country` (ISO2, defaults to `'JP'`), `weatherMode` (`auto`/`cool`/`hot`/`cold`), `minTempC`, `maxTempC`, `rainProbPct`, `activities`, `laundry`.
- `laundry: true` caps clothing quantities to `Math.min(days, Math.ceil(days / 2) + 1)`.
- **Japan (`country === 'JP'`) essentials always preserved**:
  - Visit Japan Web QR screenshot
  - Suica / ICOCA card & JPY Coin Pouch
  - Japan 2-pin GaN charger & Japan eSIM / Pocket Wi-Fi
  - Foldable eco shopping bag noting paid plastic bags in Japan when `shopping` activity is active
- **Global (`country !== 'JP'`) essentials automatically substituted**:
  - Visa / ETA / Digital Arrival Card check (`pk_visa`)
  - Travel Insurance Policy & 24/7 Emergency Hotline (`pk_insurance`)
  - Local Transit / Contactless Bank Card (`pk_transit_card`) & Local Cash + No-FX Card (`pk_cash_global`)
  - Travel eSIM / Roaming (`pk_esim_global`) & Universal Travel Power Adapter (`pk_adapter`)
- **Universal safety & weather rules**:
  - Power bank always tagged `carry_on` (aviation rule)
  - Rain gear auto-included when `rainProbPct >= 35`.
