# JP Travel Pro — 日本全能旅遊規劃、互動地圖、美食與記賬平台

[![Deploy to GitHub Pages](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml/badge.svg)](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml)

**JP Travel Pro (`v1.4.0`)** 是一款專精日本旅遊（並支援輕量跨區旅程）、純前端 **Local-First** 的全能旅遊規劃 Web App，結合 Funliday、去趣 chicTrip、PackPoint、Splitwise、Japan Travel by NAVITIME 與 JP InfoMap Pro 的設計精華：

- **Live Demo (GitHub Pages)**: `https://dicky818.github.io/Travel_Webapp-/`

## 最新版本更新 (`v1.4.0` · 2026-12-18)

- **(`v1.4.0`) 特急・新幹線全面走真實 OSM 軌道 + 4 條共軌新幹線補全至東京站**：全 15 條精選特急與新幹線（HARUKA、N'EX、Skyliner、Rapi:t、北斗、富士回遊、雷鳥號、由布院之森、浪漫特快、火之鳥與 5 大新幹線）改依真實 OSM 鐵道幾何區間裁剪拼接行駛；並完整補齊 **北陸新幹線（東京↔敦賀 24 站完整全線）**、上越、山形、秋田新幹線至東京站起點。
- **(`v1.4.0`) 最上層防遮擋車站名圖層（自動避讓 + 縮放漸進展開）**：新增專屬 `railStationDotPane (474)` 與 `railStationLabelPane (476)` 永遠置於所有路線折線之上，無論點選單一路線（「特急・新幹線」或「全國分線查」）或開啟全國鐵道層，車站名皆清晰顯示且絕不被路線遮擋，支援螢幕空間智慧避讓防重疊與點擊直達真實月台及時刻表。
- **(`v1.3.1`) 修復手機版冷啟動 `Invalid LatLng object: (NaN, NaN)` 崩潰**：為 Leaflet 地圖新增 `safeFitBounds` / `safeFlyTo` 隱藏容器安全延遲對焦機制與手機鐵路「地圖顯示」自動切頁對焦。
- **(`v1.3.0`) 日本全國鐵路查詢中心（「日本鐵路」獨立分頁）**：提供 15 條精選新幹線與人氣特急、全國 667 條分線查詢、9,257 座真實車站搜尋、互動地圖全國 5 大鐵路分層 (Canvas)、鐵路周遊券適用篩選與點對點估算器。
- **(`v1.2.0`) 行程每日獨立 Day Layer・5 類專屬符號 OSM 周邊設施（含 7-11/FamilyMart/Lawson 品牌分色）・車站真實月台與即時班次入口**。
- **(`v1.1.1`) 行程列表捲動修復 & (`v1.1.0`) 私人倉庫同步 / 批次匯入 JSON / 航班住宿卡 / `Is_Settled` 結清標記 / 跨區當地幣別**。

## 核心功能模組

1. **時間軸行程規劃 & 口袋名單池**：支援拖拉及手機單手上下調整順序、跨日編輯、航班／住宿預訂速覽、自動計算點對點距離與交通預估時間（步行 / JR 地鐵 / 新幹線 / 巴士 / 的士 / 自駕）。
2. **純 Leaflet 互動地圖**：SVG 幾何編號標記（`D1·1`）、**每日獨立 Layer 疊加控制**、**日本全國 5 大分類鐵道路線圖層 (Canvas)**、2-Stage Popup → 側邊詳情抽屜、OpenStreetMap / 國土地理院 (GSI 淡色・標準) 底圖切換、測距尺、**5 類獨立專屬形狀配色 OSM 周邊設施**（含便利店 7-11/FamilyMart/Lawson 品牌分色、鐵道車站真實 OSM 月台清單與即時班次連結）。
3. **日本全國鐵路查詢中心**：精選新幹線與特急班次速覽、全國 JR / 私鐵 / 地鐵 / 新幹線分線查、9,257 座真實車站檢索、鐵路周遊券（JR Pass 等）相容篩選與點對點車資車程估算器。
4. **日本美食推介中心**：收錄 42+ 東京／京都／大阪／札幌／福岡／名古屋／沖繩人氣餐廳，附 Tabelog 參考評分、百名店標籤、必點菜式、一鍵直達 Tabelog / Google Maps / OpenRice / Instagram 及一鍵排入行程。
5. **HKD 基準多幣別記賬與分帳**：預設港幣 (`HKD`) 結算、消費幣別自動配合旅程國家（日本 `JPY`、中國大陸 `CNY` 等 8 種貨幣）、支援 `Is_Settled` 已結清標記、細分類標籤、Chart.js 消費分析圖表、CSV 匯出與 **最少轉帳次數分帳演算法**。
6. **智慧旅行打包清單 (PackPoint 邏輯)**：連動 Open-Meteo 7 日天氣預報、行程天數與活動情境（暴走、掃貨、溫泉、滑雪、登山、攝影、親子）自動計算件數與行李重量。
7. **即時匯率・10% 免稅試算・旅遊指指通大字卡**：多幣別同時換算、日本免稅門檻與優惠券實付計算、22 張放大顯示日文溝通卡。
8. **雙層版本歷程**：
   - **行程版本快照 (Snapshots)**：大改行程前儲存版本、比對景點與開銷 Diff，支援自動備份安全回溯。
   - **App 更新日誌 (Changelog)**：版本更新說明與快速上手指南。
9. **5 國語言即時切換**：繁體中文 (`zh-HK`)、English (`en`)、日本語 (`ja`)、简体中文 (`zh-CN`)、한국어 (`ko`)。
10. **旅程總覽、私密同步與匯出**：KPI 總表、列印 / 匯出 PDF 旅遊手冊、GitHub Private Repo 同步與 JSON 完整備份還原。

## 響應式介面設計

- **桌面端 (`> 820px`)**：高資訊密度專業儀表風，左側規劃面板＋右側持久化地圖左右分欄（支援展開全寬檢視）。
- **手機端 (`<= 820px`)**：單手操作優先，底部固定 5 大導覽分頁、水平滑動 KPI 指標列與上滑抽屜面板。

## 本地開發與驗證

```bash
npm install
npm run lint
npm run check:i18n
npm run build
npm run dev
```

## 專案專屬 Antigravity Skills

- `.agents/skills/travel-webapp-architecture/SKILL.md`
- `.agents/skills/gourmet-poi-pipeline/SKILL.md`
- `.agents/skills/i18n-and-packing-rules/SKILL.md`
- `.agents/skills/release-changelog-manager/SKILL.md`