import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, Search, X } from 'lucide-react';
import { POPULAR_JAPAN_PRESETS } from '../data/japanCities';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { searchJapanPlace, type PlaceSearchResult } from '../services/osmPoiApi';
import type { LangCode, Stop, TripDay } from '../types/travel';
import { pickLocalized, t } from '../utils/i18n';
import { QUICK_NOTE_EMOJIS, formatNoteToMultilineText } from '../utils/noteFormatter';

const STOP_CATEGORIES = ['sight', 'food', 'hotel', 'transit', 'shopping', 'onsen'] as const;

export interface PickedCoords {
  lat: number;
  lng: number;
}

export interface StopEditorModalProps {
  lang: LangCode;
  isOpen: boolean;
  days: TripDay[];
  tripCountry?: string;
  initialDayIndex?: number;
  initialStop?: Stop | null;
  pickedCoords?: PickedCoords | null;
  onRequestMapPick: () => void;
  onClose: () => void;
  onSave: (targetDayIndex: number, stop: Stop) => void;
}

export default function StopEditorModal({
  lang,
  isOpen,
  days,
  tripCountry = 'JP',
  initialDayIndex = 0,
  initialStop = null,
  pickedCoords,
  onRequestMapPick,
  onClose,
  onSave,
}: StopEditorModalProps) {
  const [targetDayIndex, setTargetDayIndex] = useState(0);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('sight');
  const [time, setTime] = useState('10:00');
  const [stayMin, setStayMin] = useState<number | string>(60);
  const [estJpy, setEstJpy] = useState<number | string>(0);
  const [bookingCode, setBookingCode] = useState('');
  const [openTime, setOpenTime] = useState('');
  const [closeTime, setCloseTime] = useState('');
  const [planBOpen, setPlanBOpen] = useState(false);
  const [planBName, setPlanBName] = useState('');
  const [planBCategory, setPlanBCategory] = useState('sight');
  const [planBLat, setPlanBLat] = useState('');
  const [planBLng, setPlanBLng] = useState('');
  const [planBNotes, setPlanBNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [highlights, setHighlights] = useState('');
  const [lat, setLat] = useState<number | string>(35.6812);
  const [lng, setLng] = useState<number | string>(139.7671);
  const activeFieldRef = useRef<'notes' | 'highlights'>('notes');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useDialogA11y(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    setTargetDayIndex(initialDayIndex >= 0 ? initialDayIndex : 0);
    if (initialStop) {
      setName(pickLocalized(initialStop.name, lang));
      setCategory(initialStop.category || 'sight');
      setTime(initialStop.time || '10:00');
      setStayMin(initialStop.stayMin ?? 60);
      setEstJpy(initialStop.estJpy ?? 0);
      setBookingCode(initialStop.bookingCode || '');
      setOpenTime(initialStop.openTime || '');
      setCloseTime(initialStop.closeTime || '');
      const pb = initialStop.planB || null;
      setPlanBOpen(Boolean(pb?.name));
      setPlanBName(pb?.name || '');
      setPlanBCategory(pb?.category || initialStop.category || 'sight');
      setPlanBLat(pb?.lat !== undefined ? String(pb.lat) : '');
      setPlanBLng(pb?.lng !== undefined ? String(pb.lng) : '');
      setPlanBNotes(pb?.notes || '');
      const rawNotes = initialStop.notes || '';
      setNotes(rawNotes ? formatNoteToMultilineText(rawNotes) : '');
      setHighlights(initialStop.highlights || '');
      setLat(initialStop.lat ?? 35.6812);
      setLng(initialStop.lng ?? 139.7671);
    } else {
      setName('');
      setCategory('sight');
      setTime('10:00');
      setStayMin(60);
      setEstJpy(0);
      setBookingCode('');
      setOpenTime('');
      setCloseTime('');
      setPlanBOpen(false);
      setPlanBName('');
      setPlanBCategory('sight');
      setPlanBLat('');
      setPlanBLng('');
      setPlanBNotes('');
      setNotes('');
      setHighlights('');
      setLat(35.6812);
      setLng(139.7671);
    }
    setSearchResults([]);
    setSearchQuery('');
    activeFieldRef.current = 'notes';
  }, [isOpen, initialDayIndex, initialStop]);

  useEffect(() => {
    if (pickedCoords && isOpen) {
      setLat(pickedCoords.lat);
      setLng(pickedCoords.lng);
    }
  }, [pickedCoords, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearching(false);
      return undefined;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const list = await searchJapanPlace(q, tripCountry || 'jp', {
          lat: Number(lat),
          lng: Number(lng),
          lang,
          signal: ctrl.signal,
        });
        if (!ctrl.signal.aborted) {
          setSearchResults(list);
        }
      } finally {
        if (!ctrl.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [isOpen, searchQuery, tripCountry, lang]);

  if (!isOpen) return null;

  const handleSearch = async (): Promise<void> => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const list = await searchJapanPlace(searchQuery, tripCountry || 'jp', {
        lat: Number(lat),
        lng: Number(lng),
        lang,
      });
      setSearchResults(list);
    } finally {
      setSearching(false);
    }
  };

  const handleInsertEmoji = (emoji: string): void => {
    if (activeFieldRef.current === 'highlights') {
      setHighlights((prev) =>
        prev ? `${prev}${prev.endsWith('\n') || prev.endsWith(' ') ? '' : ' '}${emoji} ` : `${emoji} `,
      );
    } else {
      setNotes((prev) =>
        prev ? `${prev}${prev.endsWith('\n') || prev.endsWith(' ') ? '' : ' '}${emoji} ` : `${emoji} `,
      );
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const cleanPlanBName = planBName.trim();
    const parsedPbLat = planBLat.trim() !== '' && Number.isFinite(Number(planBLat)) ? Number(planBLat) : undefined;
    const parsedPbLng = planBLng.trim() !== '' && Number.isFinite(Number(planBLng)) ? Number(planBLng) : undefined;
    onSave(targetDayIndex, {
      id: initialStop?.id || `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      category,
      time,
      stayMin: Math.max(5, Number(stayMin) || 60),
      estJpy: Math.max(0, Number(estJpy) || 0),
      bookingCode: bookingCode.trim(),
      openTime: openTime.trim() || undefined,
      closeTime: closeTime.trim() || undefined,
      planB: cleanPlanBName
        ? {
            name: cleanPlanBName,
            category: planBCategory,
            lat: parsedPbLat,
            lng: parsedPbLng,
            notes: planBNotes.trim() || undefined,
          }
        : null,
      notes: notes.trim(),
      highlights: highlights.trim(),
      lat: Number(lat),
      lng: Number(lng),
      modeFromPrev: initialStop?.modeFromPrev || 'rail',
    });
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card"
        id="stop-editor-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <strong>{initialStop ? t(lang, 'itinerary.editStop') : t(lang, 'itinerary.addStop')}</strong>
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
            {/* Search Japan Place */}
            <div className="panel-card" style={{ background: 'var(--bg-subtle)' }}>
              <label className="form-label">{t(lang, 'itinerary.editor.searchJapan')}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSearch();
                    }
                  }}
                  placeholder="Tokyo Tower / 清水寺 / 梅田"
                />
                <button type="button" className="btn" onClick={() => void handleSearch()} disabled={searching}>
                  <Search size={13} />
                  <span>{searching ? t(lang, 'common.loading') : t(lang, 'itinerary.editor.searchBtn')}</span>
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                {t(lang, 'itinerary.editor.autocompleteHint')}
              </div>
              {searchResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      className="dropdown-item"
                      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)' }}
                      onClick={() => {
                        if (!name.trim()) setName(res.name);
                        setLat(Number(res.lat.toFixed(6)));
                        setLng(Number(res.lng.toFixed(6)));
                        setSearchResults([]);
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{res.fullAddress}</span>
                      <span className="tag tag-blue num">
                        {res.lat.toFixed(3)}, {res.lng.toFixed(3)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <label className="form-label" style={{ marginTop: 8 }}>
                {t(lang, 'itinerary.editor.quickPresets')}
              </label>
              <div className="pill-scroll">
                {POPULAR_JAPAN_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="pill-btn"
                    onClick={() => {
                      setName(pickLocalized(p.name, lang));
                      setCategory(p.category);
                      setLat(p.lat);
                      setLng(p.lng);
                    }}
                  >
                    {pickLocalized(p.name, lang)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.name')}</label>
                <input
                  id="stop-name-input"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t(lang, 'itinerary.editor.namePlaceholder')}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.targetDay')}</label>
                <select
                  className="select"
                  value={targetDayIndex}
                  onChange={(e) => setTargetDayIndex(Number(e.target.value))}
                >
                  {(days || []).map((d, idx) => (
                    <option key={d.id} value={idx}>
                      Day {idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-4">
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.category')}</label>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {STOP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(lang, `itinerary.cat.${c}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.time')}</label>
                <input type="time" className="input num" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.stayMin')}</label>
                <input
                  type="number"
                  min={5}
                  step={5}
                  className="input num"
                  value={stayMin}
                  onChange={(e) => setStayMin(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.estJpy')}</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  className="input num"
                  value={estJpy}
                  onChange={(e) => setEstJpy(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-3" style={{ alignItems: 'end' }}>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.lat')}</label>
                <input
                  type="number"
                  step="0.000001"
                  className="input num"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.lng')}</label>
                <input
                  type="number"
                  step="0.000001"
                  className="input num"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                />
              </div>
              <button type="button" className="btn" onClick={onRequestMapPick}>
                <Crosshair size={13} />
                <span>{t(lang, 'itinerary.editor.pickOnMap')}</span>
              </button>
            </div>

            <div className="grid-2">
              <div>
                <label className="form-label">{t(lang, 'itinerary.editor.booking')}</label>
                <input
                  className="input"
                  value={bookingCode}
                  onChange={(e) => setBookingCode(e.target.value)}
                  placeholder="SKY-44820"
                />
              </div>
              <div className="grid-2">
                <div>
                  <label className="form-label">{t(lang, 'diag.openTimeLabel')}</label>
                  <input
                    id="stop-open-time-input"
                    type="time"
                    className="input num"
                    value={openTime}
                    onChange={(e) => setOpenTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label">{t(lang, 'diag.closeTimeLabel')}</label>
                  <input
                    id="stop-close-time-input"
                    type="time"
                    className="input num"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Optional Rainy-Day Plan B Backup Stop */}
            <div
              className="panel-card"
              style={{
                background: 'var(--purple-bg)',
                borderColor: 'var(--purple-border)',
                padding: '9px 11px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--purple-text)' }}>
                  ☔ {t(lang, 'planB.editorTitle')}
                </span>
                <button
                  type="button"
                  id="stop-planb-expand-btn"
                  className="btn btn-xs"
                  onClick={() => setPlanBOpen((v) => !v)}
                >
                  {planBOpen ? t(lang, 'planB.collapseBtn') : t(lang, 'planB.expandBtn')}
                </button>
              </div>
              {planBOpen && (
                <>
                  <div className="grid-2">
                    <div>
                      <label className="form-label">{t(lang, 'planB.nameLabel')}</label>
                      <input
                        id="stop-planb-name-input"
                        className="input"
                        value={planBName}
                        onChange={(e) => setPlanBName(e.target.value)}
                        placeholder={t(lang, 'planB.namePlaceholder')}
                      />
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'itinerary.editor.category')}</label>
                      <select
                        className="select"
                        value={planBCategory}
                        onChange={(e) => setPlanBCategory(e.target.value)}
                      >
                        {STOP_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {t(lang, `itinerary.cat.${cat}`)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="form-label">Plan B Lat ({t(lang, 'planB.optional')})</label>
                      <input
                        type="number"
                        step="0.000001"
                        className="input num"
                        value={planBLat}
                        onChange={(e) => setPlanBLat(e.target.value)}
                        placeholder={String(lat)}
                      />
                    </div>
                    <div>
                      <label className="form-label">Plan B Lng ({t(lang, 'planB.optional')})</label>
                      <input
                        type="number"
                        step="0.000001"
                        className="input num"
                        value={planBLng}
                        onChange={(e) => setPlanBLng(e.target.value)}
                        placeholder={String(lng)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'planB.notesLabel')}</label>
                    <input
                      className="input"
                      value={planBNotes}
                      onChange={(e) => setPlanBNotes(e.target.value)}
                      placeholder={t(lang, 'planB.notesPlaceholder')}
                    />
                  </div>
                </>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>
                  {t(lang, 'itinerary.editor.notesOnly')}
                </label>
                <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  {t(lang, 'itinerary.editor.quickEmoji')}
                </span>
              </div>
              <div className="emoji-bar">
                {QUICK_NOTE_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className="emoji-chip-btn"
                    onClick={() => handleInsertEmoji(em)}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <textarea
                id="stop-notes-textarea"
                className="input"
                rows={3}
                style={{ resize: 'vertical', lineHeight: 1.5 }}
                value={notes}
                onFocus={() => {
                  activeFieldRef.current = 'notes';
                }}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t(lang, 'itinerary.editor.notesPlaceholder')}
              />
            </div>

            <div>
              <label className="form-label">
                📸 {t(lang, 'itinerary.editor.highlights')}
              </label>
              <textarea
                id="stop-highlights-textarea"
                className="input"
                rows={2}
                style={{ resize: 'vertical', lineHeight: 1.5, background: 'var(--warn-amber-bg)', borderColor: 'var(--warn-amber-border)' }}
                value={highlights}
                onFocus={() => {
                  activeFieldRef.current = 'highlights';
                }}
                onChange={(e) => setHighlights(e.target.value)}
                placeholder={t(lang, 'itinerary.editor.highlightsPlaceholder')}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t(lang, 'common.cancel')}
            </button>
            <button type="submit" id="save-stop-submit-btn" className="btn btn-primary">
              {t(lang, 'common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
