import { ExternalLink, MapPin, Pencil, Plus, Trash2, Utensils, Wallet, X } from 'lucide-react';
import { buildGourmetLinks } from '../data/gourmetData';
import { formatMoney } from '../utils/currency';
import { pickLocalized, t } from '../utils/i18n';

export default function DetailDrawer({
  lang,
  detail,
  days,
  ratesFromHkd,
  onClose,
  onEditStop,
  onDeleteStop,
  onLogExpenseFromPlace,
  onAddGourmetToDay,
  onToggleBookmark,
  onToggleVisited,
  savedGourmetIds,
  visitedGourmetIds,
}) {
  if (!detail) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" id="stage2-detail-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <strong style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {detail.kind === 'stop'
                ? detail.stop.name
                : detail.kind === 'gourmet'
                  ? pickLocalized(detail.item.name, lang)
                  : detail.poi.name}
            </strong>
            <span style={{ fontSize: 11, color: '#64748b' }}>
              {detail.kind === 'stop'
                ? `Day ${detail.dayIndex + 1} #${detail.stopIndex + 1} · ${t(lang, `itinerary.cat.${detail.stop.category || 'sight'}`)}`
                : detail.kind === 'gourmet'
                  ? `${detail.item.area} · Tabelog ★ ${detail.item.tabelogScore?.toFixed(2)}`
                  : `OSM · ${detail.poi.category.toUpperCase()}`}
            </span>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {detail.kind === 'stop' && (
            <>
              <div className="grid-2">
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'itinerary.editor.time')}</div>
                  <div className="stat-val num">
                    {detail.stop.time || '--:--'} · {detail.stop.stayMin || 60}m
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'itinerary.estCost')}</div>
                  <div className="stat-val num">
                    ¥{Number(detail.stop.estJpy || 0).toLocaleString()} (
                    {formatMoney((Number(detail.stop.estJpy) || 0) / (ratesFromHkd?.JPY || 19.65), 'HKD')})
                  </div>
                </div>
              </div>

              {detail.stop.bookingCode && (
                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'detail.booking')}</div>
                  <div className="num" style={{ fontWeight: 700, marginTop: 3 }}>
                    {detail.stop.bookingCode}
                  </div>
                </div>
              )}

              {detail.stop.notes && (
                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'detail.notes')}</div>
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.5 }}>
                    {detail.stop.notes}
                  </p>
                </div>
              )}

              <div className="panel-card">
                <div className="stat-label">{t(lang, 'detail.coordinates')}</div>
                <div className="num" style={{ fontSize: 12, marginTop: 3 }}>
                  {Number(detail.stop.lat).toFixed(5)}, {Number(detail.stop.lng).toFixed(5)}
                </div>
              </div>

              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="stat-label">{t(lang, 'detail.actions')}</div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${detail.stop.lat},${detail.stop.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  <MapPin size={14} />
                  <span>{t(lang, 'map.openGoogleMaps')}</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onLogExpenseFromPlace(detail.stop.name, detail.stop.estJpy || 0, detail.dayIndex + 1);
                    onClose();
                  }}
                >
                  <Wallet size={14} />
                  <span>{t(lang, 'detail.logExpense')}</span>
                </button>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      onEditStop(detail.dayIndex, detail.stop);
                      onClose();
                    }}
                  >
                    <Pencil size={13} />
                    <span>{t(lang, 'common.edit')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      onDeleteStop(detail.dayIndex, detail.stop.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={13} />
                    <span>{t(lang, 'detail.deleteStop')}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {detail.kind === 'gourmet' && (() => {
            const item = detail.item;
            const links = buildGourmetLinks(item);
            const isSaved = savedGourmetIds.includes(item.id);
            const isVisited = visitedGourmetIds.includes(item.id);
            return (
              <>
                <div className="grid-2">
                  <div className="stat-box">
                    <div className="stat-label">{t(lang, 'gourmet.tabelogRef')}</div>
                    <div className="stat-val num">★ {item.tabelogScore?.toFixed(2)}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">{t(lang, 'itinerary.estCost')}</div>
                    <div className="stat-val num">
                      ¥{Number(item.priceJpy).toLocaleString()} (
                      {formatMoney(item.priceJpy / (ratesFromHkd?.JPY || 19.65), 'HKD')})
                    </div>
                  </div>
                </div>

                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'gourmet.mustOrder')}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3 }}>
                    {pickLocalized(item.mustOrder, lang)}
                  </div>
                  <div className="stat-label" style={{ marginTop: 8 }}>
                    {t(lang, 'gourmet.hours')}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>{item.hours}</div>
                </div>

                <div className="pill-row">
                  <a href={links.tabelog} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openTabelog')} <ExternalLink size={12} />
                  </a>
                  <a href={links.googleMaps} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openGmaps')} <ExternalLink size={12} />
                  </a>
                  <a href={links.openRice} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openOpenRice')} <ExternalLink size={12} />
                  </a>
                </div>

                <div className="grid-2">
                  <button
                    type="button"
                    className={`btn ${isSaved ? 'btn-primary' : ''}`}
                    onClick={() => onToggleBookmark(item.id)}
                  >
                    {isSaved ? t(lang, 'gourmet.bookmarked') : t(lang, 'gourmet.bookmark')}
                  </button>
                  <button
                    type="button"
                    className={`btn ${isVisited ? 'btn-live' : ''}`}
                    onClick={() => onToggleVisited(item.id)}
                  >
                    {t(lang, 'gourmet.visited')}
                  </button>
                </div>

                <div className="panel-card">
                  <div className="stat-label" style={{ marginBottom: 6 }}>
                    {t(lang, 'gourmet.addToDay')}
                  </div>
                  <div className="pill-row">
                    {(days || []).map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onAddGourmetToDay(item, idx);
                          onClose();
                        }}
                      >
                        <Utensils size={12} />
                        <span>Day {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}

          {detail.kind === 'osm' && (
            <>
              <div className="panel-card">
                <div className="stat-label">{t(lang, 'detail.coordinates')}</div>
                <div className="num" style={{ fontSize: 12.5, marginTop: 3 }}>
                  {detail.poi.lat.toFixed(5)}, {detail.poi.lng.toFixed(5)}
                </div>
                {detail.poi.hours && (
                  <>
                    <div className="stat-label" style={{ marginTop: 8 }}>
                      {t(lang, 'detail.openHours')}
                    </div>
                    <div style={{ fontSize: 12 }}>{detail.poi.hours}</div>
                  </>
                )}
              </div>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${detail.poi.lat},${detail.poi.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                <MapPin size={14} />
                <span>{t(lang, 'map.openGoogleMaps')}</span>
                <ExternalLink size={12} />
              </a>

              <div className="panel-card">
                <div className="stat-label" style={{ marginBottom: 6 }}>
                  {t(lang, 'itinerary.addStop')}
                </div>
                <div className="pill-row">
                  {(days || []).map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onAddGourmetToDay(
                          {
                            name: detail.poi.name,
                            lat: detail.poi.lat,
                            lng: detail.poi.lng,
                            category: detail.poi.category === 'station' ? 'transit' : 'shopping',
                            priceJpy: 0,
                            area: detail.poi.brand || 'OSM POI',
                            mustOrder: detail.poi.hours || '',
                          },
                          idx,
                        );
                        onClose();
                      }}
                    >
                      <Plus size={12} />
                      <span>Day {idx + 1}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
