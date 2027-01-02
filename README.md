# Global Travel Pro — 全球旅遊規劃、互動地圖、航班指南與記賬平台

[![Deploy to GitHub Pages](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml/badge.svg)](https://github.com/Dicky818/Travel_Webapp-/actions/workflows/deploy.yml)

**Global Travel Pro (`v4.2.0`)**（前身 JP Travel Pro）是一款純前端 **Local-First** 全球旅遊規劃與數位護照 Web App（保留日本深度加速模式：全日本 89.3 萬離線 OSM POI 與全國鐵道圖層），免伺服器、免 API Key 即可於 GitHub Pages 運行：

- **Live Demo (GitHub Pages)**: `https://dicky818.github.io/Travel_Webapp-/`

## 最新版本更新 (`v4.2.0` · 2027-01-02)

- **(`v4.2.0`) Now Mode 旅途中當下儀表板（`NowModePanel`）**：TopBar 常駐「當下」入口＋手機更多選單＋旅程期間自動彈出頂部提示橫幅（出發前自動顯示倒數天數與 Day 1 模擬預覽）；一屏整合進行中／下一站倒數、Google／Apple Maps 一鍵步行導航、降雨提醒與雨天 Plan B 切換、現場小匯率換算、今日航班與加密證件夾入口，以及當地一鍵撥號 SOS 緊急救援條。
- **(`v4.2.0`) 智慧行程診斷、2-opt TSP 順路優化與雨天 Plan B**：100% 離線自動偵測每日交通時間緊張、時間重疊及選填開關門時間（`openTime`／`closeTime`）風險；內建**首尾景點鎖定 2-opt 單日順路優化器**（顯示節省公里數與路線預覽，確認套用後支援 `⌘Z` 復原）；支援每日**☔ 雨天 Plan B** 一鍵切換室內備案，同步替換行程卡片、地圖標記與真實路線。
- **(`v4.2.0`) AES-GCM 256 離線旅遊保險庫（`VaultModal`）**：擴充 Dexie `version(2)` 獨立 `vaultDocs` 表，分類收納登機證、酒店憑證、交通票券、門票 QR、旅遊保險與護照簽證（圖片壓縮＋原生 PDF 檢視＋純白全螢幕高對比掃碼模式）；可選啟用 6 位數 PIN（Web Crypto PBKDF2-SHA256 + AES-GCM-256）與一次性 12 位復原金鑰及 5 分鐘閒置自動上鎖；嚴格排除於一般 JSON 與 `.gtp-memories.zip` 之外，並提供獨立密碼加密 `.gtp-vault` 匯出匯入，同步新增專案 Skill `travel-vault-security`。

## 先前版本 (`v4.1.0` · 2027-01-01)

- **(`v4.1.0`) 原生暗黑模式 & OpenFreeMap Dark 夜間底圖**：系統性將全站 360+ 處硬編碼色碼清算為語義 CSS Variables（`src/styles/index.css`），支援 `System / Light / Dark` 三態切換、防閃白啟動腳本、`<meta name="theme-color">` 與 Chart.js 同步配色，並新增免 Key **OpenFreeMap Dark** 夜間底圖自動聯動。
- **(`v4.1.0`) `⌘K / Ctrl+K` 全域快速指令列 & `⌘Z / ⌘⇧Z` 30 步復原**：手機／桌面均可一鍵啟動 `CommandPaletteModal`，支援秒搜景點、5,341 全球機場、203 國指南、所有功能與即時 22 幣別匯率算式（如 `5000 JPY`、`120 EUR to HKD`）；所有旅程變更皆支援 30 步記憶體 Undo/Redo 與 Toast 撤銷提示。
- **(`v4.1.0`) Deep-Link 路由、全站無障礙與原生 PWA**：新增 `?trip=&tab=&day=&country=&airport=` 雙向同步（與 `#share=` 100% 隔離）；全站 Modal/Drawer 具備 Focus Trap、`Esc`、`role="dialog"`、`aria-modal="true"`，支援 Skip Link、`aria-live` 與 `prefers-reduced-motion`；補齊實體 180/192/512 Maskable PNG 圖示、4 項桌面捷徑、Android `share_target` 快速加站及合規 **Offline Readiness Checker**；主包再由 722 KB 壓縮至 ~624 KB。

## 先前版本 (`v4.0.0` · 2026-12-31)

- **(`v4.0.0`) 工程現代化**：全站 `src/` 遷移至 **Strict TypeScript**（`.ts/.tsx`，`npm run typecheck` 零錯誤、零 `any`）；`App` 與 `JapanMapCanvas` 拆分為模組／Hooks（`src/components/map/*`、`src/hooks/*`、`src/context/AppContext.tsx`），面板／彈窗／地圖以 `React.lazy` + `Suspense` 按需載入，主程式包由約 1.5 MB 降至約 0.7 MB；4 個非預設語言包與 CJK 字型按需載入（`ensureLocaleLoaded` / `fontLoader`）。
- **(`v4.0.0`) 品質門檻**：新增 **Vitest**（`npm run test`，23 項）與嚴格 oxlint；GitHub Actions 部署前依序執行 `typecheck → lint → check:i18n → test → build`。同時修正相片足跡國家判定（最小多邊形優先）與相片行程線上補全逾時參數錯置。

## 先前版本 (`v3.3.0` · 2026-12-31)

- **(`v3.3.0`) Phase 3 純瀏覽器 Canvas 2D 護照分享卡（`PassportShareModal`）& MapLibre 旅途回放動畫（`TripReplayOverlay`）**：一鍵繪製 `9:16`（IG Story / WhatsApp）與 `1:1` 高解析度 PNG（深藍護照／復古米紙雙主題、終身世界足跡護照卡與單趟旅程 4 格相片通行證，支援 `Web Share API`）；並支援 MapLibre 相機沿每日景點飛行回放（`1x / 2x` 倍速、復古印章彈出與選配原生 `MediaRecorder` `.webm` 短片錄製）。
- **(`v3.3.0`) 圖文相片回憶書 PDF（`exportTripPhotoBookPdf`）& `.gtp-memories.zip` 旅伴回憶包交換**：升級 `@react-pdf/renderer` 產出含深藍護照封面、復古印章與本機相片格之可自印 A4 回憶書 PDF；並複用 `fflate` 將印章、相片足跡與縮圖打包為單一 `.gtp-memories.zip` 供 AirDrop／WhatsApp 離線交換無損去重合併。

- **(`v3.2.0`) Phase 2 相簿 EXIF 智慧聚類發現過往旅程（`PhotoTripDiscoveryModal`）**：純本機瀏覽器一次掃描多張相片（零雲端上傳），自動按 `48 小時` 或 `300 公里` 跳躍拆分候選旅程、同日 `350 公尺` 內合併為護照印章，並為 WhatsApp／聊天軟件遺失 GPS 的相片於 `4 小時` 內按時間軸智慧補位；優先以 181 國邊界＋5,341 機場＋地標離線免費命名（附選配免費 Photon 線上補全），支援一鍵建立新回憶旅程或合併至目前旅程。
- **(`v3.2.0`) 跨年度旅行年曆（`TravelCalendarView`）& 離線登機證卡夾（`BoardingPassModal`）**：數位旅遊護照新增第三子分頁 12 個月跨年度旅遊年曆（支援居住地排除與一鍵切換旅程）；旅程航班新增座位／登機組別與高解析度登機證 QR 截圖本機儲存（IndexedDB `mediaBlobs` 擴充至 600 張並支援未引用縮圖一鍵清理），於航班頁與行程卡片秒開白底高對比掃碼畫面。

- **(`v3.1.0`) Phase 1 數位旅遊護照與全自訂 SVG 印章（`TravelPassportPanel`）**：100% 本機免帳號零上傳，支援 4 種復古外框（圓形／橢圓／方框／盾牌）、6 種印泥色、32 款地點圖示與傾斜角隨時自訂；支援行程景點一鍵匯入／打卡蓋章、500m 現場 GPS 實地抵達驗證、本機 IndexedDB 相片回憶附加、203 國過往足跡補登與居住地排除開關。
- **(`v3.1.0`) MapLibre 原生 3D 旋轉地球儀 & 已訪國家高亮圖層**：免新套件啟用 MapLibre GL JS 原生 `globe` 投影，搭配按需懶載入 181 國離線邊界庫（`global-world-countries.json`，約 45 KB gzip，補齊 HK/MO/SG/MV 多邊形），在 3D 地球表面同步點亮已訪國家、規劃中旅程國家與跨洲大圓航線；同步新增獨立專案 Skill `travel-passport-memories`。

- **(`v3.0.0`) Phase 4 免 Key 實時 ADS-B 空域雷達 & `adsbdb` 機型／航線解析**：新增可開關 OpenSky Network 實時飛機圖層（預設關閉、限距 `4.5°×4.5°`、30 秒節流＋HTTP 429 90 秒冷卻、航向旋轉分色 SVG 圖釘），點擊高空飛機或輸入航班號／註冊號即時串接 `adsbdb.com` 取得真機照片、機型、註冊號、所屬航司與實際執飛航線。
- **(`v3.0.0`) MapLibre GPU 大圓航線 & 可編輯旅程航班 ＋ 232 款商用客機百科**：以跨國際換日線球面 SLERP 演算法繪製旅程與速查航班大圓弧線（支援一鍵縮放檢視）；升級旅程航班完整 CRUD（準點／登機中／延誤＋分鐘／取消／降落、客運大樓、閘口、機型、訂位代號，同步行程卡片與 `.ics` 匯出），並內建 232 款客機規格離線百科。

- **(`v2.5.0`) Phase 3 全球 5,341 座離線商業機場與 783 間航司庫**：以 `scripts/extract_global_airports.py` 由 OurAirports + OpenFlights 建置按需懶載入資料庫（264 KB gzip，排除於 Workbox 預快取外），支援 IATA／ICAO／城市與百大樞紐中英文別名 0ms 模糊搜尋、自動推薦本旅程相關與最近樞紐機場、跑道／海拔／座標規格與 IATA→ICAO 呼號自動解碼（附全球 Top 50 航司官網動態頁）。
- **(`v2.5.0`) 機場即時氣象起降風險 ＋ MapLibre 全球機場圖層**：免 Key 串接 Open-Meteo 判讀機場風速／陣風／能見度／降雪起降延誤風險，提供 FR24／FlightAware 單機場及全球延誤取消總榜與機場官網 FIDS 直連；地圖圖層選單新增可開關「全球商業機場」SVG 標記圖層（緯度二分搜尋 O(log N)，雙向點擊檢視詳情）。
- **(`v2.5.0`) 專案 Skill 擴充**：新增 `.agents/skills/global-aviation-pipeline/SKILL.md` 規範航空與機場資料管線。

- **(`v2.4.0`) Phase 2 全球 203 國離線緊急號碼與多國籍使領館**：整合 OpenPOL + EmergencyNumbersAPI 與 28 國旅客熱線校準（日本 JNTO / `#9110`、韓國 `1330`、泰國 `1155`、澳洲 `000`、紐西蘭 `111`），嚴守 P0 安全原則絕不預設 `911`；支援 10 國籍雙重護照多選、已核實駐外使領館一鍵撥號與地圖定位（其餘地區連官方名錄與 Google Maps，絕不捏造電話），並附 **GPS 座標複製、全螢幕當地 SOS 求救卡、本機旅遊保險與醫療備註卡**。
- **(`v2.4.0`) Tier-1 28 國離線旅遊文化與多語發音片語 ＋ Tier-2 175 國線上概覽**：按東亞／東南亞／歐洲／美加澳紐中東 4 個動態分塊按需載入，提供插座小費退稅須知、著名景點（一鍵地圖定位＆加入口袋清單）、必食美食、手信禁忌、禮儀 Do/Don't 與 **Web Speech API 當地語音朗讀片語**（日本完整合併 22 張經典卡）；其餘 175 國自動透過 REST Countries + Wikipedia 顯示首都／貨幣／語言／維基旅行概覽（本機快取 7 天）。
- **(`v2.4.0`) 專案 Skill 擴充**：新增 `.agents/skills/destination-safety-culture-guide/SKILL.md` 維護安全規範與全球資料管線。

- **(`v2.3.0`) Phase 1 全面升級 Global Travel Pro**：正式更名並全球化（底層 `localStorage` / IndexedDB 鍵值 100% 向下相容零遺失），擴充至 **30 個旅遊國家、22 種即時匯率貨幣、32 座全球預設城市座標與 30 國 `.ics` 時區**，Workbox 預先排除 `**/global-*.js` / `**/culture-*.js` 並配置 `global-travel-data-v1` 按需快取。
- **(`v2.3.0`) TopBar 與手機導覽重構**：桌面改為 5 主分頁＋「工具箱 ▾」下拉選單，徹底修復 `1280px` 寬度標題重疊；手機底部 5 格導覽改為「行程／地圖／航班／指南／更多」。
- **(`v2.3.0`) 航班機場與當地指南樞紐（Phase 1）**：新增 `AviationHubPanel`（旅程航班＋航班號／全球機場一鍵直達 FR24 / FlightAware 延誤取消總榜）與 `DestinationGuidePanel`，並將智慧打包升級為多國條件規則（日本自動保留 VJW／Suica，海外切換簽證／旅遊保險／萬能轉插）。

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
- **(`v1.8.0`) 旅遊相片 GPS 足跡（`exifreader`）**：純本機解析多張相片 EXIF 座標與時間（絕不上傳），自動歸類對應 Day 並於地圖繪製 SVG 相機圖釘。
- **(`v1.8.0`) 排版 A4 PDF 旅遊手冊（`@react-pdf/renderer`）**：動態載入產出含封面總覽、航班住宿、每日時間軸、分帳與打包總表之 PDF；中文字型按需載入，離線自動提示回退快速列印。
- **(`v1.8.0`) 零伺服器協作 L1 + L2**：L1 使用原生 `CompressionStream` 將旅程壓縮為 `#share=` 分享連結＋`qrcode` SVG；L2 升級私人倉庫同步支援 `yjs` CRDT 雙向合併與 HTTP 409 自動重試。

- **(`v1.7.0`) Dexie.js IndexedDB 分層儲存**：新增 `jp_travel_pro_db`（`src/utils/db.js`）與 `localStorage` 雙寫備援、自動遷移舊資料並申請 `navigator.storage.persist()`，預留 `routeCache`、`mediaBlobs` 與 `ocrCache` 資料表。
- **(`v1.7.0`) `vite-plugin-pwa` (Workbox) 自動預快取與更新提示**：取代手寫 `public/sw.js`，建置期自動產生預快取清單，全日本 POI／鐵路分塊與地圖圖磚採 CacheFirst 離線快取，偵測新版本時彈出「立即更新／稍後」提示列。
- **(`v1.7.0`) `@dnd-kit` 觸控手把排序與跨日拖拉**：支援長按手把同日排序與跨日移動景點，同時保留手機單手「上移／下移」按鈕。
- **(`v1.7.0`) OSRM 真實道路路徑規劃與快取**：新增 `src/services/routingApi.js`，每日可一鍵載入步行／自駕／的士真實道路幾何與耗時（離線快取至 Dexie，失敗自動退回直線估算）。
- **(`v1.7.0`) Turf 離線最近設施 & `supercluster` 聚合**：詳情抽屜即時計算最近車站／便利店／公廁距離與步行時間，地圖圖層支援 `Z<15` 按需載入密集 POI 聚合開關。

- **(`v1.6.0`) KML / KMZ / GPX 匯入（`@tmcw/togeojson` + `fflate`）**、**純瀏覽器 RFC 5545 行事曆 `.ics` 匯出**、**Komoot Photon 自動補全**、**Frankfurter (ECB) 匯率備援與 Safari 逾時修復**。
- **(`v1.5.0`) 全日本離線 OSM POI 圖資** & **個人收藏餐廳 JSON 匯入**。
- **(`v1.3.0` – `v1.4.2`) 日本全國鐵路查詢中心、真實 OSM 軌道對齊、手機版冷啟動修復與 Overpass 強化**。

## 核心功能模組

1. **時間軸行程規劃 & 口袋名單池**：支援 `@dnd-kit` 拖拉及手機單手上下調整順序、跨日編輯、一鍵景點「打卡蓋章」、航班／住宿預訂速覽（含狀態／延誤／閘口／機型徽章）、分段 Emoji 備註與「必拍亮點」、自動計算真實道路／OSM 鐵道路線及 KML/KMZ/GPX 軌跡匯入。
2. **MapLibre GL JS 3D 互動地圖 & 原生 3D 地球儀 (`v3.1.0`)**：SVG 幾何編號標記（`D1·1`）、**原生 3D 旋轉地球儀與 181 國已訪國家足跡高亮**、**每日獨立 Day 圖層**、OpenFreeMap 3D / GSI / OSM 底圖切換、測距尺、相片 GPS 足跡、**跨換日線大圓航線 GPU 圖層**、**全球 5,341 座商業機場 SVG 圖層**、**OpenSky 實時 ADS-B 雷達圖層**與 **12 類全日本 893,652 筆離線 OSM 設施圖層**（日本外自動回退 Overpass）。
3. **數位旅遊護照與足跡牆 (`v3.1.0`)**：100% 本機免登入，提供 4 外框 × 6 印泥 × 32 圖示全自訂復古手蓋 SVG 印章、500m 現場 GPS 驗證打卡、本機相片附加、一鍵從行程景點匯入印章、全球 203 國過往足跡補登、居住地排除設定與世界覆蓋率統計。
4. **當地緊急求助與全球旅遊文化中心 (`v2.4.0`)**：203 國官方核實離線警消救護號碼、10 國籍雙重護照 24H 領保熱線與駐當地使領館、現場 SOS 工具卡（GPS 複製／全螢幕求救卡／本機保險卡）、28 國 Tier-1 離線文化景點美食手信禮儀與 Web Speech API 語音片語、175 國 Tier-2 線上旅行概覽。
5. **全球航班與機場樞紐 (`v3.0.0`)**：零 API Key 純前端架構，內建 **5,341 座商業機場**與 **232 款客機規格**離線索引、Open-Meteo 機場起降氣象風險判讀、**OpenSky 實時 ADS-B 雷達＋`adsbdb.com` 實時機型／航線解析**、可編輯旅程航班管理（同步 `.ics` 匯出）、IATA→ICAO 呼號解碼與 FR24 / FlightAware 實時延誤取消直連。
6. **日本全國鐵路查詢中心（日本深度模式）**：精選新幹線與特急班次速覽、全國 667 條分線查詢、9,248 座真實車站檢索、鐵路周遊券相容篩選與點對點估算器。
7. **個人美食收藏中心**：純個人餐廳管理（表單新增、JSON 批次匯入匯出、Tabelog 參考評分、需預約／現場排地圖標籤、私人倉庫 `gourmet.json` 備份同步）。
8. **HKD 基準 22 幣種記賬、收據 OCR 與彈性分帳**：支援 22 種即時匯率、收據 OCR 自動記帳、`Is_Settled` 結清標記、均分／比例／自訂分帳與最少轉帳次數演算法。
9. **多國條件智慧打包清單 (PackPoint 邏輯)**：連動 Open-Meteo 天氣預報與目的地國家（日本自動保留 VJW／Suica，海外自動切換簽證／保險／萬能轉插）。
10. **雙層版本歷程、5 國語言 & 零伺服器協作**：行程快照 Diff 回溯、5 語系即時切換（`zh-HK`, `en`, `ja`, `zh-CN`, `ko`）、`#share=` QR 分享、Yjs CRDT GitHub 私人倉庫同步、`.ics` 行事曆與 A4 PDF 手冊匯出。

## 響應式介面設計

- **桌面端 (`> 820px`)**：左側規劃面板＋右側持久化 MapLibre 地圖左右分欄，頂部 5 主分頁＋「工具箱 ▾」下拉選單（內含旅遊護照、打包清單、換算工具、日本鐵路、總覽匯出）。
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
- `.agents/skills/travel-passport-memories/SKILL.md`
- `.agents/skills/global-aviation-pipeline/SKILL.md`
- `.agents/skills/destination-safety-culture-guide/SKILL.md`
- `.agents/skills/i18n-and-packing-rules/SKILL.md`
- `.agents/skills/gourmet-poi-pipeline/SKILL.md`
- `.agents/skills/japan-rail-data-pipeline/SKILL.md`
- `.agents/skills/release-changelog-manager/SKILL.md`