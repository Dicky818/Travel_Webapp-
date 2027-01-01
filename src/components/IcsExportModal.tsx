import { useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Download, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { t } from '../utils/i18n';

const TZ_MAP: Record<string, string> = {
  JP: 'Asia/Tokyo',
  KR: 'Asia/Seoul',
  HK: 'Asia/Hong_Kong',
  TW: 'Asia/Taipei',
  CN: 'Asia/Shanghai',
  SG: 'Asia/Singapore',
  TH: 'Asia/Bangkok',
  GB: 'Europe/London',
};

export interface IcsExportModalProps {
  lang: LangCode;
  isOpen: boolean;
  trip: Trip | null | undefined;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export default function IcsExportModal({
  lang,
  isOpen,
  trip,
  onClose,
  onNotify,
}: IcsExportModalProps) {
  const [includeStops, setIncludeStops] = useState(true);
  const [includeFlights, setIncludeFlights] = useState(true);
  const [includeHotels, setIncludeHotels] = useState(true);
  const [exporting, setExporting] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose, dialogRef);

  const counts = useMemo(() => {
    if (!trip) return { stops: 0, flights: 0, hotels: 0 };
    const stops = (trip.days || []).reduce((acc, d) => acc + (d.stops?.length || 0), 0);
    const flights = (trip.flights || []).reduce(
      (acc, fl) => acc + (fl.date ? 1 : 0) + (fl.returnDate ? 1 : 0),
      0,
    );
    const hotels = (trip.accommodations || []).filter((h) => h.checkIn).length;
    return { stops, flights, hotels };
  }, [trip]);
  const timezone = useMemo(
    () => TZ_MAP[String(trip?.country || 'JP').toUpperCase()] || 'Asia/Tokyo',
    [trip?.country],
  );

  const selectedCount =
    (includeStops ? counts.stops : 0) +
    (includeFlights ? counts.flights : 0) +
    (includeHotels ? counts.hotels : 0);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleExport = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (selectedCount === 0 || exporting) return;
    setExporting(true);
    try {
      const { downloadTripIcs } = await import('../utils/icsExporter');
      const res = downloadTripIcs(trip, { includeStops, includeFlights, includeHotels });
      onNotify?.(t(lang, 'icsExport.success', { n: res.eventCount }));
      onClose();
    } catch {
      onNotify?.(t(lang, 'icsExport.failed'));
    } finally {
      setExporting(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={16} />
            <span>{t(lang, 'icsExport.title')}</span>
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

        <form onSubmit={(e) => void handleExport(e)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {t(lang, 'icsExport.subtitle')}
            </p>

            <div className="panel-card" style={{ background: 'var(--bg-subtle)', padding: '8px 12px', fontSize: 12 }}>
              <span style={{ color: 'var(--text-muted)' }}>{t(lang, 'icsExport.timezoneLabel')}: </span>
              <strong className="num">{timezone}</strong>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={includeStops}
                  onChange={(e) => setIncludeStops(e.target.checked)}
                />
                <span>{t(lang, 'icsExport.includeStops')}</span>
              </span>
              <span className="tag tag-blue num">{counts.stops}</span>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={includeFlights}
                  onChange={(e) => setIncludeFlights(e.target.checked)}
                />
                <span>{t(lang, 'icsExport.includeFlights')}</span>
              </span>
              <span className="tag tag-green num">{counts.flights}</span>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={includeHotels}
                  onChange={(e) => setIncludeHotels(e.target.checked)}
                />
                <span>{t(lang, 'icsExport.includeHotels')}</span>
              </span>
              <span className="tag tag-purple num">{counts.hotels}</span>
            </label>

            <div style={{ fontSize: 12.5, color: selectedCount > 0 ? 'var(--text-primary)' : 'var(--danger-red)', marginTop: 2 }}>
              {selectedCount > 0
                ? t(lang, 'icsExport.selectedCount', { n: selectedCount })
                : t(lang, 'icsExport.emptySelection')}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t(lang, 'common.cancel')}
            </button>
            <button
              type="submit"
              id="ics-download-confirm-btn"
              className="btn btn-primary"
              disabled={selectedCount === 0 || exporting}
            >
              <Download size={14} />
              <span>{t(lang, 'icsExport.downloadBtn')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
