import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { t } from '../utils/i18n';
import {
  inspectOfflineReadiness,
  preloadCompliantOfflinePack,
  type OfflineCheckItem,
  type OfflineReadinessReport,
} from '../utils/offlineReadiness';

export interface OfflineReadinessModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  activeTrip: Trip | null | undefined;
  weatherReady?: boolean;
  onAfterPreload?: () => void;
}

export default function OfflineReadinessModal({
  open,
  onClose,
  lang,
  activeTrip,
  weatherReady = false,
  onAfterPreload,
}: OfflineReadinessModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [report, setReport] = useState<OfflineReadinessReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [preloading, setPreloading] = useState(false);
  const [preloadStep, setPreloadStep] = useState('');
  const [preloadedFlags, setPreloadedFlags] = useState({
    preloadedGuides: false,
    preloadedTransport: false,
    weatherReady: false,
  });

  useDialogA11y(open, onClose, dialogRef);

  const runInspect = useCallback(
    async (overrides?: { preloadedGuides?: boolean; preloadedTransport?: boolean; weatherReady?: boolean }) => {
      setChecking(true);
      try {
        const res = await inspectOfflineReadiness(activeTrip, {
          weatherReady: overrides?.weatherReady ?? (weatherReady || preloadedFlags.weatherReady),
          preloadedGuides: overrides?.preloadedGuides ?? preloadedFlags.preloadedGuides,
          preloadedTransport: overrides?.preloadedTransport ?? preloadedFlags.preloadedTransport,
        });
        setReport(res);
      } finally {
        setChecking(false);
      }
    },
    [activeTrip, weatherReady, preloadedFlags],
  );

  useEffect(() => {
    if (!open) return;
    void runInspect();
  }, [open, runInspect]);

  const handlePreload = async (): Promise<void> => {
    setPreloading(true);
    setPreloadStep('guide');
    try {
      const res = await preloadCompliantOfflinePack(activeTrip, (step) => setPreloadStep(step));
      setPreloadedFlags({
        preloadedGuides: res.preloadedGuides,
        preloadedTransport: res.preloadedTransport,
        weatherReady: res.weatherReady,
      });
      await runInspect({
        preloadedGuides: res.preloadedGuides,
        preloadedTransport: res.preloadedTransport,
        weatherReady: res.weatherReady || weatherReady,
      });
      onAfterPreload?.();
    } finally {
      setPreloading(false);
      setPreloadStep('');
    }
  };

  if (!open) return null;

  const itemTitle = (id: OfflineCheckItem['id']): string => {
    switch (id) {
      case 'guide':
        return t(lang, 'offline.itemGuide');
      case 'transport':
        return t(lang, 'offline.itemTransport');
      case 'fxWeather':
        return t(lang, 'offline.itemFxWeather');
      case 'routes':
        return t(lang, 'offline.itemRoutes');
      case 'mediaTiles':
        return t(lang, 'offline.itemMediaTiles');
    }
  };

  const statusTag = (status: OfflineCheckItem['status']) => {
    if (status === 'ready') {
      return (
        <span className="tag tag-green">
          <CheckCircle2 size={11} />
          {t(lang, 'offline.statusReady')}
        </span>
      );
    }
    if (status === 'partial') {
      return (
        <span className="tag tag-amber">
          <AlertTriangle size={11} />
          {t(lang, 'offline.statusPartial')}
        </span>
      );
    }
    return <span className="tag tag-red">{t(lang, 'offline.statusMissing')}</span>;
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        id="offline-readiness-modal"
        className="modal-card narrow"
        role="dialog"
        aria-modal="true"
        aria-labelledby="offline-readiness-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={17} style={{ color: 'var(--live-green)' }} />
            <h3 id="offline-readiness-title" style={{ margin: 0, fontSize: 15 }}>
              {t(lang, 'offline.title')}
            </h3>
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

        <div className="modal-body">
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 11,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
                  {activeTrip?.title || 'Trip'} · {(activeTrip?.country || 'JP').toUpperCase()}
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }} className="num">
                  {report ? `${report.score}%` : '...'}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <span className={`tag ${report?.online ? 'tag-green' : 'tag-amber'}`}>
                  {report?.online ? <Wifi size={11} /> : <WifiOff size={11} />}
                  {report?.online ? t(lang, 'offline.online') : t(lang, 'offline.offline')}
                </span>
                {report?.storageUsageMb !== null && report?.storageUsageMb !== undefined && (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                    <HardDrive size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {report.storageUsageMb} MB
                    {report.storageQuotaMb ? ` / ${report.storageQuotaMb} MB` : ''}
                  </span>
                )}
              </div>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${report?.score || 0}%`,
                  background:
                    (report?.score || 0) >= 80
                      ? 'var(--live-green)'
                      : (report?.score || 0) >= 50
                        ? 'var(--warn-amber)'
                        : 'var(--accent-primary)',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(report?.items || []).map((item) => (
              <div key={item.id} className={`offline-check-item ${item.status}`}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {itemTitle(item.id)}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }} className="num">
                    {item.detail}
                  </div>
                </div>
                {statusTag(item.status)}
              </div>
            ))}
          </div>

          <div
            style={{
              padding: '9px 11px',
              borderRadius: 9,
              background: 'var(--info-bg)',
              border: '1px solid var(--info-border)',
              color: 'var(--info-text)',
              fontSize: 11.5,
              lineHeight: 1.5,
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
            }}
          >
            <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{t(lang, 'offline.osmPolicyNote')}</span>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-sm"
            disabled={checking || preloading}
            onClick={() => void runInspect()}
          >
            <RefreshCw size={13} />
            <span>{t(lang, 'offline.recheckBtn')}</span>
          </button>
          <button
            type="button"
            id="offline-preload-btn"
            className="btn btn-sm btn-primary"
            data-autofocus="true"
            disabled={preloading}
            onClick={() => void handlePreload()}
          >
            <CloudDownload size={13} />
            <span>
              {preloading
                ? `${t(lang, 'offline.preloading')} (${preloadStep || '...'})`
                : t(lang, 'offline.preloadBtn')}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
