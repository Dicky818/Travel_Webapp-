import { escapeHtml } from './geo';

export type KonbiniBrandKey = 'seven' | 'famima' | 'lawson' | 'ministop' | 'seicomart' | 'other';

export interface KonbiniBrandTheme {
  key: KonbiniBrandKey;
  label: string;
  bg: string;
  stripe: string;
  text: string;
}

export interface PinSpec {
  html: string;
  iconSize: [number, number];
  iconAnchor: [number, number];
}

export interface OsmPoiPinLike {
  category?: string;
  brand?: string;
  name?: string;
  jpName?: string;
  operator?: string;
  network?: string;
}

export interface NumberedStopPinOptions {
  dayNumber?: number;
  order?: number;
  category?: string;
  bg?: string;
  selected?: boolean;
}

export interface VectorPinOptions {
  type?: string;
  bg?: string;
  textColor?: string;
  size?: number;
  pulse?: boolean;
  label?: string;
}

export interface AirportPinLike {
  iata?: string;
  icao?: string;
  size?: 'L' | 'M' | 'S' | string;
}

export interface LiveAircraftPinLike {
  headingDeg?: number | string | null;
  callsign?: string;
  icao24?: string;
  phase?: 'climbing' | 'descending' | 'ground' | 'cruise' | string;
}

const SVG_GLYPHS: Record<string, string> = {
  sight:
    '<path d="M4 18.5L9.5 8l4 6.2 3-4.2L20 18.5H4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="16.5" cy="6.5" r="1.6" fill="currentColor"/>',
  food:
    '<path d="M7 4v7.5a2.5 2.5 0 0 0 2.5 2.5H10v6M10 4v6M13 4v6M17 4v16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  hotel:
    '<path d="M3.5 18.5v-9a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v9M3.5 14h17M7.5 11.2a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  transit:
    '<rect x="5" y="4" width="14" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><line x1="5" y1="11.5" x2="19" y2="11.5" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="14.5" r="1.1" fill="currentColor"/><circle cx="15.5" cy="14.5" r="1.1" fill="currentColor"/><path d="M8 17l-2 3M16 17l2 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  shopping:
    '<path d="M6 8.5h12l-1 11H7L6 8.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5V6.8a3 3 0 0 1 6 0v1.7" fill="none" stroke="currentColor" stroke-width="2"/>',
  onsen:
    '<path d="M7 10c0-2 1.5-3 1.5-5M12 10c0-2 1.5-3 1.5-5M17 10c0-2 1.5-3 1.5-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M4 15.5c2 2.5 14 2.5 16 0" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  gourmet:
    '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  konbini:
    '<path d="M4 9.5h16v9.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V9.5Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9.5l1.6-4.5h14.8L21 9.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="9.5" y="13.5" width="5" height="7" fill="currentColor"/>',
  drugstore:
    '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5V4Z" fill="currentColor"/>',
  cafe:
    '<path d="M5 10h10v5a4.5 4.5 0 0 1-4.5 4.5h-1A4.5 4.5 0 0 1 5 15v-5Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 11.2h2a2.2 2.2 0 0 1 0 4.4h-2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 7c0-1 .8-1.5.8-2.5M12 7c0-1 .8-1.5.8-2.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  station:
    '<rect x="5" y="3.5" width="14" height="13.5" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><line x1="5" y1="11" x2="19" y2="11" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="14" r="1.2" fill="currentColor"/><circle cx="15.5" cy="14" r="1.2" fill="currentColor"/><path d="M8.5 17l-2.2 3.2M15.5 17l2.2 3.2M7.5 19h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  toilet:
    '<circle cx="8" cy="5.8" r="1.6" fill="currentColor"/><path d="M6 9.5h4l-.5 5h-3L6 9.5ZM8 14.5V19" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="16" cy="5.8" r="1.6" fill="currentColor"/><path d="M13.8 14l1.2-4.5h2l1.2 4.5h-4.4ZM16 14v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  photo:
    '<path d="M4 8.5a2 2 0 0 1 2-2h2l1.4-2h5.2l1.4 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="1.9"/>',
  notice:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="10.5" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/>',
  mall:
    '<path d="M5 9h14l-1.2 10.5a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 9Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 9V6.8a3.5 3.5 0 0 1 7 0V9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 13.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  attraction:
    '<path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.5l-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.5Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  shrine:
    '<path d="M3.5 6.5c5.2 1.2 11.8 1.2 17 0M5 10.5h14M7.5 10.5V20M16.5 10.5V20M12 6.8v3.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  supermarket:
    '<path d="M3.5 5.5h2.5l2 9.5h9.5l2-6.5H7.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="18.5" r="1.5" fill="currentColor"/><circle cx="16.5" cy="18.5" r="1.5" fill="currentColor"/>',
  parking:
    '<path d="M8.5 18.5V5.5h5a4 4 0 0 1 0 8h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  restaurant:
    '<path d="M7 4v7.5a2.5 2.5 0 0 0 2.5 2.5H10v6M10 4v6M13 4v6M17 4v16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  locker:
    '<rect x="4.5" y="4" width="15" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" stroke-width="1.6"/><line x1="4.5" y1="12" x2="19.5" y2="12" stroke="currentColor" stroke-width="1.6"/><circle cx="9.2" cy="8.2" r="1" fill="currentColor"/><circle cx="14.8" cy="8.2" r="1" fill="currentColor"/><circle cx="9.2" cy="15.8" r="1" fill="currentColor"/><circle cx="14.8" cy="15.8" r="1" fill="currentColor"/>',
  airport:
    '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z" fill="currentColor"/>',
};

export function renderSvgGlyph(type = 'notice', size = 14): string {
  const path = SVG_GLYPHS[type] || SVG_GLYPHS.notice;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;flex-shrink:0" aria-hidden="true">${path}</svg>`;
}

export function getKonbiniBrandTheme(poi: OsmPoiPinLike = {}): KonbiniBrandTheme {
  const raw = `${poi.brand || ''} ${poi.name || ''} ${poi.jpName || ''}`.toLowerCase();
  if (/7-?eleven|seven-?eleven|セブン|7-11/.test(raw)) {
    return { key: 'seven', label: '7-11', bg: '#ea580c', stripe: '#16a34a', text: '#ffffff' };
  }
  if (/family\s?mart|ファミリーマート|ファミマ/.test(raw)) {
    return { key: 'famima', label: 'FM', bg: '#009944', stripe: '#00a0e9', text: '#ffffff' };
  }
  if (/lawson|ローソン/.test(raw)) {
    return { key: 'lawson', label: 'L', bg: '#0072bc', stripe: '#f43f5e', text: '#ffffff' };
  }
  if (/ministop|ミニストップ/.test(raw)) {
    return { key: 'ministop', label: 'MS', bg: '#1d4ed8', stripe: '#facc15', text: '#ffffff' };
  }
  if (/seicomart|セイコーマート/.test(raw)) {
    return { key: 'seicomart', label: 'SM', bg: '#f97316', stripe: '#ffffff', text: '#ffffff' };
  }
  return { key: 'other', label: 'CVS', bg: '#059669', stripe: '#a7f3d0', text: '#ffffff' };
}

export function getStationOperatorColor(poi: OsmPoiPinLike = {}): string {
  const raw = `${poi.operator || ''} ${poi.network || ''} ${poi.brand || ''} ${poi.name || ''}`.toLowerCase();
  if (/jr|東日本|西日本|東海|北海道|九州|四国/.test(raw)) return '#15803d';
  if (/東京メトロ|tokyo metro/.test(raw)) return '#0284c7';
  if (/都営|toei|京都市営|大阪市|osaka metro|札幌市|福岡市|名古屋市/.test(raw)) return '#0d9488';
  if (/阪急|hankyu/.test(raw)) return '#7c2d12';
  if (/京阪|keihan/.test(raw)) return '#0f766e';
  if (/近鉄|kintetsu|京急|keikyu/.test(raw)) return '#b91c1c';
  if (/東急|tokyu|京王|keio/.test(raw)) return '#be123c';
  if (/小田急|odakyu|南海|nankai|京成|keisei|西武|seibu/.test(raw)) return '#1d4ed8';
  return '#0b5cab';
}

export function buildNumberedStopPinHtml({
  dayNumber = 1,
  order = 1,
  category = 'sight',
  bg = '#0b5cab',
  selected = false,
}: NumberedStopPinOptions = {}): string {
  const pulseRing = selected
    ? `<span style="position:absolute;inset:-5px;border-radius:999px;border:2.5px solid ${bg};opacity:0.55;animation:jpPinPulse 1.6s ease-out infinite;pointer-events:none;"></span>`
    : '';
  const ringBorder = selected ? '2.5px solid #0f172a' : '2px solid #ffffff';
  const badge = `D${dayNumber}·${order}`;
  return `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
    <div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:3px 8px 3px 5px;border-radius:999px;border:${ringBorder};box-shadow:0 3px 10px rgba(15,23,42,0.34);font-family:'JetBrains Mono',Inter,sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:rgba(255,255,255,0.22);">${renderSvgGlyph(category, 11)}</span>
      <span>${badge}</span>
    </div>
  </div>`;
}

export function buildVectorPinHtml({
  type = 'notice',
  bg = '#0f172a',
  textColor = '#ffffff',
  size = 26,
  pulse = false,
  label = '',
}: VectorPinOptions = {}): string {
  const glyphSize = Math.round(size * 0.56);
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${bg};opacity:0.45;animation:jpPinPulse 1.8s ease-out infinite;pointer-events:none;"></span>`
    : '';
  const iconBg = textColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)';

  const innerHtml = label
    ? `<div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:${textColor};padding:3px 8px 3px 5px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);font-family:Inter,'Noto Sans TC',sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:${iconBg};">${renderSvgGlyph(type, 11)}</span>
      <span>${escapeHtml(label)}</span>
    </div>`
    : `<div style="position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.34)}px;background:${bg};color:${textColor};display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);">
    ${pulseRing}
    ${renderSvgGlyph(type, glyphSize)}
  </div>`;

  return `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">${innerHtml}</div>`;
}

export function buildOsmPoiPinSpec(poi: OsmPoiPinLike = {}): PinSpec {
  const cat = poi.category || 'konbini';

  // 1. Konbini: Rounded storefront square with brand-colored stripe (7-11 / FamilyMart / Lawson / other)
  if (cat === 'konbini') {
    const theme = getKonbiniBrandTheme(poi);
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="position:relative;width:26px;height:26px;border-radius:6px;background:${theme.bg};color:${theme.text};border:2px solid #ffffff;box-shadow:0 3px 9px rgba(15,23,42,0.32);overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <span style="position:absolute;top:0;left:0;right:0;height:5px;background:${theme.stripe};"></span>
        <span style="margin-top:3px;font-family:'JetBrains Mono',Inter,sans-serif;font-size:9px;font-weight:900;letter-spacing:-0.04em;line-height:1;">${escapeHtml(theme.label)}</span>
      </div>
    </div>`;
    return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
  }

  // 2. Drugstore: White circle with bold crimson ring + solid medical cross
  if (cat === 'drugstore') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:26px;height:26px;border-radius:999px;background:#ffffff;color:#dc2626;border:2.5px solid #dc2626;box-shadow:0 3px 9px rgba(220,38,38,0.28);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('drugstore', 14)}
      </div>
    </div>`;
    return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
  }

  // 3. Cafe: Warm caramel brown teardrop pin with steaming coffee cup
  if (cat === 'cafe') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:26px;height:26px;border-radius:50% 50% 50% 3px;transform:rotate(-45deg);background:#b45309;color:#fffbeb;border:2px solid #fef3c7;box-shadow:0 3px 9px rgba(120,53,15,0.34);display:flex;align-items:center;justify-content:center;">
        <span style="transform:rotate(45deg);display:flex;align-items:center;justify-content:center;">${renderSvgGlyph('cafe', 13)}</span>
      </div>
    </div>`;
    return { html, iconSize: [28, 30], iconAnchor: [14, 24] };
  }

  // 4. Railway Station: Operator-colored transit capsule badge with train glyph + compact station name
  if (cat === 'station') {
    const bg = getStationOperatorColor(poi);
    const shortName = String(poi.name || '')
      .replace(/駅|車站|Station/gi, '')
      .trim()
      .slice(0, 6);
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:3px 7px 3px 5px;border-radius:7px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.34);font-family:Inter,'Noto Sans TC','Noto Sans JP',sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
        <span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:4px;background:rgba(255,255,255,0.22);">${renderSvgGlyph('station', 11)}</span>
        ${shortName ? `<span>${escapeHtml(shortName)}</span>` : ''}
      </div>
    </div>`;
    const estWidth = Math.max(30, 30 + shortName.length * 10);
    return { html, iconSize: [estWidth, 26], iconAnchor: [Math.round(estWidth / 2), 13] };
  }

  // 5. Shopping Mall / Department Store: Deep purple rounded badge
  if (cat === 'mall') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:26px;height:26px;border-radius:8px;background:#9333ea;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(147,51,234,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('mall', 14)}
      </div>
    </div>`;
    return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
  }

  // 6. Attraction / Viewpoint / Museum: Teal star circle badge
  if (cat === 'attraction') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:26px;height:26px;border-radius:999px;background:#0d9488;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(13,148,136,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('attraction', 14)}
      </div>
    </div>`;
    return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
  }

  // 7. Shrine / Temple / Castle: Vermilion circle with crisp Torii gate SVG
  if (cat === 'shrine') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:26px;height:26px;border-radius:999px;background:#b91c1c;color:#fef2f2;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(185,28,28,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('shrine', 14)}
      </div>
    </div>`;
    return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
  }

  // 8. Supermarket: Fresh green rounded square with shopping cart
  if (cat === 'supermarket') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:25px;height:25px;border-radius:6px;background:#16a34a;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(22,163,74,0.32);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('supermarket', 14)}
      </div>
    </div>`;
    return { html, iconSize: [27, 27], iconAnchor: [13, 13] };
  }

  // 9. Parking: Classic blue square P sign
  if (cat === 'parking') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:24px;height:24px;border-radius:5px;background:#2563eb;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(37,99,235,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('parking', 15)}
      </div>
    </div>`;
    return { html, iconSize: [26, 26], iconAnchor: [13, 13] };
  }

  // 10. Restaurant / Fast Food: Warm coral-orange circle with fork & knife
  if (cat === 'restaurant') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:25px;height:25px;border-radius:999px;background:#ea580c;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(234,88,12,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('restaurant', 13)}
      </div>
    </div>`;
    return { html, iconSize: [27, 27], iconAnchor: [13, 13] };
  }

  // 11. Luggage Locker: Slate-indigo rounded square with locker cabinet
  if (cat === 'locker') {
    const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
      <div style="width:25px;height:25px;border-radius:6px;background:#4f46e5;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(79,70,229,0.34);display:flex;align-items:center;justify-content:center;">
        ${renderSvgGlyph('locker', 14)}
      </div>
    </div>`;
    return { html, iconSize: [27, 27], iconAnchor: [13, 13] };
  }

  // 12. Public Toilet: Sky-blue rotated diamond with crisp white restroom figure
  const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
    <div style="width:22px;height:22px;border-radius:5px;transform:rotate(45deg);background:#0284c7;color:#ffffff;border:2px solid #ffffff;box-shadow:0 3px 9px rgba(2,132,199,0.32);display:flex;align-items:center;justify-content:center;">
      <span style="transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;">${renderSvgGlyph('toilet', 13)}</span>
    </div>
  </div>`;
  return { html, iconSize: [28, 28], iconAnchor: [14, 14] };
}

export function buildAirportPinSpec(airport: AirportPinLike = {}): PinSpec {
  const iata = String(airport.iata || airport.icao || '').toUpperCase().slice(0, 4);
  const isLarge = airport.size === 'L';
  const bg = isLarge ? '#0369a1' : airport.size === 'M' ? '#1e40af' : '#475569';
  const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
    <div style="display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:3px 7px 3px 5px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.34);font-family:'JetBrains Mono',Inter,sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      <span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:999px;background:rgba(255,255,255,0.22);">${renderSvgGlyph('airport', 11)}</span>
      <span>${escapeHtml(iata)}</span>
    </div>
  </div>`;
  const estWidth = Math.max(46, 30 + iata.length * 8);
  return { html, iconSize: [estWidth, 24], iconAnchor: [Math.round(estWidth / 2), 12] };
}

export function buildLiveAircraftPinSpec(ac: LiveAircraftPinLike = {}): PinSpec {
  const heading = Number.isFinite(Number(ac.headingDeg)) ? Math.round(Number(ac.headingDeg)) : 0;
  const label = String(ac.callsign || ac.icao24 || '').toUpperCase().slice(0, 8);
  const bg =
    ac.phase === 'climbing'
      ? '#0284c7'
      : ac.phase === 'descending'
        ? '#ea580c'
        : ac.phase === 'ground'
          ? '#64748b'
          : '#0f172a';
  const html = `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
    <div style="width:24px;height:24px;border-radius:999px;background:${bg};color:#f8fafc;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.36);display:flex;align-items:center;justify-content:center;">
      <span style="display:flex;transform:rotate(${heading}deg);">${renderSvgGlyph('airport', 14)}</span>
    </div>
    ${
      label
        ? `<span style="margin-top:1px;padding:0 4px;border-radius:4px;background:rgba(15,23,42,0.84);color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:700;line-height:1.3;white-space:nowrap;">${escapeHtml(label)}</span>`
        : ''
    }
  </div>`;
  return { html, iconSize: [54, 38], iconAnchor: [27, 13] };
}
