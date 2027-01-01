import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  CheckCircle2,
  Code,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { GOURMET_CUISINES, buildGourmetLinks } from '../data/gourmetData';
import { JAPAN_CITIES, type JapanCity } from '../data/japanCities';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { searchJapanPlace, type PlaceSearchResult } from '../services/osmPoiApi';
import type { GourmetItem, LangCode, TripDay } from '../types/travel';
import { formatMoney, type FxRatesMap } from '../utils/currency';
import { parseGoogleMapsCoords } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';

type CustomInputMode = 'form' | 'json';

export interface GourmetPanelProps {
  lang: LangCode;
  gourmetList?: GourmetItem[];
  days?: TripDay[];
  savedIds: string[];
  visitedIds: string[];
  ratesFromHkd?: FxRatesMap;
  onToggleBookmark: (id: string) => void;
  onToggleVisited: (id: string) => void;
  onAddGourmetToDay: (item: GourmetItem, dayIdx: number) => void;
  onLocateGourmet: (item: GourmetItem) => void;
  onAddCustomGourmet: (itemOrItems: GourmetItem | GourmetItem[]) => void;
  onUpdateCustomGourmet?: (item: GourmetItem) => void;
  onDeleteCustomGourmet?: (id: string) => void;
  onNotify?: (message: string) => void;
}

interface ParsedGourmetJsonResult {
  items: GourmetItem[];
  error: string;
}

const GOURMET_JSON_SAMPLE = JSON.stringify(
  [
    {
      name: 'Soup Curry GARAKU 札幌本店',
      jpName: 'スープカレー GARAKU 札幌本店',
      city: 'sapporo',
      cuisine: 'regional',
      area: '薄野・大通',
      lat: 43.0574,
      lng: 141.3536,
      priceJpy: 1650,
      tabelogScore: 3.72,
      mustOrder: '嫩雞腿蔬菜湯咖哩',
      hours: '11:30–15:30, 17:00–21:00',
      reservation: false,
      tabelogUrl: 'https://tabelog.com/hokkaido/A0101/A010103/1004569/',
    },
    {
      name: '一蘭 新宿中央東口店',
      city: 'tokyo',
      cuisine: 'ramen',
      area: '新宿',
      gmapsUrl: 'https://www.google.com/maps/place/@35.6905,139.7026,17z',
      priceJpy: 1200,
      tabelogScore: 3.51,
      mustOrder: '天然豚骨拉麵＋半熟鹽煮蛋',
      hours: '24小時營業',
      reservation: false,
    },
  ],
  null,
  2,
);

function normalizeLocalizedField(val: unknown, fallback = '-'): Record<LangCode, string> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const rec = val as Record<string, unknown>;
    const first =
      rec['zh-HK'] || rec.ja || rec.en || rec['zh-CN'] || rec.ko || fallback;
    return {
      'zh-HK': String(rec['zh-HK'] || first).trim(),
      en: String(rec.en || first).trim(),
      ja: String(rec.ja || first).trim(),
      'zh-CN': String(rec['zh-CN'] || first).trim(),
      ko: String(rec.ko || first).trim(),
    };
  }
  const text = String(val || fallback).trim() || fallback;
  return { 'zh-HK': text, en: text, ja: text, 'zh-CN': text, ko: text };
}

function parseGourmetJsonInput(rawText: string): ParsedGourmetJsonResult {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return { items: [], error: '' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return { items: [], error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
  let list: unknown[];
  const parsedObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : null;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (Array.isArray(parsedObj?.items)) {
    list = parsedObj.items;
  } else if (Array.isArray(parsedObj?.customGourmet)) {
    list = parsedObj.customGourmet;
  } else {
    list = [parsed];
  }
  const validCityIds = new Set(JAPAN_CITIES.map((c) => c.id));
  const validCuisineIds = new Set<string>(GOURMET_CUISINES);
  const now = Date.now();
  const normalized: GourmetItem[] = [];

  for (let i = 0; i < list.length; i += 1) {
    const rawRow = list[i];
    if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
      return { items: [], error: `Item #${i + 1} must be a JSON object` };
    }
    const row = rawRow as Record<string, unknown>;
    const rowNameObj =
      row.name && typeof row.name === 'object' && !Array.isArray(row.name)
        ? (row.name as Record<string, unknown>)
        : null;
    const rawName =
      typeof row.name === 'string'
        ? row.name.trim()
        : rowNameObj
          ? String(rowNameObj['zh-HK'] || rowNameObj.ja || rowNameObj.en || '').trim()
          : '';
    const rawJp = String(row.jpName || '').trim();
    const displayName = rawName || rawJp;
    if (!displayName) {
      return { items: [], error: `Item #${i + 1} is missing "name"` };
    }

    const cityCandidate = String(row.city || 'tokyo').trim().toLowerCase();
    const safeCity = validCityIds.has(cityCandidate) ? cityCandidate : 'tokyo';
    const cityObj = JAPAN_CITIES.find((c) => c.id === safeCity) || JAPAN_CITIES[0];

    const cuisineCandidate = String(row.cuisine || 'regional').trim().toLowerCase();
    const safeCuisine = validCuisineIds.has(cuisineCandidate) ? cuisineCandidate : 'regional';

    let lat = Number(row.lat);
    let lng = Number(row.lng);
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && row.gmapsUrl) {
      const fromUrl = parseGoogleMapsCoords(String(row.gmapsUrl));
      if (fromUrl) {
        lat = fromUrl.lat;
        lng = fromUrl.lng;
      }
    }
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) lat = cityObj.lat;
    if (!Number.isFinite(lng) || Math.abs(lng) > 180) lng = cityObj.lng;

    const score = Number(row.tabelogScore);
    const price = Number(row.priceJpy);
    const preservedId =
      typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `gm_custom_${now}_${i}`;

    normalized.push({
      id: preservedId,
      city: safeCity,
      cuisine: safeCuisine,
      jpName: rawJp || displayName,
      name: normalizeLocalizedField(row.name, displayName),
      area: String(row.area || safeCity).trim() || safeCity,
      lat,
      lng,
      tabelogScore: Number.isFinite(score) && score > 0 && score <= 5 ? score : 3.6,
      hyakumeiten: Boolean(row.hyakumeiten),
      priceJpy: Number.isFinite(price) && price > 0 ? Math.round(price) : 2000,
      hours: String(row.hours || '-').trim() || '-',
      reservation: Boolean(row.reservation) as unknown as GourmetItem['reservation'],
      mustOrder: normalizeLocalizedField(row.mustOrder, '-'),
      tags: Array.isArray(row.tags) && row.tags.length ? row.tags.map(String) : ['Custom', 'JSON'],
      tabelogUrl: String(row.tabelogUrl || '').trim(),
    });
  }

  if (!normalized.length) {
    return { items: [], error: 'JSON array is empty' };
  }
  return { items: normalized, error: '' };
}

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
  onUpdateCustomGourmet,
  onDeleteCustomGourmet,
  onNotify,
}: GourmetPanelProps) {
  const [city, setCity] = useState('all');
  const [cuisine, setCuisine] = useState('all');
  const [minScore, setMinScore] = useState(0);
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyVisited, setOnlyVisited] = useState(false);
  const [query, setQuery] = useState('');
  const [targetDayById, setTargetDayById] = useState<Record<string, number>>({});
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customInputMode, setCustomInputMode] = useState<CustomInputMode>('form');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState('');
  const jsonFileRef = useRef<HTMLInputElement | null>(null);
  const customModalRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(customModalOpen, () => setCustomModalOpen(false), customModalRef);

  // Custom restaurant form state
  const [cName, setCName] = useState('');
  const [cCity, setCCity] = useState('tokyo');
  const [cArea, setCArea] = useState('');
  const [cCuisine, setCCuisine] = useState('ramen');
  const [cPrice, setCPrice] = useState<number | string>(2000);
  const [cScore, setCScore] = useState<number | string>(3.7);
  const [cDish, setCDish] = useState('');
  const [cHours, setCHours] = useState('');
  const [cReservation, setCReservation] = useState(false);
  const [cGmapsUrl, setCGmapsUrl] = useState('');
  const [cTabelogUrl, setCTabelogUrl] = useState('');
  const [cLat, setCLat] = useState<number | string>(35.6812);
  const [cLng, setCLng] = useState<number | string>(139.7671);
  const [hasCustomCoords, setHasCustomCoords] = useState(false);
  const [placeSearch, setPlaceSearch] = useState('');
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);

  const jsonPreview = useMemo(() => parseGourmetJsonInput(jsonInput), [jsonInput]);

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

  const resetFormFields = (cityObj: JapanCity) => {
    setCName('');
    setCArea('');
    setCCuisine('ramen');
    setCPrice(2000);
    setCScore(3.7);
    setCDish('');
    setCHours('');
    setCReservation(false);
    setCGmapsUrl('');
    setCTabelogUrl('');
    setCLat(cityObj.lat);
    setCLng(cityObj.lng);
    setHasCustomCoords(false);
    setPlaceSearch('');
    setPlaceResults([]);
  };

  const openCustomModal = (prefillName = '', mode: CustomInputMode = 'form') => {
    const cityObj = JAPAN_CITIES.find((c) => c.id === (city !== 'all' ? city : cCity)) || JAPAN_CITIES[0];
    setEditingId(null);
    resetFormFields(cityObj);
    if (prefillName) setCName(prefillName);
    if (city !== 'all') setCCity(city);
    setPlaceSearch(prefillName);
    setCustomInputMode(mode);
    setJsonError('');
    setCustomModalOpen(true);
  };

  const openEditModal = (item: GourmetItem) => {
    const fallbackCity = JAPAN_CITIES.find((c) => c.id === item.city) || JAPAN_CITIES[0];
    setEditingId(item.id);
    setCName(pickLocalized(item.name, lang) || item.jpName || '');
    setCCity(item.city || 'tokyo');
    setCArea(item.area || '');
    setCCuisine(item.cuisine || 'regional');
    setCPrice(Number(item.priceJpy) || 2000);
    setCScore(Number(item.tabelogScore) || 3.6);
    const dish = pickLocalized(item.mustOrder, lang);
    setCDish(dish && dish !== '-' ? dish : '');
    setCHours(item.hours && item.hours !== '-' ? item.hours : '');
    setCReservation(Boolean(item.reservation));
    setCGmapsUrl('');
    setCTabelogUrl(item.tabelogUrl || '');
    setCLat(Number.isFinite(Number(item.lat)) ? Number(item.lat) : fallbackCity.lat);
    setCLng(Number.isFinite(Number(item.lng)) ? Number(item.lng) : fallbackCity.lng);
    setHasCustomCoords(true);
    setPlaceSearch('');
    setPlaceResults([]);
    setCustomInputMode('form');
    setJsonError('');
    setCustomModalOpen(true);
  };

  const handleCityChange = (nextCityId: string) => {
    setCCity(nextCityId);
    if (!hasCustomCoords) {
      const cityObj = JAPAN_CITIES.find((c) => c.id === nextCityId);
      if (cityObj) {
        setCLat(cityObj.lat);
        setCLng(cityObj.lng);
      }
    }
  };

  const handleGmapsPaste = (val: string) => {
    setCGmapsUrl(val);
    const parsed = parseGoogleMapsCoords(val);
    if (parsed) {
      setCLat(parsed.lat);
      setCLng(parsed.lng);
      setHasCustomCoords(true);
    }
  };

  useEffect(() => {
    if (!customModalOpen || customInputMode !== 'form') return undefined;
    const q = placeSearch.trim();
    if (q.length < 2) {
      setSearchingPlace(false);
      return undefined;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingPlace(true);
      try {
        const results = await searchJapanPlace(q, 'jp', {
          lat: Number(cLat),
          lng: Number(cLng),
          lang,
          signal: ctrl.signal,
        });
        if (!ctrl.signal.aborted) {
          setPlaceResults(results);
        }
      } finally {
        if (!ctrl.signal.aborted) {
          setSearchingPlace(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [customModalOpen, customInputMode, placeSearch, lang]);

  const handleSearchPlace = async () => {
    const q = placeSearch.trim() || cName.trim();
    if (!q) return;
    setSearchingPlace(true);
    try {
      const results = await searchJapanPlace(q, 'jp', {
        lat: Number(cLat),
        lng: Number(cLng),
        lang,
      });
      setPlaceResults(results);
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleResetFilters = () => {
    setCity('all');
    setCuisine('all');
    setMinScore(0);
    setOnlySaved(false);
    setOnlyVisited(false);
    setQuery('');
  };

  const handleSaveCustom = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = cName.trim();
    if (!trimmedName) return;
    const fallbackCity = JAPAN_CITIES.find((c) => c.id === cCity) || JAPAN_CITIES[0];
    const parsedLat = Number(cLat);
    const parsedLng = Number(cLng);
    const safeLat =
      Number.isFinite(parsedLat) && Math.abs(parsedLat) <= 90 ? parsedLat : fallbackCity.lat;
    const safeLng =
      Number.isFinite(parsedLng) && Math.abs(parsedLng) <= 180 ? parsedLng : fallbackCity.lng;

    const payload: GourmetItem = {
      id: editingId || `gm_custom_${Date.now()}`,
      city: cCity,
      cuisine: cCuisine,
      jpName: trimmedName,
      name: {
        'zh-HK': trimmedName,
        en: trimmedName,
        ja: trimmedName,
        'zh-CN': trimmedName,
        ko: trimmedName,
      },
      area: cArea.trim() || cCity,
      lat: safeLat,
      lng: safeLng,
      tabelogScore: Number(cScore) || 3.6,
      hyakumeiten: false,
      priceJpy: Number(cPrice) || 2000,
      hours: cHours.trim() || '-',
      reservation: Boolean(cReservation) as unknown as GourmetItem['reservation'],
      mustOrder: {
        'zh-HK': cDish.trim() || '-',
        en: cDish.trim() || '-',
        ja: cDish.trim() || '-',
        'zh-CN': cDish.trim() || '-',
        ko: cDish.trim() || '-',
      },
      tags: ['Custom'],
      tabelogUrl: cTabelogUrl.trim(),
    };

    if (editingId) {
      onUpdateCustomGourmet?.(payload);
      onNotify?.(t(lang, 'gourmet.customUpdatedToast', { name: trimmedName }));
    } else {
      onAddCustomGourmet(payload);
      // Clear filters that could hide the newly added restaurant
      setCity('all');
      setCuisine('all');
      setMinScore(0);
      setOnlyVisited(false);
      setQuery('');
      onNotify?.(t(lang, 'gourmet.customAddedToast', { name: trimmedName }));
    }

    setCustomModalOpen(false);
    setEditingId(null);
    resetFormFields(fallbackCity);
  };

  const handleImportJson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = parseGourmetJsonInput(jsonInput);
    if (res.error || !res.items.length) {
      setJsonError(res.error || t(lang, 'gourmet.jsonEmptyError'));
      return;
    }
    onAddCustomGourmet(res.items);
    setCity('all');
    setCuisine('all');
    setMinScore(0);
    setOnlyVisited(false);
    setQuery('');
    setJsonInput('');
    setJsonError('');
    setCustomModalOpen(false);
    onNotify?.(t(lang, 'gourmet.jsonImportedToast', { count: res.items.length }));
  };

  const handleExportJson = () => {
    const items = gourmetList || [];
    if (!items.length) return;
    const payload = {
      app: 'JP Travel Pro',
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jp-travel-pro-gourmet-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(t(lang, 'gourmet.exportedToast', { count: items.length }));
  };

  const handleJsonFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setJsonInput(text);
      setJsonError('');
    } catch {
      setJsonError(t(lang, 'gourmet.jsonEmptyError'));
    }
  };

  const handleCopyJsonSample = async () => {
    try {
      await navigator.clipboard.writeText(GOURMET_JSON_SAMPLE);
      onNotify?.(t(lang, 'gourmet.jsonSampleCopied'));
    } catch {
      setJsonInput(GOURMET_JSON_SAMPLE);
      setJsonError('');
      onNotify?.(t(lang, 'gourmet.jsonSampleLoaded'));
    }
  };

  return (
    <div className="pane-scroll">
      <div className="panel-card">
        <div className="panel-header" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'gourmet.title')}</h2>
            <p className="panel-subtitle">{t(lang, 'gourmet.subtitle')}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              id="gourmet-export-json-btn"
              className="btn btn-sm"
              disabled={(gourmetList || []).length === 0}
              onClick={handleExportJson}
            >
              <Download size={13} />
              <span>{t(lang, 'gourmet.exportJson')}</span>
            </button>
            <button
              type="button"
              id="gourmet-add-custom-btn"
              className="btn btn-sm btn-primary"
              onClick={() => openCustomModal(query.trim(), 'form')}
            >
              <Plus size={13} />
              <span>{t(lang, 'gourmet.addCustom')}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-muted)', pointerEvents: 'none' }}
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
            <span className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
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
        const estHkd = Number(item.priceJpy) / (ratesFromHkd?.JPY || 19.65);

        return (
          <div key={item.id} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {pickLocalized(item.name, lang)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {item.area} · {t(lang, `gourmet.cuisines.${item.cuisine}`)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                {item.hyakumeiten && (
                  <span className="tag tag-amber">{t(lang, 'gourmet.hyakumeiten')}</span>
                )}
                <span className={`score-pill ${(item.tabelogScore ?? 0) >= 3.85 ? 'high' : ''}`}>
                  ★ {item.tabelogScore?.toFixed(2)}
                </span>
              </div>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-secondary)', background: 'var(--bg-subtle)', padding: '6px 8px', borderRadius: 6 }}>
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
              <span className="num" style={{ color: 'var(--text-muted)' }}>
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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingTop: 4, borderTop: '1px solid var(--border-light)' }}>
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
                <button
                  type="button"
                  className="btn btn-xs"
                  title={t(lang, 'common.edit')}
                  onClick={() => openEditModal(item)}
                >
                  <Pencil size={11} />
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-danger"
                  title={t(lang, 'common.delete')}
                  onClick={() => {
                    const displayName = pickLocalized(item.name, lang) || item.jpName || '';
                    if (!window.confirm(t(lang, 'gourmet.deleteConfirm', { name: displayName }))) {
                      return;
                    }
                    onDeleteCustomGourmet?.(item.id);
                    onNotify?.(t(lang, 'gourmet.deletedToast', { name: displayName }));
                  }}
                >
                  <Trash2 size={11} />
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

      {(gourmetList || []).length === 0 ? (
        <div
          id="gourmet-empty-user-state"
          className="panel-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 10,
            padding: '28px 18px',
          }}
        >
          <Utensils size={28} color="var(--accent-text)" />
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
            {t(lang, 'gourmet.emptyUserTitle')}
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)', maxWidth: 340, lineHeight: 1.5 }}>
            {t(lang, 'gourmet.emptyUserDesc')}
          </p>
          <div className="pill-row" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              id="gourmet-empty-add-form-btn"
              className="btn btn-sm btn-primary"
              onClick={() => openCustomModal('', 'form')}
            >
              <Plus size={13} />
              <span>{t(lang, 'gourmet.emptyAddForm')}</span>
            </button>
            <button
              type="button"
              id="gourmet-empty-import-json-btn"
              className="btn btn-sm"
              onClick={() => openCustomModal('', 'json')}
            >
              <Code size={13} />
              <span>{t(lang, 'gourmet.emptyImportJson')}</span>
            </button>
          </div>
        </div>
      ) : (
        filtered.length === 0 && (
          <div
            className="panel-card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 10,
              padding: '22px 16px',
            }}
          >
            <Utensils size={24} color="var(--text-muted)" />
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
              {t(lang, 'gourmet.emptyTitle')}
            </div>
            <div className="pill-row" style={{ justifyContent: 'center' }}>
              {query.trim() && (
                <button
                  type="button"
                  id="gourmet-quick-add-btn"
                  className="btn btn-sm btn-primary"
                  onClick={() => openCustomModal(query.trim(), 'form')}
                >
                  <Plus size={13} />
                  <span>{t(lang, 'gourmet.quickAddTyped', { name: query.trim() })}</span>
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={handleResetFilters}>
                {t(lang, 'common.reset')}
              </button>
            </div>
          </div>
        )
      )}

      {customModalOpen &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setCustomModalOpen(false)}>
            <div
              ref={customModalRef}
              className="modal-card narrow"
              id="gourmet-custom-modal"
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <strong>{editingId ? t(lang, 'gourmet.editTitle') : t(lang, 'gourmet.customTitle')}</strong>
                <button type="button" className="btn btn-icon" onClick={() => setCustomModalOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              {!editingId && (
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    padding: '8px 16px 0',
                    borderBottom: '1px solid var(--border-light)',
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <button
                    type="button"
                    id="gourmet-mode-form-btn"
                    className={`btn btn-sm ${customInputMode === 'form' ? 'btn-primary' : ''}`}
                    style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
                    onClick={() => setCustomInputMode('form')}
                  >
                    <Plus size={13} />
                    <span>{t(lang, 'gourmet.modeForm')}</span>
                  </button>
                  <button
                    type="button"
                    id="gourmet-mode-json-btn"
                    className={`btn btn-sm ${customInputMode === 'json' ? 'btn-primary' : ''}`}
                    style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
                    onClick={() => setCustomInputMode('json')}
                  >
                    <Code size={13} />
                    <span>{t(lang, 'gourmet.modeJson')}</span>
                  </button>
                </div>
              )}
              {customInputMode === 'json' && !editingId ? (
                <form onSubmit={handleImportJson}>
                  <div className="modal-body">
                    <div
                      style={{
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-light)',
                        borderRadius: 8,
                        padding: '9px 10px',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                      }}
                    >
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                        {t(lang, 'gourmet.jsonHelpTitle')}
                      </div>
                      <div>{t(lang, 'gourmet.jsonHelpDesc')}</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        <button
                          type="button"
                          id="gourmet-json-load-sample-btn"
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            setJsonInput(GOURMET_JSON_SAMPLE);
                            setJsonError('');
                            onNotify?.(t(lang, 'gourmet.jsonSampleLoaded'));
                          }}
                        >
                          <Code size={12} />
                          <span>{t(lang, 'gourmet.jsonLoadSample')}</span>
                        </button>
                        <button
                          type="button"
                          id="gourmet-json-copy-sample-btn"
                          className="btn btn-sm"
                          onClick={handleCopyJsonSample}
                        >
                          <Copy size={12} />
                          <span>{t(lang, 'gourmet.jsonCopySample')}</span>
                        </button>
                        <button
                          type="button"
                          id="gourmet-json-pick-file-btn"
                          className="btn btn-sm"
                          onClick={() => jsonFileRef.current?.click()}
                        >
                          <Upload size={12} />
                          <span>{t(lang, 'gourmet.importJsonFile')}</span>
                        </button>
                        <input
                          ref={jsonFileRef}
                          type="file"
                          accept=".json,application/json"
                          style={{ display: 'none' }}
                          onChange={handleJsonFilePick}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label className="form-label" style={{ marginBottom: 0 }}>
                          {t(lang, 'gourmet.jsonInputLabel')}
                        </label>
                        {jsonInput.trim() && !jsonPreview.error && jsonPreview.items.length > 0 && (
                          <span className="tag tag-green num">
                            {t(lang, 'gourmet.jsonDetectedCount', { count: jsonPreview.items.length })}
                          </span>
                        )}
                      </div>
                      <textarea
                        id="gourmet-json-textarea"
                        className="input"
                        rows={9}
                        style={{
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                          fontSize: 12,
                          lineHeight: 1.45,
                          resize: 'vertical',
                          minHeight: 170,
                        }}
                        value={jsonInput}
                        onChange={(e) => {
                          setJsonInput(e.target.value);
                          setJsonError('');
                        }}
                        placeholder={GOURMET_JSON_SAMPLE}
                      />
                      {(jsonError || (jsonInput.trim() && jsonPreview.error)) && (
                        <div
                          id="gourmet-json-error"
                          style={{
                            marginTop: 6,
                            padding: '6px 9px',
                            borderRadius: 6,
                            background: 'var(--danger-red-bg)',
                            border: '1px solid var(--danger-red-border)',
                            color: 'var(--danger-red-text)',
                            fontSize: 12,
                          }}
                        >
                          {jsonError || jsonPreview.error}
                        </div>
                      )}
                    </div>

                    <details style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        {t(lang, 'gourmet.jsonSamplePreviewTitle')}
                      </summary>
                      <pre
                        style={{
                          marginTop: 6,
                          padding: 9,
                          borderRadius: 8,
                          background: 'var(--bg-app)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: 11,
                          lineHeight: 1.45,
                          overflowX: 'auto',
                          maxHeight: 200,
                        }}
                      >
                        {GOURMET_JSON_SAMPLE}
                      </pre>
                    </details>
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn" onClick={() => setCustomModalOpen(false)}>
                      {t(lang, 'common.cancel')}
                    </button>
                    <button type="submit" id="gourmet-json-import-btn" className="btn btn-primary">
                      {t(lang, 'gourmet.jsonImportBtn')}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSaveCustom}>
                  <div className="modal-body">
                    {/* Place keyword lookup via Nominatim */}
                  <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 8, padding: 9 }}>
                    <label className="form-label">{t(lang, 'gourmet.customSearchPlace')}</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        id="gourmet-place-search-input"
                        className="input"
                        value={placeSearch}
                        onChange={(e) => setPlaceSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSearchPlace();
                          }
                        }}
                        placeholder="一蘭 新宿 / 敘敘苑 / Tsukiji"
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleSearchPlace}
                        disabled={searchingPlace}
                      >
                        <Search size={13} />
                        <span>{searchingPlace ? t(lang, 'common.loading') : t(lang, 'itinerary.editor.searchBtn')}</span>
                      </button>
                    </div>
                    {placeResults.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 7 }}>
                        {placeResults.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            className="dropdown-item"
                            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-light)' }}
                            onClick={() => {
                              if (!cName.trim()) setCName(res.name);
                              if (!cArea.trim()) setCArea(res.name);
                              setCLat(Number(res.lat.toFixed(6)));
                              setCLng(Number(res.lng.toFixed(6)));
                              setHasCustomCoords(true);
                              setPlaceResults([]);
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {res.fullAddress}
                            </span>
                            <span className="tag tag-blue num" style={{ flexShrink: 0 }}>
                              {res.lat.toFixed(3)}, {res.lng.toFixed(3)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customName')}</label>
                    <input
                      id="gourmet-custom-name"
                      className="input"
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                    />
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customCity')}</label>
                      <select
                        id="gourmet-custom-city"
                        className="select"
                        value={cCity}
                        onChange={(e) => handleCityChange(e.target.value)}
                      >
                        {JAPAN_CITIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {pickLocalized(c.names, lang)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customCuisine')}</label>
                      <select
                        id="gourmet-custom-cuisine"
                        className="select"
                        value={cCuisine}
                        onChange={(e) => setCCuisine(e.target.value)}
                      >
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
                      <input
                        id="gourmet-custom-area"
                        className="input"
                        value={cArea}
                        onChange={(e) => setCArea(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customPriceJpy')}</label>
                      <input
                        id="gourmet-custom-price"
                        type="number"
                        className="input num"
                        value={cPrice}
                        onChange={(e) => setCPrice(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customScore')}</label>
                      <input
                        id="gourmet-custom-score"
                        type="number"
                        step="0.01"
                        min="1"
                        max="5"
                        className="input num"
                        value={cScore}
                        onChange={(e) => setCScore(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customDish')}</label>
                    <input
                      id="gourmet-custom-dish"
                      className="input"
                      value={cDish}
                      onChange={(e) => setCDish(e.target.value)}
                    />
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customHours')}</label>
                      <input
                        id="gourmet-custom-hours"
                        className="input"
                        value={cHours}
                        onChange={(e) => setCHours(e.target.value)}
                        placeholder="11:30–22:00"
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 7 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                        <input
                          id="gourmet-custom-reservation"
                          type="checkbox"
                          checked={cReservation}
                          onChange={(e) => setCReservation(e.target.checked)}
                        />
                        <span>{t(lang, 'gourmet.customReservation')}</span>
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customGmapsUrl')}</label>
                    <input
                      id="gourmet-custom-gmaps"
                      className="input"
                      value={cGmapsUrl}
                      onChange={(e) => handleGmapsPaste(e.target.value)}
                      placeholder="https://www.google.com/maps/place/.../@35.6812,139.7671,17z"
                    />
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customLat')}</label>
                      <input
                        id="gourmet-custom-lat"
                        type="number"
                        step="0.000001"
                        className="input num"
                        value={cLat}
                        onChange={(e) => {
                          setCLat(e.target.value);
                          setHasCustomCoords(true);
                        }}
                      />
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'gourmet.customLng')}</label>
                      <input
                        id="gourmet-custom-lng"
                        type="number"
                        step="0.000001"
                        className="input num"
                        value={cLng}
                        onChange={(e) => {
                          setCLng(e.target.value);
                          setHasCustomCoords(true);
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'gourmet.customTabelogUrl')}</label>
                    <input
                      id="gourmet-custom-tabelog"
                      className="input"
                      value={cTabelogUrl}
                      onChange={(e) => setCTabelogUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn" onClick={() => setCustomModalOpen(false)}>
                    {t(lang, 'common.cancel')}
                  </button>
                  <button type="submit" id="gourmet-custom-save-btn" className="btn btn-primary">
                    {t(lang, 'common.save')}
                  </button>
                </div>
              </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
