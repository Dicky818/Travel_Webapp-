# JP Travel Pro — 日本全能旅遊規劃、互動地圖、美食與記賬平台

[![Deploy to GitHub Pages](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml/badge.svg)](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml)

**JP Travel Pro (`v1.1.1`)** 是一款專精日本旅遊（並支援輕量跨區旅程）、純前端 **Local-First** 的全能旅遊規劃 Web App，結合 Funliday、去趣 chicTrip、PackPoint、Splitwise 與 JP InfoMap Pro 的設計精華：

- **Live Demo (GitHub Pages)**: `https://dicky818.github.io/Travel_Webapp-/`

## 最新版本更新 (`v1.1.1` · 2026-12-17)

- **修復行程列表無法向下滑動**：修正 `.pane-scroll` 與 `.day-section` 的 Flexbox 壓縮截斷問題（加入 `flex-shrink: 0` 與 `min-height: 0`），確保單日多景點與全行程皆可流暢捲動。
- **私人倉庫雲端同步 (Private Repo Sync) & 批次匯入外部 JSON**：支援透過瀏覽器本機儲存的 Fine-Grained PAT 直接讀寫個人 GitHub Private Repo（公開網站不存放私人資料），並內建外部行程 JSON 自動轉換器（補全缺漏座標、NFKC 修復字元、不覆蓋既有旅程合併匯入）。
- **航班與住宿預訂速覽卡**：於行程頁與旅程總覽集中呈現航班號、起降時間、住宿地址、入住退房日與房價。
- **記賬進階分帳**：支援 `Is_Settled` 已結清標記切換（不重複計算待轉帳）、`Sub_Category` 細分類標籤及歷史鎖定 HKD 結算金額。
- **輕量跨區與當地幣別自動切換**：支援設定旅程國家／地區（JP / CN / TW / KR / HK / US / EU / GB），非日本行程記賬自動預設當地貨幣（統一以 `HKD` 結算），同步切換對應國家地點搜尋與天氣。

## 核心功能模組

1. **時間軸行程規劃 & 口袋名單池**：支援拖拉及手機單手上下調整順序、跨日編輯、航班／住宿預訂速覽、自動計算點對點距離與交通預估時間（步行 / JR 地鐵 / 新幹線 / 巴士 / 的士 / 自駕）。
2. **純 Leaflet 互動地圖**：SVG 幾何編號標記（`D1·1`）、分日路線折線、2-Stage Popup → 側邊詳情抽屜、OpenStreetMap / 國土地理院 (GSI 淡色・標準) 底圖切換、測距尺、新幹線走廊參考線與即時 OSM 周邊設施（便利店、藥妝、咖啡、車站、公廁）。
3. **日本美食推介中心**：收錄 42+ 東京／京都／大阪／札幌／福岡／名古屋／沖繩人氣餐廳，附 Tabelog 參考評分、百名店標籤、必點菜式、一鍵直達 Tabelog / Google Maps / OpenRice / Instagram 及一鍵排入行程。
4. **HKD 基準多幣別記賬與分帳**：預設港幣 (`HKD`) 結算、消費幣別自動配合旅程國家（日本 `JPY`、中國大陸 `CNY` 等 8 種貨幣）、支援 `Is_Settled` 已結清標記、細分類標籤、Chart.js 消費分析圖表、CSV 匯出與 **最少轉帳次數分帳演算法**。
5. **智慧旅行打包清單 (PackPoint 邏輯)**：連動 Open-Meteo 7 日天氣預報、行程天數與活動情境（暴走、掃貨、溫泉、滑雪、登山、攝影、親子）自動計算件數與行李重量。
6. **即時匯率・10% 免稅試算・旅遊指指通大字卡**：多幣別同時換算、日本免稅門檻與優惠券實付計算、22 張放大顯示日文溝通卡。
7. **雙層版本歷程**：
   - **行程版本快照 (Snapshots)**：大改行程前儲存版本、比對景點與開銷 Diff，支援自動備份安全回溯。
   - **App 更新日誌 (Changelog)**：版本更新說明與快速上手指南。
8. **5 國語言即時切換**：繁體中文 (`zh-HK`)、English (`en`)、日本語 (`ja`)、简体中文 (`zh-CN`)、한국어 (`ko`)。
9. **旅程總覽、私密同步與匯出**：KPI 總表、列印 / 匯出 PDF 旅遊手冊、GitHub Private Repo 同步與 JSON 完整備份還原。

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