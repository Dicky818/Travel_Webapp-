import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  FolderPlus,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  Stamp,
  Upload,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { loadGlobalAirports } from '../services/airportService';
import { iso2ToFlag } from '../services/destinationGuideService';
import type { LangCode } from '../types/travel';
import { t } from '../utils/i18n';
import type {
  DiscoveredTrip,
  PhotoBatchProgress,
  PhotoClusterResult,
} from '../utils/photoFootprints';
import { StampGlyph } from './PassportStampSvg';

export interface PhotoTripDiscoveryModalProps {
  lang: LangCode;
  isOpen: boolean;
  activeTripId?: string;
  activeTripTitle?: string;
  onClose?: () => void;
  onMergeIntoActiveTrip?: (trips: DiscoveredTrip[]) => void;
  onCreateDiscoveredTrips?: (trips: DiscoveredTrip[]) => void;
  onNotify?: (message: string) => void;
}

export default function PhotoTripDiscoveryModal({
  lang,
  isOpen,
  activeTripId = '',
  activeTripTitle = '',
  onClose,
  onMergeIntoActiveTrip,
  onCreateDiscoveredTrips,
  onNotify,
}: PhotoTripDiscoveryModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<PhotoBatchProgress>({
    current: 0,
    total: 0,
    fileName: '',
  });
  const [result, setResult] = useState<PhotoClusterResult | null>(null);
  const [selectedTripIds, setSelectedTripIds] = useState<Record<string, boolean>>({});
  const [customTitles, setCustomTitles] = useState<Record<string, string>>({});
  const [enrichBusy, setEnrichBusy] = useState(false);

  useDialogA11y(isOpen, onClose, dialogRef);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleFilesSelected = async (fileList: FileList | File[] | null): Promise<void> => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setScanning(true);
    setProgress({ current: 0, total: files.length, fileName: '' });
    try {
      const [{ extractPhotoMetadataBatch }, airportStore] = await Promise.all([
        import('../utils/photoFootprints'),
        loadGlobalAirports().catch(() => null),
      ]);
      const clustered = await extractPhotoMetadataBatch(files, {
        tripId: activeTripId,
        lang,
        airportStore,
        onProgress: (p) => setProgress(p),
      });
      setResult(clustered);
      const initSel: Record<string, boolean> = {};
      const initTitles: Record<string, string> = {};
      (clustered.trips || []).forEach((tr) => {
        initSel[tr.id] = true;
        initTitles[tr.id] = tr.title;
      });
      setSelectedTripIds(initSel);
      setCustomTitles(initTitles);
    } finally {
      setScanning(false);
    }
  };

  const discoveredTrips = result?.trips || [];
  const selectedTrips = discoveredTrips
    .filter((tr) => selectedTripIds[tr.id])
    .map((tr) => ({
      ...tr,
      title: String(customTitles[tr.id] || tr.title).trim() || tr.title,
    }));

  const handleEnrichOnline = async (): Promise<void> => {
    if (!discoveredTrips.length || enrichBusy) return;
    setEnrichBusy(true);
    try {
      const { enrichDiscoveredTripsOnline } = await import('../utils/photoFootprints');
      const enriched = await enrichDiscoveredTripsOnline(discoveredTrips);
      setResult((prev) => (prev ? { ...prev, trips: enriched } : prev));
      onNotify?.(t(lang, 'photoDiscovery.enrichDoneToast'));
    } finally {
      setEnrichBusy(false);
    }
  };

  const handleMerge = (): void => {
    if (!selectedTrips.length) return;
    onMergeIntoActiveTrip?.(selectedTrips);
    onClose?.();
  };

  const handleCreateNew = (): void => {
    if (!selectedTrips.length) return;
    onCreateDiscoveredTrips?.(selectedTrips);
    onClose?.();
  };

  const resetScan = (): void => {
    setResult(null);
    setSelectedTripIds({});
    setCustomTitles({});
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        id="photo-discovery-modal"
        className="modal-card"
        style={{ maxWidth: 620 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Camera size={16} color="var(--accent-text)" />
            <strong>{t(lang, 'photoDiscovery.title')}</strong>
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
          {/* Privacy assurance banner */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 11px',
              borderRadius: 9,
              background: 'var(--live-green-bg)',
              border: '1px solid var(--live-green-border)',
              fontSize: 11.5,
              color: 'var(--live-green-text)',
            }}
          >
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>{t(lang, 'photoDiscovery.privacyBanner')}</span>
          </div>

          {/* File picker dropzone */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: result ? '12px 14px' : '22px 16px',
              borderRadius: 12,
              border: '2px dashed var(--info-border)',
              background: 'var(--bg-selected)',
              textAlign: 'center',
            }}
          >
            {scanning ? (
              <>
                <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--accent-text)' }}>
                  {t(lang, 'photoDiscovery.scanningProgress', {
                    cur: progress.current,
                    total: progress.total,
                  })}
                </div>
                <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {progress.fileName}
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {t(lang, 'photoDiscovery.dropHint')}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', maxWidth: 440 }}>
                  {t(lang, 'photoDiscovery.algorithmHint')}
                </div>
                <div className="pill-row">
                  <button
                    type="button"
                    id="photo-discovery-pick-btn"
                    className="btn btn-sm btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={13} />
                    <span>
                      {result ? t(lang, 'photoDiscovery.rescanBtn') : t(lang, 'photoDiscovery.pickPhotosBtn')}
                    </span>
                  </button>
                  {result && (
                    <button type="button" className="btn btn-sm" onClick={resetScan}>
                      {t(lang, 'common.clear')}
                    </button>
                  )}
                </div>
              </>
            )}
            <input
              ref={fileInputRef}
              id="photo-discovery-file-input"
              type="file"
              accept="image/jpeg,image/jpg,image/heic,image/heif,image/webp,image/png,image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files?.length) void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {/* Clustering Results */}
          {result && (
            <>
              {/* 4-stat scan summary */}
              <div className="grid-4" style={{ gap: 6 }}>
                <div className="stat-box" style={{ padding: '6px 8px' }}>
                  <div className="stat-label">{t(lang, 'photoDiscovery.statTotal')}</div>
                  <div className="stat-val num" style={{ fontSize: 14 }}>{result.stats.totalPhotos}</div>
                </div>
                <div className="stat-box" style={{ padding: '6px 8px' }}>
                  <div className="stat-label">{t(lang, 'photoDiscovery.statTrips')}</div>
                  <div className="stat-val num" style={{ fontSize: 14, color: 'var(--accent-text)' }}>
                    {result.stats.tripCount}
                  </div>
                </div>
                <div className="stat-box" style={{ padding: '6px 8px' }}>
                  <div className="stat-label">{t(lang, 'photoDiscovery.statStamps')}</div>
                  <div className="stat-val num" style={{ fontSize: 14, color: 'var(--live-green-text)' }}>
                    {result.stats.spotCount}
                  </div>
                </div>
                <div className="stat-box" style={{ padding: '6px 8px' }}>
                  <div className="stat-label">{t(lang, 'photoDiscovery.statInferred')}</div>
                  <div className="stat-val num" style={{ fontSize: 14, color: 'var(--warn-amber)' }}>
                    {result.stats.inferredCount}
                  </div>
                </div>
              </div>

              {discoveredTrips.length === 0 ? (
                <div className="passport-empty-box">
                  <Camera size={24} color="var(--text-muted)" />
                  <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {t(lang, 'photoDiscovery.noGpsFoundTitle')}
                  </div>
                  <p className="panel-subtitle" style={{ margin: 0, textAlign: 'center', maxWidth: 380 }}>
                    {t(lang, 'photoDiscovery.noGpsFoundHint')}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 12.5 }}>
                      {t(lang, 'photoDiscovery.candidatesTitle', { n: discoveredTrips.length })}
                    </strong>
                    <button
                      type="button"
                      id="photo-discovery-enrich-btn"
                      className="btn btn-xs"
                      disabled={enrichBusy}
                      onClick={() => void handleEnrichOnline()}
                    >
                      <Globe size={11} />
                      <span>
                        {enrichBusy ? t(lang, 'common.loading') : t(lang, 'photoDiscovery.enrichOnlineBtn')}
                      </span>
                    </button>
                  </div>

                  {discoveredTrips.map((tr) => {
                    const checked = Boolean(selectedTripIds[tr.id]);
                    return (
                      <div
                        key={tr.id}
                        className="photo-discovery-trip-card"
                        style={{
                          padding: '10px 11px',
                          borderRadius: 10,
                          border: checked ? '1.5px solid var(--accent-primary)' : '1px solid var(--border-light)',
                          background: checked ? 'var(--bg-selected)' : 'var(--bg-surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            aria-label={customTitles[tr.id] ?? tr.title}
                            aria-pressed={checked}
                            onClick={() =>
                              setSelectedTripIds((prev) => ({ ...prev, [tr.id]: !prev[tr.id] }))
                            }
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 6,
                              border: checked ? 'none' : '1.5px solid var(--border-med)',
                              background: checked ? 'var(--accent-primary)' : 'var(--bg-surface)',
                              color: '#ffffff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                          >
                            {checked && <Check size={13} />}
                          </button>
                          <span style={{ fontSize: 18, lineHeight: 1 }}>{iso2ToFlag(tr.country)}</span>
                          <input
                            type="text"
                            className="input"
                            style={{ padding: '4px 8px', fontWeight: 700, fontSize: 13 }}
                            value={customTitles[tr.id] ?? tr.title}
                            onChange={(e) =>
                              setCustomTitles((prev) => ({ ...prev, [tr.id]: e.target.value }))
                            }
                          />
                        </div>

                        <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                          <span className="tag num">
                            {tr.startDate} → {tr.endDate} ({tr.daysCount}D)
                          </span>
                          <span className="tag tag-blue num">
                            <Camera size={10} /> {tr.photoCount}
                          </span>
                          <span className="tag tag-green num">
                            <Stamp size={10} /> {tr.spots.length}
                          </span>
                          {tr.inferredCount > 0 && (
                            <span className="tag tag-amber num">
                              <Sparkles size={10} />{' '}
                              {t(lang, 'photoDiscovery.inferredBadge', { n: tr.inferredCount })}
                            </span>
                          )}
                        </div>

                        {/* Stamp draft preview strip */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {tr.spots.slice(0, 8).map((sp) => (
                            <span
                              key={sp.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '3px 7px',
                                borderRadius: 999,
                                background: 'var(--bg-surface)',
                                border: '1px solid var(--info-border)',
                                fontSize: 11,
                                color: 'var(--text-primary)',
                              }}
                            >
                              <StampGlyph
                                iconId={sp.stampDraft?.iconId}
                                size={12}
                                color={sp.stampDraft?.inkColor || 'var(--accent-text)'}
                              />
                              <span>{sp.title}</span>
                              <span className="num" style={{ color: 'var(--text-muted)', fontSize: 10 }}>
                                ({sp.photoCount})
                              </span>
                            </span>
                          ))}
                          {tr.spots.length > 8 && (
                            <span className="tag num">+{tr.spots.length - 8}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {result.stats.unlocatedCount > 0 && (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {t(lang, 'photoDiscovery.unlocatedNote', { n: result.stats.unlocatedCount })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {t(lang, 'common.close')}
          </button>
          <div className="pill-row" style={{ flexWrap: 'wrap' }}>
            {activeTripId && selectedTrips.length > 0 && (
              <button
                type="button"
                id="photo-discovery-merge-btn"
                className="btn btn-sm"
                style={{ borderColor: 'var(--live-green)', color: 'var(--live-green-text)', fontWeight: 700 }}
                onClick={handleMerge}
                title={activeTripTitle}
              >
                <Layers size={13} />
                <span>{t(lang, 'photoDiscovery.mergeActiveBtn')}</span>
              </button>
            )}
            {selectedTrips.length > 0 && (
              <button
                type="button"
                id="photo-discovery-create-btn"
                className="btn btn-sm btn-primary"
                onClick={handleCreateNew}
              >
                <FolderPlus size={13} />
                <span>
                  {t(lang, 'photoDiscovery.createTripsBtn', { n: selectedTrips.length })}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
