import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Link2, QrCode, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { t } from '../utils/i18n';

const MAX_QR_URL_LEN = 2800;

export interface ShareTripModalProps {
  lang: LangCode;
  isOpen: boolean;
  trip: Trip | null | undefined;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export default function ShareTripModal({
  lang,
  isOpen,
  trip,
  onClose,
  onNotify,
}: ShareTripModalProps) {
  const [shareUrl, setShareUrl] = useState('');
  const [qrSvg, setQrSvg] = useState('');
  const [loading, setLoading] = useState(false);
  const [tooLargeForQr, setTooLargeForQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(Boolean(isOpen && trip), onClose, dialogRef);

  useEffect(() => {
    if (!isOpen || !trip) return undefined;
    let cancelled = false;
    setLoading(true);
    setShareUrl('');
    setQrSvg('');
    setTooLargeForQr(false);
    setCopied(false);
    setErrorMsg('');

    (async () => {
      try {
        const { encodeTripToShareHash } = await import('../utils/shareLink');
        const hash = await encodeTripToShareHash(trip);
        const base = `${window.location.origin}${window.location.pathname}`;
        const url = `${base}${hash}`;
        if (cancelled) return;
        setShareUrl(url);

        if (url.length <= MAX_QR_URL_LEN) {
          const qrMod = (await import('qrcode')) as typeof import('qrcode') & {
            default?: typeof import('qrcode');
          };
          const toString = qrMod.toString || qrMod.default?.toString;
          if (typeof toString === 'function') {
            const svg = await toString(url, {
              type: 'svg',
              margin: 1,
              width: 210,
              color: { dark: '#0f172a', light: '#ffffff' },
            });
            if (!cancelled) setQrSvg(svg);
          }
        } else if (!cancelled) {
          setTooLargeForQr(true);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : '';
        if (!cancelled) setErrorMsg(message || 'Failed to generate share link');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, trip]);

  if (!isOpen || !trip) return null;

  const handleCopy = async (): Promise<void> => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify?.(t(lang, 'share.copied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.(t(lang, 'share.copyFailed'));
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
        id="share-trip-modal"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={16} color="var(--accent-text)" />
            <div>
              <strong style={{ fontSize: 14 }}>{t(lang, 'share.title')}</strong>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{trip.title}</div>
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

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {t(lang, 'share.privacyNote')}
          </p>

          {loading ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: 18 }}>
              {t(lang, 'common.loading')}
            </div>
          ) : errorMsg ? (
            <div
              style={{
                fontSize: 12,
                color: 'var(--danger-red-text)',
                padding: 10,
                background: 'var(--danger-red-bg)',
                border: '1px solid var(--danger-red-border)',
                borderRadius: 8,
              }}
            >
              {errorMsg}
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  padding: 14,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-light)',
                  borderRadius: 10,
                }}
              >
                {qrSvg ? (
                  <div
                    id="share-qr-svg"
                    style={{
                      background: '#ffffff',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border-med)',
                      lineHeight: 0,
                    }}
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : tooLargeForQr ? (
                  <div style={{ fontSize: 12, color: 'var(--warn-amber-text)', textAlign: 'center', lineHeight: 1.5 }}>
                    <QrCode size={18} style={{ display: 'block', margin: '0 auto 6px' }} />
                    {t(lang, 'share.tooLargeQr')}
                  </div>
                ) : null}
                <span className="tag num">
                  {t(lang, 'share.charCount', { n: shareUrl.length })}
                </span>
              </div>

              <div>
                <label className="form-label">{t(lang, 'share.linkLabel')}</label>
                <textarea
                  readOnly
                  rows={3}
                  className="input num"
                  style={{ fontSize: 12, resize: 'none', wordBreak: 'break-all' }}
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={onClose}>
                  {t(lang, 'common.cancel')}
                </button>
                <button
                  type="button"
                  id="copy-share-link-btn"
                  className="btn btn-sm btn-primary"
                  onClick={() => void handleCopy()}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? t(lang, 'share.copied') : t(lang, 'share.copyBtn')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
