import type { LangCode } from '../types/travel';

export type ChangelogItemType = 'feat' | 'improve' | 'fix';

export interface ChangelogItem {
  type: ChangelogItemType;
  text: Record<LangCode, string>;
}

export interface ChangelogRelease {
  version: string;
  date: string;
  title: Record<LangCode, string>;
  items: ChangelogItem[];
}

export interface QuickGuideSection {
  title: Record<LangCode, string>;
  body: Record<LangCode, string>;
}

import { APP_RELEASE_DATE, APP_VERSION } from './appVersion';

export { APP_RELEASE_DATE, APP_VERSION };

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    version: 'v4.2.0',
    date: '2027-01-02',
    title: {
      'zh-HK': '旅途中神隊友：Now Mode 當下儀表板、智慧行程診斷＋2-opt 順路優化＋雨天 Plan B、AES-GCM 256 離線保險庫',
      en: 'On-Trip Superpowers: Now Mode Live Dashboard, Smart Diagnostics + 2-opt Route Optimizer + Rainy Plan B, and AES-GCM 256 Travel Vault',
      ja: '旅先スーパー機能：Now Mode ライブダッシュボード・スマート行程診断＆2-opt順路最適化＆雨天プランB・AES-GCM 256 オフライン旅行金庫',
      'zh-CN': '旅途中神队友：Now Mode 当下仪表板、智能行程诊断＋2-opt 顺路优化＋雨天 Plan B、AES-GCM 256 离线保险库',
      ko: '여행 중 필수 기능: Now Mode 실시간 대시보드, 스마트 일정 진단 & 2-opt 동선 최적화 & 우천 Plan B, AES-GCM 256 오프라인 여행 금고',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '推出 **Now Mode 旅途中當下儀表板（`NowModePanel`＋旅程進行中自動頂部橫幅＋出發前倒數／Day 1 模擬預覽）**：整合進行中與下一站倒數、Google／Apple Maps 一鍵步行導航、即時降雨提醒與雨天 Plan B 切換、現場小匯率換算器、今日航班與加密證件夾入口及當地一鍵撥號 SOS 條',
          en: 'Added **Now Mode Live On-Trip Dashboard (`NowModePanel` + automatic in-trip banner + pre-trip countdown & Day 1 simulated preview)**: combines current/next stop progress, 1-tap Google/Apple Maps walking navigation, rain alert + Plan B shortcut, pocket FX converter, today’s flights, Vault shortcut, and 1-tap local emergency SOS strip',
          ja: '**Now Mode 旅先ライブダッシュボード（`NowModePanel`・旅行中自動バナー・出発前カウントダウン＆模擬プレビュー）**を新搭載：現在/次のスポット、Google/Appleマップ徒歩ナビ、雨天アラート＆プランB切替、現地為替換算、本日のフライト＆旅行金庫ショートカット、現地SOSワンタップ発信を集約',
          'zh-CN': '推出 **Now Mode 旅途中当下仪表板（`NowModePanel`＋旅程进行中自动顶部横幅＋出发前倒计时／Day 1 模拟预览）**：整合进行中与下一站倒计时、Google／Apple Maps 一键步行导航、实时降雨提醒与雨天 Plan B 切换、现场小汇率换算器、今日航班与加密证件夹入口及当地一键拨号 SOS 条',
          ko: '**Now Mode 여행 중 실시간 대시보드(`NowModePanel` + 여행 중 자동 배너 + 출발 카운트다운 및 모의 미리보기)** 출시: 현재/다음 일정, 구글·애플 지도 도보 길안내, 우천 알림 및 Plan B 전환, 즉시 환율 계산기, 오늘의 항공편·여행 금고 바로가기, 현지 원탭 SOS 제공',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**智慧行程診斷（距離／交通衝突、時間重疊與選填開關門時間預警）**、**首尾鎖定 2-opt TSP 單日順路優化器**（顯示節省公里數與路線預覽，套用後可 `⌘Z` 復原）及**單日雨天 Plan B 一鍵切換**（景點、備註、地圖標記與真實路線同步切換）',
          en: 'Added **Smart Itinerary Diagnostics (distance/transit conflicts, schedule overlaps & optional opening/closing hours alerts)**, **Single-Day 2-opt TSP Route Optimizer** (locked start/end stops, km savings preview, undoable via `⌘Z`), and **Per-Day Rainy Plan B Toggle** syncing venue names, map pins, and real routing',
          ja: '**スマート行程診断（移動時間不足・時刻重複・開閉店時間リスク検知）**、**始点・終点固定 2-opt TSP 1日順路最適化**（短縮距離プレビュー＋`⌘Z`で取消可能）、および**1日単位の雨天プランB切替**（スポット・地図ピン・ルート同期）を追加',
          'zh-CN': '新增**智能行程诊断（距离／交通冲突、时间重叠与选填开关门时间预警）**、**首尾锁定 2-opt TSP 单日顺路优化器**（显示节省公里数与路线预览，应用后可 `⌘Z` 撤销）及**单日雨天 Plan B 一键切换**（景点、备注、地图标记与真实路线同步切换）',
          ko: '**스마트 일정 진단(이동 시간 충돌·시간 중복·개폐장 시간 위험 감지)**, **출발/도착 고정 2-opt TSP 하루 동선 최적화**(단축 km 미리보기·`⌘Z` 실행 취소 지원), 지도 핀·경로와 동기화되는 **우천 Plan B 원탭 전환** 추가',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增 **AES-GCM 256 離線旅遊保險庫（`VaultModal`＋Dexie `version(2)` 獨立 `vaultDocs` 表）**：支援 6 大證件分類（登機證／酒店／交通／門票 QR／保單／護照簽證）、圖片壓縮與原生 PDF 檢視、全螢幕純白高對比掃碼模式；選配 6 位 PIN（Web Crypto PBKDF2-SHA256＋AES-GCM）＋一次性 12 位復原金鑰＋5 分鐘閒置自動上鎖；嚴格隔離於一般 JSON／回憶包並支援獨立加密 `.gtp-vault` 匯出匯入',
          en: 'Added **AES-GCM 256 Offline Travel Vault (`VaultModal` + Dexie `version(2)` isolated `vaultDocs` table)**: supports 6 document categories, image compression & native PDF viewing, full-screen pure-white high-contrast QR scan stage, optional 6-digit PIN (PBKDF2-SHA256 + AES-GCM) with one-time 12-char Recovery Key & 5-min idle auto-lock, strictly excluded from regular JSON / Memories ZIP with standalone encrypted `.gtp-vault` export/import',
          ja: '**AES-GCM 256 オフライン旅行金庫（`VaultModal`＋Dexie `version(2)` 独立 `vaultDocs` テーブル）**を搭載：6カテゴリ書類管理・画像圧縮＆ネイティブPDF表示・全画面純白高コントラストQRスキャン、任意6桁PIN（PBKDF2-SHA256＋AES-GCM）＆12文字リカバリーキー＆5分自動ロック対応。通常JSON／思い出ZIPから完全分離し暗号化 `.gtp-vault` 出力に対応',
          'zh-CN': '新增 **AES-GCM 256 离线旅游保险库（`VaultModal`＋Dexie `version(2)` 独立 `vaultDocs` 表）**：支持 6 大证件分类（登机牌／酒店／交通／门票 QR／保单／护照签证）、图片压缩与原生 PDF 查看、全屏纯白高对比扫码模式；选配 6 位 PIN（Web Crypto PBKDF2-SHA256＋AES-GCM）＋一次性 12 位恢复密钥＋5 分钟闲置自动上锁；严格隔离于普通 JSON／回忆包并支持独立加密 `.gtp-vault` 导出导入',
          ko: '**AES-GCM 256 오프라인 여행 금고(`VaultModal` + Dexie `version(2)` 독립 `vaultDocs` 테이블)** 추가: 6종 서류 분류, 이미지 압축 및 기본 PDF 뷰어, 전체 화면 순백 고대비 QR 스캔, 선택형 6자리 PIN(PBKDF2-SHA256+AES-GCM)·일회용 12자리 복구 키·5분 유휴 자동 잠금, 일반 JSON/추억 ZIP 완전 격리 및 암호화 `.gtp-vault` 백업 지원',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '升級 PWA 桌面長按捷徑（Now Mode / SOS 指南 / Vault / 記賬）、`?tab=now` 與 `?vault=1` Deep-Link、`⌘K` 快速入口、離線出發體檢納入保險庫文件計數，並擴充至 42 項 Vitest 單元測試（含真實 Web Crypto 加解密與 2-opt 驗證）',
          en: 'Updated PWA shortcuts (Now Mode, SOS Guide, Travel Vault, Expenses), `?tab=now` & `?vault=1` deep-links, `⌘K` entries, Offline Readiness Vault doc counts, and expanded Vitest suite to 42 unit tests including live Web Crypto & 2-opt verification',
          ja: 'PWAショートカット（Now Mode・SOS・金庫・家計簿）、`?tab=now`・`?vault=1` ディープリンク、`⌘K`コマンド、オフライン診断の金庫件数連携を更新し、Vitest を42件へ拡充',
          'zh-CN': '升级 PWA 桌面长按快捷方式（Now Mode / SOS 指南 / Vault / 记账）、`?tab=now` 与 `?vault=1` Deep-Link、`⌘K` 快速入口、离线出发体检纳入保险库文件计数，并扩充至 42 项 Vitest 单元测试（含真实 Web Crypto 加解密与 2-opt 验证）',
          ko: 'PWA 앱 바로가기(Now Mode·SOS·금고·가계부), `?tab=now`·`?vault=1` 딥링크, `⌘K` 항목 및 오프라인 준비 점검 금고 카운트 연동, Web Crypto·2-opt 포함 Vitest 42개 테스트로 확장',
        },
      },
    ],
  },
  {
    version: 'v4.1.0',
    date: '2027-01-01',
    title: {
      'zh-HK': '前端現代化：原生暗黑模式＋OpenFreeMap Dark 夜間底圖、⌘K 全域指令列、30 步復原、Deep-Link 與合規離線體檢',
      en: 'Frontend Modernization: Native Dark Mode + OpenFreeMap Dark Basemap, ⌘K Command Palette, 30-Step Undo/Redo, Deep-Link & Offline Readiness',
      ja: 'フロントエンド刷新：ダークモード＆OpenFreeMap Dark夜間地図・⌘Kコマンドパレット・30ステップUndo/Redo・ディープリンク＆オフライン診断',
      'zh-CN': '前端现代化：原生暗黑模式＋OpenFreeMap Dark 夜间底图、⌘K 全局命令面板、30 步撤销、Deep-Link 与合规离线体检',
      ko: '프런트엔드 현대화: 다크 모드 & OpenFreeMap Dark 야간 지도, ⌘K 명령 팔레트, 30단계 실행 취소, 딥링크 및 오프라인 준비 점검',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '推出**原生自適應暗黑模式（System / Light / Dark）**：系統清算全站 360+ 處硬編碼色碼為語義 CSS 變數、聯動 `<meta name="theme-color">` 與 Chart.js 圖表配色，並新增免費免 Key 的 **OpenFreeMap Dark** 夜間底圖隨主題自動切換',
          en: 'Added **Native Adaptive Dark Mode (System / Light / Dark)**: migrated 360+ inline hex colors to semantic CSS variables, synced `<meta name="theme-color">` and Chart.js palettes, and added zero-key **OpenFreeMap Dark** night basemap with automatic theme sync',
          ja: '**ネイティブダークモード（システム／ライト／ダーク）**を搭載：360箇所以上の固定カラーをCSS変数へ統合し、`<meta name="theme-color">` やChart.js配色を連動。キー不要の **OpenFreeMap Dark** 夜間地図へ自動切替',
          'zh-CN': '推出**原生自适应暗黑模式（System / Light / Dark）**：系统清算全站 360+ 处硬编码色码为语义 CSS 变量、联动 `<meta name="theme-color">` 与 Chart.js 图表配色，并新增免费免 Key 的 **OpenFreeMap Dark** 夜间底图随主题自动切换',
          ko: '**네이티브 다크 모드(시스템/라이트/다크)** 추가: 360개 이상의 인라인 색상을 시맨틱 CSS 변수로 전환하고 `<meta name="theme-color">`·Chart.js 및 무키 **OpenFreeMap Dark** 야간 지도를 자동 연동',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**全域快速指令列（`⌘K / Ctrl+K`，手機由 TopBar 搜尋鈕一鍵觸發）**與 **30 步復原／重做（`⌘Z / ⌘⇧Z`＋Toast 撤銷鈕）**：秒搜行程景點、5,341 全球機場、203 國緊急與文化指南、快速切頁，並支援即時匯率算式（如 `5000 JPY`、`120 EUR to HKD`）',
          en: 'Added **Global Command Palette (`⌘K / Ctrl+K` + mobile TopBar button)** & **30-Step Undo/Redo (`⌘Z / ⌘⇧Z` + Toast Undo)**: instant search across stops, 5,341 global airports, 203 countries, and live 22-currency conversion expressions (e.g. `5000 JPY`)',
          ja: '**コマンドパレット（`⌘K / Ctrl+K`・スマホ上部検索ボタン）**＆**30ステップ Undo/Redo（`⌘Z / ⌘⇧Z`・トースト取消）**を追加：スポット・世界5,341空港・203カ国ガイドを瞬時に検索し、`5000 JPY` などの為替換算も即表示',
          'zh-CN': '新增**全局快速命令面板（`⌘K / Ctrl+K`，手机由 TopBar 搜索钮一键触发）**与 **30 步撤销／重做（`⌘Z / ⌘⇧Z`＋Toast 撤销钮）**：秒搜行程景点、5,341 全球机场、203 国紧急与文化指南、快速切页，并支持实时汇率算式（如 `5000 JPY`）',
          ko: '**전역 명령 팔레트(`⌘K / Ctrl+K` 및 모바일 상단 검색 버튼)**와 **30단계 실행 취소/다시 실행(`⌘Z / ⌘⇧Z` + 토스트 취소)** 도입: 일정·5,341개 공항·203개국 즉시 검색 및 `5000 JPY` 실시간 환율 계산 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '升級 **Query String Deep-Link 路由（`?trip=&tab=&day=&country=&airport=`，與 `#share=` 100% 隔離）**與全站無障礙（Portal Modal Focus Trap／`Esc`／`role="dialog"`、`aria-live` Toast、Skip Link、`prefers-reduced-motion`）',
          en: 'Added **Query String Deep-Link Routing (`?trip=&tab=&day=&country=&airport=`, 100% isolated from `#share=`)** and full accessibility upgrades (dialog focus trap/`Esc`/`role="dialog"`, `aria-live` toasts, Skip-to-Content link, `prefers-reduced-motion`)',
          ja: '**Query String ディープリンク（`?trip=&tab=&day=&country=&airport=`、`#share=` と完全分離）**とアクセシビリティ強化（モーダルフォーカストラップ／`Esc`／`role="dialog"`、`aria-live`、`prefers-reduced-motion`）を実装',
          'zh-CN': '升级 **Query String Deep-Link 路由（`?trip=&tab=&day=&country=&airport=`，与 `#share=` 100% 隔离）**与全站无障碍（Portal Modal Focus Trap／`Esc`／`role="dialog"`、`aria-live` Toast、Skip Link、`prefers-reduced-motion`）',
          ko: '**Query String 딥링크 라우팅(`?trip=&tab=&day=&country=&airport=`, `#share=`와 완전 분리)** 및 접근성 업그레이드(모달 포커스 트랩/`Esc`/`role="dialog"`, `aria-live` 토스트, 본문 건너뛰기, `prefers-reduced-motion`) 적용',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '升級原生 **PWA（實體 180/192/512 PNG 及 Maskable 圖示、4 項桌面長按捷徑、Android `share_target` 解析 Google Maps 連結快速入行程）**與**合規離線出發體檢（`OfflineReadinessModal`）**，同時抽出 `appVersion.ts` 將主程式包再由 722 KB 瘦身至 ~624 KB',
          en: 'Upgraded **PWA (180/192/512 PNG & maskable icons, 4 app shortcuts, Android `share_target` Google Maps quick-add)** & **Compliant Offline Readiness Checker** (zero bulk OSM tile scraping), and split `appVersion.ts` to slim the main bundle from 722 KB down to ~624 KB',
          ja: '**PWA強化（180/192/512 PNG＆Maskableアイコン・4種ショートカット・Android `share_target` でのGoogleマップ共有スポット登録）**と**規約準拠オフライン準備チェック**を追加。さらに `appVersion.ts` 分離によりメインバンドルを722 KB→約624 KBへ軽量化',
          'zh-CN': '升级原生 **PWA（实体 180/192/512 PNG 及 Maskable 图标、4 项桌面长按快捷方式、Android `share_target` 解析 Google Maps 链接快速入行程）**与**合规离线出发体检（`OfflineReadinessModal`）**，同时抽出 `appVersion.ts` 将主包由 722 KB 进一步瘦身至 ~624 KB',
          ko: '**PWA 업그레이드(180/192/512 PNG·마스크 가능 아이콘, 앱 바로가기 4종, Android `share_target` 구글 지도 공유 빠른 추가)** 및 **규정 준수 오프라인 준비 점검** 도입, `appVersion.ts` 분리로 메인 번들 722 KB→약 624 KB 경량화',
        },
      },
    ],
  },
  {
    version: 'v4.0.0',
    date: '2026-12-31',
    title: {
      'zh-HK': '工程現代化：全站 Strict TypeScript、模組化拆分、按需載入與自動化測試／CI 門檻',
      en: 'Engineering Modernization: Strict TypeScript, Modular Split, Lazy Loading & Automated Test/CI Gates',
      ja: 'エンジニアリング刷新：Strict TypeScript・モジュール分割・遅延読み込み・自動テスト/CIゲート',
      'zh-CN': '工程现代化：全站 Strict TypeScript、模块化拆分、按需加载与自动化测试／CI 门槛',
      ko: '엔지니어링 현대화: Strict TypeScript, 모듈 분리, 지연 로딩, 자동 테스트/CI 게이트',
    },
    items: [
      {
        type: 'improve',
        text: {
          'zh-HK': '全站 `src/` 遷移至 **Strict TypeScript**（`.ts/.tsx`，`tsc --noEmit` 零錯誤、零 `any`），新增集中領域型別 `src/types/travel.ts`',
          en: 'Migrated all of `src/` to **Strict TypeScript** (`.ts/.tsx`, zero `tsc --noEmit` errors, zero `any`) with shared domain types in `src/types/travel.ts`',
          ja: '`src/` 全体を **Strict TypeScript** に移行（`tsc --noEmit` エラー0、`any` 0）。共通ドメイン型を `src/types/travel.ts` に集約',
          'zh-CN': '全站 `src/` 迁移至 **Strict TypeScript**（`.ts/.tsx`，`tsc --noEmit` 零错误、零 `any`），新增集中领域类型 `src/types/travel.ts`',
          ko: '`src/` 전체를 **Strict TypeScript**로 마이그레이션(`tsc --noEmit` 오류 0, `any` 0), 공용 도메인 타입 `src/types/travel.ts` 추가',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '拆分 `App` 與 `JapanMapCanvas` 為模組與 Hooks，並以 `React.lazy` + `Suspense` 按需載入面板、彈窗與地圖；主程式包由約 1.5 MB 降至約 0.7 MB，語言包與 CJK 字型僅載入當前語言',
          en: 'Split `App` and `JapanMapCanvas` into modules/hooks and lazy-load panels, modals and the map with `React.lazy` + `Suspense`; main bundle cut from ~1.5 MB to ~0.7 MB, locale packs and CJK fonts load only for the active language',
          ja: '`App` と `JapanMapCanvas` をモジュール/フックに分割し、パネル・モーダル・地図を `React.lazy` で遅延読み込み。メインバンドルは約1.5MB→約0.7MB、言語パックとCJKフォントは使用言語のみ読み込み',
          'zh-CN': '拆分 `App` 与 `JapanMapCanvas` 为模块与 Hooks，并以 `React.lazy` + `Suspense` 按需加载面板、弹窗与地图；主包由约 1.5 MB 降至约 0.7 MB，语言包与 CJK 字体仅加载当前语言',
          ko: '`App`과 `JapanMapCanvas`를 모듈/훅으로 분리하고 `React.lazy`로 패널·모달·지도를 지연 로딩. 메인 번들 약 1.5MB→약 0.7MB, 언어 팩과 CJK 폰트는 현재 언어만 로드',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增 **Vitest** 單元測試（23 項）與嚴格 oxlint；GitHub Actions 部署前依序執行 `typecheck → lint → check:i18n → test → build`',
          en: 'Added **Vitest** unit tests (23) and strict oxlint; GitHub Actions now runs `typecheck → lint → check:i18n → test → build` before deploying',
          ja: '**Vitest** ユニットテスト（23件）と厳格な oxlint を追加。GitHub Actions はデプロイ前に `typecheck → lint → check:i18n → test → build` を実行',
          'zh-CN': '新增 **Vitest** 单元测试（23 项）与严格 oxlint；GitHub Actions 部署前依次执行 `typecheck → lint → check:i18n → test → build`',
          ko: '**Vitest** 단위 테스트(23개)와 엄격한 oxlint 추가. GitHub Actions는 배포 전 `typecheck → lint → check:i18n → test → build` 실행',
        },
      },
      {
        type: 'fix',
        text: {
          'zh-HK': '修正相片足跡國家判定（以最小多邊形優先，香港／澳門／新加坡不再被誤判為鄰近大國）及相片行程線上補全逾時參數錯置',
          en: 'Fixed photo-footprint country detection (smallest polygon wins, so HK/MO/SG no longer resolve to larger neighbours) and a swapped-argument bug in online photo-trip enrichment timeouts',
          ja: '写真足跡の国判定を修正（最小ポリゴン優先で香港/マカオ/シンガポールが隣接大国に誤判定されない）、オンライン補完のタイムアウト引数の取り違えも修正',
          'zh-CN': '修正照片足迹国家判定（最小多边形优先，香港／澳门／新加坡不再被误判为邻近大国）及照片行程在线补全超时参数错置',
          ko: '사진 발자취 국가 판정 수정(가장 작은 폴리곤 우선으로 홍콩/마카오/싱가포르 오판 방지) 및 온라인 보강 타임아웃 인자 순서 오류 수정',
        },
      },
    ],
  },
  {
    version: 'v3.3.0',
    date: '2026-12-31',
    title: {
      'zh-HK': '一鍵護照分享卡 PNG、MapLibre 旅途軌跡動畫、圖文相片回憶書 PDF 與旅伴回憶包',
      en: 'Canvas 2D Travel Pass PNGs, MapLibre Trip Replay Film, Memories Photo Book PDF & Buddy .zip Exchange',
      ja: 'Canvas 2D シェアカードPNG・MapLibre旅軌跡アニメーション・思い出フォトブックPDF＆旅仲間zip交換',
      'zh-CN': '一键护照分享卡 PNG、MapLibre 旅途轨迹动画、图文照片回忆书 PDF 与旅伴回忆包',
      ko: 'Canvas 2D 여권 공유 카드 PNG, MapLibre 여행 리플레이 영상, 포토 추억록 PDF & 동행 .zip 교환',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**純瀏覽器 Canvas 2D 護照／旅程分享卡生成器（`PassportShareModal`）**：支援 `9:16`（IG Story / WhatsApp 狀態）與 `1:1`（貼文）高解析度 PNG、深藍護照／復古米紙雙主題、終身護照卡（離線繪製 181 國世界地圖點亮足跡＋國旗＋復古手蓋印章）與單趟旅程通行證（支援 4 格相片拼貼與預設隱藏花費開關），支援一鍵下載及原生 `Web Share API` 分享',
          en: 'Added **pure Canvas 2D Travel Pass PNG generator (`PassportShareModal`)**: renders HD `1080×1920` (9:16 Story) & `1080×1080` (1:1 Post) cards in Passport Navy or Vintage Cream themes across Lifetime Passport mode (181-country vector world map + flags + tilted stamps) and Trip Pass mode (4-photo local collage + privacy-first expense toggle), with 1-tap PNG download & native `Web Share API`',
          ja: '**純ブラウザ Canvas 2D シェアカード生成（`PassportShareModal`）**を追加：9:16 ストーリー＆1:1 投稿の高解像度PNG、ネイビー／ヴィンテージ紙の2テーマ、生涯パスポート（181地域世界地図＋国旗＋スタンプ）＆単一旅パス（4枚写真コラージュ＋支出表示切替）に対応し、PNG保存と `Web Share API` 共有を実現',
          'zh-CN': '新增**纯浏览器 Canvas 2D 护照／旅程分享卡生成器（`PassportShareModal`）**：支持 `9:16`（Story / 动态）与 `1:1`（贴文）高清 PNG、深蓝护照／复古米纸双主题、终身护照卡（离线绘制 181 国世界地图点亮足迹＋国旗＋复古手盖印章）与单趟旅程通行证（支持 4 格照片拼贴与默认隐藏花费开关），支持一键下载及原生分享',
          ko: '**순수 브라우저 Canvas 2D 여권/여행 공유 카드(`PassportShareModal`)** 추가: 9:16 스토리·1:1 피드 고화질 PNG, 네이비·빈티지 크림 2종 테마, 평생 여권(181개국 지도·국기·스탬프) 및 단일 여행 패스(4컷 사진 콜라주·지출 표시 토글), PNG 저장 및 `Web Share API` 공유 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增 **MapLibre 旅途軌跡動態回放（`TripReplayOverlay`）**：由數位護照或地圖工具列一鍵啟動相機沿每日景點平滑飛行回放（支援 `1x / 2x` 倍速、暫停／前後跳站與復古印章同步彈出），支援瀏覽器原生 `MediaRecorder` 匯出 `.webm` 回放短片（不支援環境自動降級提示）',
          en: 'Added **MapLibre Camera Fly-Through Trip Replay (`TripReplayOverlay`)**: launches from Passport or Map toolbar to smoothly fly through every stop in sequence (`1x / 2x` speed, play/pause, prev/next, synced vintage stamp + photo card) with optional native `MediaRecorder` `.webm` clip export and graceful fallback',
          ja: '**MapLibre 旅軌跡カメラリプレイ（`TripReplayOverlay`）**を搭載：パスポート画面・地図ツールバーからワンタップで各スポットを順番に滑らか飛行（1x/2x速度・一時停止・前後移動・スタンプ＆写真連動表示）し、対応ブラウザでは `.webm` 動画録画保存にも対応',
          'zh-CN': '新增 **MapLibre 旅途轨迹动态回放（`TripReplayOverlay`）**：由数字护照或地图工具栏一键启动相机沿每日景点平滑飞行回放（支持 `1x / 2x` 倍速、暂停／前后跳站与复古印章同步弹出），支持浏览器原生 `MediaRecorder` 导出 `.webm` 回放短片',
          ko: '**MapLibre 여행 경로 비행 리플레이(`TripReplayOverlay`)** 탑재: 여권 또는 지도 툴바에서 일정 순회 비행 재생(1x/2x 배속, 일시정지, 이전/다음, 스탬프·사진 카드 연동) 및 지원 브라우저 `.webm` 녹화 내보내기 제공',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '升級 `@react-pdf/renderer` 支援**圖文相片回憶書 PDF 模式（`exportTripPhotoBookPdf`）**：產出含深藍護照封面、復古印章標記、旅程心得與本機 IndexedDB 相片格之可自印 A4 回憶書，與既有「行前攻略手冊 PDF」並列選擇',
          en: 'Upgraded lazy `@react-pdf/renderer` with **A4 Memories Photo Book PDF mode (`exportTripPhotoBookPdf`)**: generates a printable photo book with Passport Cover, ink-styled stamp badges, memory notes, and embedded local IndexedDB photos alongside the existing pre-trip Travel Booklet PDF',
          ja: '遅延読込の `@react-pdf/renderer` に **A4 思い出フォトブック PDF モード（`exportTripPhotoBookPdf`）**を追加：パスポート風表紙・スタンプバッジ・感想メモ・端末内写真グリッドを無料書き出し可能',
          'zh-CN': '升级 `@react-pdf/renderer` 支持**图文照片回忆书 PDF 模式（`exportTripPhotoBookPdf`）**：生成含深蓝护照封面、复古印章标记、旅程心得与本机 IndexedDB 照片格的可自印 A4 回忆书，与既有“行前攻略手册 PDF”并列选择',
          ko: '지연 로드 `@react-pdf/renderer`에 **A4 포토 추억록 PDF 모드(`exportTripPhotoBookPdf`)** 추가: 여권 스타일 표지·스탬프 배지·추억 메모·로컬 IndexedDB 사진 그리드를 인쇄용 A4 PDF로 무료 출력',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**零伺服器旅伴回憶交換包（`.gtp-memories.zip`）**：複用已安裝的 `fflate` 將本趟旅程的 `stamps`、`photoFootprints` 與縮圖打包成輕量單檔供 AirDrop／WhatsApp 傳送，匯入時自動去重無損合併並還原縮圖至本機 IndexedDB，同步完成專案 Skill 審核更新',
          en: 'Added **Zero-Server Buddy Memories Archive (`.gtp-memories.zip`)** powered by lazy `fflate`: packages trip `stamps`, `photoFootprints`, and thumbnails for offline AirDrop / WhatsApp exchange with deduplicated merge and IndexedDB media restoration, plus full project skill audit sync',
          ja: '遅延読込の `fflate` による**サーバー不要の旅仲間思い出交換パック（`.gtp-memories.zip`）**を追加：スタンプ・写真足跡・サムネイルを単一zip化し、重複排除マージ＆IndexedDB復元に対応',
          'zh-CN': '新增**零服务器旅伴回忆交换包（`.gtp-memories.zip`）**：复用已安装的 `fflate` 将本趟旅程的 `stamps`、`photoFootprints` 与缩略图打包成轻量单档供微信／AirDrop 传送，导入时自动去重无损合并并还原缩略图至本机 IndexedDB，同步完成项目 Skill 审核更新',
          ko: '지연 로드 `fflate` 기반 **서버 없는 동행 추억 교환 패키지(`.gtp-memories.zip`)** 추가: 스탬프·사진 발자국·썸네일을 단일 zip으로 주고받아 중복 제거 병합 및 로컬 IndexedDB 복원 지원',
        },
      },
    ],
  },
  {
    version: 'v3.2.0',
    date: '2026-12-31',
    title: {
      'zh-HK': '相簿 EXIF 智慧聚類發現旅程、跨年度旅行年曆與離線登機證卡夾',
      en: 'Smart EXIF Photo-to-Trip Discovery, Cross-Year Travel Calendar & Offline Boarding Pass Wallet',
      ja: '写真EXIF自動クラスタリング・年間トラベルカレンダー＆オフライン搭乗券ウォレット',
      'zh-CN': '相册 EXIF 智能聚类发现旅程、跨年度旅行年历与离线登机牌卡夹',
      ko: '사진 EXIF 자동 여행 발견, 연도별 여행 캘린더 & 오프라인 탑승권 지갑',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**相簿 EXIF 智慧聚類精靈（`PhotoTripDiscoveryModal`）**：純本機瀏覽器一次讀取多張相片（絕不上傳雲端），依 `48 小時` 時間間隔或 `300 公里` 地理跳躍自動拆分過往旅程、同日 `350 公尺` 內合併為護照印章，並為遺失 GPS 的相片（如 WhatsApp／聊天軟件接收）於 `4 小時` 內按時間軸智慧補位，優先使用 181 國邊界＋5,341 機場＋地標離線免費命名，支援一鍵「建立為新回憶旅程」或「合併印章進目前旅程」',
          en: 'Added **Smart Photo-to-Trip EXIF Discovery (`PhotoTripDiscoveryModal`)**: 100% local in-browser batch EXIF scan (zero cloud uploads) that splits candidate trips across >48h gaps or >300 km jumps, merges same-day spots within 350m into passport stamps, temporally interpolates missing-GPS photos (e.g. WhatsApp) within 4 hours, resolves place names offline via bundled 181-country polygons + 5,341 airports + landmarks (with optional keyless Photon refine), and imports as new memory trips or merges into the active trip',
          ja: '**写真EXIF自動クラスタリング（`PhotoTripDiscoveryModal`）**を新設：端末内のみで複数写真を一括解析し、48時間超・300km超移動で旅を自動分割、同日350m以内をスタンプ統合、GPS無し写真も前後4時間内の時間軸から自動補完。オフライン地名解決（181地域＋5,341空港）で新規思い出旅程作成または現在旅程への統合に対応',
          'zh-CN': '新增**相册 EXIF 智能聚类向导（`PhotoTripDiscoveryModal`）**：纯本机浏览器一次读取多张照片（绝不上传云端），按 `48 小时` 时间间隔或 `300 公里` 地理跳跃自动拆分过往旅程、同日 `350 米` 内合并为护照印章，并为丢失 GPS 的照片（如微信／WhatsApp 接收）在 `4 小时` 内按时间轴智能补位，优先离线免费命名，支持一键创建新回忆旅程或合并印章进当前旅程',
          ko: '**사진 EXIF 자동 여행 발견(`PhotoTripDiscoveryModal`)** 추가: 100% 기기 내 로컬 EXIF 스캔으로 48시간·300km 기준 자동 여행 분리, 350m 내 스팟 스탬프 통합, 4시간 내 GPS 미포함 사진 시간축 자동 보완 및 오프라인 지명 해결(181개국·5,341 공항) 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '於數位旅遊護照新增第三子分頁**跨年度旅行年曆（`TravelCalendarView`）**：支援跨年份切換、12 個月出遊色塊格子、年度旅程／出遊天數／造訪國家／最活躍月份統計與居住地排除開關，點選任一月份旅程卡片即可直達切換',
          en: 'Added **Cross-Year Travel Calendar (`TravelCalendarView`)** as the 3rd sub-tab inside Digital Travel Passport: year switcher, 12-month visual travel cards, annual stats (trips, days, countries, peak month), home-country exclusion sync, and 1-tap trip switching',
          ja: 'デジタル旅パスポート第3タブに**年間トラベルカレンダー（`TravelCalendarView`）**を追加：年切替・12ヶ月カード表示・年間統計（旅行数・日数・訪問国・最多月）・居住国除外連動とワンタップ旅程切替に対応',
          'zh-CN': '于数字旅游护照新增第三子分页**跨年度旅行年历（`TravelCalendarView`）**：支持跨年份切换、12 个月出游色块格子、年度旅程／出游天数／造访国家／最活跃月份统计与居住地排除开关，点选任一月份旅程卡片即可直达切换',
          ko: '디지털 여행 여권 3번째 탭에 **연도별 여행 캘린더(`TravelCalendarView`)** 추가: 연도 전환, 12개월 카드, 연간 통계(여행 수·일수·국가·최다 여행 월), 거주 국가 제외 연동 및 원탭 여행 전환 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**離線登機證卡夾（`BoardingPassModal`）**：於航班表單與航班卡片支援填寫座位／登機組別並本機附加高解析度登機證 QR 截圖（存於 Dexie IndexedDB `boarding_pass`），行程頁與航班頁一鍵開啟純白高對比全螢幕掃碼檢視器，機場離線也能秒開使用',
          en: 'Added **Offline Boarding Pass Wallet (`BoardingPassModal`)**: attach seat/boarding group & crisp local QR/barcode screenshots directly on trip flights (stored in Dexie IndexedDB `boarding_pass`), accessible via a 1-tap high-contrast white full-screen scanner view from both Aviation Hub and Itinerary flight cards',
          ja: '**オフライン搭乗券ウォレット（`BoardingPassModal`）**を新設：座席・搭乗グループ入力と高解像度QRスクリーンショットの端末内保存に対応し、フライト画面・旅程カードの双方からワンタップで白背景高コントラスト表示が可能',
          'zh-CN': '新增**离线登机牌卡夹（`BoardingPassModal`）**：于航班表单与航班卡片支持填写座位／登机组别并本机附加高分辨率登机牌二维码截图（存于 Dexie IndexedDB `boarding_pass`），行程页与航班页一键开启纯白高对比全屏扫码查看器，机场离线也能秒开使用',
          ko: '**오프라인 탑승권 지갑(`BoardingPassModal`)** 신설: 좌석·탑승 그룹 입력과 고해상도 QR 스크린샷 로컬 저장을 지원하며 항공 허브 및 일정 카드에서 원탭 고대비 흰 배경 스캐너 뷰로 오프라인 즉시 표시',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '將本機 IndexedDB `mediaBlobs` 容量上限擴充至 **600 張**並於護照設定頁加入媒體庫用量顯示與一鍵「清理未引用縮圖」功能，同步更新專案 Skill `travel-passport-memories`',
          en: 'Expanded local IndexedDB `mediaBlobs` cap to **600 items** with storage telemetry and 1-tap "Clean Unused Media" orphan pruning inside Passport World settings, and updated `travel-passport-memories` skill',
          ja: 'ローカル IndexedDB `mediaBlobs` 上限を **600件** に拡大し、容量表示と未使用画像のワンタップ整理機能を追加（`travel-passport-memories` スキル同期済）',
          'zh-CN': '将本机 IndexedDB `mediaBlobs` 容量上限扩充至 **600 张**并于护照设置页加入媒体库用量显示与一键“清理未引用缩略图”功能，同步更新项目 Skill `travel-passport-memories`',
          ko: '로컬 IndexedDB `mediaBlobs` 한도를 **600개**로 확장하고 여권 설정에 용량 표시 및 미사용 썸네일 원탭 정리 기능을 추가(`travel-passport-memories` 스킬 동기화)',
        },
      },
    ],
  },
  {
    version: 'v3.1.0',
    date: '2026-12-31',
    title: {
      'zh-HK': '數位旅遊護照與原生 3D 地球儀：可自訂手蓋 SVG 印章、GPS 現場打卡與已訪國家足跡',
      en: 'Digital Travel Passport & Native 3D Globe: Custom SVG Stamps, GPS Check-in & Visited Countries Footprint',
      ja: 'デジタル旅パスポート＆3D地球儀：カスタムSVGスタンプ・GPS現場チェックイン・訪問国ハイライト',
      'zh-CN': '数字旅游护照与原生 3D 地球仪：可自定义手盖 SVG 印章、GPS 现场打卡与已访国家足迹',
      ko: '디지털 여행 여권 & 3D 지구본: 커스텀 SVG 스탬프, GPS 현장 체크인 및 방문 국가 하이라이트',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**數位旅遊護照中心（`TravelPassportPanel`）與全可自訂復古手蓋 SVG 印章**：支援 4 種外框（圓形／橢圓／方框／盾牌）、6 種經典印泥色、32 款精選地點圖示與手蓋傾斜角微調；支援一鍵「從本行程匯入景點印章」、現場 GPS 定位驗證（500m 實地抵達徽章）及純本機相片回憶附加（零帳號、絕不上傳雲端）',
          en: 'Added **Digital Travel Passport (`TravelPassportPanel`) & fully customizable vintage SVG Stamps**: 4 frame shapes (Circle / Oval / Rect / Shield), 6 vintage ink colors, 32 place icons & hand-stamped tilt control — with 1-tap import from trip stops, live 500m GPS verification, and local-only IndexedDB stamp photos (zero sign-up, zero cloud uploads)',
          ja: '**デジタル旅パスポート（`TravelPassportPanel`）＆完全カスタム SVG スタンプ**を新設：4種類の枠・6色のインク・32種のアイコン・角度調整に対応し、旅程スポットからの一括作成・500m以内 GPS 現地認証・端末内写真添付（アカウント不要・クラウド送信ゼロ）を実現',
          'zh-CN': '新增**数字旅游护照中心（`TravelPassportPanel`）与全可自定义复古手盖 SVG 印章**：支持 4 种外框（圆形／椭圆／方框／盾牌）、6 种经典印泥色、32 款精选地点图标与手盖倾斜角微调；支持一键“从本行程导入景点印章”、现场 GPS 定位验证（500m 实地抵达徽章）及纯本机照片回忆附加（零账号、绝不上传云端）',
          ko: '**디지털 여행 여권(`TravelPassportPanel`) 및 완전 커스텀 SVG 스탬프** 신설: 4가지 프레임·6가지 잉크·32종 아이콘·기울기 조절 지원, 일정 일괄 가져오기·500m 이내 GPS 현장 인증·기기 내 사진 첨부(계정 불필요·클라우드 업로드 없음)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '啟用 **MapLibre 原生 3D 旋轉地球儀（`setProjection({ type: "globe" })`）** 與按需懶載入 **181 國離線世界邊界庫**（`global-world-countries.json`，約 45 KB gzip，特別補齊香港／澳門／新加坡／馬爾代夫等精簡多邊形），自動以綠色點亮已訪國家、琥珀色標註規劃中旅程國家，並於 3D 地球表面同步呈現跨洲大圓航線',
          en: 'Enabled **native MapLibre 3D Spinning Globe (`setProjection({ type: "globe" })`)** with lazy-loaded **181-country Natural Earth 110m boundaries** (`global-world-countries.json`, ~45 KB gzip, including HK / MO / SG / MV), highlighting visited countries in emerald, planned trips in amber, and intercontinental great-circle arcs across the globe',
          ja: '**MapLibre ネイティブ 3D 地球儀投影**および遅延読込の**世界181地域ポリゴン（約45 KB gzip、香港・マカオ・シンガポール等も補完）**を搭載。訪問済の国をエメラルド、予定中の国をアンバーで彩り、3D地球上に大圏フライト航路を描画',
          'zh-CN': '启用 **MapLibre 原生 3D 旋转地球仪（`setProjection({ type: "globe" })`）** 与按需懒加载 **181 国离线世界边界库**（`global-world-countries.json`，约 45 KB gzip，特别补齐香港／澳门／新加坡／马尔代夫等精简多边形），自动以绿色点亮已访国家、琥珀色标注规划中旅程国家，并于 3D 地球表面同步呈现跨洲大圆航线',
          ko: '**MapLibre 네이티브 3D 지구본 투영** 및 지연 로드 **181개국 경계 데이터**(~45 KB gzip, 홍콩·마카오·싱가포르 등 포함) 탑재 — 방문 국가는 에메랄드, 계획 여행 국가는 앰버로 강조하고 3D 지구본 위에 대권 항로를 표시',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**跨旅程世界覆蓋率統計（已訪國家／195 國）、居住地排除開關（`homeCountry` / `includeHomeInStats`）與 203 國過往足跡補登**，並於行程景點卡與詳情抽屜加入一鍵「打卡蓋章」按鈕',
          en: 'Added **lifetime world coverage tracker (visited / 195), home country exclusion toggle (`homeCountry` / `includeHomeInStats`), and 203-territory manual past-country picker**, plus 1-tap "Stamp Check-in" buttons on itinerary stops & detail drawer',
          ja: '**生涯訪問国カバレッジ（/195カ国）・居住国の集計除外スイッチ・203地域の過去訪問国追加**を搭載し、旅程カードと詳細ドロワーにワンタップ「スタンプ押印」ボタンを追加',
          'zh-CN': '新增**跨旅程世界覆盖率统计（已访国家／195 国）、居住地排除开关（`homeCountry` / `includeHomeInStats`）与 203 国过往足迹补登**，并于行程景点卡与详情抽屉加入一键“打卡盖章”按钮',
          ko: '**평생 방문 국가 커버리지(/195개국), 거주 국가 제외 토글 및 203개 지역 과거 방문 국가 추가** 기능을 도입하고 일정 카드·상세 드로어에 원탭 "체크인 스탬프" 버튼을 추가',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '新增獨立專案 Skill `travel-passport-memories` 規範數位護照資料模型與隱私邊界，並同步將 `stamps` 與 `flights` 納入行程快照備份',
          en: 'Added dedicated workspace skill `travel-passport-memories` documenting passport schema & local-first privacy invariants, and included `stamps` & `flights` inside trip revision snapshots',
          ja: '専用スキル `travel-passport-memories` を新設し、旅スナップショットに `stamps`・`flights` を統合',
          'zh-CN': '新增独立项目 Skill `travel-passport-memories` 规范数字护照数据模型与隐私边界，并同步将 `stamps` 与 `flights` 纳入行程快照备份',
          ko: '독립 프로젝트 스킬 `travel-passport-memories`를 신설하고 여행 스냅샷에 `stamps`와 `flights`를 포함',
        },
      },
    ],
  },
  {
    version: 'v3.0.0',
    date: '2026-12-30',
    title: {
      'zh-HK': 'Global Travel Pro v3.0.0 正式版：免 Key 實時 ADS-B 雷達、adsbdb 機型／航線解析、可編輯行程航班與大圓航線',
      en: 'Global Travel Pro v3.0.0: Keyless Live ADS-B Radar, adsbdb Aircraft & Route Inspector, Editable Trip Flights & Great-Circle Arcs',
      ja: 'Global Travel Pro v3.0.0 正式版：無料 ADS-B レーダー・adsbdb 機材＆路線照会・旅程フライト編集・大圏航路',
      'zh-CN': 'Global Travel Pro v3.0.0 正式版：免 Key 实时 ADS-B 雷达、adsbdb 机型／航线解析、可编辑行程航班与大圆航线',
      ko: 'Global Travel Pro v3.0.0 정식 출시: 무료 ADS-B 레이더, adsbdb 기종·노선 분석, 여행 항공편 편집 및 대권 항로',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**免 API Key 實時 ADS-B 空域雷達**（OpenSky Network CORS 圖層，預設關閉以節省流量；地圖與航班頁同步開關，限距 4.5°×4.5°、30 秒節流＋HTTP 429 90 秒優雅冷卻，SVG 航向旋轉飛機圖釘按爬升／巡航／下降／地面著色），點擊高空飛機即時串接 **adsbdb.com** 顯示真機照片、機型、機身註冊號、所屬航司與實際執飛航線',
          en: 'Added **Keyless Live ADS-B Airspace Radar** (OpenSky Network CORS layer, off by default, 4.5°×4.5° cap, 30s throttle + 90s HTTP 429 graceful cooldown, heading-rotated color-coded SVG aircraft pins); tapping any aircraft queries **adsbdb.com** for live photo, exact model, registration, owner & route',
          ja: '**APIキー不要リアルタイム ADS-B 空域レーダー**（OpenSky Network、初期OFF・4.5°×4.5°制限・30秒スロットル・429時90秒クールダウン、方位回転SVGマーカー）を追加。航空機タップで **adsbdb.com** から実機写真・機材・レジ番・運航路線を即時取得',
          'zh-CN': '新增**免 API Key 实时 ADS-B 空域雷达**（OpenSky Network CORS 图层，默认关闭以节省流量；地图与航班页同步开关，限距 4.5°×4.5°、30 秒节流＋HTTP 429 90 秒优雅冷却，SVG 航向旋转飞机图钉按爬升／巡航／下降／地面着色），点击高空飞机实时串接 **adsbdb.com** 显示真机照片、机型、机身注册号、所属航司与实际执飞航线',
          ko: '**무료 실시간 ADS-B 공역 레이더**(OpenSky Network, 기본 꺼짐, 4.5°×4.5° 제한, 30초 스로틀·429 90초 쿨다운, 방위 회전 SVG 마커) 추가 — 항공기 탭 시 **adsbdb.com**으로 실기 사진·기종·등록번호·노선 즉시 조회',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**地圖大圓航線 GPU 圖層**（球面 SLERP 演算法支援跨國際換日線無縫分段，自動繪製旅程航班與 `adsbdb` 速查航線弧線，並支援一鍵縮放檢視完整航線）',
          en: 'Added **GPU Great-Circle Flight Arcs layer** (antimeridian-safe spherical SLERP splitting across ±180°, automatically plotting trip flights and live `adsbdb` lookup routes with 1-tap fit-arc camera zoom)',
          ja: '**GPU 大圏フライト航路レイヤー**を追加（日付変更線±180°を安全分割する球面 SLERP 補間により旅程便・`adsbdb` 照会路線を曲線描画し、ワンタップ全体表示に対応）',
          'zh-CN': '新增**地图大圆航线 GPU 图层**（球面 SLERP 算法支持跨国际换日线无缝分段，自动绘制旅程航班与 `adsbdb` 速查航线弧线，并支持一键缩放查看完整航线）',
          ko: '**GPU 대권 비행 항로 레이어** 추가(날짜변경선 ±180° 안전 분할 구면 SLERP 보간으로 여행 항공편과 `adsbdb` 조회 노선을 곡선 표시하고 원탭 전체 보기 지원)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '全面升級**可編輯旅程航班管理與 232 款商用客機百科**：支援新增／編輯／刪除航班狀態（預計準點／準點／登機中／延誤＋分鐘數／已取消／已降落）、客運大樓、閘口、執飛型號與訂位代號，同步呈現於行程卡片並寫入 `.ics` 行事曆匯出；另提供離線 232 機種座位／艙等佈局／巡航速度／航程檢索及 `adsbdb` 機身註冊號實時查詢',
          en: 'Upgraded **Editable Trip Flights & 232-Aircraft Encyclopedia**: add/edit/delete trip flights with status badges (On Time / Boarding / Delayed +XXm / Cancelled / Landed), terminal, gate, aircraft model & PNR — synced to Itinerary card & `.ics` calendar export — plus offline 232-model specs and live `adsbdb` tail-registration lookup',
          ja: '**旅程フライト編集機能＆232機種旅客機カタログ**を実装：運航ステータス（定刻・搭乗中・遅延＋分・欠航・到着済）・ターミナル・ゲート・機材・予約番号を編集でき、旅程カードおよび `.ics` カレンダー出力と自動連携。232機種の座席・配列・航続距離オフライン検索と `adsbdb` レジ番照会も搭載',
          'zh-CN': '全面升级**可编辑旅程航班管理与 232 款商用客机百科**：支持新增／编辑／删除航班状态（预计准点／准点／登机中／延误＋分钟数／已取消／已降落）、航站楼、登机口、执飞型号与订位代号，同步呈现于行程卡片并写入 `.ics` 日历导出；另提供离线 232 机种座位／舱等布局／巡航速度／航程检索及 `adsbdb` 机身注册号实时查询',
          ko: '**편집 가능한 여행 항공편 관리 및 232종 여객기 백과** 업그레이드: 운항 상태(정시·탑승 중·지연+분·결항·도착)·터미널·게이트·기종·예약번호를 추가/편집해 일정 카드 및 `.ics` 캘린더 내보내기에 동기화하고 232종 기종 오프라인 검색 및 `adsbdb` 등록번호 조회 제공',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '完成 Global Travel Pro 四階段全球化路線圖（`v2.3.0` → `v3.0.0`），並同步校準專案 Skills（`global-aviation-pipeline`、`travel-webapp-architecture`）與 5 語系完整 parity',
          en: 'Completed the 4-phase Global Travel Pro roadmap (`v2.3.0` → `v3.0.0`) with synchronized workspace skills (`global-aviation-pipeline`, `travel-webapp-architecture`) and strict 5-locale parity',
          ja: 'Global Travel Pro 全4フェーズのグローバル化ロードマップ（`v2.3.0` → `v3.0.0`）を完了し、ワークスペーススキルと5言語パリティを同期',
          'zh-CN': '完成 Global Travel Pro 四阶段全球化路线图（`v2.3.0` → `v3.0.0`），并同步校准项目 Skills（`global-aviation-pipeline`、`travel-webapp-architecture`）与 5 语系完整 parity',
          ko: 'Global Travel Pro 4단계 글로벌 로드맵(`v2.3.0` → `v3.0.0`) 완료 및 프로젝트 스킬·5개 언어 완전 동기화',
        },
      },
    ],
  },
  {
    version: 'v2.5.0',
    date: '2026-12-30',
    title: {
      'zh-HK': 'Phase 3 全球機場資訊中心：5,341 座離線商業機場、跑道海拔百科、起降氣象風險與地圖圖層',
      en: 'Phase 3 Global Airports Hub: 5,341 Offline Airports, Runways & Elevation, Live Weather Risk & Map Layer',
      ja: 'Phase 3 世界空港ハブ：5,341 商業空港オフラインDB・滑走路／標高・気象リスク判定・空港マップレイヤー',
      'zh-CN': 'Phase 3 全球机场信息中心：5,341 座离线商业机场、跑道海拔百科、起降气象风险与地图图层',
      ko: 'Phase 3 글로벌 공항 허브: 5,341개 오프라인 상업 공항, 활주로·고도, 기상 위험 및 지도 레이어',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '內建 **5,341 座全球商業客運機場**（OurAirports Public Domain，含 1,169 國際樞紐／3,407 中型／765 支線，按需分塊 264 KB gzip）與 **783 間活躍航司、232 種機型規格**（OpenFlights）；支援 IATA／ICAO／中英文城市與百大樞紐別名（如香港、成田、羽田、希斯洛、重慶）0ms 離線模糊搜尋',
          en: 'Bundled **5,341 global commercial airports** (OurAirports Public Domain, lazy 264 KB gzip chunk) + **783 active airlines & 232 aircraft specs** (OpenFlights) with 0ms offline fuzzy search across IATA, ICAO, city & multi-language hub aliases',
          ja: '**世界5,341商業空港**（OurAirports、遅延読込 264 KB gzip）および **783航空会社・232機材仕様**（OpenFlights）を収録。IATA／ICAO／都市名／日英中ハブ別名での 0ms オフライン検索を実現',
          'zh-CN': '内置 **5,341 座全球商业客运机场**（OurAirports Public Domain，含 1,169 国际枢纽／3,407 中型／765 支线，按需分块 264 KB gzip）与 **783 家活跃航司、232 种机型规格**（OpenFlights）；支持 IATA／ICAO／中英文城市与百大枢纽别名 0ms 离线模糊搜索',
          ko: '**전 세계 5,341개 상업 공항**(OurAirports, 264 KB gzip 지연 청크) 및 **783개 항공사·232종 항공기 사양**(OpenFlights) 탑재 — IATA/ICAO/도시명·다국어 허브 별칭 0ms 오프라인 검색 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**機場即時氣象與起降風險判讀**（Open-Meteo 免 Key 查詢）：即時顯示氣溫、風速／陣風方位、能見度與降雪降雨，自動標註低／中／高起降延誤氣象風險，並提供 Flightradar24 延誤指數、FlightAware 單機場／全球延誤取消總榜與機場官網 FIDS 一鍵直達（絕不捏造班次延誤數字）',
          en: 'Added **live airport weather & flight operational risk** (keyless Open-Meteo wind/gusts/visibility/snowfall assessment with Low/Moderate/High alerts) plus 1-tap links to Flightradar24 airport delay boards, FlightAware MiseryMap & official airport FIDS',
          ja: '**空港リアルタイム気象＆離着陸リスク判定**（APIキー不要 Open-Meteo：気温・風速／突風・視程・降雪から低／中／高リスクを自動評価）および FR24／FlightAware 遅延ボード・空港公式 FIDS への即リンクを追加',
          'zh-CN': '新增**机场实时气象与起降风险判读**（Open-Meteo 免 Key 查询）：实时显示气温、风速／阵风方位、能见度与降雪降雨，自动标注低／中／高起降延误气象风险，并提供 Flightradar24、FlightAware 全球延误取消总榜与机场官网 FIDS 一键直达',
          ko: '**공항 실시간 날씨 및 이착륙 기상 위험 판독**(무료 Open-Meteo 풍속·돌풍·시정·강설 기반 낮음/주의/높음 경보) 및 FR24/FlightAware 지연 보드·공항 공식 FIDS 바로가기 추가',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '於 MapLibre 互動地圖新增可開關**「全球商業機場」SVG 標記圖層**（緯度二分搜尋 O(log N)、隨縮放分級顯示大／中／小型機場，點擊圖釘可直達 FR24／FlightAware 或跳回機場中心檢視完整跑道與氣象）',
          en: 'Added toggleable **Global Airports SVG marker layer** on MapLibre GL JS (O(log N) latitude binary search, zoom-tiered L/M/S filtering, and 2-way popup handoff to Airport Hub)',
          ja: 'MapLibre 地図にオン／オフ可能な**「世界商業空港」SVG マーカーレイヤー**を追加（緯度二分探索による高速描画・ズーム連動フィルタ・ポップアップから空港詳細へ直接遷移）',
          'zh-CN': '于 MapLibre 互动地图新增可开关**“全球商业机场”SVG 标记图层**（纬度二分搜索 O(log N)、随缩放分级显示大／中／小型机场，点击图钉可直达 FR24／FlightAware 或跳回机场中心查看完整跑道与气象）',
          ko: 'MapLibre 지도에 **글로벌 상업 공항 SVG 마커 레이어** 토글 추가(O(log N) 위도 이진 탐색, 줌 단계별 표시, 팝업에서 공항 상세 패널로 양방향 이동)',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '升級航班速查自動解碼 **IATA ↔ ICAO 呼號**（如 `CX504` → `CPA504`、`NH860` → `ANA860`）並附上全球 Top 50 航司官網動態頁直連，同步新增專案專屬 Skill `global-aviation-pipeline`',
          en: 'Upgraded quick flight lookup with automatic **IATA-to-ICAO callsign decoding** (e.g. `CX504` → `CPA504`) and official airline status links for top 50 carriers, and added the `global-aviation-pipeline` workspace skill',
          ja: '便名検索で **IATA→ICAO コールサイン自動変換**（例：`NH860` → `ANA860`）と主要50航空会社の公式運航リンクに対応し、専用スキル `global-aviation-pipeline` を新設',
          'zh-CN': '升级航班速查自动解码 **IATA ↔ ICAO 呼号**（如 `CX504` → `CPA504`、`NH860` → `ANA860`）并附上全球 Top 50 航司官网动态页直连，同步新增项目专属 Skill `global-aviation-pipeline`',
          ko: '항공편 조회에 **IATA→ICAO 콜사인 자동 변환**(예: `KE001` → `KAL001`) 및 주요 50개 항공사 공식 현황 링크를 추가하고 `global-aviation-pipeline` 스킬을 신설',
        },
      },
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-30',
    title: {
      'zh-HK': 'Phase 2 當地安全與文化中心：203 國離線警消、多國籍使領館、SOS 工具卡與 28 國語音片語',
      en: 'Phase 2 Destination Safety & Culture Hub: 203-Country Emergency Numbers, Multi-Passport Embassies, SOS Kit & 28-Country Voice Guides',
      ja: 'Phase 2 現地安全＆文化ハブ：203カ国緊急番号・多国籍大使館・SOSキット・28カ国音声フレーズ',
      'zh-CN': 'Phase 2 当地安全与文化中心：203 国离线警消、多国籍使领馆、SOS 工具卡与 28 国语音短语',
      ko: 'Phase 2 현지 안전·문화 허브: 203개국 긴급번호, 다국적 대사관, SOS 키트 및 28개국 음성 가이드',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '內建 **203 國官方核實離線緊急號碼庫**（整合 OpenPOL 與 EmergencyNumbersAPI 並校準 28 熱門國旅客多語熱線如日本 JNTO、`#9110`、韓國 `1330`、泰國 `1155`、澳洲 `000`），嚴守 P0 安全原則絕不對未知地區預設 `911`，並標註核實日期與官方來源',
          en: 'Bundled **203-country verified offline emergency numbers** (merging OpenPOL + EmergencyNumbersAPI + 28 audited tourist hotlines like Japan JNTO/`#9110`, Korea `1330`, Thailand `1155`, Australia `000`), enforcing P0 zero-`911`-fallback safety with verification dates & official source links',
          ja: '**世界203カ国の検証済みオフライン緊急番号**（OpenPOL＋EmergencyNumbersAPI＋主要28カ国多言語窓口：日本 JNTO/`#9110`・韓国 `1330`・タイ `1155`・豪州 `000` 等）を収録。未確認地域への `911` 自動割当禁止＆公式ソース・確認日を明示',
          'zh-CN': '内置 **203 国官方核实离线紧急号码库**（整合 OpenPOL 与 EmergencyNumbersAPI 并校准 28 热门国旅客多语热线如日本 JNTO、`#9110`、韩国 `1330`、泰国 `1155`、澳洲 `000`），严守 P0 安全原则绝不对未知地区默认 `911`，并标注核实日期与官方来源',
          ko: '**전 세계 203개국 검증된 오프라인 긴급번호 DB**(OpenPOL + EmergencyNumbersAPI + 주요 28개국 여행자 핫라인: 일본 JNTO/`#9110`, 한국 `1330`, 태국 `1155`, 호주 `000` 등) 탑재. 미확인 지역 `911` 기본값 금지 및 공식 출처·확인일 표기',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '升級**多國籍護照使領館配對與現場 SOS 工具卡**：支援 10 國籍雙重護照多選、駐日／泰／韓／英／星／澳／德／加／法已核實使領館一鍵撥號與地圖定位（其餘地區提供官方使領館名錄與 Google Maps 搜尋，絕不捏造電話），並加入 **GPS 座標複製、全螢幕當地求救卡與本機旅遊保險／醫療備註卡**',
          en: 'Added **multi-passport local embassy matching & Field SOS Toolkit**: 10-passport multi-select with verified local missions (1-tap call & map locate, plus official ministry directory / Maps fallback without fabricated numbers), **live GPS coordinate copy, full-screen local SOS card & local-only travel insurance/medical card**',
          ja: '**多国籍パスポート別・在外公館マッチング＆現地SOSツール**を搭載：10カ国パスポート複数選択、主要国の検証済み大使館・領事館ワンタップ発信＆地図表示（未収録地域は公式一覧／マップ検索へ案内）、**GPS座標コピー・全画面SOSカード・端末内保険メモ**を追加',
          'zh-CN': '升级**多国籍护照使领馆配对与现场 SOS 工具卡**：支持 10 国籍双重护照多选、驻日/泰/韩/英/新/澳/德/加/法已核实使领馆一键拨号与地图定位（其余地区提供官方使领馆名录与 Google Maps 搜索，绝不编造电话），并加入 **GPS 坐标复制、全屏当地求救卡与本机旅游保险/医疗备注卡**',
          ko: '**다국적 여권별 현지 공관 매칭 및 현장 SOS 도구함** 추가: 10개국 여권 복수 선택, 주요국 검증된 대사관 원탭 통화·지도 위치(미수록 조합은 공식 디렉터리·지도 검색 연결), **GPS 좌표 복사·전체화면 SOS 카드·기기 내 여행보험/의료 메모** 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '推出 **Tier-1 28 國深度離線旅遊文化與多語發音片語**（東亞 6／東南亞 6／歐洲 10／美加澳紐中東 6，按需分塊載入）：涵蓋插座小費退稅、必去景點（一鍵定位與加入口袋清單）、地道美食、手信禁忌、禮儀 Do/Don\'t 與 **Web Speech API 當地發音片語卡**（日本完整合併 22 張經典指指通卡）；其餘 175 國自動透過 REST Countries + Wikipedia 載入線上旅行概覽（快取 7 天）',
          en: 'Launched **Tier-1 28-country offline culture & voice phrasebook packs** (lazy regional chunks covering plugs/tipping/tax-free, iconic sights with 1-tap map locate & wishlist add, famous food, souvenirs, etiquette & **Web Speech API pronunciation**; Japan merges all 22 classic phrase cards) plus **Tier-2 REST Countries + Wikipedia online overview** (7-day cache) for 175+ other countries',
          ja: '**Tier-1 主要28カ国のオフライン旅行文化＆音声フレーズパック**（地域別遅延読込：電源・チップ・免税・名所ワンタップ地図／候補追加・ご当地グルメ・お土産・マナー・**Web Speech API 発音**、日本は定番22カードを統合）＋その他175カ国向け **REST Countries＋Wikipedia 概要**（7日間キャッシュ）を実装',
          'zh-CN': '推出 **Tier-1 28 国深度离线旅游文化与多语发音短语**（东亚 6／东南亚 6／欧洲 10／美加澳新中东 6，按需分块加载）：涵盖插座小费退税、必去景点（一键定位与加入口袋清单）、地道美食、伴手礼禁忌、礼仪 Do/Don\'t 与 **Web Speech API 当地发音短语卡**（日本完整合并 22 张经典指指通卡）；其余 175 国自动通过 REST Countries + Wikipedia 加载在线旅行概览（缓存 7 天）',
          ko: '**Tier-1 주요 28개국 오프라인 여행 문화 및 음성 회화 팩**(지역별 지연 로딩: 플러그·팁·면세·명소 원탭 지도/위시리스트 추가·대표 음식·기념품·에티켓·**Web Speech API 발음**, 일본은 기존 22카드 통합) 및 기타 175개국 **REST Countries + Wikipedia 온라인 개요**(7일 캐시) 출시',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '整合「工具箱」舊版僅限日文片語區塊為一鍵跳轉至新版 28 國語音指南，並新增專案專屬 Skill `destination-safety-culture-guide` 規範安全與資料管線',
          en: 'Consolidated the legacy Japan-only phrasebook in Tools into a shortcut to the upgraded 28-country Local Guide phrasebook, and added the `destination-safety-culture-guide` workspace skill',
          ja: 'ツール内の旧日本語限定フレーズ欄を28カ国対応「現地ガイド」へのショートカットに統合し、専用スキル `destination-safety-culture-guide` を追加',
          'zh-CN': '整合“工具箱”旧版仅限日文短语区块为一键跳转至新版 28 国语音指南，并新增项目专属 Skill `destination-safety-culture-guide` 规范安全与数据管线',
          ko: '도구함의 구 일본어 전용 회화 영역을 28개국 음성 지원 현지 가이드 바로가기로 통합하고 `destination-safety-culture-guide` 워크스페이스 스킬을 추가',
        },
      },
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-12-30',
    title: {
      'zh-HK': '全面升級 Global Travel Pro：頂部導覽重構、30 國 22 幣種、多國打包與航班／指南樞紐',
      en: 'Global Travel Pro Phase 1: Clean Navigation, 30 Countries / 22 Currencies, Global Packing & Aviation/Guide Hubs',
      ja: 'Global Travel Pro Phase 1：ナビ刷新・30カ国22通貨・多国パッキング・航空＆ガイドハブ',
      'zh-CN': '全面升级 Global Travel Pro：顶部导航重构、30 国 22 币种、多国打包与航班/指南枢纽',
      ko: 'Global Travel Pro Phase 1: 내비게이션 개편, 30개국 22통화, 글로벌 짐싸기 및 항공·가이드 허브',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '正式全面全球化升級為 **Global Travel Pro**（底層儲存鍵 100% 向下相容零遺失，日本行程自動保留全日本 89.3 萬離線 POI 與鐵道深度模式）',
          en: 'Rebranded & expanded into **Global Travel Pro** with 100% backward-compatible storage keys while preserving Japan Super-Mode (893k offline OSM POIs & nationwide rail)',
          ja: '**Global Travel Pro** へ全面グローバル化（既存ストレージキー100%互換、日本旅行時は全国89.3万オフラインPOI＆鉄道モードを自動維持）',
          'zh-CN': '正式全面全球化升级为 **Global Travel Pro**（底层存储键 100% 向下兼容零丢失，日本行程自动保留全日本 89.3 万离线 POI 与铁道深度模式）',
          ko: '**Global Travel Pro**로 전면 글로벌 확장(기존 저장 키 100% 하위 호환, 일본 여행 시 89.3만 오프라인 POI 및 철도 모드 자동 유지)',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '重構桌面 TopBar（5 主分頁＋「工具箱 ▾」下拉選單）與手機 5 格底部導覽（行程／地圖／航班／指南／更多），**徹底解決 `1280px` 寬度品牌與選單重疊問題**',
          en: 'Refactored desktop TopBar (5 primary tabs + Toolbox dropdown) and mobile 5-tab bar (Itinerary / Map / Flights / Guide / More), **eliminating the `1280px` header overlap**',
          ja: 'デスクトップ TopBar（主要5タブ＋ツールボックス）とモバイル下部5タブを再設計し、**`1280px` 幅でのヘッダー重なりを完全に解消**',
          'zh-CN': '重构桌面 TopBar（5 主分页＋「工具箱 ▾」下拉菜单）与手机 5 格底部导航（行程/地图/航班/指南/更多），**彻底解决 `1280px` 宽度品牌与菜单重叠问题**',
          ko: '데스크톱 TopBar(메인 5탭 + 도구함 드롭다운) 및 모바일 5탭 바 개편으로 **`1280px` 헤더 겹침 문제를 완전히 해결**',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增**「✈️ 航班與機場」**（行程航班與快速航班號一鍵查 FR24 / FlightAware / Google 動態＋全球機場延誤取消總榜）與**「🌍 當地指南」**（支援多選 10 國籍護照 24H 海外求助熱線＋指點片語卡）',
          en: 'Added **Flights & Airports Hub** (trip flights + instant flight/airport delay links to FR24/FlightAware/Google) and **Local Guide Hub** (multi-select 10-passport 24/7 overseas emergency hotlines + phrasebook)',
          ja: '**「フライト・空港」ハブ**（便名・空港の遅延／欠航トラッカー即リンク）と**「現地ガイド」ハブ**（10カ国パスポート複数選択の24時間緊急連絡先＋指差し会話帳）を新設',
          'zh-CN': '新增**「✈️ 航班与机场」**（行程航班与快速航班号一键查 FR24 / FlightAware / Google 动态＋全球机场延误取消总榜）与**「🌍 当地指南」**（支持多选 10 国籍护照 24H 海外求助热线＋指点短语卡）',
          ko: '**항공·공항 허브**(편명·공항 지연/결항 공식 트래커 바로가기) 및 **현지 가이드 허브**(10개국 여권 복수 선택 24시간 해외 긴급 핫라인 + 회화 카드) 추가',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '擴充至 **30 個全球主要旅遊國家、22 種即時匯率貨幣與 32 座全球預設城市座標**，同步升級智慧打包引擎為**多國條件規則**（日本保留 VJW／Suica，海外自動切換簽證／保險／萬能轉插）及擴充 `.ics` 30 國時區',
          en: 'Expanded to **30 global travel countries, 22 live FX currencies & 32 global city presets**, upgraded smart packing to **country-aware rules** (VJW/Suica for Japan; visa/insurance/universal adapter abroad) & 30-country `.ics` timezones',
          ja: '**30カ国・22通貨のリアルタイム為替・世界32都市座標**へ拡張し、スマートパッキングを**渡航国連動ルール**（日本はVJW/Suica、海外はビザ・保険・マルチ変換プラグ）＆30カ国 `.ics` タイムゾーンへ進化',
          'zh-CN': '扩充至 **30 个全球主要旅游国家、22 种实时汇率货币与 32 座全球预设城市坐标**，同步升级智能打包引擎为**多国条件规则**（日本保留 VJW/Suica，海外自动切换签证/保险/万能转插）及扩充 `.ics` 30 国时区',
          ko: '**30개국·22종 실시간 환율 통화·세계 32개 도시 좌표**로 확장하고, 스마트 짐싸기를 **국가별 조건 규칙** 및 30개국 `.ics` 시간대로 업그레이드',
        },
      },
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-12-21',
    title: {
      'zh-HK': '11 類全日本離線 OSM 設施秒開、備註智慧分段升級、美食地圖標籤與天氣來源',
      en: '11 Offline Japan OSM POI Layers, Smart Note Segmentation, Rich Gourmet Pins & Weather Source',
      ja: '全国11種オフラインOSM施設即時表示・メモ自動段落化・グルメピン刷新・天気ソース表示',
      'zh-CN': '11 类全日本离线 OSM 设施秒开、备注智能分段升级、美食地图标签与天气来源',
      ko: '일본 전역 11종 오프라인 OSM 시설 즉시 표시, 메모 자동 단락화, 맛집 핀 및 날씨 출처 표시',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '將新增 7 類 OSM 設施（**商場／百貨、景點／地標、神社／寺廟／城堡、超市、停車場、餐廳／居酒屋、行李儲物櫃**）全面升級為**全日本離線 PBF 資料集**（`jp-poi-*.json`），與便利店／藥妝同級 0ms 秒開零逾時重試；日本以外自動回退 Overpass API',
          en: 'Upgraded all 7 added OSM facility layers (**malls, attractions, shrines/temples/castles, supermarkets, parking, restaurants, luggage lockers**) to **all-Japan offline PBF datasets** (`jp-poi-*.json`) for 0ms zero-retry loading (with Overpass fallback outside Japan)',
          ja: '追加7種の OSM 施設（**モール／百貨店・観光地・神社／寺院／城・スーパー・駐車場・レストラン・コインロッカー**）を**全国オフライン PBF データセット**（`jp-poi-*.json`）へ移行し、0ms・リトライゼロで表示（日本国外は Overpass にフォールバック）',
          'zh-CN': '将新增 7 类 OSM 设施（**商场／百货、景点／地标、神社／寺庙／城堡、超市、停车场、餐厅／居酒屋、行李储物柜**）全面升级为**全日本离线 PBF 数据集**（`jp-poi-*.json`），与便利店／药妆同级 0ms 秒开零超时重试；日本以外自动回退 Overpass API',
          ko: '추가된 7종 OSM 시설(**쇼핑몰, 명소, 신사/사찰/성, 슈퍼마켓, 주차장, 식당, 물품보관함**)을 **일본 전역 오프라인 PBF 데이터셋**(`jp-poi-*.json`)으로 업그레이드하여 0ms 즉시 로딩을 지원합니다(일본 외 지역은 Overpass 폴백)',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '升級**行程備註智慧分段**（`src/utils/noteFormatter.js`）：自動拆開無空白 `|`（保留括號內如 `(交通 15分鐘|停留 2小時)`）、`。` 後的標籤段落（`食甚麼:`/`預算:`/`參考:`/`Tabelog:` 等）並於匯入及編輯彈窗同步呈現多行格式',
          en: 'Upgraded **smart note segmentation** (`src/utils/noteFormatter.js`): splits unspaced `|` outside parentheses, breaks at `。` before section labels (`食甚麼:`/`預算:`/`參考:`/`Tabelog:`, etc.), and applies multi-line formatting on import and in `StopEditorModal`',
          ja: '**メモの自動段落化**（`src/utils/noteFormatter.js`）を強化：括弧外の空白なし `|` や `。` 後の見出し（`食甚麼:`/`預算:`/`參考:`/`Tabelog:` 等）を自動改行し、取込時および編集モーダルでも複数行整形を反映',
          'zh-CN': '升级**行程备注智能分段**（`src/utils/noteFormatter.js`）：自动拆开无空白 `|`（保留括号内如 `(交通 15分钟|停留 2小时)`）、`。` 后的标签段落（`食甚麼:`/`预算:`/`参考:`/`Tabelog:` 等）并于导入及编辑弹窗同步呈现多行格式',
          ko: '**메모 스마트 단락화**(`src/utils/noteFormatter.js`) 개선: 괄호 밖의 공백 없는 `|` 및 `。` 뒤 항목 라벨을 자동 줄바꿈하며, 가져오기 및 `StopEditorModal`에서 다중 행 형식으로 표시합니다',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '地圖「**個人美食標記**」直接顯示**店名（縮寫）、Tabelog 評分**與**紅「需預約」／綠「現場排」徽章**（彈窗內亦同步顯示完整預約狀態）',
          en: 'Map **My Gourmet Pins** now show **shortened store name, Tabelog score**, and a **red Reserve / green Walk-in badge** directly on the pin (plus full status in the popup)',
          ja: '地図の**マイグルメピン**に**店名（短縮）・食べログスコア・赤「要予約」／緑「並べOK」バッジ**を直接表示（ポップアップでも詳細表示）',
          'zh-CN': '地图「**个人美食标记**」直接显示**店名（缩写）、Tabelog 评分**与**红「需预约」／绿「现场排」徽章**（弹窗内亦同步显示完整预约状态）',
          ko: '지도 **내 맛집 핀**에 **식당명(축약), 타베로그 평점, 빨강「예약필수」/초록「현장대기」배지**를 직접 표시합니다(팝업에도 전체 상태 표시)',
        },
      },
      {
        type: 'fix',
        text: {
          'zh-HK': '頂部 KPI 天氣列明確顯示**預報來源（Open-Meteo）與狀態（即時／快取／離線預設）**，點選可查看查詢城市與更新時間；同時修復 `weatherApi.js` 的 `AbortSignal.timeout()` Safari 相容性問題',
          en: 'KPI weather chip now displays **source (`Open-Meteo`) and status (`Live`/`Cached`/`Offline Fallback`)** with a clickable city & updated-time popover; also replaced `AbortSignal.timeout()` in `weatherApi.js` for iOS Safari compatibility',
          ja: 'KPI 天気欄に**ソース（Open-Meteo）と状態（最新／キャッシュ／オフライン既定）**を表示し、タップで対象都市と更新時刻を確認可能に。`weatherApi.js` の `AbortSignal.timeout()` も Safari 互換へ修正',
          'zh-CN': '顶部 KPI 天气栏明确显示**预报来源（Open-Meteo）与状态（实时／缓存／离线默认）**，点击可查看查询城市与更新时间；同时修复 `weatherApi.js` 的 `AbortSignal.timeout()` Safari 兼容性问题',
          ko: 'KPI 날씨 칩에 **출처(`Open-Meteo`)와 상태(실시간/캐시/오프라인 기본값)**를 표시하고 탭하여 도시 및 업데이트 시간을 볼 수 있습니다. `weatherApi.js`의 `AbortSignal.timeout()` Safari 호환성도 수정했습니다',
        },
      },
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-12-21',
    title: {
      'zh-HK': '純個人美食清單＋遺失修復、每日圖層自動真實路線、7 大新設施圖層與分段 Emoji 備註',
      en: 'User-Only Gourmet + Persistence Fix, Auto Real Routes, 7 New Facility Layers & Emoji Notes',
      ja: 'マイグルメ専用化＋消失修正、日別レイヤー自動実ルート、7施設レイヤー追加・改行絵文字メモ',
      'zh-CN': '纯个人美食清单＋丢失修复、每日图层自动真实路线、7 大新设施图层与分段 Emoji 备注',
      ko: '개인 맛집 전용화+유실 수정, 일별 레이어 자동 실제 경로, 7개 신규 시설 레이어 및 이모지 메모',
    },
    items: [
      {
        type: 'fix',
        text: {
          'zh-HK': '修復冷啟動時首屏覆寫 **IndexedDB** 導致 JSON 匯入美食遺失的競態 Bug；改為僅顯示用戶自行輸入/匯入的餐廳（移除內建推介名單），並新增編輯／刪除、`.json` 檔案匯入匯出、合併去重與私人倉庫 **`gourmet.json`** 獨立備份同步',
          en: 'Fixed the startup **IndexedDB** overwrite race that lost JSON-imported gourmet items; switched to **user-only** gourmet list (removed built-in picks) with edit/delete, `.json` file import/export, dedup merge, and dedicated **`gourmet.json`** private-repo sync',
          ja: '起動時の **IndexedDB** 上書き競合で JSON 取込グルメが消失する不具合を修正。**ユーザー入力のみ**の表示に統一し、編集／削除、`.json` ファイル入出力、重複排除マージ、プライベートリポジトリ **`gourmet.json`** 同期を追加',
          'zh-CN': '修复冷启动时首屏覆写 **IndexedDB** 导致 JSON 导入美食丢失的竞态 Bug；改为仅显示用户自行输入/导入的餐厅（移除内置推荐列表），并新增编辑／删除、`.json` 文件导入导出、合并去重与私人仓库 **`gourmet.json`** 独立备份同步',
          ko: '시작 시 **IndexedDB** 덮어쓰기 경합으로 JSON 맛집 데이터가 유실되던 버그를 수정했습니다. **사용자 입력 전용** 목록으로 전환하고 수정/삭제, `.json` 파일 입출력, 중복 제거 병합 및 **`gourmet.json`** 비공개 저장소 동기화를 추가했습니다',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '開啟**行程每日獨立圖層**即**自動計算並快取真實路線**（免手動逐日點擊）：道路模式自動經 OSRM 規劃，鐵道／新幹線自動對齊全國 OSM 真實軌道（`jp-all-railways.json`），匯入行程時亦會自動推斷步行／自駕／新幹線／鐵道模式',
          en: '**Automatic real routes** on visible Day layers (no manual per-day click): road legs resolve via cached OSRM geometry, rail/shinkansen legs snap to local nationwide OSM railway tracks (`jp-all-railways.json`), and imported trips smartly infer walk/drive/rail/shinkansen modes',
          ja: '表示中の**日別レイヤー**で**実ルートを自動計算・キャッシュ**（手動クリック不要）：道路区間は OSRM、鉄道／新幹線区間は国内 OSM 実軌道（`jp-all-railways.json`）に自動吸着し、取込時に移動手段を自動推定',
          'zh-CN': '开启**行程每日独立图层**即**自动计算并缓存真实路线**（免手动逐日点击）：道路模式自动经 OSRM 规划，铁道／新干线自动对齐全国 OSM 真实轨道（`jp-all-railways.json`），导入行程时亦会自动推断步行／自驾／新干线／铁道模式',
          ko: '표시된 **일별 레이어**의 **실제 경로를 자동 계산·캐시**합니다(수동 클릭 불필요): 도로 구간은 OSRM, 철도/신칸센 구간은 일본 전역 OSM 실제 선로(`jp-all-railways.json`)에 스냅하며 가져오기 시 이동 수단을 자동 추론합니다',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '地圖新增 **7 大 OSM 設施圖層**（共 **12 類**，全 SVG 圖釘並分組顯示）：商場／百貨、景點／地標、神社／寺廟／城堡、超市、停車場、餐廳／居酒屋與行李儲物櫃',
          en: 'Added **7 new OSM facility layers** (**12 total**, SVG pins only, grouped in the Layers popover): malls/department stores, attractions/landmarks, shrines/temples/castles, supermarkets, parking, restaurants, and luggage lockers',
          ja: '地図に **7 種類の新規 OSM 施設レイヤー**（計 **12 種**・すべて SVG ピン・グループ表示）を追加：モール／百貨店、観光地／展望台、神社／寺院／城、スーパー、駐車場、レストラン／居酒屋、コインロッカー',
          'zh-CN': '地图新增 **7 大 OSM 设施图层**（共 **12 类**，全 SVG 图钉并分组显示）：商场／百货、景点／地标、神社／寺庙／城堡、超市、停车场、餐厅／居酒屋与行李储物柜',
          ko: '지도에 **7개 신규 OSM 시설 레이어**(총 **12종**, 전체 SVG 핀 및 그룹 표시) 추가: 쇼핑몰/백화점, 명소/전망대, 신사/사찰/성, 슈퍼마켓, 주차장, 식당/이자카야, 물품보관함',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '升級**行程備註與必拍亮點**：匯入行程保留分段換行，自動標註語意 Emoji（`⏰`/`🎫`/`📸`/`🍽️`/`🚃`/`🚗`/`📍`/`🔗` 可點擊連結）；`StopEditorModal` 拆分獨立多行「**必拍亮點**」欄位與一鍵 Emoji 插入按鈕',
          en: 'Upgraded **itinerary notes & highlights**: imported trips preserve line breaks, auto-annotate semantic emojis (`⏰`/`🎫`/`📸`/`🍽️`/`🚃`/`🚗`/`📍`/`🔗` clickable URLs), and `StopEditorModal` adds dedicated multi-line **Must-Shoot Highlights** + quick emoji insert buttons',
          ja: '**メモと撮影スポット**を刷新：取込時の改行を保持し、意味別絵文字（`⏰`/`🎫`/`📸`/`🍽️`/`🚃`/`🚗`/`📍`/`🔗` クリック可能リンク）を自動付与。`StopEditorModal` に複数行の「**撮影スポット**」専用欄とワンタップ絵文字ボタンを追加',
          'zh-CN': '升级**行程备注与必拍亮点**：导入行程保留分段换行，自动标注语义 Emoji（`⏰`/`🎫`/`📸`/`🍽️`/`🚃`/`🚗`/`📍`/`🔗` 可点击链接）；`StopEditorModal` 拆分独立多行「**必拍亮点**」字段与一键 Emoji 插入按钮',
          ko: '**일정 메모 및 포토 스팟** 개선: 가져오기 줄바꿈 유지, 의미별 이모지(`⏰`/`🎫`/`📸`/`🍽️`/`🚃`/`🚗`/`📍`/`🔗` 클릭 링크) 자동 표시, `StopEditorModal`에 다중 행 **필수 포토 스팟** 전용 칸과 이모지 빠른 삽입 버튼 추가',
        },
      },
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-12-20',
    title: {
      'zh-HK': '全面重寫 MapLibre GL JS 單引擎架構、OpenFreeMap 3D 向量底圖與 GPU 加速圖層',
      en: 'Full MapLibre GL JS Rewrite, OpenFreeMap 3D Vector Basemap & GPU Layers',
      ja: 'MapLibre GL JS 単一エンジン全面刷新・OpenFreeMap 3D ベクター地図・GPU 描画',
      'zh-CN': '全面重写 MapLibre GL JS 单引擎架构、OpenFreeMap 3D 矢量底图与 GPU 加速图层',
      ko: 'MapLibre GL JS 단일 엔진 전면 개편, OpenFreeMap 3D 벡터 지도 및 GPU 레이어',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '正式移除 Leaflet 1.9.4，採**方案 C 一次性全面重寫**為 **MapLibre GL JS** 單一 WebGL 向量引擎（按需動態載入獨立分塊，主包體積更精簡）',
          en: 'Removed Leaflet 1.9.4 and completed a full single-engine rewrite to **MapLibre GL JS** (lazy-loaded into its own chunk, reducing main entry bundle size)',
          ja: 'Leaflet 1.9.4 を完全に撤廃し、**MapLibre GL JS** 単一 WebGL エンジンへ全面刷新（独立チャンク遅延読み込みでメインバンドルを軽量化）',
          'zh-CN': '正式移除 Leaflet 1.9.4，采**方案 C 一次性全面重写**为 **MapLibre GL JS** 单一 WebGL 矢量引擎（按需动态加载独立分块，主包体积更精简）',
          ko: 'Leaflet 1.9.4를 완전히 제거하고 **MapLibre GL JS** 단일 WebGL 엔진으로 전면 재작성(지연 로딩 분리 청크로 메인 번들 경량화)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '預設升級 **OpenFreeMap 3D 向量底圖**（支援 3D 建築物立體效果、新增工具列 `3D 視角 / 2D 平面` 傾斜旋轉切換），並保留國土地理院（GSI 淡色／標準）與 OSM 柵格底圖隨時切換（離線失敗自動回退 OSM）',
          en: 'Defaulted to **OpenFreeMap 3D vector basemap** with a toolbar `3D View / 2D Flat` pitch/bearing toggle, while keeping GSI Pale/Standard and OSM raster styles (with automatic fallback to OSM if offline)',
          ja: '既定スタイルを **OpenFreeMap 3D ベクター地図** に刷新し、ツールバーに `3D 表示 / 2D 平面` 切替を追加。国土地理院（淡色／標準）や OSM ラスター地図も維持（オフライン時は OSM へ自動フォールバック）',
          'zh-CN': '默认升级 **OpenFreeMap 3D 矢量底图**（支持 3D 建筑物立体效果、新增工具栏 `3D 视角 / 2D 平面` 倾斜旋转切换），并保留国土地理院（GSI 淡色／标准）与 OSM 栅格底图随时切换（离线失败自动回退 OSM）',
          ko: '기본 스타일을 **OpenFreeMap 3D 벡터 지도**로 전환하고 툴바에 `3D 보기 / 2D 평면` 토글을 추가했으며, GSI(담색/표준) 및 OSM 래스터 지도도 유지(오프라인 시 OSM 자동 폴백)',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '抽離純 GeoJSON 與樣式建置器（`src/utils/mapStyleBuilder.js`）：全國鐵路、每日行程路線、OSRM 真實道路、匯入 GPX/KML/KMZ 軌跡、高亮鐵道與測距尺全部升級為 GPU Vector Line/Circle 圖層；切換底圖時於 `style.load` 自動無縫重建',
          en: 'Extracted pure GeoJSON/style builder (`src/utils/mapStyleBuilder.js`): nationwide rail, daily routes, OSRM road geometry, imported tracks, rail highlights, and measure ruler now render as GPU vector layers re-synced automatically on `style.load`',
          ja: '純 GeoJSON／スタイル生成器（`src/utils/mapStyleBuilder.js`）を分離。全国鉄道・日別ルート・OSRM 実道路・取込軌跡・ハイライト・測距をすべて GPU ベクターレイヤー化し、`style.load` 時に自動再同期',
          'zh-CN': '抽离纯 GeoJSON 与样式构建器（`src/utils/mapStyleBuilder.js`）：全国铁路、每日行程路线、OSRM 真实道路、导入 GPX/KML/KMZ 轨迹、高亮铁道与测距尺全部升级为 GPU Vector Line/Circle 图层；切换底图时于 `style.load` 自动无缝重建',
          ko: '순수 GeoJSON/스타일 빌더(`src/utils/mapStyleBuilder.js`) 분리: 전국 철도, 일별 경로, OSRM 도로선, 가져온 트랙, 하이라이트, 거리 측정을 GPU 벡터 레이어로 전환하고 `style.load` 시 자동 재동기화',
        },
      },
      {
        type: 'fix',
        text: {
          'zh-HK': '強化 WebGL 穩定性與行動端冷啟動安全：新增 `webglcontextlost` / `webglcontextrestored` 自動復原與一鍵重載橫幅、保留 0x0 隱藏容器 `safeFitBounds` / `safeFlyTo` 延遲對焦，並預留未來 `PMTiles` 協議擴充掛載點',
          en: 'Hardened WebGL reliability and mobile cold-start safety with `webglcontextlost` / `webglcontextrestored` auto-recovery, a one-tap reload banner, `0x0` hidden-container `safeFitBounds` / `safeFlyTo`, and an extension hook for future `PMTiles` offline vector archives',
          ja: 'WebGL 安定性とモバイル冷間起動安全性を強化：`webglcontextlost` / `webglcontextrestored` 自動復旧と再読み込みバナー、`0x0` 非表示コンテナ対策 `safeFitBounds` / `safeFlyTo`、および将来の `PMTiles` 拡張フックを整備',
          'zh-CN': '强化 WebGL 稳定性与移动端冷启动安全：新增 `webglcontextlost` / `webglcontextrestored` 自动恢复与一键重载横幅、保留 0x0 隐藏容器 `safeFitBounds` / `safeFlyTo` 延迟对焦，并预留未来 `PMTiles` 协议扩展挂载点',
          ko: 'WebGL 안정성과 모바일 콜드 스타트 보호 강화: `webglcontextlost`/`webglcontextrestored` 자동 복구 및 재로드 배너, `0x0` 숨김 컨테이너 `safeFitBounds`/`safeFlyTo`, 향후 `PMTiles` 확장 훅을 추가',
        },
      },
    ],
  },
  {
    version: 'v1.8.0',
    date: '2026-12-20',
    title: {
      'zh-HK': '收據 OCR 記帳、比例分帳、相片 GPS 足跡、排版 PDF 手冊與零伺服器協作',
      en: 'Receipt OCR, Flexible Splits, Photo GPS Footprints, PDF Booklet & Zero-Server Collab',
      ja: 'レシート OCR・柔軟な割り勘・写真 GPS 足跡・PDF しおり・サーバーレス協調同期',
      'zh-CN': '小票 OCR 记账、比例分账、照片 GPS 足迹、排版 PDF 手册与零服务器协作',
      ko: '영수증 OCR, 유연한 정산, 사진 GPS 발자취, PDF 여행 책자 및 무서버 협업',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增純前端收據 OCR 自動記帳（動態載入 `tesseract.js` `jpn+eng`）：支援圖片灰階二值前處理、日文收據總額／店名／日期／免稅自動抽取、Dexie OCR 快取與收據縮圖離線預覽，並新增「均分／比例份數／自訂金額」三種分帳模式',
          en: 'Added lazy-loaded client-side receipt OCR (`tesseract.js`, `jpn+eng`) with image preprocessing, Japanese/English total/merchant/date/tax-free extraction, Dexie OCR cache & thumbnail lightbox, plus Equal / By-Shares / Exact-Amount expense splitting',
          ja: '`tesseract.js`（`jpn+eng`）を遅延読み込みするレシート OCR 記帳を追加。前処理・合計金額／店名／日付／免税の自動抽出・Dexie キャッシュ・画像プレビューに対応し、「均等／比率／金額指定」の割り勘モードを実装',
          'zh-CN': '新增纯前端小票 OCR 自动记账（动态加载 `tesseract.js` `jpn+eng`）：支持图片灰度增强预处理、日文小票总额／店名／日期／免税自动抽取、Dexie OCR 缓存与小票缩略图离线预览，并新增“均分／比例份数／自定金额”三种分账模式',
          ko: '`tesseract.js`(`jpn+eng`) 지연 로딩 영수증 OCR 자동 기장을 추가: 이미지 전처리, 합계/가맹점/날짜/면세 자동 추출, Dexie 캐시 및 썸네일 미리보기와 함께 균등/비율(몫)/직접 금액 분할 모드를 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增旅遊相片 GPS 足跡（動態載入 `exifreader`）：純本機讀取多張相片 EXIF 座標與拍攝時間（絕不上傳），依日期自動歸類對應旅程 Day，於地圖獨立 `photoFootprintPane`（468）繪製 SVG 相機圖釘，點擊可檢視縮圖與一鍵加入行程',
          en: 'Added local-only Photo GPS Footprints (lazy `exifreader`): extracts EXIF GPS & timestamps in-browser without uploading, auto-maps to trip Days, renders SVG camera pins on dedicated `photoFootprintPane` (468), and supports thumbnail preview & one-tap add-to-day',
          ja: '写真 GPS 足跡（`exifreader` 遅延読み込み）を追加。アップロード不要で複数写真の EXIF 座標・撮影日時をローカル解析し、旅程日へ自動分類して専用レイヤー `photoFootprintPane`（468）に SVG カメラピンで表示',
          'zh-CN': '新增旅游照片 GPS 足跡（动态加载 `exifreader`）：纯本机读取多张照片 EXIF 坐标与拍摄时间（绝不上传），依日期自动归类对应旅程 Day，于地图独立 `photoFootprintPane`（468）绘制 SVG 相机图钉，点击可查看缩略图与一键加入行程',
          ko: '로컬 사진 GPS 발자취(`exifreader` 지연 로딩) 추가: 업로드 없이 EXIF 좌표와 촬영 시간을 분석해 일정 날짜에 자동 매핑하고, 전용 `photoFootprintPane`(468)에 SVG 카메라 핀으로 표시하며 썸네일 보기와 일정 추가를 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增排版 A4 PDF 旅遊手冊匯出（動態載入 `@react-pdf/renderer`）：涵蓋封面總覽、航班住宿訂位碼、每日時間軸卡片與分帳打包總表；中文字型按需從 CDN 載入（不打包進主包），離線時友善提示改用「列印 / 快速 PDF」',
          en: 'Added lazy-loaded `@react-pdf/renderer` A4 PDF travel booklet export with cover KPIs, flights & hotels, day-by-day timeline, settlement & packing summary; CJK font loads on demand from CDN with graceful offline fallback to Print',
          ja: '`@react-pdf/renderer` を遅延読み込みする A4 レイアウト PDF しおり出力を追加。表紙・フライト／宿泊予約・日別タイムライン・精算／パッキング概要を収録（日本語フォントは必要時 CDN 取得、オフライン時は印刷に誘導）',
          'zh-CN': '新增排版 A4 PDF 旅游手册导出（动态加载 `@react-pdf/renderer`）：涵盖封面总览、航班住宿预订码、每日时间轴卡片与分账打包总表；中文字体按需从 CDN 加载（不打包进主包），离线时友好提示改用“打印 / 快速 PDF”',
          ko: '`@react-pdf/renderer` 지연 로딩 A4 PDF 여행 책자 내보내기 추가: 표지 요약, 항공/숙소 예약코드, 일별 타임라인, 정산 및 짐싸기 요약을 포함(폰트는 필요 시 CDN 로딩, 오프라인 시 인쇄 안내)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增零伺服器協作 L1＋L2：L1 透過原生 `CompressionStream` 將旅程壓縮至 URL `#share=` 連結與 lazy `qrcode` SVG（零伺服器、一鍵匯入新副本）；L2 升級私人倉庫同步支援 lazy `yjs` CRDT 雙向合併（含 HTTP 409 自動重試，旅伴各自編輯不互覆蓋）',
          en: 'Added zero-server collaboration L1 + L2: L1 compresses trips into `#share=` URLs + lazy `qrcode` SVG (one-tap copy import, no server); L2 upgrades Private GitHub Sync with lazy `yjs` CRDT bidirectional merge and automatic HTTP 409 conflict retries',
          ja: 'サーバーレス協調 L1＋L2 を追加：L1 は `CompressionStream` で旅程を URL `#share=` 圧縮＋遅延 `qrcode` SVG 表示（サーバー不要でコピー取込）；L2 は GitHub プライベート同期に遅延 `yjs` CRDT 双方向マージ（HTTP 409 自動リトライ）を追加',
          'zh-CN': '新增零服务器协作 L1＋L2：L1 通过原生 `CompressionStream` 将旅程压缩至 URL `#share=` 链接与 lazy `qrcode` SVG（零服务器、一键导入新副本）；L2 升级私人仓库同步支持 lazy `yjs` CRDT 双向合并（含 HTTP 409 自动重试，旅伴各自编辑不互覆盖）',
          ko: '무서버 협업 L1+L2 추가: L1은 `CompressionStream`으로 일정을 `#share=` URL로 압축하고 지연 `qrcode` SVG를 생성(서버 없이 복사본 가져오기); L2는 비공개 GitHub 동기화에 지연 `yjs` CRDT 양방향 병합(HTTP 409 자동 재시도)을 도입',
        },
      },
    ],
  },
  {
    version: 'v1.7.0',
    date: '2026-12-20',
    title: {
      'zh-HK': 'Dexie IndexedDB 儲存、Workbox 離線更新、跨日拖拉、OSRM 真實路徑與設施聚合',
      en: 'Dexie IndexedDB, Workbox PWA, Cross-Day Drag, OSRM Routing & POI Clustering',
      ja: 'Dexie IndexedDB・Workbox PWA・日跨ぎドラッグ・OSRM 実道路ルート・クラスタ表示',
      'zh-CN': 'Dexie IndexedDB 存储、Workbox 离线更新、跨日拖动、OSRM 真实路径与设施聚合',
      ko: 'Dexie IndexedDB 저장소, Workbox PWA, 날짜 간 드래그, OSRM 실제 경로 및 클러스터링',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '導入 Dexie.js IndexedDB 分層儲存（`jp_travel_pro_db`）：與 `localStorage` 雙寫備援、自動遷移舊資料並申請 `navigator.storage.persist()`，同時預留路線快取、媒體與 OCR 資料表',
          en: 'Added tiered Dexie.js IndexedDB persistence (`jp_travel_pro_db`) with `localStorage` dual-write fallback, seamless migration, `navigator.storage.persist()`, and tables for route cache, media blobs, and OCR cache',
          ja: 'Dexie.js による IndexedDB 階層ストレージ（`jp_travel_pro_db`）を導入。`localStorage` との二重書き込み・自動移行・`navigator.storage.persist()` に対応し、ルート・メディア・OCR 用テーブルを整備',
          'zh-CN': '引入 Dexie.js IndexedDB 分层存储（`jp_travel_pro_db`）：与 `localStorage` 双写备援、自动迁移旧数据并申请 `navigator.storage.persist()`，同时预留路线缓存、媒体与 OCR 数据表',
          ko: 'Dexie.js 기반 IndexedDB 계층 저장소(`jp_travel_pro_db`) 도입: `localStorage` 이중 기록·자동 마이그레이션·`navigator.storage.persist()`를 지원하고 경로·미디어·OCR 캐시 테이블을 추가',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '升級至 `vite-plugin-pwa` (Workbox) 自動建置預快取（取代手寫 `public/sw.js`）：全日本 POI／鐵路分塊與地圖圖磚採 Runtime CacheFirst，並於偵測新版本時顯示「立即更新／稍後」提示列',
          en: 'Replaced hand-written `public/sw.js` with `vite-plugin-pwa` (Workbox) build-time precaching, CacheFirst runtime caching for nationwide POI/rail chunks & map tiles, and a prompt-based update banner',
          ja: '手書きの `public/sw.js` を `vite-plugin-pwa` (Workbox) に刷新。全国 POI／鉄道チャンクと地図タイルの CacheFirst 実行時キャッシュ、および新バージョン通知バナー（今すぐ更新／あとで）を追加',
          'zh-CN': '升级至 `vite-plugin-pwa` (Workbox) 自动构建预缓存（取代手写 `public/sw.js`）：全日本 POI／铁路分块与地图瓦片采用 Runtime CacheFirst，并在检测到新版本时显示“立即更新／稍后”提示栏',
          ko: '수동 `public/sw.js`를 `vite-plugin-pwa`(Workbox)로 교체: 전국 POI/철도 청크와 지도 타일에 CacheFirst 런타임 캐시를 적용하고, 새 버전 감지 시 업데이트 알림 배너를 표시',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '以 `@dnd-kit` 重構行程拖拉體驗：支援觸控長按手把排序與跨日移動景點（同時保留手機單手「上移／下移」按鈕）',
          en: 'Upgraded itinerary drag-and-drop with `@dnd-kit` touch-friendly drag handles for same-day reordering and cross-day stop moves (while keeping one-hand Up/Down buttons)',
          ja: '`@dnd-kit` で行程ドラッグ＆ドロップを刷新。タッチ対応ハンドルによる同日並べ替え・別日への移動に対応しつつ、片手操作用の上下移動ボタンも維持',
          'zh-CN': '以 `@dnd-kit` 重构行程拖动体验：支持触控长按手柄排序与跨日移动景点（同时保留手机单手“上移／下移”按钮）',
          ko: '`@dnd-kit`으로 일정 드래그 앤 드롭을 개편: 터치 핸들로 같은 날 정렬 및 다른 날짜 이동을 지원하며, 한 손 조작 위/아래 버튼도 유지',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增 OSRM 真實道路路徑規劃（`src/services/routingApi.js`）：每日行程可一鍵計算步行／自駕／的士真實道路幾何與耗時，繪製於地圖 `routePane` 並自動離線快取至 Dexie；失敗自動退回直線估算',
          en: 'Added OSRM public road routing (`src/services/routingApi.js`): one-tap per-day real road geometry and durations for walk/drive/taxi legs on Leaflet `routePane`, cached offline in Dexie with straight-line fallback',
          ja: 'OSRM 実道路ルート取得（`src/services/routingApi.js`）を追加。各日の徒歩・車・タクシー区間の実道路形状と所要時間を `routePane` に描画し Dexie へキャッシュ（失敗時は直線推定を維持）',
          'zh-CN': '新增 OSRM 真实道路路径规划（`src/services/routingApi.js`）：每日行程可一键计算步行／自驾／出租车真实道路几何与耗时，绘制于地图 `routePane` 并自动离线缓存至 Dexie；失败自动退回直线估算',
          ko: 'OSRM 실제 도로 경로 탐색(`src/services/routingApi.js`) 추가: 일자별로 도보·자차·택시 구간의 실제 도로선과 소요 시간을 `routePane`에 표시하고 Dexie에 오프라인 캐시(실패 시 직선거리 추정 유지)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '詳情抽屜新增「最近日本離線設施」（以 `@turf/nearest-point` 即時運算本機 147,428 筆車站／便利店／公廁距離與步行分鐘），並於地圖圖層加入按需載入的 `supercluster` 密集聚合開關（`Z<15`）',
          en: 'Added offline "Nearest Japan Facilities" in `DetailDrawer` (`@turf/nearest-point` over bundled 147,428 stations/konbini/toilets with walk time) and a lazy-loaded `supercluster` POI clustering toggle below Zoom 15',
          ja: '詳細ドロワーに「最寄りの日本オフライン施設」（`@turf/nearest-point` で収録 147,428 件の駅・コンビニ・公衆トイレを即時算出）を追加し、地図レイヤーに遅延読み込み `supercluster` クラスタ切替（`Z<15`）を実装',
          'zh-CN': '详情抽屉新增“最近日本离线设施”（以 `@turf/nearest-point` 实时计算本机 147,428 条车站／便利店／公厕距离与步行分钟），并在地图图层加入按需加载的 `supercluster` 密集聚合开关（`Z<15`）',
          ko: '상세 서랍에 오프라인 "가장 가까운 일본 시설"(`@turf/nearest-point`로 내장 147,428건 역·편의점·화장실 거리 및 도보 시간 계산)을 추가하고, 지도 레이어에 지연 로딩 `supercluster` 클러스터링 토글(`Z<15`)을 구현',
        },
      },
    ],
  },
  {
    version: 'v1.6.0',
    date: '2026-12-19',
    title: {
      'zh-HK': 'KML/KMZ/GPX 匯入、行事曆 (.ics) 匯出、Photon 即時搜尋與匯率備援強化',
      en: 'KML/KMZ/GPX Import, Calendar (.ics) Export, Photon Autocomplete & FX Hardening',
      ja: 'KML/KMZ/GPX 取込・カレンダー (.ics) 出力・Photon 自動補完・為替API強化',
      'zh-CN': 'KML/KMZ/GPX 导入、日历 (.ics) 导出、Photon 实时搜索与汇率备援强化',
      ko: 'KML/KMZ/GPX 가져오기, 캘린더(.ics) 내보내기, Photon 자동완성 및 환율 API 강화',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增 Google 我的地圖 / GPX 匯入（動態載入 `@tmcw/togeojson` 與 `fflate`，零主包體積負擔）：支援 `.kml`、`.kmz`、`.gpx` 純前端解析、地點勾選預覽匯入口袋名單或指定 Day，並將路線軌跡繪製於地圖 `routePane`',
          en: 'Added client-side Google My Maps / GPX import (lazy-loaded `@tmcw/togeojson` + `fflate`, zero main-bundle cost): parses `.kml`, `.kmz`, and `.gpx` with preview checkboxes into Wishlist or any Day, and renders tracks on `routePane`',
          ja: 'Google マイマップ／GPX インポートを追加（`@tmcw/togeojson`・`fflate` を遅延読み込み）：`.kml`・`.kmz`・`.gpx` をブラウザ内で解析し、プレビュー選択でウィッシュリストや各日へ取込＆地図 `routePane` に軌跡を表示',
          'zh-CN': '新增 Google 我的地图 / GPX 导入（动态加载 `@tmcw/togeojson` 与 `fflate`，零主包体积负担）：支持 `.kml`、`.kmz`、`.gpx` 纯前端解析、地点勾选预览导入心愿单或指定 Day，并将路线轨迹绘制于地图 `routePane`',
          ko: 'Google 내 지도/GPX 가져오기 추가(`@tmcw/togeojson`·`fflate` 지연 로딩): `.kml`, `.kmz`, `.gpx`를 브라우저에서 직접 분석해 미리보기 선택 후 위시리스트/일정으로 등록하고 지도에 트랙을 표시',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增純瀏覽器 RFC 5545 行事曆 `.ics` 匯出（動態載入 `src/utils/icsExporter.js`）：彈窗支援勾選「每日景點行程／航班資訊／住宿登記」，自動套用目的地時區（如 `Asia/Tokyo`）並包含座標與訂位碼',
          en: 'Added zero-dependency RFC 5545 `.ics` calendar export (lazy-loaded `src/utils/icsExporter.js`) with a checkbox modal for Daily Stops, Flights, and Accommodations, destination timezone (`Asia/Tokyo`, etc.), GEO coords, and booking codes',
          ja: 'ゼロ依存の RFC 5545 カレンダー `.ics` 出力を追加（`src/utils/icsExporter.js` を遅延読み込み）。スポット／フライト／宿泊を個別に選択でき、目的地タイムゾーン（`Asia/Tokyo` 等）・座標・予約番号に対応',
          'zh-CN': '新增纯浏览器 RFC 5545 日历 `.ics` 导出（动态加载 `src/utils/icsExporter.js`）：弹窗支持勾选“每日景点行程／航班信息／住宿预订”，自动套用目的地时区（如 `Asia/Tokyo`）并包含坐标与预订码',
          ko: '의존성 없는 RFC 5545 캘린더 `.ics` 내보내기 추가(`src/utils/icsExporter.js` 지연 로딩): 일정/항공편/숙소를 체크박스로 선택할 수 있으며 현지 시간대(`Asia/Tokyo` 등), 좌표 및 예약번호를 포함',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '升級景點與私房餐廳地點搜尋：改以 Komoot Photon 公共 API 提供 300ms debounce 即時自動補全與座標加權（支援取消過期請求與快取），失敗自動回退 Nominatim',
          en: 'Upgraded place search in Stop Editor & Gourmet modals with Komoot Photon 300ms debounced live autocomplete, coordinate biasing, request cancellation, caching, and automatic Nominatim fallback',
          ja: 'スポット・グルメ追加モーダルの場所検索を Komoot Photon に刷新。300ms デバウンス自動補完、座標バイアス、リクエストキャンセル・キャッシュ、Nominatim 自動フォールバックに対応',
          'zh-CN': '升级景点与私房餐厅地点搜索：改用 Komoot Photon 公共 API 提供 300ms debounce 实时自动补全与坐标加权（支持取消过期请求与缓存），失败自动回退 Nominatim',
          ko: '일정/맛집 추가 모달의 장소 검색을 Komoot Photon으로 업그레이드: 300ms 디바운스 자동완성, 좌표 가중치, 요청 취소·캐시 및 Nominatim 자동 폴백 지원',
        },
      },
      {
        type: 'fix',
        text: {
          'zh-HK': '抽取共用 Safari 相容 `createTimeoutController`（`src/utils/http.js`），修復 `fxApi.js` 的 `AbortSignal.timeout()` 舊版 iOS Safari 相容問題，並新增 Frankfurter (ECB) 作為匯率第三備援',
          en: 'Extracted shared Safari-safe `createTimeoutController` (`src/utils/http.js`) to replace `AbortSignal.timeout()` in `fxApi.js`, and added Frankfurter (ECB) as the third live FX fallback',
          ja: 'Safari 互換の `createTimeoutController`（`src/utils/http.js`）を共通化し `fxApi.js` の `AbortSignal.timeout()` を置換、さらに為替 API の第3フォールバックとして Frankfurter (ECB) を追加',
          'zh-CN': '抽取共用 Safari 兼容 `createTimeoutController`（`src/utils/http.js`），修复 `fxApi.js` 的 `AbortSignal.timeout()` 旧版 iOS Safari 兼容问题，并新增 Frankfurter (ECB) 作为汇率第三备援',
          ko: 'Safari 호환 공용 `createTimeoutController`(`src/utils/http.js`)를 분리해 `fxApi.js`의 `AbortSignal.timeout()`을 대체하고, 환율 3차 폴백으로 Frankfurter(ECB)를 추가',
        },
      },
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-12-19',
    title: {
      'zh-HK': '全日本離線 OSM POI 圖資（13.8 萬筆秒開）與個人收藏餐廳 JSON 匯入',
      en: 'All-Japan Local OSM POI Datasets (138k+ Instant) & Gourmet JSON Import',
      ja: '全日本オフライン OSM POI データ（13.8万件即表示）＆グルメ JSON インポート',
      'zh-CN': '全日本离线 OSM POI 图资（13.8 万条秒开）与个人收藏餐厅 JSON 导入',
      ko: '일본 전국 로컬 OSM POI 데이터(13.8만 건 즉시 표시) 및 맛집 JSON 가져오기',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '「日本美食推介中心」新增私房餐廳彈窗加入「表單輸入 / JSON 匯入」分頁切換：支援單間物件或陣列批量匯入、自動解析 Google Maps 座標連結，並內建「一鍵填入範例」「複製範例 JSON」與即時偵測筆數／語法檢查',
          en: 'Added a Form / JSON Import switcher to the Gourmet custom restaurant modal supporting single objects or batch arrays, Google Maps URL coordinate parsing, one-click Load Sample & Copy Sample JSON buttons, live item count detection, and inline syntax validation',
          ja: 'グルメ手動追加モーダルに「フォーム入力／JSON インポート」切替を搭載。単体・配列の一括登録、Google Maps URL からの座標自動抽出、サンプル入力・コピー、件数プレビューと構文チェックに対応',
          'zh-CN': '「日本美食推介中心」新增私房餐厅弹窗加入“表单输入 / JSON 导入”标签切换：支持单家对象或数组批量导入、自动解析 Google Maps 坐标链接，并内置“一键填入示例”“复制示例 JSON”与实时检测条数／语法校验',
          ko: '맛집 직접 추가 모달에 폼 입력/JSON 가져오기 탭을 추가해 단일 객체·배열 일괄 등록, Google Maps URL 좌표 자동 추출, 샘플 채우기/복사, 실시간 개수 감지 및 구문 검증을 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '從全日本 OSM PBF 圖資直接抽取 4 類周邊設施成精簡本地圖資（便利店 48,756 筆、藥妝店 27,710 筆、咖啡廳 29,551 筆、公廁 32,163 筆，合計 138,180 筆），按需延遲載入並以緯度二分搜尋毫秒級顯示，日本全境零失敗零等待；日本以外自動回退 Overpass API，並保留 `scripts/extract_japan_pois.py` 隨時更新',
          en: 'Bundled all-Japan OSM PBF extracts for all 4 nearby POI layers (48,756 convenience stores, 27,710 drugstores, 29,551 cafes, 32,163 public toilets — 138,180 POIs total) as lazy-loaded Vite chunks with O(log N) latitude binary search for instant zero-retry rendering across Japan; automatically falls back to Overpass API outside Japan, with `scripts/extract_japan_pois.py` included for future refreshes',
          ja: '全日本 OSM PBF から周辺4カテゴリ（コンビニ 48,756件・ドラッグストア 27,710件・カフェ 29,551件・公衆トイレ 32,163件、計 138,180件）を軽量JSON化し遅延読み込み＋二分探索で日本全国を即座に無失敗表示。日本国外は Overpass API に自動フォールバックし、更新用スクリプト `scripts/extract_japan_pois.py` も同梱',
          'zh-CN': '从全日本 OSM PBF 图资直接抽取 4 类周边设施为精简本地数据（便利店 48,756 条、药妆店 27,710 条、咖啡厅 29,551 条、公厕 32,163 条，合计 138,180 条），按需延迟加载并以纬度二分查找毫秒级渲染，日本全境零失败零等待；日本以外自动回退 Overpass API，并保留 `scripts/extract_japan_pois.py` 随时更新',
          ko: '일본 전국 OSM PBF에서 4종 주변시설(편의점 48,756, 드럭스토어 27,710, 카페 29,551, 공중화장실 32,163 — 총 138,180건)을 경량 JSON으로 추출해 지연 로딩 및 이진 탐색으로 일본 전역에서 지연·오류 없이 즉시 표시하며, 일본 외 지역은 Overpass API로 자동 폴백(`scripts/extract_japan_pois.py` 포함)',
        },
      },
    ],
  },
  {
    version: 'v1.4.2',
    date: '2026-12-19',
    title: {
      'zh-HK': '強化 OSM Overpass 連線穩定性',
      en: 'Harden OSM Overpass Connectivity',
      ja: 'OSM Overpass 接続の安定性を強化',
      'zh-CN': '强化 OSM Overpass 连接稳定性',
      ko: 'OSM Overpass 연결 안정성 강화',
    },
    items: [
      {
        type: 'fix',
        text: {
          'zh-HK': '改用無自訂標頭的簡單 CORS 請求（免預檢，兼容 Safari/Firefox）、鏡像增至 6 個並雙輪退避重試；藥妝店只查 shop=chemist + amenity=pharmacy；重試按鈕提示實際失敗原因',
          en: 'Simple CORS requests (no custom headers, no preflight; Safari/Firefox safe), 6 mirrors with two-pass backoff retry; drugstore now queries only shop=chemist + amenity=pharmacy; retry tooltip shows the actual failure reason',
          ja: 'カスタムヘッダーなしの単純CORSリクエスト、ミラー6台と2巡リトライ、ドラッグストアは shop=chemist + amenity=pharmacy のみ、再試行ボタンに失敗理由を表示',
          'zh-CN': '改用无自定义头的简单 CORS 请求（免预检，兼容 Safari/Firefox）、镜像增至 6 个并双轮退避重试；药妆店只查 shop=chemist + amenity=pharmacy；重试按钮提示实际失败原因',
          ko: '커스텀 헤더 없는 단순 CORS 요청, 미러 6개 2회전 재시도, 드럭스토어는 shop=chemist + amenity=pharmacy만 조회, 재시도 버튼에 실패 원인 표시',
        },
      },
    ],
  },
  {
    version: 'v1.4.1',
    date: '2026-12-19',
    title: {
      'zh-HK': '修復美食中心手動輸入彈窗遮擋與 5 類 OSM 周邊設施顯示問題',
      en: 'Fix Gourmet Manual Input Modal & All 5 OSM Nearby POI Layers',
      ja: 'グルメ手動追加モーダル修正＆周辺OSM 5レイヤー表示強化',
      'zh-CN': '修复美食中心手动输入弹窗遮挡与 5 类 OSM 周边设施显示问题',
      ko: '맛집 직접 입력 모달 수정 및 5종 OSM 주변시설 표시 개선',
    },
    items: [
      {
        type: 'fix',
        text: {
          'zh-HK': '「日本美食推介中心」新增私房餐廳彈窗改以 `createPortal` 掛載至 `document.body` 並修復 `.modal-card > form` 捲動與手機版輸入框 `16px` 防縮放，不再被頂列／底列遮擋；同時新增地點搜尋、手動經緯度、營業時間、預約標記與搜尋空狀態「一鍵手動新增」按鈕',
          en: 'Mounted the Gourmet custom restaurant modal via `createPortal` to `document.body`, fixed `.modal-card > form` flex scrolling & mobile 16px input font-size so TopBar/BottomNav never clip it; added place keyword lookup, manual Lat/Lng fields, opening hours, reservation flag, and empty-state quick-add CTA',
          ja: 'グルメ手動追加モーダルを `createPortal` 化しフォームのスクロールとスマホ入力時の自動ズームを修正。店舗検索・緯度経度手入力・営業時間・予約要否・検索結果0件時のワンクリック追加ボタンを搭載',
          'zh-CN': '「日本美食推介中心」新增私房餐厅弹窗改以 `createPortal` 挂载至 `document.body` 并修复 `.modal-card > form` 滚动与手机端输入框 `16px` 防缩放；同时新增地点搜索、手动经纬度、营业时间、预约标记与搜索空状态“一键手动新增”按钮',
          ko: '맛집 직접 추가 모달을 `createPortal`로 `document.body`에 렌더링하고 폼 스크롤 및 모바일 16px 입력을 수정했으며, 장소 검색·위경도 직접 입력·영업시간·예약 여부·검색 결과 없음 시 즉시 추가 버튼을 제공',
        },
      },
      {
        type: 'fix',
        text: {
          'zh-HK': '全面重構 5 類 OSM 周邊設施查詢管線：改用相容舊版 iOS Safari 的逾時控制、優先切換高速 CORS 鏡像 `overpass.kumi.systems`、加入節流佇列防 429、支援 `nwr + out center` 建築型 POI；「附近鐵道車站 (OSM)」改採本機 9,248 座真實車站圖資秒開零失敗',
          en: 'Overhauled the 5 OSM POI layers with Safari-safe `AbortController` timeouts, healthy CORS mirror rotation (`overpass.kumi.systems` first), request pacing to avoid HTTP 429, bbox clamping, and `nwr + out center` queries; Nearby Stations now uses the bundled 9,248 real OSM Japan stations local-first for instant 100% reliability',
          ja: '周辺OSM 5レイヤーを刷新：Safari互換タイムアウト・高速CORSミラー優先（`overpass.kumi.systems`）・429回避キュー・`nwr + out center` に対応し、周辺駅は内蔵9,248駅の実データから即時表示',
          'zh-CN': '全面重构 5 类 OSM 周边设施查询管线：改用兼容旧版 iOS Safari 的超时控制、优先切换高速 CORS 镜像 `overpass.kumi.systems`、加入节流队列防 429、支持 `nwr + out center` 建筑型 POI；「附近铁道车站」改采本地 9,248 座真实车站秒开零失败',
          ko: '5종 OSM 주변시설 파이프라인을 개편하여 Safari 호환 타임아웃, 빠른 CORS 미러(`overpass.kumi.systems`), 429 방지 큐, `nwr + out center` 쿼리를 적용하고, 주변 기차역은 내장 9,248개 실제 역 데이터로 즉시 표시',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '地圖「圖層與設施」門檻調整為 `Zoom ≥ 12`（車站 `Zoom ≥ 11`），於彈窗內直接提供「放大載入 (Z14)」按鈕、即時數量標籤及失敗「重試」按鈕，並於手機切回地圖分頁時自動重新載入已勾選的 OSM 圖層',
          en: 'Lowered OSM load threshold to `Zoom ≥ 12` (`Zoom ≥ 11` for local stations), added an inline "Zoom In (Z14)" button, live per-layer count pills, clickable retry buttons, and auto-refresh when switching back to the mobile Map tab',
          ja: 'OSM表示閾値を `Zoom ≥ 12`（駅は `Zoom ≥ 11`）へ緩和し、ワンクリック「拡大して表示 (Z14)」・件数バッジ・再試行ボタン・モバイル地図タブ復帰時の自動読込を追加',
          'zh-CN': '地图「图层与设施」门槛调整为 `Zoom ≥ 12`（车站 `Zoom ≥ 11`），于弹窗内直接提供“放大加载 (Z14)”按钮、实时数量标签及失败“重试”按钮，并于手机切回地图分页时自动重新加载已勾选的 OSM 图层',
          ko: 'OSM 표시 기준을 `Zoom ≥ 12`(기차역 `Zoom ≥ 11`)로 완화하고 팝오버 내 원클릭 확대(Z14)·실시간 개수 배지·재시도 버튼 및 모바일 지도 탭 복귀 시 자동 갱신 추가',
        },
      },
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-12-18',
    title: {
      'zh-HK': '真實鐵道軌跡全面對齊：特急・新幹線真軌行駛・北陸等4條新幹線補齊至東京・防遮擋車站名圖層',
      en: 'Real OSM Express Tracks, Complete Tokyo-Origin Shinkansen & Top-Layer Station Name Labels',
      ja: '特急・新幹線リアル軌道対応・北陸ほか4新幹線東京発着完全化・路線被り防止駅名レイヤー',
      'zh-CN': '真实铁道轨迹全面对齐：特急・新干线真轨行驶・北陆等4条新干线补齐至东京・防遮挡车站名图层',
      ko: '특급·신칸센 실제 선로 반영 · 호쿠리쿠 등 4개 신칸센 도쿄 완주 · 노선 가림 방지 역명 레이어',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '「特急・新幹線」全 15 條精選列車（HARUKA、N\'EX、Skyliner、Rapi:t、北斗、富士回遊、雷鳥號、由布院之森、浪漫特快、火之鳥與 5 大新幹線）全面改依真實 OSM 鐵道幾何區間裁剪拼接行駛，不再畫直線連線',
          en: 'All 15 curated Shinkansen & Limited Express routes (HARUKA, N\'EX, Skyliner, Rapi:t, Hokuto, Fuji Excursion, Thunderbird, Yufuin no Mori, Romancecar, Hinotori) now render along real sliced OSM railway geometries instead of straight stop-to-stop lines',
          ja: '主要新幹線・特急15路線すべてを直線結線から実測OSM鉄道路線の区間合成ジオメトリへ刷新',
          'zh-CN': '「特急・新干线」全 15 条精选列车全面改依真实 OSM 铁道几何区间裁剪拼接行驶，不再画直线连线',
          ko: '엄선 특급·신칸센 15개 노선 전체를 직선 연결이 아닌 실제 OSM 철도 선로 기하 구간 조합으로 렌더링',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '完整補齊 **北陸新幹線（東京↔大宮↔高崎↔輕井澤↔長野↔富山↔金澤↔福井↔敦賀 24 站）**、上越新幹線、山形新幹線、秋田新幹線共軌段至東京站起點，並清理 `福井駅` 重複站點',
          en: 'Completed shared Tokyo-origin OSM track corridors for Hokuriku (full 24-station Tokyo–Tsuruga route), Joetsu, Yamagata, and Akita Shinkansen lines across both Express and Nationwide Line views, and deduplicated Fukui station',
          ja: '北陸新幹線（東京〜敦賀 全24駅）・上越・山形・秋田新幹線の東京発着共用区間を実軌道で完全補完し、重複駅（福井駅）を統合',
          'zh-CN': '完整补齐北陆新干线（东京↔敦贺 24 站）、上越新干线、山形新干线、秋田新干线共轨段至东京站起点，并清理重复站点',
          ko: '호쿠리쿠 신칸센(도쿄↔츠루가 24개 역)·조에쓰·야마가타·아키타 신칸센의 도쿄 기점 공용 선로 구간을 완전 보완하고 중복 역을 정리',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增專屬最上層車站圓點（`railStationDotPane`）與車站名標籤圖層（`railStationLabelPane`）：無論單線高亮或開啟全國鐵道網，所有路線車站名永遠顯示於所有路線之上絕不被遮擋，具螢幕空間自動避讓防重疊、縮放漸進展開與一鍵點擊查真實月台與時刻表',
          en: 'Added dedicated top-z station dot (`474`) & station name label (`476`) panes strictly above all rail/itinerary polylines, featuring screen-space collision avoidance, zoom-progressive nationwide station names, and 1-tap platform/timetable drawer lookup',
          ja: '全路線より前面に描画される専用駅名レイヤー（`railStationLabelPane`）を新設：単一路線・全国路線網ともに路線に隠れず駅名を表示し、自動重なり回避・ズーム連動表示・タップで番線＆時刻表確認に対応',
          'zh-CN': '新增专属最上层车站圆点与车站名标签图层：所有路线车站名永远显示于路线之上绝不被遮挡，支持自动避让防重叠、缩放渐进展开与一键点击查站台时刻表',
          ko: '모든 노선 선로 위에 렌더링되는 전용 역명 레이어(`railStationLabelPane`)를 신설하여 노선 가림을 원천 차단하고, 자동 겹침 회피·줌 연동 표시·클릭 시 승강장/시간표 조회 지원',
        },
      },
    ],
  },
  {
    version: 'v1.3.1',
    date: '2026-12-18',
    title: {
      'zh-HK': '修復手機版冷啟動出現 Invalid LatLng (NaN, NaN) 崩潰問題',
      en: 'Fix Mobile Cold-Start Invalid LatLng (NaN, NaN) Crash',
      ja: 'モバイル初回起動時の Invalid LatLng (NaN, NaN) エラーを修正',
      'zh-CN': '修复手机版冷启动出现 Invalid LatLng (NaN, NaN) 崩溃问题',
      ko: '모바일 첫 실행 시 Invalid LatLng (NaN, NaN) 오류 수정',
    },
    items: [
      {
        type: 'fix',
        text: {
          'zh-HK': '於互動地圖加入 `safeFitBounds` / `safeFlyTo` 隱藏容器安全防護：手機版冷啟動時地圖容器尚在隱藏（`0×0`）階段改為暫存目標範圍，待切換至地圖分頁或點選鐵路「地圖顯示」自動展開並完成尺寸計算後再平滑定位，根治 `Invalid LatLng object: (NaN, NaN)`',
          en: 'Added `safeFitBounds` / `safeFlyTo` viewport guards in `JapanMapCanvas`: defers map zoom/pan calls while the mobile map container is hidden (`0x0`) and flushes smoothly once visible (including mobile rail "Show on Map" auto-switch), eliminating the `Invalid LatLng object: (NaN, NaN)` crash',
          ja: 'モバイル初期表示で非表示（`0×0`）の地図コンテナに対する `fitBounds`/`flyTo` を安全に遅延実行する仕組みを追加し、`Invalid LatLng object: (NaN, NaN)` クラッシュを完全に解消',
          'zh-CN': '在互动地图加入 `safeFitBounds` / `safeFlyTo` 隐藏容器安全防护：手机版冷启动时暂存目标范围，待切换至地图分页或点击铁路“地图显示”自动展开并完成尺寸计算后再平滑定位，根治 `Invalid LatLng object: (NaN, NaN)`',
          ko: '모바일 초기 실행 시 숨겨진 지도(`0×0`)에서 `fitBounds`/`flyTo` 호출을 보류했다가 지도 탭 전환 시 안전하게 반영하도록 수정하여 `Invalid LatLng object: (NaN, NaN)` 오류를 완전히 해결',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '強化錯誤邊界復原機制並升級 PWA Service Worker 快取版本（`jp-travel-pro-v1.3.1`），確保手機瀏覽器立即套用最新修復',
          en: 'Added in-place recovery action to `ErrorBoundary` and bumped PWA Service Worker cache (`jp-travel-pro-v1.3.1`) for immediate mobile updates',
          ja: 'エラー境界のリカバリボタンと PWA キャッシュ更新（`jp-travel-pro-v1.3.1`）を強化',
          'zh-CN': '强化错误边界恢复机制并升级 PWA Service Worker 缓存版本（`jp-travel-pro-v1.3.1`），确保手机浏览器立即生效',
          ko: '오류 화면 복구 버튼 추가 및 PWA 캐시 버전(`jp-travel-pro-v1.3.1`) 업데이트',
        },
      },
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-12-17',
    title: {
      'zh-HK': '日本全國鐵路查詢中心：新幹線・JR・地鐵・私鐵全國路線圖・特急與鐵路周遊券篩選',
      en: 'Japan Nationwide Railway Explorer: All-Japan Rail Map, Express Lookup & Rail Pass Filter',
      ja: '日本全国鉄道エクスプローラー：全国鉄道路線図・特急検索・レールパス判定・駅間試算',
      'zh-CN': '日本全国铁路查询中心：新干线・JR・地铁・私铁全国路线图・特急与周游券筛选',
      ko: '일본 전국 철도 탐색기: 전국 철도 노선도 · 특급 조회 · 레일 패스 필터 · 구간 계산기',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '互動地圖新增日本全國鐵道路線開放圖資（延遲載入，涵蓋新幹線／JR 在來線／地下鐵／私鐵／三鐵輕軌 5 大分層，預設潔淨關閉並支援「全選／全隱藏」與 Canvas 高效渲染）',
          en: 'Added lazy-loaded nationwide Japan railway geometry on the Leaflet map across 5 independently toggleable categories (Shinkansen, JR, Metro, Private, 3rd-Sector/Tram) rendered on a high-performance Canvas pane with clean-start defaults',
          ja: '全国鉄道路線データ（新幹線／JR在来線／地下鉄／私鉄／三セク・路面）の5カテゴリ独立レイヤーを地図へ追加（遅延読込＋Canvas高速描画・初期オフ）',
          'zh-CN': '互动地图新增日本全国铁路路线开放图资（延迟加载，涵盖新干线／JR 在来线／地铁／私铁／三铁轻轨 5 大分层，默认关闭并支持“全选／全隐藏”与 Canvas 高效渲染）',
          ko: '지도에 일본 전국 철도 노선 5개 카테고리(신칸센/JR/지하철/사철/제3섹터·트램) 독립 레이어 추가(지연 로드 및 Canvas 고속 렌더링, 기본 꺼짐)',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '新增頂部獨立分頁「日本鐵路」（參考 Japan Travel by NAVITIME 與 Japan Travel Planner）：整合 15 條精選新幹線與人氣特急（HARUKA、N\'EX、Skyliner、Rapi:t、由布院之森、火之鳥、浪漫特快等）、全國分線查詢、9,257 座真實車站搜尋與一鍵定位查月台',
          en: 'Added dedicated Japan Rail tab inspired by NAVITIME & Japan Travel Planner: 15 curated Shinkansen & Limited Express trains, nationwide line browser by operator/category, 9,257-station search with 1-click map fly-to & real OSM platform lookup',
          ja: '専用「日本鉄道」タブを新設：主要新幹線・人気特急15路線（はるか・N\'EX・スカイライナー・ゆふいんの森・ひのとり等）、事業者別全国路線ブラウザ、全国9,257駅検索＆ワンクリック地図移動＋番線確認に対応',
          'zh-CN': '新增顶部独立标签页「日本铁路」：整合 15 条精选新干线与人气特急（HARUKA、N\'EX、Skyliner、Rapi:t、由布院之森、火之鸟、浪漫特快等）、全国分线查询、9,257 座真实车站搜索与一键定位查站台',
          ko: '전용「일본 철도」탭 신설: 주요 신칸센·인기 특급 15종(하루카·N\'EX·스카이라이너·유후인노모리·히노토리 등), 전국 노선별 조회, 9,257개 역 검색 및 원클릭 지도 이동·승강장 조회 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '內建鐵路周遊券適用篩選（全國 JR Pass、關西廣域、JR 北海道、東京廣域、JR 九州、關西私鐵 Pass 動態標記適用／需補券／不適用）與點對點距離・車程・JPY/HKD 參考車資估算器，並直達 Yahoo! 乗換案内、NAVITIME、SmartEX 等官方實時班次與訂票入口',
          en: 'Added Rail Pass compatibility filter (JR Nationwide, Kansai Wide, JR Hokkaido, Tokyo Wide, JR Kyushu, Kansai Railway Pass) and a station-to-station distance/duration/JPY+HKD fare estimator linked directly to real Yahoo! Transit, NAVITIME & official booking portals',
          ja: '各種レールパス対応判定（全国JRパス・関西ワイド・JR北海道・東京ワイド・JR九州・関西私鉄パス）と駅間距離・所要時間・運賃(JPY/HKD)めやす試算機を追加し、Yahoo!乗換案内・NAVITIME・SmartEX等の公式時刻表・予約ページへ直結',
          'zh-CN': '内置铁路周游券适用筛选（全国 JR Pass、关西广域、JR 北海道、东京广域、JR 九州、关西私铁 Pass 动态标记适用／需补券／不适用）与点对点距离・车程・JPY/HKD 参考车资估算器，直达官方实时班次与订票入口',
          ko: '레일 패스 호환 필터(전국 JR 패스·간사이 와이드·JR 홋카이도·도쿄 와이드·JR 규슈·간사이 사철 패스)와 역간 거리·소요시간·JPY/HKD 예상 요금 계산기를 탑재하고 Yahoo!·NAVITIME·공식 예매 사이트와 직결',
        },
      },
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-12-17',
    title: {
      'zh-HK': '互動地圖獨立圖層升級：每日獨立 Day Layer・5 類專屬符號・車站真實月台與班次入口',
      en: 'Interactive Map Layer Upgrade: Per-Day Layers, 5 Distinct OSM Pins & Real Station Platforms',
      ja: '地図レイヤー強化：日別独立レイヤー・5種専用アイコン・駅リアル番線＆公式時刻表連携',
      'zh-CN': '互动地图独立图层升级：每日独立 Day Layer・5 类专属符号・车站真实站台与班次入口',
      ko: '지도 레이어 업그레이드: 일차별 독립 레이어 · 5종 전용 아이콘 · 실제 역 승강장 & 시간표 링크',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '每一個 Day 獨立為專屬 Leaflet LayerGroup：可於「圖層與設施」或底部圖例任意勾選疊加多日路線（如同時顯示 Day 1 + Day 4），且保留左側點擊天數自動同步',
          en: 'Each itinerary Day now uses its own independent Leaflet LayerGroup with checkboxes & clickable legend chips to compare any combination of days while auto-syncing with the left day tabs',
          ja: '各日程ごとに独立した Leaflet LayerGroup を割り当て、任意の日程を組み合わせて重ね表示できるチェックボックス＆凡例を追加',
          'zh-CN': '每一个 Day 独立为专属 Leaflet LayerGroup：可于「图层与设施」或底部图例任意勾选叠加多日路线，且保留左侧点击天数自动同步',
          ko: '각 일차마다 독립된 Leaflet LayerGroup을 제공하여 원하는 일차를 자유롭게 겹쳐 비교할 수 있으며 좌측 일차 탭과 자동 연동',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '5 類 OSM 周邊設施（便利店／藥妝／咖啡／車站／公廁）全面拆分為獨立 Layer 與獨立請求訊號（AbortController），並改用 5 種截然不同的形狀配色（便利店自動依 7-Eleven／FamilyMart／Lawson 品牌分色）',
          en: 'Separated all 5 OSM POI categories (Konbini, Drugstore, Cafe, Station, Toilet) into independent LayerGroups and AbortControllers with 5 distinct shapes/colors (including 7-Eleven, FamilyMart & Lawson brand coloring)',
          ja: '周辺施設5種（コンビニ／ドラッグストア／カフェ／駅／トイレ）を独立レイヤー＆独立通信に分離し、5種の異なる形状・配色（コンビニは7-11・ファミマ・ローソン自動色分け）を実装',
          'zh-CN': '5 类 OSM 周边设施全面拆分为独立 Layer 与独立请求信号，并采用 5 种截然不同的形状配色（便利店自动依 7-Eleven / FamilyMart / Lawson 品牌分色）',
          ko: '5종 OSM 주변시설(편의점/드럭스토어/카페/기차역/화장실)을 독립 레이어와 독립 요청으로 분리하고 5가지 고유 모양·색상(세븐일레븐/패밀리마트/로손 브랜드 색상 자동 적용) 구현',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '點擊 OSM 鐵道車站即透過 Overpass 抓取真實月台編號（1番線、2番線…）與經過路線色條（2-Stage Popup → 詳情抽屜），並提供 Yahoo! 乗換案内、NAVITIME、Jorudan 與 Google Maps 真實即時班次連結',
          en: 'Clicking an OSM railway station fetches real OpenStreetMap platforms & passing rail lines in a 2-stage Popup -> DetailDrawer, paired with direct Yahoo! Transit, NAVITIME, Jorudan & Google Maps live timetable links',
          ja: 'OSM駅ピンをクリックすると実データから番線番号と乗入れ路線を取得し、2段階ポップアップ→詳細ドロワーで表示（Yahoo!乗換案内・NAVITIME・ジョルダン・Googleマップ即時時刻表直結）',
          'zh-CN': '点击 OSM 铁道车站即通过 Overpass 抓取真实站台编号与经过线路色条（2-Stage Popup → 详情抽屉），并提供 Yahoo! 乘换案内、NAVITIME、Jorudan 与 Google Maps 实时班次链接',
          ko: 'OSM 기차역 클릭 시 실제 승강장 번호와 경유 노선을 Overpass에서 실시간 조회하고(2단계 팝업→상세 드로어), Yahoo! 환승안내·NAVITIME·Jorudan·Google 지도 실시간 시간표 링크 제공',
        },
      },
    ],
  },
  {
    version: 'v1.1.1',
    date: '2026-12-17',
    title: {
      'zh-HK': '修復行程列表無法向下滑動問題',
      en: 'Fix Itinerary Panel Vertical Scrolling',
      ja: '旅程リストが下にスクロールできない不具合を修正',
      'zh-CN': '修复行程列表无法向下滑动问题',
      ko: '일정 목록 세로 스크롤 불가 버그 수정',
    },
    items: [
      {
        type: 'fix',
        text: {
          'zh-HK': '修復 `.day-section` 在 Flexbox 捲動容器內因 `overflow: hidden` 導致卡片被壓縮截斷、無法向下捲動瀏覽剩餘景點的問題',
          en: 'Fixed Flexbox shrinking issue where `.day-section` clipped lower itinerary stops and prevented `.pane-scroll` from scrolling down',
          ja: 'Flexbox コンテナ内で `.day-section` が縮小されて下部スポットが切り捨てられ、スクロールできなくなる問題を修正',
          'zh-CN': '修复 `.day-section` 在 Flexbox 滚动容器内因 `overflow: hidden` 导致卡片被压缩截断、无法向下滚动浏览剩余景点的问题',
          ko: 'Flexbox 스크롤 컨테이너에서 `.day-section`이 축소되어 하단 일정이 잘리고 스크롤되지 않던 문제를 수정',
        },
      },
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-12-15',
    title: {
      'zh-HK': '私人倉庫同步・批次行程匯入・航班住宿卡・跨區幣別升級',
      en: 'Private Repo Sync, Batch JSON Import, Flights/Hotels Card & Cross-Region Currency',
      ja: '非公開リポジトリ同期・一括JSON取込・フライト/宿泊カード・多地域通貨対応',
      'zh-CN': '私有仓库同步・批量行程导入・航班住宿卡・跨区币种升级',
      ko: '프라이빗 저장소 동기화 · JSON 일괄 가져오기 · 항공/숙소 카드 · 현지 통화 지원',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '新增「私人倉庫同步 / 批次匯入 JSON」中心：支援透過 Fine-Grained PAT 直接讀寫個人 GitHub Private Repo，以及本機一次多選外部行程 JSON 自動補全座標、NFKC 修復字元與合併匯入',
          en: 'Added Private Repo Sync & Batch JSON Import modal: pull/push trips directly to your private GitHub repo via browser-local PAT, or multi-select external JSON files with auto geocoding & NFKC text cleanup',
          ja: 'プライベートリポジトリ同期＆複数JSON一括取込を追加：個人非公開GitHubリポジトリとの直接同期および外部形式JSONの自動座標補完・文字正規化マージに対応',
          'zh-CN': '新增「私有仓库同步 / 批量导入 JSON」中心：支持通过 Fine-Grained PAT 直接读写个人 GitHub Private Repo，以及本地多选外部行程 JSON 自动补全坐标与合并导入',
          ko: '프라이빗 저장소 동기화 & 다중 JSON 가져오기 추가: 개인 GitHub Private Repo 직접 동기화 및 외부 일정 JSON 자동 좌표 보완/병합 지원',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '行程與總覽新增「航班與住宿預訂速覽卡」，自動整合航班號、起降時間、民宿地址與入住日期',
          en: 'Added Flights & Lodging overview card in Itinerary and Summary, consolidating flight numbers, schedules, hotel addresses, and check-in/out dates',
          ja: '旅程表・サマリーに「フライト・宿泊予約サマリーカード」を追加し、便名・時刻・ホテル住所を一覧表示',
          'zh-CN': '行程与总览新增「航班与住宿预订速览卡」，自动整合航班号、起降时间、酒店地址与入住日期',
          ko: '일정 및 요약 화면에 항공편/숙소 예약 요약 카드 추가',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '記賬支援 `Is_Settled` 已結清切換（已結清項目自動排除在待轉帳分帳外）、保留細分類標籤 (`Sub_Category`) 與歷史鎖定港幣金額 (`Base_Amount`)',
          en: 'Expenses now support Is_Settled toggle (excluded from pending settlements), Sub_Category badges, and exact locked historical HKD amounts',
          ja: '家計簿に精算済(Is_Settled)トグル、サブカテゴリ表示、確定HKD金額の保持に対応',
          'zh-CN': '记账支持 Is_Settled 已结清切换（自动排除待转账分摊）、细分类标签与历史锁定港币金额',
          ko: '가계부에 정산완료(Is_Settled) 토글, 세부 카테고리 태그, 확정 HKD 금액 보존 기능 추가',
        },
      },
      {
        type: 'improve',
        text: {
          'zh-HK': '開啟輕量跨區相容：可設定旅程國家／地區（如日本 JP、中國大陸 CN、台灣 TW、韓國 KR 等），非日本行程記賬預設自動切換當地貨幣（維持 HKD 結算）並支援對應國家地點搜尋與天氣',
          en: 'Lightweight cross-region support: set trip country/region so non-Japan trips auto-default expense currency to local currency (settled in HKD) with matching geocoding & weather',
          ja: '軽量クロスリージョン対応：日本以外の国・地域設定時に現地通貨を自動選択（HKD精算維持）し、該当地域の検索・天気に対応',
          'zh-CN': '开启轻量跨区兼容：可设置旅程国家/地区，非日本行程记账默认自动切换当地货币（维持 HKD 结算）并支持对应国家地点搜索与天气',
          ko: '경량 다국가 호환 지원: 비일본 여행 시 현지 통화 자동 기본 설정(HKD 정산 유지) 및 현지 검색·날씨 연동',
        },
      },
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-12-14',
    title: {
      'zh-HK': 'JP Travel Pro 正式版發佈 — 日本全能旅遊規劃平台',
      en: 'JP Travel Pro v1.0.0 — All-in-One Japan Travel Platform',
      ja: 'JP Travel Pro v1.0.0 正式リリース',
      'zh-CN': 'JP Travel Pro 正式版发布 — 日本全能旅游规划平台',
      ko: 'JP Travel Pro v1.0.0 정식 출시',
    },
    items: [
      {
        type: 'feat',
        text: {
          'zh-HK': '時間軸行程規劃器＋口袋名單池：支援拖拉與手機單手上下微調、自動計算路段距離與交通時間（參考 Funliday / 去趣）',
          en: 'Timeline Itinerary & Wishlist: drag-and-drop or 1-hand reorder, auto distance & transit time estimates',
          ja: 'タイムライン旅程＆行きたいリスト：並べ替え・区間距離＆所要時間自動計算に対応',
          'zh-CN': '时间轴行程规划器＋心愿单：支持拖拽与手机单手上下微调、自动计算路段距离与交通时间',
          ko: '타임라인 일정 & 위시리스트: 드래그·원핸드 순서 변경, 구간 거리 및 이동시간 자동 계산',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '純 Leaflet 互動地圖（參考 JP InfoMap Pro）：SVG 向量編號標記、2-Stage Popup→詳情抽屜、Carto/GSI/OSM 底圖、測距尺與 OSM 便利店/藥妝/車站即時圖層',
          en: 'Pure Leaflet Interactive Map: SVG numbered pins, 2-stage Popup→Drawer UX, Carto/GSI/OSM basemaps, ruler & on-demand OSM POIs',
          ja: 'Leaflet 高機能地図：SVGベクター番号ピン、2段階詳細ドロワー、地理院地図/Carto切替、距離計測＆周辺施設レイヤー',
          'zh-CN': '纯 Leaflet 互动地图：SVG 向量编号标记、2-Stage 详情抽屉、Carto/GSI/OSM 底图、测距尺与 OSM 周边图层',
          ko: 'Leaflet 인터랙티브 지도: SVG 벡터 핀, 2단계 상세 드로어, Carto/GSI/OSM 지도, 거리 측정 & OSM 편의시설',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': '日本美食推介中心：42+ 精選東京/京都/大阪/北海道/福岡/名古屋/沖繩餐廳，附 Tabelog 參考分數、百名店標籤與一鍵排入行程',
          en: 'Japan Gourmet Directory: 42+ curated restaurants across 7 Japan hubs with Tabelog reference scores, deep links & 1-click add to day',
          ja: '日本グルメガイド：主要7都市42店以上を収録、食べログ参考スコア＆ワンクリック旅程追加',
          'zh-CN': '日本美食推荐中心：42+ 精选日本各地餐厅，附 Tabelog 参考评分与一键排入行程',
          ko: '일본 맛집 가이드: 7개 지역 42+ 엄선 맛집, 타베로그 참고 평점 & 원클릭 일정 추가',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': 'HKD 基準多幣別記賬與分帳：自動換算即時匯率、Chart.js 消費分析圖表、以及最少轉帳次數結算演算法',
          en: 'HKD-base Multi-Currency Expenses & Bill Splitting: Chart.js analytics & minimum-transfer settlement solver',
          ja: 'HKD基準 多通貨家計簿＆割り勘：Chart.jsグラフ分析・最小送金回数精算アルゴリズム搭載',
          'zh-CN': 'HKD 基准多币种记账与分账：自动换算实时汇率、Chart.js 图表与最少转账次数结算方案',
          ko: 'HKD 기준 다중통화 가계부 & 정산: Chart.js 소비 분석 및 최소 이체 정산 알고리즘',
        },
      },
      {
        type: 'feat',
        text: {
          'zh-HK': 'PackPoint 智慧打包清單＋即時 Open-Meteo 日本天氣連動＋雙層版本歷程（行程快照 Diff/回溯 + 更新日誌）＋ 5 國語言即時切換',
          en: 'PackPoint Smart Packing + Live Open-Meteo Japan Weather + Dual Version History (Trip Snapshots & Changelog) + 5-Language UI',
          ja: 'PackPointスマートパッキング＋日本天気連動＋旅程スナップショット差分復元＋5言語対応',
          'zh-CN': 'PackPoint 智能打包清单＋Open-Meteo 日本天气联动＋双层版本历程（行程快照 Diff/回溯 + 更新日志）＋ 5 国语言切换',
          ko: 'PackPoint 스마트 짐싸기 + 일본 실시간 날씨 연동 + 일정 스냅샷 비교/복원 + 5개국어 지원',
        },
      },
    ],
  },
];

export const QUICK_GUIDE_SECTIONS: QuickGuideSection[] = [
  {
    title: {
      'zh-HK': '1. 左右分欄規劃 & 手機單手操作',
      en: '1. Split Planning (Desktop) & Thumb-First Mobile',
      ja: '1. デスクトップ2画面 ＆ モバイル片手操作',
      'zh-CN': '1. 左右分栏规划 & 手机单手操作',
      ko: '1. 데스크탑 분할 화면 & 모바일 원핸드 조작',
    },
    body: {
      'zh-HK': '桌面版預設左側規劃行程／美食／記賬、右側實時地圖雙向連動；手機版自動切換為底部 5 大分頁與上滑抽屜，搭車步行期間單手即可完成打卡、記賬與查路線。',
      en: 'Desktop displays the planning workspace on the left and persistent Leaflet map on the right. On mobile, switch seamlessly via the bottom 5-tab bar and slide-up sheets.',
      ja: 'PCでは左に計画パネル・右に地図を常時表示。スマホでは下部5タブとボトムシートで移動中も片手で操作できます。',
      'zh-CN': '桌面端默认左侧规划、右侧实时地图双向联动；手机端自动切换为底部 5 大标签页与上滑抽屉，单手即可轻松操作。',
      ko: '데스크탑에서는 좌측 계획 패널과 우측 지도가 연동되며, 모바일에서는 하단 5탭과 바텀시트로 한 손 조작이 편리합니다.',
    },
  },
  {
    title: {
      'zh-HK': '2. Local-First 離線儲存與 JSON 備份',
      en: '2. Local-First Persistence & JSON Backup',
      ja: '2. Local-First 保存＆JSON バックアップ',
      'zh-CN': '2. Local-First 离线存储与 JSON 备份',
      ko: '2. Local-First 저장 및 JSON 백업',
    },
    body: {
      'zh-HK': '所有行程、記賬與打包清單均即時儲存在本機瀏覽器，無需註冊登入；亦可隨時在頂部「切換旅程」或「旅程總覽」匯出 JSON 檔案傳給旅伴或跨裝置還原。',
      en: 'All trips, expenses and packing checklists are saved locally in your browser without login. Export/import JSON backups anytime to share with companions.',
      ja: '登録不要ですべてのデータはブラウザ内に即時保存。JSONエクスポートで同行者との共有やバックアップも簡単です。',
      'zh-CN': '所有行程、记账与打包清单均实时保存在本地浏览器，无需登录；随时可导出 JSON 备份分享给旅伴。',
      ko: '로그인 없이 모든 데이터가 브라우저에 즉시 저장되며, JSON 내보내기/불러오기로 백업 및 동행자 공유가 가능합니다.',
    },
  },
  {
    title: {
      'zh-HK': '3. 行程版本快照 (Snapshots) 防改壞',
      en: '3. Safe Trip Version Snapshots & Rollback',
      ja: '3. 旅程スナップショットで安心復元',
      'zh-CN': '3. 行程版本快照 (Snapshots) 防改错',
      ko: '3. 일정 스냅샷 비교 및 안전 롤백',
    },
    body: {
      'zh-HK': '想大改行程或測試雨天備案前，先按右上角「行程版本」儲存一個快照；日後可清楚比對新增／刪除了哪些景點與花費差異，並一鍵安全回溯。',
      en: 'Before major itinerary changes or rainy-day alternatives, save a snapshot in Versions. Compare exact stop/spend diffs and restore anytime with auto-backup.',
      ja: '大幅な変更前に「旅程履歴」でスナップショットを保存。追加・削除スポットや支出差分を比較してワンクリックで復元できます。',
      'zh-CN': '大改行程或测试雨天备选前，可先在右上角「行程版本」保存快照，随时对比景点与花销差异并一键回溯。',
      ko: '대규모 일정 변경 전 스냅샷을 저장해 두면 추가/삭제된 장소와 지출 차이를 비교하고 언제든 안전하게 되돌릴 수 있습니다.',
    },
  },
];
