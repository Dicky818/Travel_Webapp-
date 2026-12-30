# Global Travel Pro — 全球旅遊規劃、互動地圖、航班指南與記賬平台

[![Deploy to GitHub Pages](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml/badge.svg)](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml)

**Global Travel Pro (`v2.3.0`)**（前身 JP Travel Pro）是一款純前端 **Local-First** 全球旅遊規劃 Web App（保留日本深度加速模式：全日本 89.3 萬離線 OSM POI 與全國鐵道圖層），免伺服器、免 API Key 即可於 GitHub Pages 運行：

- **Live Demo (GitHub Pages)**: `https://dicky818.github.io/Travel_Webapp-/`

## 最新版本更新 (`v2.3.0` · 2026-12-30)

- **(`v2.3.0`) Phase 1 全面升級 Global Travel Pro**：正式更名並全球化（底層 `localStorage` / IndexedDB 鍵值 100% 向下相容零遺失），擴充至 **30 個旅遊國家、22 種即時匯率貨幣、32 座全球預設城市座標與 30 國 `.ics` 時區**，Workbox 預先排除 `**/global-*.js` / `**/culture-*.js` 並配置 `global-travel-data-v1` 按需快取。
- **(`v2.3.0`) TopBar 與手機導覽重構**：桌面改為 5 主分頁＋「工具箱 ▾」下拉選單，徹底修復 `1280px` 寬度標題重疊；手機底部 5 格導覽改為「行程／地圖／航班／指南／更多」。
- **(`v2.3.0`) 航班機場與當地指南樞紐（Phase 1）**：新增 `AviationHubPanel`（旅程航班＋航班號／全球機場一鍵直達 FR24 / FlightAware 延誤取消總榜）與 `DestinationGuidePanel`（多選 10 國籍護照 24H 海外領保熱線＋指點片語卡），並將智慧打包升級為多國條件規則（日本自動保留 VJW／Suica，海外切換簽證／旅遊保險／萬能轉插）。

- **(`v2.2.0`) 全日本離線 OSM PBF 擴充至 12 類共 893,652 筆（0ms 秒開零重試）**：新增抽取商場／百貨（3,126）、景點／地標（22,841）、神社／寺廟／城堡（80,171）、超市（20,561）、停車場（481,827）、餐廳／居酒屋（137,235）、行李儲物櫃（463）共 **746,224 筆**真實設施（加上原有 4 類與 9,248 座車站共 **893,652 筆**），按需動態分塊並自動排除出首屏預快取；日本以外自動回退 Overpass API。
- **(`v2.2.0`) 行程備註智慧分段升級**：自動拆開無空白 `|`（保留括號內如 `(交通 15分鐘|停留 2小時)`）及 `。` 後的標籤段落（`食甚麼:`／`預算:`／`參考:`／`Tabelog:`），並於匯入及編輯彈窗同步呈現多行格式。
- **(`v2.2.0`) 個人美食地圖圖釘升級**：地圖 pin 直接顯示**店名（縮寫）、Tabelog 評分**及**紅「需預約」／綠「現場排」徽章**。
- **(`v2.2.0`) 天氣來源與 Safari 逾時修復**：頂部 KPI 列顯示 `Open-Meteo` 來源與狀態（即時／快取／離線預設），點選可查看查詢城市與更新時間；修復 `weatherApi.js` 的 `AbortSignal.timeout()`。

- **(`v2.1.0`) 純個人美食清單＋遺失修復**：修復啟動時 IndexedDB 覆寫競態 Bug；移除內建美食推介，只顯示用戶新增／JSON 匯入餐廳，並支援編輯／刪除、`.json` 匯入匯出、合併去重與私人倉庫 `gourmet.json` 備份同步。
- **(`v2.1.0`) 每日獨立圖層自動真實路線**：開啟 Day 圖層自動解析並快取真實路線（道路走 OSRM、鐵道／新幹線自動對齊全國 OSM 軌道 `jp-all-railways.json`），匯入行程時自動推斷交通模式。
- **(`v2.1.0`) 新增 7 大 OSM 設施圖層（共 12 類 SVG 圖釘）**：商場／百貨、景點／地標、神社／寺廟／城堡、超市、停車場、餐廳／居酒屋、行李儲物櫃，於圖層選單分組顯示。
- **(`v2.1.0`) 分段 Emoji 備註與獨立「必拍亮點」編輯器**：新增 `src/utils/noteFormatter.js`（保留換行、語意 Emoji、可點擊 URL），升級 `StopEditorModal` 為多行 textarea＋一鍵 Emoji 插入按鈕。

- **(`v2.0.0`) 方案 C 全面重寫為 MapLibre GL JS 單引擎**：正式移除 Leaflet 1.9.4，改用按需載入的 **MapLibre GL JS** WebGL 向量引擎（主包更輕量）。
- **(`v2.0.0`) OpenFreeMap 3D 向量底圖 & `3D 視角 / 2D 平面` 切換**：預設 3D 向量樣式（離線自動回退 OSM），保留國土地理院（GSI 淡色／標準）與 OSM 柵格底圖隨時切換。
- **(`v2.0.0`) GPU 加速圖層 & `mapStyleBuilder.js`**：全國鐵路、行程路線、OSRM 真實道路、GPX/KML/KMZ 軌跡、高亮鐵道與測距尺全部升級為 GPU Vector 圖層，並支援 `style.load` 自動重建與 `webglcontextlost` 復原橫幅；預留 `PMTiles` 協議擴充掛載點。

- **(`v1.8.0`) 收據 OCR 自動記帳 & 彈性分帳**：動態載入 `tesseract.js`（`jpn+eng`）辨識日本收據總額／店名／日期／免稅，支援 Dexie OCR 快取、縮圖離線預覽，並新增「均分／比例份數／自訂金額」三種分帳模式。
- **(`v1.8.0`) 旅遊相片 GPS 足跡（`exifreader`）**：純本機解析多張相片 EXIF 座標與時間（絕不上傳），自動歸類對應 Day 並於地圖獨立 `photoFootprintPane`（468）繪製 SVG 相機圖釘。
- **(`v1.8.0`) 排版 A4 PDF 旅遊手冊（`@react-pdf/renderer`）**：動態載入產出含封面總覽、航班住宿、每日時間軸、分帳與打包總表之 PDF；中文字型按需載入，離線自動提示回退快速列印。
- **(`v1.8.0`) 零伺服器協作 L1 + L2**：L1 使用原生 `CompressionStream` 將旅程壓縮為 `#share=` 分享連結＋`qrcode` SVG；L2 升級私人倉庫同步支援 `yjs` CRDT 雙向合併與 HTTP 409 自動重試。

- **(`v1.7.0`) Dexie.js IndexedDB 分層儲存**：新增 `jp_travel_pro_db`（`src/utils/db.js`）與 `localStorage` 雙寫備援、自動遷移舊資料並申請 `navigator.storage.persist()`，預留 `routeCache`、`mediaBlobs` 與 `ocrCache` 資料表。
- **(`v1.7.0`) `vite-plugin-pwa` (Workbox) 自動預快取與更新提示**：取代手寫 `public/sw.js`，建置期自動產生預快取清單，全日本 POI／鐵路分塊與地圖圖磚採 CacheFirst 離線快取，偵測新版本時彈出「立即更新／稍後」提示列。
- **(`v1.7.0`) `@dnd-kit` 觸控手把排序與跨日拖拉**：支援長按手把同日排序與跨日移動景點，同時保留手機單手「上移／下移」按鈕。
- **(`v1.7.0`) OSRM 真實道路路徑規劃與快取**：新增 `src/services/routingApi.js`，每日可一鍵載入步行／自駕／的士真實道路幾何與耗時（繪製於 `routePane` 並離線快取至 Dexie，失敗自動退回直線估算）。
- **(`v1.7.0`) Turf 離線最近設施 & `supercluster` 聚合**：詳情抽屜即時計算最近車站／便利店／公廁距離與步行時間（本機 147,428 筆資料），地圖圖層支援 `Z<15` 按需載入密集 POI 聚合開關。

- **(`v1.6.0`) KML / KMZ / GPX 匯入（動態載入 `@tmcw/togeojson` + `fflate`）**：純前端解析 Google 我的地圖與 GPX 軌跡檔（不上傳伺服器），提供勾選預覽、選擇匯入「口袋名單」或指定 Day，並於地圖 `routePane` 繪製路線軌跡與距離標籤（同步納入行程快照）。
- **(`v1.6.0`) 純瀏覽器 RFC 5545 行事曆 `.ics` 匯出**：零依賴動態載入 `src/utils/icsExporter.js`，透過勾選彈窗讓用戶自選「每日景點／航班／住宿」，自動套用目的地時區（如 `Asia/Tokyo`）、座標與訂位代碼。
- **(`v1.6.0`) Komoot Photon 即時地點自動補全**：升級景點與私房餐廳搜尋（300ms debounce、座標加權、請求取消與快取），失敗自動回退 Nominatim。
- **(`v1.6.0`) Safari 超時相容性修復與 Frankfurter 匯率備援**：抽取共用 `createTimeoutController`（`src/utils/http.js`），替換 `fxApi.js` 的 `AbortSignal.timeout()` 並加入 Frankfurter (ECB) 作為第三匯率備援。

- **(`v1.5.0`) 全日本離線 OSM POI 圖資（138,180 筆秒開零重試）**：從全日本 OSM PBF 抽取便利店（48,756）、藥妝店（27,710）、咖啡廳（29,551）、公廁（32,163）共 **138,180 筆**真實設施（加上全國 9,248 座車站共 147,428 筆），以 Vite 按需分塊與緯度二分搜尋實現日本全境毫秒級載入、徹底告別 Overpass 限流與「重試」；日本以外自動回退 Overpass API，並保留 `scripts/extract_japan_pois.py` 供日後隨時下載更新。
- **(`v1.5.0`) 個人收藏餐廳 JSON 匯入與範例格式**：新增私房餐廳彈窗支援「表單輸入 / JSON 匯入」切換，可貼上單間物件或陣列批量匯入、自動解析 Google Maps 座標連結，並附「一鍵填入範例」「複製範例 JSON」與即時語法檢查。

- **(`v1.4.2`) 強化 OSM Overpass 連線**：簡單 CORS 請求（免預檢）、6 個鏡像雙輪重試、藥妝店只查 `shop=chemist` + `amenity=pharmacy`、重試按鈕顯示失敗原因。

- **(`v1.4.1`) 修復美食中心手動輸入彈窗遮擋與強化手動新增流程**：新增私房餐廳彈窗改以 `createPortal` 渲染並修復 `.modal-card > form` 捲動與手機 `16px` 輸入防縮放，新增地點關鍵字搜尋、手動經緯度、營業時間、預約標記與搜尋空狀態「一鍵手動新增」。
- **(`v1.4.1`) 全面修復 5 類 OSM 周邊設施顯示**：改用相容舊版 iOS Safari 的逾時控制、優先高速 CORS 鏡像 `overpass.kumi.systems`、加入防 429 節流佇列與 `nwr + out center` 查詢；「附近鐵道車站 (OSM)」改用本機 **9,248 座真實車站圖資** 秒開零失敗；並將門檻調降至 `Zoom ≥ 12`（車站 `Zoom ≥ 11`），附一鍵「放大載入 (Z14)」、即時數量標籤與重試按鈕。
- **(`v1.4.0`) 特急・新幹線全面走真實 OSM 軌道 + 北陸等 4 條共軌新幹線補全至東京站 + 最上層防遮擋車站名圖層 (`railStationLabelPane: 476`)**。
- **(`v1.3.1`) 修復手機版冷啟動 `Invalid LatLng object: (NaN, NaN)` 崩潰**：新增 `safeFitBounds` / `safeFlyTo` 隱藏容器安全延遲對焦機制與手機鐵路「地圖顯示」自動切頁對焦。
- **(`v1.3.0`) 日本全國鐵路查詢中心（「日本鐵路」獨立分頁）**：提供 15 條精選新幹線與人氣特急、全國 667 條分線查詢、9,248 座真實車站搜尋、互動地圖全國 5 大鐵路分層 (Canvas)、鐵路周遊券適用篩選與點對點估算器。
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