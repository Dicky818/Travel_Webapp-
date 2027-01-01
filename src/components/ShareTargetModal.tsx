import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, Plus, Share2, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, TripDay } from '../types/travel';
import { t } from '../utils/i18n';
import type { ParsedShareTarget } from '../utils/shareTargetParser';

export interface ShareTargetModalProps {
  payload: ParsedShareTarget | null;
  lang: LangCode;
  days: TripDay[];
  defaultLat: number;
  defaultLng: number;
  onClose: () => void;
  onAddStop: (dayIndex: number, stopData: {
    name: string;
    category: string;
    time: string;
    stayMin: number;
    lat: number;
    lng: number;
    notes: string;
  }) => void;
  onAddWishlist: (item: { name: string; category: string; lat: number; lng: number; notes: string }) => void;
}

export default function ShareTargetModal({
  payload,
  lang,
  days,
  defaultLat,
  defaultLng,
  onClose,
  onAddStop,
  onAddWishlist,
}: ShareTargetModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const open = Boolean(payload);
  useDialogA11y(open, onClose, dialogRef);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('sight');
  const [targetMode, setTargetMode] = useState<'day' | 'wishlist'>('day');
  const [dayIndex, setDayIndex] = useState(0);
  const [time, setTime] = useState('12:00');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!payload) return;
    setName(payload.name);
    setCategory('sight');
    setTargetMode('day');
    setDayIndex(0);
    setTime('12:00');
    setLatStr(payload.lat !== null ? String(payload.lat) : String(defaultLat));
    setLngStr(payload.lng !== null ? String(payload.lng) : String(defaultLng));
    setNotes(payload.notes);
  }, [payload, defaultLat, defaultLng]);

  if (!payload) return null;

  const handleConfirm = (): void => {
    const cleanName = name.trim() || payload.name;
    const lat = Number.isFinite(Number(latStr)) ? Number(latStr) : defaultLat;
    const lng = Number.isFinite(Number(lngStr)) ? Number(lngStr) : defaultLng;
    if (targetMode === 'wishlist') {
      onAddWishlist({ name: cleanName, category, lat, lng, notes: notes.trim() });
    } else {
      onAddStop(dayIndex, {
        name: cleanName,
        category,
        time: time || '12:00',
        stayMin: 60,
        lat,
        lng,
        notes: notes.trim(),
      });
    }
    onClose();
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        id="share-target-modal"
        className="modal-card narrow"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-target-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Share2 size={16} style={{ color: 'var(--accent-text)' }} />
            <h3 id="share-target-title" style={{ margin: 0, fontSize: 15 }}>
              {t(lang, 'shareTarget.title')}
            </h3>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label={t(lang, 'common.close')}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              background: payload.lat !== null ? 'var(--live-green-bg)' : 'var(--warn-amber-bg)',
              border: `1px solid ${payload.lat !== null ? 'var(--live-green-border)' : 'var(--warn-amber-border)'}`,
              color: payload.lat !== null ? 'var(--live-green-text)' : 'var(--warn-amber-text)',
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <MapPin size={14} />
            <span>
              {payload.lat !== null
                ? t(lang, 'shareTarget.coordsDetected', { lat: payload.lat, lng: payload.lng ?? '' })
                : t(lang, 'shareTarget.coordsFallback')}
            </span>
          </div>

          <div className="form-row">
            <label className="label">{t(lang, 'itinerary.editor.name')}</label>
            <input
              type="text"
              className="input"
              data-autofocus="true"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid-2">
            <div className="form-row">
              <label className="label">{t(lang, 'shareTarget.destination')}</label>
              <select
                className="select"
                value={targetMode === 'wishlist' ? 'wishlist' : String(dayIndex)}
                onChange={(e) => {
                  if (e.target.value === 'wishlist') {
                    setTargetMode('wishlist');
                  } else {
                    setTargetMode('day');
                    setDayIndex(Number(e.target.value) || 0);
                  }
                }}
              >
                {days.map((d, idx) => (
                  <option key={d.id} value={idx}>
                    Day {idx + 1} · {d.title || d.name || ''}
                  </option>
                ))}
                <option value="wishlist">{t(lang, 'itinerary.wishlist')}</option>
              </select>
            </div>

            <div className="form-row">
              <label className="label">{t(lang, 'itinerary.editor.category')}</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="sight">{t(lang, 'itinerary.cat.sight')}</option>
                <option value="food">{t(lang, 'itinerary.cat.food')}</option>
                <option value="shopping">{t(lang, 'itinerary.cat.shopping')}</option>
                <option value="hotel">{t(lang, 'itinerary.cat.hotel')}</option>
                <option value="transit">{t(lang, 'itinerary.cat.transit')}</option>
                <option value="onsen">{t(lang, 'itinerary.cat.onsen')}</option>
              </select>
            </div>
          </div>

          <div className="grid-3">
            <div className="form-row">
              <label className="label">{t(lang, 'itinerary.editor.time')}</label>
              <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="label">Lat</label>
              <input type="text" className="input num" value={latStr} onChange={(e) => setLatStr(e.target.value)} />
            </div>
            <div className="form-row">
              <label className="label">Lng</label>
              <input type="text" className="input num" value={lngStr} onChange={(e) => setLngStr(e.target.value)} />
            </div>
          </div>

          <div className="form-row">
            <label className="label">{t(lang, 'itinerary.editor.notes')}</label>
            <textarea
              className="textarea"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {t(lang, 'common.cancel')}
          </button>
          <button type="button" id="share-target-confirm-btn" className="btn btn-sm btn-primary" onClick={handleConfirm}>
            <Plus size={13} />
            <span>{t(lang, 'shareTarget.addBtn')}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
