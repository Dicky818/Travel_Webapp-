import type { ReactElement } from 'react';
import {
  buildStationTimetableLinks,
  type OsmPoi,
  type StationPlatformsAndLinesResult,
} from '../../services/osmPoiApi';
import type { LangCode } from '../../types/travel';
import { escapeHtml } from '../../utils/geo';
import { t } from '../../utils/i18n';
import type { OsmLayerItemMeta } from './mapConstants';

export function renderLayerSwatch(meta: OsmLayerItemMeta): ReactElement {
  if (meta.shape === 'square') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: 3,
          background: '#ea580c',
          borderTop: '3px solid #16a34a',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'circle-cross') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: '999px',
          background: '#ffffff',
          border: '2px solid #dc2626',
          color: '#dc2626',
          fontSize: 10,
          fontWeight: 900,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        +
      </span>
    );
  }
  if (meta.shape === 'teardrop') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: '50% 50% 50% 2px',
          transform: 'rotate(-45deg)',
          background: '#b45309',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'capsule') {
    return (
      <span
        style={{
          width: 16,
          height: 12,
          borderRadius: 4,
          background: meta.color || '#0b5cab',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'rounded') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: 4,
          background: meta.color,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'circle') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: '999px',
          background: meta.color,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'parking') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: 3,
          background: meta.color || '#2563eb',
          color: '#ffffff',
          fontSize: 9.5,
          fontWeight: 900,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        P
      </span>
    );
  }
  return (
    <span
      style={{
        width: 11,
        height: 11,
        borderRadius: 2,
        transform: 'rotate(45deg)',
        background: meta.color || '#0284c7',
        display: 'inline-block',
        flexShrink: 0,
      }}
    />
  );
}

export function buildStationPopupHtml(
  poi: OsmPoi,
  detailKey: string,
  lang: LangCode,
  stationInfo: StationPlatformsAndLinesResult | null = null,
  isLoading = false,
): string {
  const links = buildStationTimetableLinks(poi);
  const metaParts = [poi.operator, poi.network, poi.stationRef].filter(Boolean);
  let bodyHtml = '';

  if (isLoading) {
    bodyHtml = `<div style="font-size:11px;color:var(--text-muted);margin:4px 0;">${escapeHtml(t(lang, 'map.stationLoading'))}</div>`;
  } else if (stationInfo) {
    const platChips =
      stationInfo.platforms.length > 0
        ? stationInfo.platforms
            .slice(0, 8)
            .map(
              (p) =>
                `<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:var(--info-bg-strong);color:var(--info-text);font-weight:800;font-size:10.5px;margin:0 3px 3px 0;">${escapeHtml(p.ref)}</span>`,
            )
            .join('') +
          (stationInfo.platforms.length > 8
            ? `<span style="font-size:10px;color:var(--text-muted);">+${stationInfo.platforms.length - 8}</span>`
            : '')
        : `<span style="font-size:11px;color:var(--text-muted);">${escapeHtml(t(lang, 'map.stationNoPlatforms'))}</span>`;

    const lineChips =
      stationInfo.lines.length > 0
        ? stationInfo.lines
            .slice(0, 4)
            .map((ln) => {
              const dotColor =
                ln.colour && /^#?[0-9a-f]{3,6}$/i.test(ln.colour)
                  ? ln.colour.startsWith('#')
                    ? ln.colour
                    : `#${ln.colour}`
                  : 'var(--accent-primary)';
              return `<span style="display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:999px;background:var(--bg-muted);color:var(--text-primary);font-weight:700;font-size:10.5px;margin:0 3px 3px 0;"><span style="width:7px;height:7px;border-radius:999px;background:${escapeHtml(dotColor)};display:inline-block;"></span>${escapeHtml(ln.name)}</span>`;
            })
            .join('')
        : '';

    bodyHtml = `
      ${lineChips ? `<div style="margin:4px 0;">${lineChips}</div>` : ''}
      <div style="margin:4px 0;">
        <div style="font-size:10px;font-weight:700;color:var(--text-secondary);margin-bottom:2px;">${escapeHtml(t(lang, 'map.stationPlatformsLabel'))}</div>
        <div>${platChips}</div>
      </div>
    `;
  }

  return `
    <div>
      <div class="jp-popup-title">${escapeHtml(poi.name)}</div>
      <div class="jp-popup-sub">${escapeHtml(metaParts.join(' · ') || 'RAILWAY STATION')}</div>
      ${bodyHtml}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:5px;">
        <a href="${escapeHtml(links.yahooTransit)}" target="_blank" rel="noopener" style="font-size:11px;color:var(--live-green);font-weight:700;text-decoration:none;">Yahoo! ${escapeHtml(t(lang, 'map.timetableShort'))} ↗</a>
        <a href="${escapeHtml(links.navitime)}" target="_blank" rel="noopener" style="font-size:11px;color:var(--accent-text);font-weight:700;text-decoration:none;">NAVITIME ↗</a>
        <a href="${escapeHtml(links.googleMaps)}" target="_blank" rel="noopener" style="font-size:11px;color:var(--text-secondary);font-weight:700;text-decoration:none;">Google Maps ↗</a>
      </div>
      <div class="jp-popup-detail-footer">
        <span style="font-size:10px;color:var(--text-muted);">OSM Real Data</span>
        <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
      </div>
    </div>
  `;
}
