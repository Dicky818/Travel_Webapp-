import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { GLOBAL_CITIES, JAPAN_CITIES } from '../data/japanCities';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { pickLocalized, t } from '../utils/i18n';
import { COUNTRY_CURRENCY_MAP, getDefaultCurrencyForCountry } from '../utils/tripImporter';

export interface TripFormValues {
  title: string;
  country: string;
  defaultCurrency: string;
  region: string;
  startDate: string;
  daysCount: number;
  budgetHkd: number;
  members: string[];
}

export interface TripFormModalProps {
  lang: LangCode;
  isOpen: boolean;
  initialTrip?: Trip | null;
  onClose: () => void;
  onSave: (payload: TripFormValues) => void;
}

export default function TripFormModal({
  lang,
  isOpen,
  initialTrip,
  onClose,
  onSave,
}: TripFormModalProps) {
  const [title, setTitle] = useState('');
  const [country, setCountry] = useState('JP');
  const [region, setRegion] = useState('Tokyo');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [daysCount, setDaysCount] = useState<number | string>(5);
  const [budgetHkd, setBudgetHkd] = useState<number | string>(15000);
  const [membersText, setMembersText] = useState('Dicky, Ken');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTrip) {
      setTitle(initialTrip.title || '');
      setCountry(initialTrip.country || 'JP');
      setRegion(initialTrip.region || 'Tokyo');
      setStartDate(initialTrip.startDate || '2026-12-20');
      setDaysCount(initialTrip.days?.length || 5);
      setBudgetHkd(initialTrip.budgetHkd || 15000);
      setMembersText((initialTrip.members || ['Me']).join(', '));
    } else {
      setTitle('');
      setCountry('JP');
      setRegion('Tokyo');
      setStartDate(new Date().toISOString().slice(0, 10));
      setDaysCount(5);
      setBudgetHkd(15000);
      setMembersText('Dicky, Ken');
    }
  }, [isOpen, initialTrip]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const members = membersText
      .split(/[,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onSave({
      title: title.trim() || `${region} Trip`,
      country,
      defaultCurrency: getDefaultCurrencyForCountry(country),
      region: region.trim() || 'Tokyo',
      startDate,
      daysCount: Math.max(1, Math.min(30, Number(daysCount) || 5)),
      budgetHkd: Math.max(500, Number(budgetHkd) || 15000),
      members: members.length ? members : ['Me'],
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card narrow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <strong>{initialTrip ? t(lang, 'trip.editTrip') : t(lang, 'trip.newTrip')}</strong>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label={t(lang, 'common.close')}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div>
              <label className="form-label">{t(lang, 'trip.title')}</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="London & Paris 8D / 北海道冬季自駕 8日"
                required
              />
            </div>

            <div className="grid-2">
              <div>
                <label className="form-label">{t(lang, 'trip.country')}</label>
                <select className="select" value={country} onChange={(e) => setCountry(e.target.value)}>
                  {Object.entries(COUNTRY_CURRENCY_MAP).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">{t(lang, 'trip.region')}</label>
                <input
                  className="input"
                  list="trip-region-presets"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Tokyo / London / Seoul / Bangkok"
                />
                <datalist id="trip-region-presets">
                  {JAPAN_CITIES.map((c) => (
                    <option key={c.id} value={c.names.en}>
                      {pickLocalized(c.names, lang)}
                    </option>
                  ))}
                  {GLOBAL_CITIES.map((c) => (
                    <option key={c.id} value={c.names.en}>
                      {pickLocalized(c.names, lang)}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid-3">
              <div>
                <label className="form-label">{t(lang, 'trip.startDate')}</label>
                <input
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'trip.daysCount')}</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  className="input num"
                  value={daysCount}
                  onChange={(e) => setDaysCount(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'trip.budgetHkd')}</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  className="input num"
                  value={budgetHkd}
                  onChange={(e) => setBudgetHkd(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="form-label">{t(lang, 'trip.members')}</label>
              <input
                className="input"
                value={membersText}
                onChange={(e) => setMembersText(e.target.value)}
                placeholder="Dicky, Ken, Mina"
              />
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                {t(lang, 'trip.membersHint')}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t(lang, 'common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary">
              {t(lang, 'common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
