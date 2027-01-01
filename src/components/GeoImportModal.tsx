import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { CheckSquare, MapPin, Route, Square, Upload, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { ImportedTrack, LangCode, Stop, TripDay } from '../types/travel';
import type { ParsedGeoFileResult } from '../utils/geoImporter';
import { pickLocalized, t } from '../utils/i18n';

export interface GeoImportConfirmPayload {
  stops: Stop[];
  tracks: ImportedTrack[];
  targetDayIndex: number;
}

export interface GeoImportModalProps {
  lang: LangCode;
  isOpen: boolean;
  days: TripDay[];
  onClose: () => void;
  onConfirmImport: (payload: GeoImportConfirmPayload) => void;
}

export default function GeoImportModal({
  lang,
  isOpen,
  days,
  onClose,
  onConfirmImport,
}: GeoImportModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [parsed, setParsed] = useState<ParsedGeoFileResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeTracks, setIncludeTracks] = useState(true);
  const [targetDayIndex, setTargetDayIndex] = useState(-1); // -1 = wishlist

  useDialogA11y(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (!isOpen) {
      setErrorMsg('');
      setParsed(null);
      setSelectedIds([]);
      setIncludeTracks(true);
      setTargetDayIndex(-1);
    }
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleFileChange = async (file: File | null | undefined): Promise<void> => {
    if (!file) return;
    setErrorMsg('');
    setParsing(true);
    try {
      const { parseGeoFile } = await import('../utils/geoImporter');
      const result = await parseGeoFile(file);
      if (result.stops.length === 0 && result.tracks.length === 0) {
        setParsed(null);
        setSelectedIds([]);
        setErrorMsg(t(lang, 'geoImport.emptyFile'));
      } else {
        setParsed(result);
        setSelectedIds(result.stops.map((s) => s.id));
        setIncludeTracks(result.tracks.length > 0);
      }
    } catch (err: unknown) {
      setParsed(null);
      setSelectedIds([]);
      const message = err instanceof Error ? err.message : '';
      setErrorMsg(message || t(lang, 'geoImport.parseError'));
    } finally {
      setParsing(false);
    }
  };

  const toggleStopId = (id: string): void => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const totalTrackKm = parsed
    ? Number(parsed.tracks.reduce((acc, trk) => acc + (trk.distanceKm || 0), 0).toFixed(2))
    : 0;

  const selectedStops = parsed
    ? parsed.stops.filter((s) => selectedIds.includes(s.id))
    : [];
  const chosenTracks = parsed && includeTracks ? parsed.tracks : [];
  const canSubmit = selectedStops.length > 0 || chosenTracks.length > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (!canSubmit) return;
    onConfirmImport({
      stops: selectedStops,
      tracks: chosenTracks.map((trk): ImportedTrack => ({ ...trk })),
      targetDayIndex: Number(targetDayIndex),
    });
    onClose();
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Upload size={16} />
            <span>{t(lang, 'geoImport.title')}</span>
          </strong>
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
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {t(lang, 'geoImport.subtitle')}
            </p>

            <div
              className="panel-card"
              style={{
                background: 'var(--bg-subtle)',
                borderStyle: 'dashed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
              }}
            >
              <div style={{ minWidth: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {parsed ? (
                  <strong style={{ wordBreak: 'break-all' }}>{parsed.fileName}</strong>
                ) : (
                  <span>{t(lang, 'geoImport.fileHint')}</span>
                )}
              </div>
              <button
                type="button"
                id="geo-import-pick-btn"
                className="btn btn-sm btn-primary"
                onClick={() => fileRef.current?.click()}
                disabled={parsing}
              >
                <Upload size={13} />
                <span>{parsing ? t(lang, 'common.loading') : t(lang, 'geoImport.pickFile')}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".kml,.kmz,.gpx"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileChange(file);
                  e.target.value = '';
                }}
              />
            </div>

            {errorMsg && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 7,
                  background: 'var(--danger-red-bg)',
                  border: '1px solid var(--danger-red-border)',
                  color: 'var(--danger-red-text)',
                  fontSize: 12,
                }}
              >
                {errorMsg}
              </div>
            )}

            {parsed && (
              <>
                <div className="pill-row">
                  <span className="tag tag-blue num">
                    <MapPin size={11} /> {t(lang, 'geoImport.placesCount', { n: parsed.stops.length })}
                  </span>
                  <span className="tag tag-green num">
                    <Route size={11} /> {t(lang, 'geoImport.tracksCount', { n: parsed.tracks.length, km: totalTrackKm })}
                  </span>
                </div>

                {parsed.stops.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label className="form-label">{t(lang, 'geoImport.targetLabel')}</label>
                    <select
                      className="input"
                      value={targetDayIndex}
                      onChange={(e) => setTargetDayIndex(Number(e.target.value))}
                    >
                      <option value={-1}>{t(lang, 'itinerary.wishlist')}</option>
                      {(days || []).map((d, idx) => (
                        <option key={d.id} value={idx}>
                          Day {idx + 1}: {d.title || ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {parsed.tracks.length > 0 && (
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13.5,
                      padding: '8px 10px',
                      borderRadius: 7,
                      border: '1px solid var(--border-light)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={includeTracks}
                      onChange={(e) => setIncludeTracks(e.target.checked)}
                    />
                    <span>
                      {t(lang, 'geoImport.includeTracks', { n: parsed.tracks.length, km: totalTrackKm })}
                    </span>
                  </label>
                )}

                {parsed.stops.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="form-label" style={{ margin: 0 }}>
                        {t(lang, 'geoImport.previewLabel', { selected: selectedIds.length, total: parsed.stops.length })}
                      </span>
                      <div className="pill-row">
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() => setSelectedIds(parsed.stops.map((s) => s.id))}
                        >
                          <CheckSquare size={11} />
                          <span>{t(lang, 'geoImport.selectAll')}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() => setSelectedIds([])}
                        >
                          <Square size={11} />
                          <span>{t(lang, 'geoImport.clearAll')}</span>
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        maxHeight: 220,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        paddingRight: 2,
                      }}
                    >
                      {parsed.stops.map((st) => {
                        const checked = selectedIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 8,
                              padding: '6px 8px',
                              borderRadius: 6,
                              border: '1px solid var(--border-light)',
                              background: checked ? 'var(--bg-selected)' : 'var(--bg-surface)',
                              cursor: 'pointer',
                              fontSize: 12.5,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleStopId(st.id)}
                              style={{ marginTop: 2 }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                {pickLocalized(st.name, lang)}
                              </div>
                              <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {Number(st.lat ?? 0).toFixed(4)}, {Number(st.lng ?? 0).toFixed(4)}
                                {st.notes ? ` · ${st.notes.slice(0, 60)}` : ''}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t(lang, 'common.cancel')}
            </button>
            <button
              type="submit"
              id="geo-import-confirm-btn"
              className="btn btn-primary"
              disabled={!canSubmit || parsing}
            >
              <Upload size={14} />
              <span>{t(lang, 'geoImport.importBtn')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
