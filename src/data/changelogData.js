export const APP_VERSION = 'v1.0.0';
export const APP_RELEASE_DATE = '2026-12-14';

export const CHANGELOG_RELEASES = [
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

export const QUICK_GUIDE_SECTIONS = [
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
