import { useMemo, useState, type FormEvent } from 'react';
import { Bookmark, Briefcase, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { WeatherData } from '../services/weatherApi';
import type { LangCode, PackingItem, PackingTemplate, Trip } from '../types/travel';
import { pickLocalized, t } from '../utils/i18n';
import {
  PACKING_ACTIVITIES,
  PACKING_CATEGORIES,
  generateSmartPackingList,
  type PackingActivity,
  type PackingBagType,
  type PackingCategory,
  type PackingWeatherMode,
} from '../utils/packingEngine';

type WeatherModeChoice = 'auto' | 'cool' | 'hot' | 'cold';
type BagFilterOption = 'all' | PackingBagType;

export interface PackingPanelProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  weather?: WeatherData | null;
  packingTemplates?: PackingTemplate[];
  onUpdatePacking: (nextPacking: PackingItem[]) => void;
  onSaveTemplate: (items: PackingItem[]) => void;
  onNotify?: (message: string) => void;
}

const BAG_FILTER_OPTIONS: ReadonlyArray<{ id: BagFilterOption; key: string }> = [
  { id: 'all', key: 'packing.bagAll' },
  { id: 'carry_on', key: 'packing.bagCarry' },
  { id: 'checked', key: 'packing.bagChecked' },
];

export default function PackingPanel({
  lang,
  trip,
  weather,
  packingTemplates,
  onUpdatePacking,
  onSaveTemplate,
  onNotify,
}: PackingPanelProps) {
  const daysCount = trip?.days?.length || 5;
  const members = trip?.members || [];
  const items = trip?.packing || [];

  const [genDays, setGenDays] = useState<number>(daysCount);
  const [weatherMode, setWeatherMode] = useState<WeatherModeChoice>('auto');
  const [rainProb, setRainProb] = useState<number>(weather?.rainProb ?? 35);
  const [laundry, setLaundry] = useState<boolean>(false);
  const [activities, setActivities] = useState<PackingActivity[]>(['cityWalk', 'shopping']);
  const [bagFilter, setBagFilter] = useState<BagFilterOption>('all');

  const [newName, setNewName] = useState<string>('');
  const [newCat, setNewCat] = useState<PackingCategory>('gear');
  const [newBag, setNewBag] = useState<PackingBagType>('carry_on');
  const [newQty, setNewQty] = useState<number | string>(1);

  const toggleAct = (act: PackingActivity) => {
    setActivities((prev) =>
      prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act],
    );
  };

  const runGenerate = (replace: boolean) => {
    let minC = weather?.minTemp ?? 10;
    let maxC = weather?.maxTemp ?? 18;
    let mode: PackingWeatherMode = 'cool';
    if (weatherMode === 'hot') {
      minC = 24;
      maxC = 33;
      mode = 'hot';
    } else if (weatherMode === 'cold') {
      minC = -2;
      maxC = 8;
      mode = 'cold';
    } else if (weatherMode === 'cool') {
      minC = 12;
      maxC = 20;
      mode = 'cool';
    } else {
      mode = minC <= 8 ? 'cold' : maxC >= 25 ? 'hot' : 'cool';
    }

    const generated = generateSmartPackingList({
      days: genDays,
      country: trip?.country || 'JP',
      weatherMode: mode,
      minTempC: minC,
      maxTempC: maxC,
      rainProbPct: weatherMode === 'auto' ? weather?.rainProb ?? rainProb : rainProb,
      activities,
      laundry,
    });

    if (replace) {
      onUpdatePacking(generated);
    } else {
      const existingIds = new Set(items.map((it) => it.id));
      const merged = [...items, ...generated.filter((g) => !existingIds.has(g.id))];
      onUpdatePacking(merged);
    }
  };

  const handleAddItem = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onUpdatePacking([
      ...items,
      {
        id: `pk_custom_${Date.now()}`,
        name: newName.trim(),
        category: newCat,
        qty: Math.max(1, Number(newQty) || 1),
        bag: newBag,
        weightKg: 0.2,
        packed: false,
        assignee: '',
      },
    ]);
    setNewName('');
    setNewQty(1);
  };

  const doneCount = items.filter((it) => it.packed).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const totalWeight = useMemo(
    () =>
      items.reduce(
        (acc, it) => acc + (Number(it.weightKg) || 0.15) * (Number(it.qty) || 1),
        0,
      ),
    [items],
  );

  const visibleItems = items.filter((it) => bagFilter === 'all' || it.bag === bagFilter);
  const tripCountry = String(trip?.country || 'JP').toUpperCase();

  return (
    <div className="pane-scroll">
      {/* Smart PackPoint Generator Card */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <h2 className="panel-title">{t(lang, 'packing.title')}</h2>
              <span className={`tag ${tripCountry === 'JP' ? 'tag-blue' : 'tag-green'}`}>
                {tripCountry === 'JP' ? t(lang, 'packing.modeJapan') : `${t(lang, 'packing.modeGlobal')} · ${tripCountry}`}
              </span>
            </div>
            <p className="panel-subtitle">{t(lang, 'packing.generatorTitle')}</p>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => {
                onSaveTemplate(items);
                onNotify?.(t(lang, 'packing.templateSaved'));
              }}
            >
              <Bookmark size={11} />
              <span>{t(lang, 'packing.saveTemplate')}</span>
            </button>
            {packingTemplates && packingTemplates.length > 0 && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => onUpdatePacking(packingTemplates[0].items)}
              >
                {t(lang, 'packing.applyTemplate')}
              </button>
            )}
          </div>
        </div>

        <div className="grid-3">
          <div>
            <label className="form-label">{t(lang, 'packing.days')}</label>
            <input
              type="number"
              min={1}
              max={30}
              className="input num"
              value={genDays}
              onChange={(e) => setGenDays(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="form-label">{t(lang, 'packing.weatherMode')}</label>
            <select
              className="select"
              value={weatherMode}
              onChange={(e) => setWeatherMode(e.target.value as WeatherModeChoice)}
            >
              <option value="auto">
                {t(lang, 'packing.weatherAuto')} ({weather?.minTemp ?? 9}–{weather?.maxTemp ?? 17}°C)
              </option>
              <option value="cool">{t(lang, 'packing.weatherCool')}</option>
              <option value="hot">{t(lang, 'packing.weatherHot')}</option>
              <option value="cold">{t(lang, 'packing.weatherCold')}</option>
            </select>
          </div>
          <div>
            <label className="form-label">{t(lang, 'packing.rainProb')}</label>
            <input
              type="number"
              min={0}
              max={100}
              className="input num"
              value={rainProb}
              onChange={(e) => setRainProb(Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <label className="form-label">{t(lang, 'packing.activities')}</label>
          <div className="pill-row">
            {PACKING_ACTIVITIES.map((act) => (
              <button
                key={act}
                type="button"
                className={`pill-btn ${activities.includes(act) ? 'active' : ''}`}
                onClick={() => toggleAct(act)}
              >
                {t(lang, `packing.act.${act}`)}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={laundry}
              onChange={(e) => setLaundry(e.target.checked)}
            />
            <span>{t(lang, 'packing.laundry')}</span>
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-xs" onClick={() => runGenerate(true)}>
              {t(lang, 'packing.replaceAll')}
            </button>
            <button
              type="button"
              id="smart-generate-packing-btn"
              className="btn btn-xs btn-primary"
              onClick={() => runGenerate(false)}
            >
              <Sparkles size={12} />
              <span>{t(lang, 'packing.generateMerge')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Progress & Bag Filter Card */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
          <strong className="num">
            {t(lang, 'packing.progress', { done: doneCount, total: items.length, pct })}
          </strong>
          <span className="tag tag-blue num">
            {t(lang, 'packing.estWeight', { kg: totalWeight.toFixed(1) })}
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill good" style={{ width: `${pct}%` }} />
        </div>

        <div className="pill-row">
          {BAG_FILTER_OPTIONS.map((bf) => (
            <button
              key={bf.id}
              type="button"
              className={`pill-btn ${bagFilter === bf.id ? 'active' : ''}`}
              onClick={() => setBagFilter(bf.id)}
            >
              <Briefcase size={11} />
              <span>{t(lang, bf.key)}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleAddItem} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 180px' }}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t(lang, 'packing.itemNamePlaceholder')}
          />
          <select
            className="select select-compact"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value as PackingCategory)}
          >
            {PACKING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(lang, `packing.cat.${c}`)}
              </option>
            ))}
          </select>
          <select
            className="select select-compact"
            value={newBag}
            onChange={(e) => setNewBag(e.target.value as PackingBagType)}
          >
            <option value="carry_on">{t(lang, 'packing.bagCarry')}</option>
            <option value="checked">{t(lang, 'packing.bagChecked')}</option>
          </select>
          <input
            type="number"
            min={1}
            className="input num"
            style={{ width: 56 }}
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
          />
          <button type="submit" className="btn btn-sm btn-primary">
            <Plus size={13} />
            <span>{t(lang, 'packing.addItem')}</span>
          </button>
        </form>
      </div>

      {/* Categorized Checklists */}
      {PACKING_CATEGORIES.map((cat) => {
        const group = visibleItems.filter((it) => it.category === cat);
        if (group.length === 0) return null;
        return (
          <div key={cat} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, `packing.cat.${cat}`)}</strong>
              <span className="tag num">
                {group.filter((g) => g.packed).length}/{group.length}
              </span>
            </div>

            {group.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: item.packed ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                  border: '1px solid var(--border-light)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.packed)}
                    onChange={() =>
                      onUpdatePacking(
                        items.map((it) => (it.id === item.id ? { ...it, packed: !it.packed } : it)),
                      )
                    }
                  />
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      textDecoration: item.packed ? 'line-through' : 'none',
                      color: item.packed ? 'var(--text-muted)' : 'var(--text-primary)',
                    }}
                  >
                    {pickLocalized(item.name, lang)}
                  </span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <span className={`tag ${item.bag === 'carry_on' ? 'tag-blue' : ''}`}>
                    {item.bag === 'carry_on' ? t(lang, 'packing.bagCarry') : t(lang, 'packing.bagChecked')}
                  </span>

                  {members.length > 0 && (
                    <select
                      className="select select-compact"
                      value={item.assignee || ''}
                      onChange={(e) =>
                        onUpdatePacking(
                          items.map((it) =>
                            it.id === item.id ? { ...it, assignee: e.target.value } : it,
                          ),
                        )
                      }
                    >
                      <option value="">-</option>
                      {members.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  )}

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdatePacking(
                          items.map((it) =>
                            it.id === item.id ? { ...it, qty: Math.max(1, (it.qty || 1) - 1) } : it,
                          ),
                        )
                      }
                    >
                      -
                    </button>
                    <span className="num" style={{ fontSize: 11.5, minWidth: 16, textAlign: 'center' }}>
                      {item.qty || 1}
                    </span>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdatePacking(
                          items.map((it) =>
                            it.id === item.id ? { ...it, qty: (it.qty || 1) + 1 } : it,
                          ),
                        )
                      }
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-xs btn-danger"
                    onClick={() => onUpdatePacking(items.filter((it) => it.id !== item.id))}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
