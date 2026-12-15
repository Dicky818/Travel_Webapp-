import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { JAPAN_CITIES } from '../data/japanCities';
import { pickLocalized, t } from '../utils/i18n';

export default function TripFormModal({ lang, isOpen, initialTrip, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [region, setRegion] = useState('Tokyo');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [daysCount, setDaysCount] = useState(5);
  const [budgetHkd, setBudgetHkd] = useState(15000);
  const [membersText, setMembersText] = useState('Dicky, Ken');

  useEffect(() => {
    if (!isOpen) return;
    if (initialTrip) {
      setTitle(initialTrip.title || '');
      setRegion(initialTrip.region || 'Tokyo');
      setStartDate(initialTrip.startDate || '2026-12-20');
      setDaysCount(initialTrip.days?.length || 5);
      setBudgetHkd(initialTrip.budgetHkd || 15000);
      setMembersText((initialTrip.members || ['Me']).join(', '));
    } else {
      setTitle('');
      setRegion('Tokyo');
      setStartDate(new Date().toISOString().slice(0, 10));
      setDaysCount(5);
      setBudgetHkd(15000);
      setMembersText('Dicky, Ken');
    }
  }, [isOpen, initialTrip]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const members = membersText
      .split(/[,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onSave({
      title: title.trim() || `${region} Japan Trip`,
      region,
      startDate,
      daysCount: Math.max(1, Math.min(21, Number(daysCount) || 5)),
      budgetHkd: Math.max(500, Number(budgetHkd) || 15000),
      members: members.length ? members : ['Me'],
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <strong>{initialTrip ? t(lang, 'trip.editTrip') : t(lang, 'trip.newTrip')}</strong>
          <button type="button" className="btn btn-icon" onClick={onClose}>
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
                placeholder="北海道冬季雪祭 6日之旅"
                required
              />
            </div>

            <div className="grid-2">
              <div>
                <label className="form-label">{t(lang, 'trip.region')}</label>
                <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
                  {JAPAN_CITIES.map((c) => (
                    <option key={c.id} value={c.names.en}>
                      {pickLocalized(c.names, lang)} ({c.names.en})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">{t(lang, 'trip.startDate')}</label>
                <input
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="form-label">{t(lang, 'trip.daysCount')}</label>
                <input
                  type="number"
                  min={1}
                  max={21}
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
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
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
