import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share2, Sparkles, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode } from '../types/travel';
import { getMediaBlob } from '../utils/db';
import { t } from '../utils/i18n';
import { loadWorldCountriesGeoJson, type PassportStats } from '../utils/passportEngine';
import {
  buildShareCardModel,
  renderShareCardToCanvas,
  type ShareCardAspectKey,
  type ShareCardMode,
  type ShareCardThemeKey,
  type ShareCardTripInput,
} from '../utils/shareCardGenerator';

function loadImageElement(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export interface PassportShareModalProps {
  lang: LangCode;
  isOpen: boolean;
  stats?: Partial<PassportStats>;
  trip?: ShareCardTripInput | null;
  expenseHkd?: number;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export default function PassportShareModal({
  lang,
  isOpen,
  stats,
  trip,
  expenseHkd = 0,
  onClose,
  onNotify,
}: PassportShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<ShareCardMode>('passport'); // 'passport' | 'trip'
  const [aspect, setAspect] = useState<ShareCardAspectKey>('9:16'); // '9:16' | '1:1'
  const [theme, setTheme] = useState<ShareCardThemeKey>('navy'); // 'navy' | 'cream'
  const [showExpenses, setShowExpenses] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rendering, setRendering] = useState(false);

  useDialogA11y(isOpen, onClose, dialogRef);

  const model = useMemo(
    () =>
      buildShareCardModel({
        mode,
        aspect,
        theme,
        stats,
        trip,
        showExpenses,
        expenseHkd,
        lang,
      }),
    [mode, aspect, theme, stats, trip, showExpenses, expenseHkd, lang],
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setRendering(true);

    (async () => {
      try {
        const [worldFc, photoImgs] = await Promise.all([
          loadWorldCountriesGeoJson().catch(() => null),
          Promise.all(
            (model.photoMediaIds || []).map(async (mid) => {
              const rec = await getMediaBlob(mid).catch(() => null);
              if (!rec?.dataUrl) return null;
              return loadImageElement(rec.dataUrl);
            }),
          ),
        ]);
        if (!active) return;
        const canvas = canvasRef.current || document.createElement('canvas');
        renderShareCardToCanvas(canvas, model, {
          worldFc,
          photoImages: photoImgs.filter((img): img is HTMLImageElement => img !== null),
        });
        const url = canvas.toDataURL('image/png');
        if (active) {
          setPreviewUrl(url);
          setRendering(false);
        }
      } catch {
        if (active) setRendering(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isOpen, model]);

  if (!isOpen || typeof document === 'undefined') return null;

  const filename = `global-travel-pro-${mode}-${aspect.replace(':', 'x')}.png`;

  const handleDownloadPng = (): void => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = filename;
    a.click();
    onNotify?.(t(lang, 'shareCard.downloadedToast'));
  };

  const handleNativeShare = async (): Promise<void> => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) {
        handleDownloadPng();
        return;
      }
      const file = new File([blob], filename, { type: 'image/png' });
      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: model.title,
          text: model.subtitle,
        });
        return;
      }
      handleDownloadPng();
    } catch {
      // User cancelled native share sheet
    }
  };

  const supportsFileShare =
    typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        id="passport-share-modal"
        className="modal-card"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Sparkles size={16} color="var(--accent-text)" />
            <strong>{t(lang, 'shareCard.modalTitle')}</strong>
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

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {/* Controls Strip */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div className="pill-row">
                <button
                  type="button"
                  id="share-card-mode-passport"
                  className={`pill-btn ${mode === 'passport' ? 'active' : ''}`}
                  onClick={() => setMode('passport')}
                >
                  {t(lang, 'shareCard.modePassport')}
                </button>
                {trip && (
                  <button
                    type="button"
                    id="share-card-mode-trip"
                    className={`pill-btn ${mode === 'trip' ? 'active' : ''}`}
                    onClick={() => setMode('trip')}
                  >
                    {t(lang, 'shareCard.modeTrip')}
                  </button>
                )}
              </div>

              <div className="pill-row">
                <button
                  type="button"
                  id="share-card-aspect-916"
                  className={`pill-btn num ${aspect === '9:16' ? 'active' : ''}`}
                  onClick={() => setAspect('9:16')}
                >
                  9:16 Story
                </button>
                <button
                  type="button"
                  id="share-card-aspect-11"
                  className={`pill-btn num ${aspect === '1:1' ? 'active' : ''}`}
                  onClick={() => setAspect('1:1')}
                >
                  1:1 Post
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div className="pill-row">
                <button
                  type="button"
                  id="share-card-theme-navy"
                  className={`pill-btn ${theme === 'navy' ? 'active' : ''}`}
                  onClick={() => setTheme('navy')}
                >
                  {t(lang, 'shareCard.themeNavy')}
                </button>
                <button
                  type="button"
                  id="share-card-theme-cream"
                  className={`pill-btn ${theme === 'cream' ? 'active' : ''}`}
                  onClick={() => setTheme('cream')}
                >
                  {t(lang, 'shareCard.themeCream')}
                </button>
              </div>

              {mode === 'trip' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <input
                    id="share-card-show-expenses"
                    type="checkbox"
                    checked={showExpenses}
                    onChange={(e) => setShowExpenses(e.target.checked)}
                  />
                  <span>{t(lang, 'shareCard.showExpensesLabel')}</span>
                </label>
              )}
            </div>
          </div>

          {/* Hidden full-res 1080px Canvas + Crisp Live Preview */}
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 12,
              borderRadius: 12,
              background: 'var(--bg-muted)',
              minHeight: 260,
            }}
          >
            {rendering || !previewUrl ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{t(lang, 'common.loading')}</div>
            ) : (
              <img
                id="share-card-preview-img"
                src={previewUrl}
                alt={model.title}
                style={{
                  maxWidth: '100%',
                  maxHeight: '50dvh',
                  borderRadius: 12,
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.22)',
                }}
              />
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {t(lang, 'common.close')}
          </button>
          <div className="pill-row">
            {supportsFileShare && (
              <button
                type="button"
                id="share-card-native-btn"
                className="btn btn-sm"
                style={{ borderColor: 'var(--accent-text)', color: 'var(--accent-text)', fontWeight: 700 }}
                disabled={rendering || !previewUrl}
                onClick={() => void handleNativeShare()}
              >
                <Share2 size={13} />
                <span>{t(lang, 'shareCard.nativeShareBtn')}</span>
              </button>
            )}
            <button
              type="button"
              id="share-card-download-btn"
              className="btn btn-sm btn-primary"
              disabled={rendering || !previewUrl}
              onClick={handleDownloadPng}
            >
              <Download size={13} />
              <span>{t(lang, 'shareCard.downloadPngBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
