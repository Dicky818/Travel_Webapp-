const SVG_GLYPHS = {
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
    '<rect x="4" y="6" width="16" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><line x1="4" y1="10.5" x2="20" y2="10.5" stroke="currentColor" stroke-width="2"/><line x1="9" y1="14.5" x2="15" y2="14.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  drugstore:
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5v9M7.5 12h9" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  cafe:
    '<path d="M5 9h10v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 10.5h2a2.2 2.2 0 0 1 0 4.4h-2" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="4" y1="20" x2="16" y2="20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  station:
    '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 14.5L12 7.5l3.5 7M9.7 12.5h4.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  toilet:
    '<circle cx="8" cy="5.8" r="1.5" fill="currentColor"/><path d="M6 9.5h4l-.5 5h-3L6 9.5ZM8 14.5V19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="5.8" r="1.5" fill="currentColor"/><path d="M13.8 14l1.2-4.5h2l1.2 4.5h-4.4ZM16 14v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  notice:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="10.5" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/>',
};

export function renderSvgGlyph(type = 'notice', size = 14) {
  const path = SVG_GLYPHS[type] || SVG_GLYPHS.notice;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;flex-shrink:0" aria-hidden="true">${path}</svg>`;
}

export function buildNumberedStopPinHtml({
  dayNumber = 1,
  order = 1,
  category = 'sight',
  bg = '#0b5cab',
  selected = false,
}) {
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
}) {
  const glyphSize = Math.round(size * 0.56);
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${bg};opacity:0.45;animation:jpPinPulse 1.8s ease-out infinite;pointer-events:none;"></span>`
    : '';
  const iconBg = textColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)';

  const innerHtml = label
    ? `<div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:${textColor};padding:3px 8px 3px 5px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);font-family:Inter,'Noto Sans TC',sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:${iconBg};">${renderSvgGlyph(type, 11)}</span>
      <span>${label}</span>
    </div>`
    : `<div style="position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.34)}px;background:${bg};color:${textColor};display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);">
    ${pulseRing}
    ${renderSvgGlyph(type, glyphSize)}
  </div>`;

  return `<div class="jp-pin-hit" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">${innerHtml}</div>`;
}
