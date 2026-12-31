import type { Position } from 'geojson';
import type { LangCode, PhotoFootprint } from '../types/travel';
import { formatMoney } from './currency';
import { computeTripDistanceKm } from './geo';
import { t } from './i18n';
import {
  WORLD_COUNTRY_TOTAL,
  type AnyStamp,
  type PassportStats,
  type PassportTripLike,
  type WorldCountriesGeoJson,
} from './passportEngine';

export type ShareCardAspectKey = '9:16' | '1:1';
export type ShareCardThemeKey = 'navy' | 'cream';
export type ShareCardMode = 'passport' | 'trip';

export interface ShareCardAspectSpec {
  width: number;
  height: number;
  label: string;
}

export interface ShareCardPalette {
  id: ShareCardThemeKey;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  cardFill: string;
  cardStroke: string;
  accent: string;
  titleColor: string;
  subColor: string;
  mutedColor: string;
  landFill: string;
  landStroke: string;
  visitedFill: string;
  visitedStroke: string;
  plannedFill: string;
  stampPaper: string;
  stampPaperBorder: string;
}

export interface ShareCardTripInput extends PassportTripLike {
  photoFootprints?: ReadonlyArray<PhotoFootprint>;
}

export interface BuildShareCardModelOptions {
  mode?: ShareCardMode | string;
  aspect?: ShareCardAspectKey;
  theme?: ShareCardThemeKey;
  stats?: Partial<PassportStats>;
  trip?: ShareCardTripInput | null;
  showExpenses?: boolean;
  expenseHkd?: number;
  lang?: LangCode | string;
}

export interface ShareCardKpi {
  label: string;
  value: string;
  sub?: string;
}

export interface ShareCardModel {
  mode: ShareCardMode;
  aspect: ShareCardAspectKey;
  width: number;
  height: number;
  palette: ShareCardPalette;
  eyebrow: string;
  title: string;
  subtitle: string;
  visitedCountries: string[];
  plannedCountries: string[];
  flags: string[];
  kpis: ShareCardKpi[];
  stamps: AnyStamp[];
  photoMediaIds: string[];
  showExpenses: boolean;
  footerLeft: string;
  footerRight: string;
}

export interface RenderShareCardOptions {
  worldFc?: WorldCountriesGeoJson | null;
  photoImages?: ReadonlyArray<HTMLImageElement>;
}

interface CanvasBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SHARE_CARD_ASPECTS: Record<ShareCardAspectKey, ShareCardAspectSpec> = {
  '9:16': { width: 1080, height: 1920, label: '9:16 Story' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Post' },
};

export const SHARE_CARD_THEMES: Record<ShareCardThemeKey, ShareCardPalette> = {
  navy: {
    id: 'navy',
    bgTop: '#0b1e3d',
    bgMid: '#133163',
    bgBottom: '#0a1931',
    cardFill: 'rgba(255,255,255,0.08)',
    cardStroke: 'rgba(255,255,255,0.18)',
    accent: '#fbbf24',
    titleColor: '#ffffff',
    subColor: '#cbd5e1',
    mutedColor: '#94a3b8',
    landFill: 'rgba(255,255,255,0.14)',
    landStroke: 'rgba(255,255,255,0.22)',
    visitedFill: '#10b981',
    visitedStroke: '#a7f3d0',
    plannedFill: '#f59e0b',
    stampPaper: '#fdfbf7',
    stampPaperBorder: 'rgba(251,191,36,0.42)',
  },
  cream: {
    id: 'cream',
    bgTop: '#fdfbf7',
    bgMid: '#f7f1e3',
    bgBottom: '#efe5d1',
    cardFill: 'rgba(255,255,255,0.82)',
    cardStroke: '#d8cbb4',
    accent: '#b91c1c',
    titleColor: '#0f172a',
    subColor: '#475569',
    mutedColor: '#64748b',
    landFill: '#e2d7c2',
    landStroke: '#cbbca1',
    visitedFill: '#0d9468',
    visitedStroke: '#065f46',
    plannedFill: '#d97706',
    stampPaper: '#ffffff',
    stampPaperBorder: '#d8cbb4',
  },
};

function iso2ToFlagLocal(code: string | null | undefined): string {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌍';
  return String.fromCodePoint(...[...clean].map((c) => 127397 + c.charCodeAt(0)));
}

/**
 * Pure, Node-testable view-model builder for 9:16 & 1:1 Shareable Travel Pass PNGs.
 * Defaults to hiding trip expenses unless `showExpenses: true` is explicitly selected.
 */
export function buildShareCardModel({
  mode = 'passport',
  aspect = '9:16',
  theme = 'navy',
  stats = {},
  trip = null,
  showExpenses = false,
  expenseHkd = 0,
  lang = 'zh-HK',
}: BuildShareCardModelOptions = {}): ShareCardModel {
  const dims = SHARE_CARD_ASPECTS[aspect] || SHARE_CARD_ASPECTS['9:16'];
  const palette = SHARE_CARD_THEMES[theme] || SHARE_CARD_THEMES.navy;
  const isTripMode = mode === 'trip' && Boolean(trip);

  if (isTripMode && trip) {
    const days = Array.isArray(trip.days) ? trip.days : [];
    const totalStops = days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
    const totalKm = computeTripDistanceKm(days);
    const tripStamps = Array.isArray(trip.stamps) ? trip.stamps : [];
    const firstDate = days[0]?.date || trip.startDate || '';
    const lastDate = days[days.length - 1]?.date || firstDate;
    const dateRange = firstDate && lastDate && firstDate !== lastDate ? `${firstDate} → ${lastDate}` : firstDate || '';
    const country = String(trip.country || 'JP').toUpperCase();

    const kpis: ShareCardKpi[] = [
      { label: t(lang, 'shareCard.kpiDays'), value: `${days.length}D` },
      { label: t(lang, 'shareCard.kpiStops'), value: String(totalStops) },
      { label: t(lang, 'shareCard.kpiStamps'), value: String(tripStamps.length) },
      showExpenses
        ? { label: t(lang, 'shareCard.kpiSpent'), value: formatMoney(Number(expenseHkd) || 0, 'HKD') }
        : { label: t(lang, 'shareCard.kpiDistance'), value: `${totalKm} km` },
    ];

    // Collect up to 4 referenced local photo mediaIds from stamps & photoFootprints
    const mediaIds: string[] = [];
    const seen = new Set<string>();
    for (const st of tripStamps) {
      const stMediaIds = Array.isArray(st.photoMediaIds) ? st.photoMediaIds : [];
      for (const mid of stMediaIds) {
        if (typeof mid === 'string' && mid && !seen.has(mid)) {
          seen.add(mid);
          mediaIds.push(mid);
        }
      }
    }
    for (const pf of trip.photoFootprints || []) {
      if (pf?.mediaId && !seen.has(pf.mediaId)) {
        seen.add(pf.mediaId);
        mediaIds.push(pf.mediaId);
      }
    }

    return {
      mode: 'trip',
      aspect,
      width: dims.width,
      height: dims.height,
      palette,
      eyebrow: 'GLOBAL TRAVEL PRO · TRAVEL PASS',
      title: trip.title || trip.region || 'Travel Pass',
      subtitle: `${iso2ToFlagLocal(country)} ${[trip.region || country, dateRange].filter(Boolean).join(' · ')}`,
      visitedCountries: [country],
      plannedCountries: [],
      flags: [iso2ToFlagLocal(country)],
      kpis,
      stamps: tripStamps.slice(0, aspect === '9:16' ? 6 : 4),
      photoMediaIds: mediaIds.slice(0, 4),
      showExpenses: Boolean(showExpenses),
      footerLeft: 'GLOBAL TRAVEL PRO',
      footerRight: `${country} · ${new Date().toISOString().slice(0, 10)}`,
    };
  }

  const visited = Array.isArray(stats.visitedCountries) ? stats.visitedCountries : [];
  const planned = Array.isArray(stats.plannedCountries) ? stats.plannedCountries : [];
  const kpis: ShareCardKpi[] = [
    {
      label: t(lang, 'passport.statCountries'),
      value: `${stats.visitedCount ?? visited.length}/${WORLD_COUNTRY_TOTAL}`,
      sub: `${stats.worldCoveragePct ?? 0}%`,
    },
    { label: t(lang, 'passport.statStamps'), value: String(stats.totalStamps ?? 0) },
    {
      label: t(lang, 'passport.statTripsDays'),
      value: `${stats.totalTrips ?? 0} · ${stats.totalDays ?? 0}D`,
    },
    {
      label: t(lang, 'passport.statFlightKm'),
      value:
        Number(stats.totalFlightKm) > 0
          ? `${Number(stats.totalFlightKm).toLocaleString()} km`
          : `${stats.verifiedStamps ?? 0} GPS`,
    },
  ];

  return {
    mode: 'passport',
    aspect,
    width: dims.width,
    height: dims.height,
    palette,
    eyebrow: 'GLOBAL TRAVEL PRO · DIGITAL PASSPORT',
    title: t(lang, 'shareCard.passportCardTitle'),
    subtitle: t(lang, 'shareCard.passportCardSub', {
      countries: stats.visitedCount ?? visited.length,
      pct: stats.worldCoveragePct ?? 0,
    }),
    visitedCountries: visited,
    plannedCountries: planned,
    flags: visited.slice(0, 18).map(iso2ToFlagLocal),
    kpis,
    stamps: (stats.allStamps || []).slice(0, aspect === '9:16' ? 6 : 4),
    photoMediaIds: [],
    showExpenses: false,
    footerLeft: 'GLOBAL TRAVEL PRO · LOCAL-FIRST',
    footerRight: new Date().toISOString().slice(0, 10),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string | number | null | undefined,
  maxWidth: number,
): string {
  const str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let out = str;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawEquirectangularWorldMap(
  ctx: CanvasRenderingContext2D,
  worldFc: WorldCountriesGeoJson | null,
  box: CanvasBox,
  visitedList: ReadonlyArray<string>,
  plannedList: ReadonlyArray<string>,
  palette: ShareCardPalette,
): void {
  const { x, y, w, h } = box;
  const visitedSet = new Set((visitedList || []).map((c) => String(c).toUpperCase()));
  const plannedSet = new Set((plannedList || []).map((c) => String(c).toUpperCase()));

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 28);
  ctx.fillStyle = palette.cardFill;
  ctx.fill();
  ctx.strokeStyle = palette.cardStroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();

  // Subtle latitude/longitude graticule lines
  ctx.strokeStyle = palette.id === 'navy' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  ctx.lineWidth = 1;
  for (let lat = -60; lat <= 60; lat += 30) {
    const py = y + ((85 - lat) / 145) * h;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();
  }
  for (let lng = -120; lng <= 120; lng += 60) {
    const px = x + ((lng + 180) / 360) * w;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + h);
    ctx.stroke();
  }

  const project = ([lng, lat]: Position): [number, number] => [
    x + ((lng + 180) / 360) * w,
    y + ((85 - Math.max(-60, Math.min(85, lat))) / 145) * h,
  ];

  const drawRing = (ring: Position[]): void => {
    if (!Array.isArray(ring) || ring.length < 3) return;
    const [sx, sy] = project(ring[0]);
    ctx.moveTo(sx, sy);
    for (let i = 1; i < ring.length; i += 1) {
      const [px, py] = project(ring[i]);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  if (Array.isArray(worldFc?.features)) {
    for (const feat of worldFc.features) {
      const iso = String(feat?.properties?.iso || '').toUpperCase();
      if (iso === 'AQ') continue;
      const isVisited = visitedSet.has(iso);
      const isPlanned = !isVisited && plannedSet.has(iso);
      const geom = feat?.geometry;
      if (!geom) continue;

      ctx.beginPath();
      if (geom.type === 'Polygon') {
        for (const ring of geom.coordinates || []) drawRing(ring);
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates || []) {
          for (const ring of poly || []) drawRing(ring);
        }
      }

      ctx.fillStyle = isVisited
        ? palette.visitedFill
        : isPlanned
          ? palette.plannedFill
          : palette.landFill;
      ctx.fill();
      ctx.strokeStyle = isVisited ? palette.visitedStroke : palette.landStroke;
      ctx.lineWidth = isVisited ? 1.6 : 0.7;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number = 18,
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function drawCanvasStamp(
  ctx: CanvasRenderingContext2D,
  stamp: AnyStamp,
  cx: number,
  cy: number,
  size: number,
  palette: ShareCardPalette,
): void {
  const color = stamp.inkColor || '#1d4ed8';
  const tiltRad = ((Number(stamp.tiltDeg) || -4) * Math.PI) / 180;
  const shape = stamp.shape || 'circle';
  const rawCountry = typeof stamp.country === 'string' ? stamp.country : '';
  const country = String(rawCountry || 'JP').toUpperCase().slice(0, 2);
  const rawDate = String(stamp.date || '').slice(0, 10);
  const dateCompact = rawDate ? rawDate.replace(/-/g, '.') : '';
  const year = rawDate ? rawDate.slice(0, 4) : '';
  const title = String(stamp.title || country).trim();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);

  // Subtle paper sticker card behind stamp on dark theme
  const cardW = size * 1.32;
  const cardH = size * 1.18;
  drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 20);
  ctx.fillStyle = palette.stampPaper;
  ctx.fill();
  ctx.strokeStyle = palette.stampPaperBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.92;

  const r = size * 0.44;
  if (shape === 'rect') {
    const rw = size * 1.06;
    const rh = size * 0.78;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, -rw / 2, -rh / 2, rw, rh, 12);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -rw / 2 + 8, -rh / 2 + 8, rw - 16, rh - 16, 8);
    ctx.stroke();
    ctx.restore();
  } else if (shape === 'oval') {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.22, r * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.76, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${shape === 'rect' ? 17 : 15}px "JetBrains Mono", monospace`;
  ctx.fillText(`★ ${country}${year ? ` · ${year}` : ''} ★`, 0, -r * 0.46);

  const maxTitleW = shape === 'rect' ? size * 0.88 : shape === 'oval' ? size * 0.82 : size * 0.68;
  ctx.font = `800 ${shape === 'rect' ? 20 : 17}px system-ui, -apple-system, "Noto Sans TC", sans-serif`;
  ctx.fillText(truncateText(ctx, title, maxTitleW), 0, 1);

  ctx.font = `700 ${shape === 'rect' ? 15 : 14}px "JetBrains Mono", monospace`;
  ctx.fillText(dateCompact, 0, r * 0.46);

  ctx.restore();
}

/**
 * Pure Canvas 2D renderer producing a crisp 1080x1920 (9:16) or 1080x1080 (1:1) PNG Travel Pass.
 */
export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement | null,
  model: ShareCardModel | null,
  { worldFc = null, photoImages = [] }: RenderShareCardOptions = {},
): HTMLCanvasElement | null {
  if (!canvas || !model) return null;
  const { width, height, palette } = model;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isTall = height > width;
  const pad = 64;
  const contentW = width - pad * 2;

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(0.55, palette.bgMid);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ornamental frame border
  ctx.strokeStyle = palette.cardStroke;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 36);
  ctx.stroke();

  // 2. Eyebrow & Title Header
  let cursorY = isTall ? 105 : 82;
  ctx.fillStyle = palette.accent;
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(model.eyebrow, pad, cursorY);

  cursorY += 42;
  ctx.fillStyle = palette.titleColor;
  ctx.font = `900 ${isTall ? 56 : 44}px system-ui, -apple-system, "Noto Sans TC", sans-serif`;
  ctx.fillText(truncateText(ctx, model.title, contentW), pad, cursorY);

  cursorY += isTall ? 72 : 56;
  ctx.fillStyle = palette.subColor;
  ctx.font = `600 ${isTall ? 28 : 24}px system-ui, -apple-system, "Noto Sans TC", sans-serif`;
  ctx.fillText(truncateText(ctx, model.subtitle, contentW), pad, cursorY);

  cursorY += isTall ? 56 : 44;

  // 3. Visual Hero Area (World Map OR Trip Photo Collage)
  const heroH = isTall ? 520 : 340;
  if (model.mode === 'trip' && photoImages.length > 0) {
    const gap = 14;
    if (photoImages.length === 1) {
      drawCoverImage(ctx, photoImages[0], pad, cursorY, contentW, heroH, 24);
    } else if (photoImages.length === 2) {
      const halfW = (contentW - gap) / 2;
      drawCoverImage(ctx, photoImages[0], pad, cursorY, halfW, heroH, 22);
      drawCoverImage(ctx, photoImages[1], pad + halfW + gap, cursorY, halfW, heroH, 22);
    } else {
      const halfW = (contentW - gap) / 2;
      const halfH = (heroH - gap) / 2;
      photoImages.slice(0, 4).forEach((img, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        drawCoverImage(
          ctx,
          img,
          pad + col * (halfW + gap),
          cursorY + row * (halfH + gap),
          halfW,
          halfH,
          18,
        );
      });
    }
  } else {
    drawEquirectangularWorldMap(
      ctx,
      worldFc,
      { x: pad, y: cursorY, w: contentW, h: heroH },
      model.visitedCountries,
      model.plannedCountries,
      palette,
    );
  }
  cursorY += heroH + (isTall ? 32 : 22);

  // 4. Flags Strip (if Passport mode & flags available)
  if (model.mode === 'passport' && model.flags.length > 0) {
    ctx.font = '34px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillStyle = palette.titleColor;
    ctx.fillText(model.flags.join('  '), pad, cursorY);
    cursorY += isTall ? 58 : 46;
  }

  // 5. 4-KPI Stats Row
  const kpiGap = 16;
  const kpiW = (contentW - kpiGap * 3) / 4;
  const kpiH = isTall ? 142 : 114;
  model.kpis.forEach((kpi, idx) => {
    const kx = pad + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, kx, cursorY, kpiW, kpiH, 20);
    ctx.fillStyle = palette.cardFill;
    ctx.fill();
    ctx.strokeStyle = palette.cardStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.mutedColor;
    ctx.font = '700 20px system-ui, -apple-system, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, kpi.label, kpiW - 28), kx + 18, cursorY + 20);

    ctx.fillStyle = palette.titleColor;
    ctx.font = `900 ${isTall ? 34 : 28}px "JetBrains Mono", system-ui, sans-serif`;
    ctx.fillText(truncateText(ctx, kpi.value, kpiW - 28), kx + 18, cursorY + (isTall ? 60 : 52));

    if (kpi.sub) {
      ctx.fillStyle = palette.accent;
      ctx.font = '800 20px "JetBrains Mono", monospace';
      ctx.fillText(kpi.sub, kx + 18, cursorY + (isTall ? 104 : 84));
    }
  });
  cursorY += kpiH + (isTall ? 46 : 26);

  // 6. Vintage Passport Stamps Showcase
  const stamps = model.stamps || [];
  if (stamps.length > 0) {
    const cols = isTall ? 3 : Math.min(4, Math.max(2, stamps.length));
    const rows = isTall ? Math.ceil(stamps.length / 3) : 1;
    const availH = height - cursorY - 108;
    const cellW = contentW / cols;
    const cellH = Math.min(isTall ? 260 : 210, availH / Math.max(1, rows));
    const stampSize = Math.min(cellW * 0.66, cellH * 0.72, isTall ? 182 : 154);

    stamps.forEach((st, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sx = pad + col * cellW + cellW / 2;
      const sy = cursorY + row * cellH + cellH / 2;
      drawCanvasStamp(ctx, st, sx, sy, stampSize, palette);
    });
  }

  // 7. Footer Signature
  const footerY = height - 74;
  ctx.fillStyle = palette.mutedColor;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(model.footerLeft, pad, footerY);
  ctx.textAlign = 'right';
  ctx.fillText(model.footerRight, width - pad, footerY);

  return canvas;
}
