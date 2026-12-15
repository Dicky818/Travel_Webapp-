import { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { GOURMET_CUISINES, buildGourmetLinks } from '../data/gourmetData';
import { JAPAN_CITIES } from '../data/japanCities';
import { formatMoney } from '../utils/currency';
import { parseGoogleMapsCoords } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';

export default function GourmetPanel({
  lang,
  gourmetList,
  days,
  savedIds,
  visitedIds,
  ratesFromHkd,
  onToggleBookmark,
  onToggleVisited,
  onAddGourmetToDay,
  onLocateGourmet,
  onAddCustomGourmet,
}) {
  const [city, setCity] = useState('all');
  const [cuisine, setCuisine] = useState('all');
  const [minScore, setMinScore] = useState(0);
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyVisited, setOnlyVisited] = useState(false);
  const [query, setQuery] = useState('');
  const [targetDayById, setTargetDayById] = useState({});
  const [customModalOpen, setCustomModalOpen] = useState(false);

  // Custom restaurant form state
  const [cName, setCName] = useState('');
  const [cCity, setCCity] = useState('tokyo');
  const [cArea, setCArea] = useState('');
  const [cCuisine, setCCuisine] = useState('ramen');
  const [cPrice, setCPrice] = useState(2000);
  const [cScore, setCScore] = useState(3.7);
  const [cDish, setCDish] = useState('');
  const [cGmapsUrl, setCGmapsUrl] = useState('');
  const [cTabelogUrl, setCTabelogUrl] = useState('');
  const [cLat, setCLat] = useState(35.6812);
  const [cLng, setCLng] = useState(139.7671);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (gourmetList || []).filter((item) => {
      if (city !== 'all' && item.city !== city) return false;
      if (cuisine !== 'all' && item.cuisine !== cuisine) return false;
      if (minScore > 0 && (item.tabelogScore || 0) < minScore) return false;
      if (onlySaved && !savedIds.includes(item.id)) return false;
      if (onlyVisited && !visitedIds.includes(item.id)) return false;
      if (q) {
        const hay = `${item.jpName || ''} ${pickLocalized(item.name, lang)} ${item.area || ''} ${pickLocalized(item.mustOrder, lang)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [gourmetList, city, cuisine, minScore, onlySaved, onlyVisited, query, savedIds, visitedIds, lang]);

  const handleGmapsPaste = (val) => {
    setCGmapsUrl(val);
    const parsed = parseGoogleMapsCoords(val);
    if (parsed) {
      setCLat(parsed.lat);
      setCLng(parsed.lng);
    }
  };

  const handleSaveCustom = (e) => {
    e.preventDefault();
    if (!cName.trim()) return;
    onAddCustomGourmet({
      id: `gm_custom_${Date.now()}`,
      city: cCity,
      cuisine: cCuisine,
      jpName: cName.trim(),
      name: {
        'zh-HK': cName.trim(),
        en: cName.trim(),
        ja: cName.trim(),
        'zh-CN': cName.trim(),
        ko: cName.trim(),
      },
      area: cArea.trim() || cCity,
      lat: Number(cLat) || 35.6812,
      lng: Number(cLng) || 139.7671,
      tabelogScore: Number(cScore) || 3.6,
      hyakumeiten: false,
      priceJpy: Number(cPrice) || 2000,
      hours: '-',
      reservation: false,
      mustOrder: {
        'zh-HK': cDish.trim() || '-',
        en: cDish.trim() || '-',
        ja: cDish.trim() || '-',
        'zh-CN': cDish.trim() || '-',
        ko: cDish.trim() || '-',
      },
      tags: ['Custom'],
      tabelogUrl: cTabelogUrl.trim(),
    });
    setCustomModalOpen(false);
    setCName('');
    setCArea('');
    setCDish('');
    setCGmapsUrl('');
    setCTabelogUrl('');
  };

  return (
    <div className="pane-scroll">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{t(lang, 'gourmet.title')}</h2>
            <p className="panel-subtitle">{t(lang, 'gourmet.subtitle')}</p>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setCustomModalOpen(true)}>
            <Plus size={13} />
            <span>{t(lang, 'gourmet.addCustom')}</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 9, top: 9, color: '#64748b' }}
            />
            <input
              id="gourmet-search-input"
              className="input"
              style={{ paddingLeft: 28 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, 'gourmet.searchPlaceholder')}
            />
          </div>

          <div className="grid-3">
            <select className="select" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="all">{t(lang, 'gourmet.cityAll')}</option>
              {JAPAN_CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickLocalized(c.names, lang)}
                </option>
              ))}
            </select>

            <select className="select" value={cuisine} onChange={(e) => setCuisine(e.target.value)}>
              <option value="all">{t(lang, 'gourmet.cuisineAll')}</option>
              {GOURMET_CUISINES.map((cu) => (
                <option key={cu} value={cu}>
                  {t(lang, `gourmet.cuisines.${cu}`)}
                </option>
              ))}
            </select>

            <select
              className="select num"
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
            >
              <option value={0}>{t(lang, 'gourmet.scoreAll')}</option>
              <option value={3.6}>Tabelog 3.60+</option>
              <option value={3.75}>Tabelog 3.75+</option>
              <option value={3.9}>Tabelog 3.90+</option>
            </select>
          </div>

          <div className="pill-row" style={{ justifyContent: 'space-between' }}>
            <div className="pill-row">
              <button
                type="button"
                className={`pill-btn ${onlySaved ? 'active' : ''}`}
                onClick={() => setOnlySaved((v) => !v)}
              >
                <Bookmark size={12} />
                <span>{t(lang, 'gourmet.filterSaved')}</span>
              </button>
              <button
                type="button"
                className={`pill-btn ${onlyVisited ? 'active' : ''}`}
                onClick={() => setOnlyVisited((v) => !v)}
              >
                <CheckCircle2 size={12} />
                <span>{t(lang, 'gourmet.filterVisited')}</span>
              </button>
            </div>
            <span className="num" style={{ fontSize: 11, color: '#64748b' }}>
              {t(lang, 'gourmet.countShown', { n: filtered.length })}
            </span>
          </div>
        </div>
      </div>

      {filtered.map((item) => {
        const links = buildGourmetLinks(item);
        const isSaved = savedIds.includes(item.id);
        const isVisited = visitedIds.includes(item.id);
        const targetDay = targetDayById[item.id] ?? 0;
        const estHkd = item.priceJpy / (ratesFromHkd?.JPY || 19.65);

        return (
          <div key={item.id} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>
                  {pickLocalized(item.name, lang)}
                </div>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  {item.area} · {t(lang, `gourmet.cuisines.${item.cuisine}`)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                {item.hyakumeiten && (
                  <span className="tag tag-amber">{t(lang, 'gourmet.hyakumeiten')}</span>
                )}
                <span className={`score-pill ${item.tabelogScore >= 3.85 ? 'high' : ''}`}>
                  ★ {item.tabelogScore?.toFixed(2)}
                </span>
              </div>
            </div>

            <div style={{ fontSize: 12, color: '#334155', background: '#f8fafc', padding: '6px 8px', borderRadius: 6 }}>
              <strong>{t(lang, 'gourmet.mustOrder')}：</strong>
              {pickLocalized(item.mustOrder, lang)}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
              <span className="tag tag-blue num">
                ¥{Number(item.priceJpy).toLocaleString()} ({formatMoney(estHkd, 'HKD')})
              </span>
              <span className={`tag ${item.reservation ? 'tag-red' : 'tag-green'}`}>
                {item.reservation ? t(lang, 'gourmet.reservationReq') : t(lang, 'gourmet.walkInOk')}
              </span>
              <span className="num" style={{ color: '#64748b' }}>
                {t(lang, 'gourmet.hours')}: {item.hours}
              </span>
            </div>

            <div className="pill-row">
              <a href={links.tabelog} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                {t(lang, 'gourmet.openTabelog')} <ExternalLink size={10} />
              </a>
              <a href={links.googleMaps} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                {t(lang, 'gourmet.openGmaps')} <ExternalLink size={10} />
              </a>
              <a href={links.openRice} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                {t(lang, 'gourmet.openOpenRice')} <ExternalLink size={10} />
              </a>
              <a href={links.instagram} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                {t(lang, 'gourmet.openIg')} <ExternalLink size={10} />
              </a>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingTop: 4, borderTop: '1px solid #f1f5f9' }}>
              <div className="pill-row">
                <button
                  type="button"
                  className={`btn btn-xs ${isSaved ? 'btn-primary' : ''}`}
                  onClick={() => onToggleBookmark(item.id)}
                >
                  <Bookmark size={11} />
                  <span>{isSaved ? t(lang, 'gourmet.bookmarked') : t(lang, 'gourmet.bookmark')}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-xs ${isVisited ? 'btn-live' : ''}`}
                  onClick={() => onToggleVisited(item.id)}
                >
                  <CheckCircle2 size={11} />
                  <span>{t(lang, 'gourmet.visited')}</span>
                </button>
                <button type="button" className="btn btn-xs" onClick={() => onLocateGourmet(item)}>
                  <MapPin size={11} />
                  <span>{t(lang, 'itinerary.locateMap')}</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <select
                  className="select select-compact"
                  value={targetDay}
                  onChange={(e) =>
                    setTargetDayById((prev) => ({ ...prev, [item.id]: Number(e.target.value) }))
                  }
                >
                  {(days || []).map((d, idx) => (
                    <option key={d.id} value={idx}>
                      Day {idx + 1}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-xs btn-primary"
                  onClick={() => onAddGourmetToDay(item, targetDay)}
                >
                  <Utensils size={11} />
                  <span>{t(lang, 'gourmet.addToDay')}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {customModalOpen && (
        <div className="modal-backdrop" onClick={() => setCustomModalOpen(false)}>
          <div className="modal-card narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'gourmet.customTitle')}</strong>
              <button type="button" className="btn btn-icon" onClick={() => setCustomModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveCustom}>
              <div className="modal-body">
                <div>
                  <label className="form-label">{t(lang, 'gourmet.customName')}</label>
                  <input className="input" required value={cName} onChange={(e) => setCName(e.target.value)} />
                </div>
                <div className="grid-2">
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customCity')}</label>
                    <select className="select" value={cCity} onChange={(e) => setCCity(e.target.value)}>
                      {JAPAN_CITIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {pickLocalized(c.names, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customCuisine')}</label>
                    <select className="select" value={cCuisine} onChange={(e) => setCCuisine(e.target.value)}>
                      {GOURMET_CUISINES.map((cu) => (
                        <option key={cu} value={cu}>
                          {t(lang, `gourmet.cuisines.${cu}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid-3">
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customArea')}</label>
                    <input className="input" value={cArea} onChange={(e) => setCArea(e.target.value)} />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customPriceJpy')}</label>
                    <input type="number" className="input num" value={cPrice} onChange={(e) => setCPrice(e.target.value)} />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customScore')}</label>
                    <input type="number" step="0.01" min="1" max="5" className="input num" value={cScore} onChange={(e) => setCScore(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="form-label">{t(lang, 'gourmet.customDish')}</label>
                  <input className="input" value={cDish} onChange={(e) => setCDish(e.target.value)} />
                </div>
                <div>
                  <label className="form-label">{t(lang, 'gourmet.customGmapsUrl')}</label>
                  <input
                    className="input"
                    value={cGmapsUrl}
                    onChange={(e) => handleGmapsPaste(e.target.value)}
                    placeholder="https://www.google.com/maps/place/.../@35.6812,139.7671,17z"
                  />
                </div>
                <div>
                  <label className="form-label">{t(lang, 'gourmet.customTabelogUrl')}</label>
                  <input className="input" value={cTabelogUrl} onChange={(e) => setCTabelogUrl(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setCustomModalOpen(false)}>
                  {t(lang, 'common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
                  {t(lang, 'common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
