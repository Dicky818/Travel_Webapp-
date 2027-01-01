import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plane,
  ShieldCheck,
  Sun,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { FlightRecord, LangCode } from '../types/travel';
import { compressBoardingPassImage } from '../utils/boardingPassImage';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../utils/db';
import { t } from '../utils/i18n';

export interface BoardingPassModalProps {
  lang: LangCode;
  isOpen: boolean;
  flight: FlightRecord | null | undefined;
  tripId?: string;
  onClose: () => void;
  onUpdateFlight?: ((updatedFlight: FlightRecord) => void) | null;
  onNotify?: (message: string) => void;
}

export default function BoardingPassModal({
  lang,
  isOpen,
  flight,
  tripId = '',
  onClose,
  onUpdateFlight,
  onNotify,
}: BoardingPassModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useDialogA11y(Boolean(isOpen && flight), onClose, dialogRef);

  useEffect(() => {
    if (!isOpen || !flight?.boardingPassMediaId) {
      setImgSrc(null);
      return undefined;
    }
    let active = true;
    setLoading(true);
    getMediaBlob(flight.boardingPassMediaId)
      .then((rec) => {
        if (active) {
          setImgSrc(rec?.dataUrl || null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setImgSrc(null);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, flight?.boardingPassMediaId]);

  if (!isOpen || !flight || typeof document === 'undefined') return null;

  const handleUploadFile = async (file: File | null | undefined): Promise<void> => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await compressBoardingPassImage(file, 1400, 0.88);
      const nextMediaId = `bp_${flight.id}_${Date.now()}`;
      const ok = await saveMediaBlob({
        id: nextMediaId,
        tripId,
        kind: 'boarding_pass',
        dataUrl,
        mimeType: 'image/jpeg',
        name: file.name || `${flight.flightNo}_boarding_pass.jpg`,
      });
      if (ok) {
        if (flight.boardingPassMediaId && flight.boardingPassMediaId !== nextMediaId) {
          await deleteMediaBlob(flight.boardingPassMediaId);
        }
        setImgSrc(dataUrl);
        onUpdateFlight?.({ ...flight, boardingPassMediaId: nextMediaId });
        onNotify?.(t(lang, 'aviation.bpSavedToast'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePass = async (): Promise<void> => {
    if (!flight.boardingPassMediaId) return;
    await deleteMediaBlob(flight.boardingPassMediaId);
    setImgSrc(null);
    onUpdateFlight?.({ ...flight, boardingPassMediaId: '' });
    onNotify?.(t(lang, 'aviation.bpRemovedToast'));
  };

  const fromLabel = flight.from ? String(flight.from) : '---';
  const toLabel = flight.to ? String(flight.to) : '---';
  const terminalLabel = flight.terminal
    ? `T${String(flight.terminal).replace(/^T/i, '')}`
    : '—';
  const gateLabel = flight.gate ? String(flight.gate) : '—';

  return createPortal(
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(15, 23, 42, 0.82)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        id="boarding-pass-modal"
        className="modal-card"
        style={{
          maxWidth: 460,
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: '1.5px solid var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* High-contrast Airport Boarding Pass Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Ticket size={16} color="var(--warn-amber)" />
            <div>
              <div className="num" style={{ fontWeight: 800, fontSize: 14, letterSpacing: '0.04em' }}>
                {flight.flightNo} · {fromLabel} → {toLabel}
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {[flight.date, flight.depTime, flight.airline].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label={t(lang, 'common.close')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Quick scan metadata strip */}
          <div className="grid-4" style={{ gap: 6 }}>
            <div className="stat-box" style={{ padding: '6px 8px', background: 'var(--bg-subtle)' }}>
              <div className="stat-label">{t(lang, 'aviation.fieldTerminal')}</div>
              <div className="stat-val num" style={{ fontSize: 13 }}>
                {terminalLabel}
              </div>
            </div>
            <div className="stat-box" style={{ padding: '6px 8px', background: 'var(--bg-subtle)' }}>
              <div className="stat-label">{t(lang, 'aviation.fieldGate')}</div>
              <div className="stat-val num" style={{ fontSize: 13 }}>
                {gateLabel}
              </div>
            </div>
            <div className="stat-box" style={{ padding: '6px 8px', background: 'var(--bg-subtle)' }}>
              <div className="stat-label">{t(lang, 'aviation.fieldSeat')}</div>
              <div className="stat-val num" style={{ fontSize: 13, color: 'var(--accent-text)' }}>
                {flight.boardingPassNote || '—'}
              </div>
            </div>
            <div className="stat-box" style={{ padding: '6px 8px', background: 'var(--bg-subtle)' }}>
              <div className="stat-label">PNR</div>
              <div className="stat-val num" style={{ fontSize: 13 }}>
                {flight.bookingRef || '—'}
              </div>
            </div>
          </div>

          {/* Pure-white high-contrast QR / Boarding Pass Canvas when displaying barcode/QR */}
          <div
            style={{
              background: imgSrc ? '#ffffff' : 'var(--bg-subtle)',
              border: '2px dashed var(--border-med)',
              borderRadius: 12,
              padding: imgSrc ? 10 : '28px 16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 220,
              gap: 10,
            }}
          >
            {loading ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t(lang, 'common.loading')}</div>
            ) : imgSrc ? (
              <img
                id="boarding-pass-preview-img"
                src={imgSrc}
                alt={`${flight.flightNo} Boarding Pass`}
                style={{
                  width: '100%',
                  maxHeight: '52dvh',
                  objectFit: 'contain',
                  borderRadius: 6,
                  background: '#ffffff',
                }}
              />
            ) : (
              <>
                <Plane size={28} color="var(--text-muted)" />
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
                  {t(lang, 'aviation.bpEmptyTitle')}
                </div>
                <p className="panel-subtitle" style={{ margin: 0, textAlign: 'center', maxWidth: 320 }}>
                  {t(lang, 'aviation.bpEmptyHint')}
                </p>
                {onUpdateFlight && (
                  <button
                    type="button"
                    id="boarding-pass-modal-upload-btn"
                    className="btn btn-sm btn-primary"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={13} />
                    <span>{busy ? t(lang, 'common.loading') : t(lang, 'aviation.bpUploadBtn')}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Brightness & Offline-Local reminder */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '7px 10px',
              borderRadius: 8,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
              fontSize: 11,
              color: 'var(--text-secondary)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sun size={13} color="var(--warn-amber)" />
              {t(lang, 'aviation.bpBrightnessHint')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--live-green-text)', fontWeight: 700, flexShrink: 0 }}>
              <ShieldCheck size={12} /> Offline
            </span>
          </div>

          <input
            ref={fileRef}
            id="boarding-pass-modal-file-input"
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadFile(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', background: 'var(--bg-subtle)' }}>
          <div className="pill-row">
            {onUpdateFlight && imgSrc && (
              <>
                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={12} />
                  <span>{t(lang, 'aviation.bpReplaceBtn')}</span>
                </button>
                <button
                  type="button"
                  id="boarding-pass-delete-btn"
                  className="btn btn-xs btn-danger"
                  onClick={() => void handleDeletePass()}
                >
                  <Trash2 size={12} />
                  <span>{t(lang, 'common.delete')}</span>
                </button>
              </>
            )}
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={onClose}>
            {t(lang, 'common.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
