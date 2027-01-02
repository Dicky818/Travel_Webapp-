import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  Globe,
  HardDrive,
  ImagePlus,
  Layers,
  Lock,
  MapPin,
  Navigation,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { loadGlobalAirports, type AirportStore } from '../services/airportService';
import { iso2ToFlag, loadEmergencyDataset } from '../services/destinationGuideService';
import type { LangCode, Trip, UserProfile } from '../types/travel';
import {
  deleteMediaBlob,
  getMediaBlob,
  getMediaStorageStats,
  saveMediaBlob,
  type MediaStorageStats,
} from '../utils/db';
import { t } from '../utils/i18n';
import type { ImportMemoriesZipResult } from '../utils/memoriesArchive';
import {
  STAMP_ICON_IDS,
  STAMP_INK_PALETTE,
  STAMP_SHAPES,
  WORLD_COUNTRY_TOTAL,
  computePassportStats,
  createStampRecord,
  generateStampsFromTrip,
  verifyGpsProximity,
  type AggregatedStamp,
  type AnyStamp,
  type CreateStampInput,
  type PassportStamp,
} from '../utils/passportEngine';
import PassportShareModal from './PassportShareModal';
import PassportStampSvg, { StampGlyph } from './PassportStampSvg';
import TravelCalendarView from './TravelCalendarView';

const POPULAR_COUNTRY_CHIPS: readonly string[] = [
  'JP',
  'TW',
  'KR',
  'TH',
  'SG',
  'MY',
  'VN',
  'HK',
  'MO',
  'CN',
  'GB',
  'FR',
  'IT',
  'CH',
  'DE',
  'ES',
  'US',
  'CA',
  'AU',
  'NZ',
];

type PassportSubTab = 'book' | 'world' | 'calendar';
type PassportScope = 'active' | 'all';

interface CountryCatalogEntry {
  code: string;
  name: string;
  zh: string;
}

interface StampThumbImageProps {
  mediaId?: string;
  alt?: string;
}

interface StampEditorModalProps {
  lang: LangCode;
  isOpen: boolean;
  initialStamp: CreateStampInput | AnyStamp | null;
  tripId: string;
  countryList: CountryCatalogEntry[];
  onClose: () => void;
  onSave: (stamp: PassportStamp) => void;
  onDelete?: (stampId: string) => void;
  onNotify?: (message: string) => void;
}

interface StampEditorState {
  open: boolean;
  stamp: CreateStampInput | AnyStamp | null;
  targetTripId: string;
}

export interface PassportLocatePlaceTarget {
  lat: number;
  lng: number;
  zoom?: number;
}

export interface TravelPassportPanelProps {
  lang: LangCode;
  trips?: Trip[];
  activeTrip?: Trip | null;
  userProfile?: Partial<UserProfile> | null;
  expenseHkd?: number;
  globeMode?: boolean;
  showVisitedLayer?: boolean;
  onToggleGlobeMode?: (next: boolean) => void;
  onToggleVisitedLayer?: (next: boolean) => void;
  onOpenGlobeFootprint?: () => void;
  onOpenPhotoDiscovery?: () => void;
  onStartTripReplay?: () => void;
  onOpenVault?: () => void;
  onImportMemoriesArchive?: (targetTripId: string, merged: ImportMemoriesZipResult) => void;
  onSelectTrip?: (tripId: string) => void;
  onPruneOrphanMedia?: () => void | Promise<unknown>;
  onSaveStamp?: (targetTripId: string, stamp: PassportStamp) => void;
  onBatchAddStamps?: (targetTripId: string, stamps: PassportStamp[]) => void;
  onDeleteStamp?: (targetTripId: string, stampId: string) => void;
  onUpdateUserProfile?: (patch: Partial<UserProfile>) => void;
  onLocatePlace?: (target: PassportLocatePlaceTarget) => void;
  onNotify?: (message: string) => void;
}

function toStampInput(stamp: CreateStampInput | AnyStamp | null | undefined): CreateStampInput {
  if (!stamp) return {};
  return { ...stamp } as CreateStampInput;
}

async function compressStampImage(file: File, maxSize = 420, quality = 0.72): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = url;
    });
    const ratio = Math.min(1, maxSize / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxSize) * ratio));
    const h = Math.max(1, Math.round((img.naturalHeight || maxSize) * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function StampThumbImage({ mediaId, alt = '' }: StampThumbImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!mediaId) return undefined;
    let active = true;
    getMediaBlob(mediaId)
      .then((rec) => {
        if (active) setSrc(rec?.dataUrl || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mediaId]);

  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      style={{
        width: 48,
        height: 48,
        borderRadius: 6,
        objectFit: 'cover',
        border: '1px solid var(--border-med)',
        flexShrink: 0,
      }}
    />
  );
}

function StampEditorModal({
  lang,
  isOpen,
  initialStamp,
  tripId,
  countryList,
  onClose,
  onSave,
  onDelete,
  onNotify,
}: StampEditorModalProps) {
  const [draft, setDraft] = useState<PassportStamp>(() => createStampRecord(toStampInput(initialStamp)));
  const [gpsBusy, setGpsBusy] = useState<boolean>(false);
  const [photoBusy, setPhotoBusy] = useState<boolean>(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (isOpen) {
      setDraft(createStampRecord(toStampInput(initialStamp)));
    }
  }, [isOpen, initialStamp]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isEditing = Boolean(initialStamp?.id);

  const handleVerifyLiveGps = (): void => {
    if (!navigator.geolocation) {
      onNotify?.(t(lang, 'guide.gpsUnavailable'));
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const uLat = Number(pos.coords.latitude.toFixed(6));
        const uLng = Number(pos.coords.longitude.toFixed(6));
        setDraft((prev) => {
          if (
            prev.lat !== null &&
            prev.lng !== null &&
            Number.isFinite(Number(prev.lat)) &&
            Number.isFinite(Number(prev.lng))
          ) {
            const check = verifyGpsProximity(uLat, uLng, prev.lat, prev.lng, 500);
            if (check.verified) {
              onNotify?.(t(lang, 'passport.gpsVerifiedToast', { dist: check.distanceM }));
              return { ...prev, gpsVerified: true };
            }
            onNotify?.(t(lang, 'passport.gpsTooFarToast', { dist: check.distanceM }));
            return prev;
          }
          onNotify?.(t(lang, 'passport.gpsCapturedToast'));
          return { ...prev, lat: uLat, lng: uLng, gpsVerified: true };
        });
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
        onNotify?.(t(lang, 'guide.gpsDenied'));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleAddPhotos = async (fileList: FileList | null): Promise<void> => {
    const files = Array.from(fileList || []).slice(0, 4);
    if (!files.length) return;
    setPhotoBusy(true);
    try {
      const nextIds: string[] = [];
      for (const file of files) {
        const dataUrl = await compressStampImage(file);
        const mediaId = `stamp_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ok = await saveMediaBlob({
          id: mediaId,
          tripId: tripId || '',
          kind: 'passport_stamp',
          dataUrl,
          mimeType: 'image/jpeg',
          name: file.name || 'stamp.jpg',
        });
        if (ok) nextIds.push(mediaId);
      }
      if (nextIds.length > 0) {
        setDraft((prev) => ({
          ...prev,
          photoMediaIds: [...(prev.photoMediaIds || []), ...nextIds].slice(0, 6),
        }));
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async (mediaId: string): Promise<void> => {
    await deleteMediaBlob(mediaId);
    setDraft((prev) => ({
      ...prev,
      photoMediaIds: (prev.photoMediaIds || []).filter((id) => id !== mediaId),
    }));
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    onSave(createStampRecord(toStampInput(draft)));
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        id="stamp-editor-modal"
        className="modal-card"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        style={{ maxWidth: 540 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Stamp size={16} color="var(--accent-text)" />
            <strong>
              {isEditing ? t(lang, 'passport.editStampTitle') : t(lang, 'passport.newStampTitle')}
            </strong>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label={t(lang, 'common.close')}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Live Interactive SVG Stamp Preview */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                padding: '14px 12px',
                borderRadius: 12,
                background: 'linear-gradient(180deg, var(--bg-paper) 0%, var(--bg-paper-end) 100%)',
                border: '1px dashed var(--border-med)',
              }}
            >
              <PassportStampSvg stamp={draft} size={118} showTilt />
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                {iso2ToFlag(draft.country)} {draft.title || t(lang, 'passport.fieldPlacePlaceholder')}
              </div>
              {draft.gpsVerified && (
                <span className="tag tag-green" style={{ fontSize: 10.5 }}>
                  <CheckCircle2 size={11} /> {t(lang, 'passport.gpsVerifiedBadge')}
                </span>
              )}
            </div>

            {/* Place & Country & Date */}
            <div className="grid-2" style={{ gap: 8 }}>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldPlace')} *</label>
                <input
                  id="stamp-form-title"
                  type="text"
                  required
                  className="input"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t(lang, 'passport.fieldPlacePlaceholder')}
                />
              </div>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldCity')}</label>
                <input
                  id="stamp-form-city"
                  type="text"
                  className="input"
                  value={draft.city}
                  onChange={(e) => setDraft((p) => ({ ...p, city: e.target.value }))}
                  placeholder="Kyoto / Tokyo / London"
                />
              </div>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldCountry')}</label>
                <select
                  id="stamp-form-country"
                  className="select"
                  value={draft.country}
                  onChange={(e) => setDraft((p) => ({ ...p, country: e.target.value }))}
                >
                  {countryList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {iso2ToFlag(c.code)} {c.code} · {lang === 'zh-HK' || lang === 'zh-CN' ? c.zh || c.name : c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldDate')}</label>
                <input
                  id="stamp-form-date"
                  type="date"
                  className="input num"
                  value={draft.date}
                  onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                />
              </div>
            </div>

            {/* Customize Shape & Ink Color (Directly fixes Travori's #1 complaint!) */}
            <div className="grid-2" style={{ gap: 8 }}>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldShape')}</label>
                <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                  {STAMP_SHAPES.map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      id={`stamp-shape-${sh}`}
                      className={`pill-btn ${draft.shape === sh ? 'active' : ''}`}
                      onClick={() => setDraft((p) => ({ ...p, shape: sh }))}
                    >
                      {t(lang, `passport.shape.${sh}`)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="form-label">{t(lang, 'passport.fieldInkColor')}</label>
                <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap', paddingTop: 3 }}>
                  {STAMP_INK_PALETTE.map((ink) => (
                    <button
                      key={ink.id}
                      type="button"
                      id={`stamp-ink-${ink.id}`}
                      aria-label={ink.id}
                      onClick={() => setDraft((p) => ({ ...p, inkColor: ink.hex }))}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '999px',
                        background: ink.hex,
                        border: draft.inkColor === ink.hex ? '3px solid var(--text-primary)' : '2px solid var(--bg-surface)',
                        boxShadow: '0 1px 4px rgba(15,23,42,0.28)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Full 32-Icon Picker */}
            <div>
              <label className="form-label">{t(lang, 'passport.fieldIcon')}</label>
              <div className="passport-icon-picker">
                {STAMP_ICON_IDS.map((iconId) => (
                  <button
                    key={iconId}
                    type="button"
                    id={`stamp-icon-${iconId}`}
                    className={`passport-icon-btn ${draft.iconId === iconId ? 'active' : ''}`}
                    title={iconId}
                    onClick={() => setDraft((p) => ({ ...p, iconId }))}
                  >
                    <StampGlyph
                      iconId={iconId}
                      size={16}
                      color={draft.iconId === iconId ? '#ffffff' : draft.inkColor}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Vintage Tilt & GPS Check */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 180px' }}>
                <label className="form-label">
                  {t(lang, 'passport.fieldTilt')} ({draft.tiltDeg}°)
                </label>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  value={draft.tiltDeg}
                  onChange={(e) => setDraft((p) => ({ ...p, tiltDeg: Number(e.target.value) }))}
                  style={{ width: '100%' }}
                />
              </div>
              <button
                type="button"
                id="stamp-verify-gps-btn"
                className="btn btn-sm"
                disabled={gpsBusy}
                onClick={handleVerifyLiveGps}
              >
                <Navigation size={13} />
                <span>{gpsBusy ? t(lang, 'common.loading') : t(lang, 'passport.verifyGpsBtn')}</span>
              </button>
            </div>

            {/* Memory Note */}
            <div>
              <label className="form-label">{t(lang, 'passport.fieldNote')}</label>
              <textarea
                id="stamp-form-note"
                className="input"
                rows={3}
                value={draft.note}
                onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
                placeholder={t(lang, 'passport.fieldNotePlaceholder')}
              />
            </div>

            {/* Local-Only Stamp Photos */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <label className="form-label" style={{ margin: 0 }}>
                  {t(lang, 'passport.fieldPhotos')}
                </label>
                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={photoBusy}
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImagePlus size={12} />
                  <span>{photoBusy ? t(lang, 'common.loading') : t(lang, 'passport.addPhotoBtn')}</span>
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) void handleAddPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
              {(draft.photoMediaIds || []).length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {draft.photoMediaIds.map((mid) => (
                    <div key={mid} style={{ position: 'relative' }}>
                      <StampThumbImage mediaId={mid} alt={draft.title} />
                      <button
                        type="button"
                        onClick={() => void handleRemovePhoto(mid)}
                        style={{
                          position: 'absolute',
                          top: -5,
                          right: -5,
                          width: 18,
                          height: 18,
                          borderRadius: '999px',
                          border: 'none',
                          background: '#dc2626',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
            {isEditing && onDelete ? (
              <button
                type="button"
                id="stamp-delete-btn"
                className="btn btn-sm btn-danger"
                onClick={() => onDelete(draft.id)}
              >
                <Trash2 size={13} />
                <span>{t(lang, 'common.delete')}</span>
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-sm" onClick={onClose}>
                {t(lang, 'common.cancel')}
              </button>
              <button type="submit" id="stamp-form-save-btn" className="btn btn-sm btn-primary">
                {t(lang, 'common.save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

export default function TravelPassportPanel({
  lang,
  trips = [],
  activeTrip,
  userProfile = {},
  expenseHkd = 0,
  globeMode = false,
  showVisitedLayer = false,
  onToggleGlobeMode,
  onToggleVisitedLayer,
  onOpenGlobeFootprint,
  onOpenPhotoDiscovery,
  onStartTripReplay,
  onOpenVault,
  onImportMemoriesArchive,
  onSelectTrip,
  onPruneOrphanMedia,
  onSaveStamp,
  onBatchAddStamps,
  onDeleteStamp,
  onUpdateUserProfile,
  onLocatePlace,
  onNotify,
}: TravelPassportPanelProps) {
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<PassportSubTab>('book'); // 'book' | 'world' | 'calendar'
  const [scope, setScope] = useState<PassportScope>('active'); // 'active' | 'all'
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [countryCatalog, setCountryCatalog] = useState<CountryCatalogEntry[]>([]);
  const [airportStore, setAirportStore] = useState<AirportStore | null>(null);
  const [mediaStats, setMediaStats] = useState<MediaStorageStats | null>(null);
  const [editorState, setEditorState] = useState<StampEditorState>({
    open: false,
    stamp: null,
    targetTripId: '',
  });
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [photoBookBusy, setPhotoBookBusy] = useState<boolean>(false);
  const [zipBusy, setZipBusy] = useState<boolean>(false);
  const [gpsCheckinBusy, setGpsCheckinBusy] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    loadEmergencyDataset()
      .then((ds) => {
        if (!active || !ds?.countries) return;
        const list: CountryCatalogEntry[] = Object.entries(ds.countries)
          .map(([code, meta]) => ({
            code: code.toUpperCase(),
            name: meta?.name || code,
            zh: meta?.zh || meta?.name || code,
          }))
          .sort((a, b) => a.code.localeCompare(b.code));
        setCountryCatalog(list);
      })
      .catch(() => {});
    loadGlobalAirports()
      .then((store) => {
        if (active) setAirportStore(store);
      })
      .catch(() => {});
    getMediaStorageStats()
      .then((st) => {
        if (active) setMediaStats(st);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [trips]);

  const countryByCode = useMemo<Map<string, CountryCatalogEntry>>(() => {
    const map = new Map<string, CountryCatalogEntry>();
    countryCatalog.forEach((c) => map.set(c.code, c));
    return map;
  }, [countryCatalog]);

  const fallbackCountryList = useMemo<CountryCatalogEntry[]>(() => {
    if (countryCatalog.length > 0) return countryCatalog;
    return POPULAR_COUNTRY_CHIPS.map((code) => ({ code, name: code, zh: code }));
  }, [countryCatalog]);

  const stats = useMemo(
    () => computePassportStats(trips, userProfile, airportStore),
    [trips, userProfile, airportStore],
  );

  const visibleStamps = useMemo<AggregatedStamp[]>(() => {
    if (scope === 'all') return stats.allStamps;
    const trStamps = Array.isArray(activeTrip?.stamps) ? activeTrip.stamps : [];
    const fallbackCountry = String(activeTrip?.country || 'JP').trim().toUpperCase();
    return [...trStamps]
      .map((st): AggregatedStamp => ({
        ...st,
        country:
          typeof st.country === 'string' && st.country
            ? st.country
            : fallbackCountry,
        tripId: activeTrip?.id,
        tripTitle: activeTrip?.title,
      }))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [scope, stats.allStamps, activeTrip]);

  const manualVisitedSet = useMemo<Set<string>>(
    () => new Set((userProfile?.visitedCountriesManual || []).map((c) => String(c).toUpperCase())),
    [userProfile?.visitedCountriesManual],
  );

  const filteredCountries = useMemo<CountryCatalogEntry[]>(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return [];
    return fallbackCountryList
      .filter((c) => `${c.code} ${c.name} ${c.zh}`.toLowerCase().includes(q))
      .slice(0, 14);
  }, [countrySearch, fallbackCountryList]);

  const getCountryLabel = (code: string): string => {
    const rec = countryByCode.get(String(code || '').toUpperCase());
    if (!rec) return code;
    return lang === 'zh-HK' || lang === 'zh-CN' ? rec.zh || rec.name : rec.name;
  };

  const handleToggleManualCountry = (isoCode: string): void => {
    const code = String(isoCode || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return;
    const curr = new Set((userProfile?.visitedCountriesManual || []).map((c) => c.toUpperCase()));
    if (curr.has(code)) {
      curr.delete(code);
    } else {
      curr.add(code);
    }
    onUpdateUserProfile?.({ visitedCountriesManual: Array.from(curr).sort() });
  };

  const handleLiveGpsCheckin = (): void => {
    if (!navigator.geolocation) {
      onNotify?.(t(lang, 'guide.gpsUnavailable'));
      return;
    }
    setGpsCheckinBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCheckinBusy(false);
        const uLat = Number(pos.coords.latitude.toFixed(6));
        const uLng = Number(pos.coords.longitude.toFixed(6));
        setEditorState({
          open: true,
          targetTripId: activeTrip?.id || trips[0]?.id || '',
          stamp: {
            title: '',
            country: String(activeTrip?.country || userProfile?.homeCountry || 'JP').toUpperCase(),
            city: activeTrip?.region || '',
            date: new Date().toISOString().slice(0, 10),
            lat: uLat,
            lng: uLng,
            gpsVerified: true,
          },
        });
      },
      () => {
        setGpsCheckinBusy(false);
        onNotify?.(t(lang, 'guide.gpsDenied'));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleImportStopsAsStamps = (): void => {
    if (!activeTrip) return;
    const generated = generateStampsFromTrip(activeTrip, activeTrip.stamps || []);
    if (generated.length === 0) {
      onNotify?.(t(lang, 'passport.importNoneToast'));
      return;
    }
    onBatchAddStamps?.(activeTrip.id, generated);
    onNotify?.(t(lang, 'passport.importSuccessToast', { n: generated.length }));
  };

  const handleExportPhotoBook = async (): Promise<void> => {
    if (!activeTrip || photoBookBusy) return;
    setPhotoBookBusy(true);
    try {
      const { exportTripPhotoBookPdf } = await import('../utils/pdfExporter');
      await exportTripPhotoBookPdf({ trip: activeTrip, lang });
      onNotify?.(t(lang, 'photoBook.exportSuccess'));
    } catch (err: unknown) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const errMsg = err instanceof Error ? err.message : '';
      if (errCode === 'OFFLINE_FONT' || errMsg === 'OFFLINE_FONT') {
        onNotify?.(t(lang, 'summary.pdfOfflineFont'));
      } else {
        onNotify?.(t(lang, 'summary.pdfFailed'));
      }
    } finally {
      setPhotoBookBusy(false);
    }
  };

  const handleExportZip = async (): Promise<void> => {
    if (!activeTrip || zipBusy) return;
    setZipBusy(true);
    try {
      const { exportTripMemoriesZip } = await import('../utils/memoriesArchive');
      const res = await exportTripMemoriesZip(activeTrip);
      onNotify?.(
        t(lang, 'memoriesZip.exportSuccess', {
          stamps: res.stampCount,
          photos: res.mediaCount,
        }),
      );
    } catch {
      onNotify?.(t(lang, 'memoriesZip.errorToast'));
    } finally {
      setZipBusy(false);
    }
  };

  const handleImportZipFile = async (file: File): Promise<void> => {
    if (!file || !activeTrip || zipBusy) return;
    setZipBusy(true);
    try {
      const { importTripMemoriesZip } = await import('../utils/memoriesArchive');
      const merged = await importTripMemoriesZip(file, activeTrip);
      onImportMemoriesArchive?.(activeTrip.id, merged);
      onNotify?.(
        t(lang, 'memoriesZip.importSuccess', {
          stamps: merged.addedStampsCount,
          photos: merged.restoredMediaCount,
        }),
      );
    } catch {
      onNotify?.(t(lang, 'memoriesZip.invalidToast'));
    } finally {
      setZipBusy(false);
    }
  };

  return (
    <div className="pane-scroll">
      {/* Vintage Digital Passport Cover Header */}
      <div className="panel-card passport-cover-card">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div className="passport-cover-eyebrow">GLOBAL TRAVEL PRO · DIGITAL PASSPORT</div>
            <h2 className="passport-cover-title">{t(lang, 'passport.title')}</h2>
            <p className="passport-cover-sub">{t(lang, 'passport.subtitle')}</p>
          </div>
          <span className="passport-cover-badge" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
            {t(lang, 'passport.localPrivacyBadge')}
          </span>
        </div>

        {/* 4-column Lifetime Stats Strip */}
        <div className="grid-4" style={{ gap: 6, marginTop: 10 }}>
          <div className="passport-kpi-box">
            <div className="passport-kpi-label">{t(lang, 'passport.statCountries')}</div>
            <div className="passport-kpi-val num">
              {stats.visitedCount}/{WORLD_COUNTRY_TOTAL}
              <span style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.85, marginLeft: 4 }}>
                ({stats.worldCoveragePct}%)
              </span>
            </div>
          </div>
          <div className="passport-kpi-box">
            <div className="passport-kpi-label">{t(lang, 'passport.statStamps')}</div>
            <div className="passport-kpi-val num">{stats.totalStamps}</div>
          </div>
          <div className="passport-kpi-box">
            <div className="passport-kpi-label">{t(lang, 'passport.statTripsDays')}</div>
            <div className="passport-kpi-val num">
              {stats.totalTrips} · {stats.totalDays}D
            </div>
          </div>
          <div className="passport-kpi-box">
            <div className="passport-kpi-label">{t(lang, 'passport.statFlightKm')}</div>
            <div className="passport-kpi-val num">
              {stats.totalFlightKm > 0 ? `${stats.totalFlightKm.toLocaleString()} km` : `${stats.verifiedStamps} GPS`}
            </div>
          </div>
        </div>

        {/* Primary Action Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 6,
            marginTop: 10,
          }}
        >
          <div className="pill-row" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              id="passport-open-globe-btn"
              className="btn btn-xs"
              style={{
                background: globeMode ? '#fbbf24' : 'rgba(255,255,255,0.16)',
                color: globeMode ? '#0f172a' : '#ffffff',
                borderColor: globeMode ? '#fbbf24' : 'rgba(255,255,255,0.34)',
                fontWeight: 800,
              }}
              onClick={() => onOpenGlobeFootprint?.()}
            >
              <Globe size={13} />
              <span>{globeMode ? t(lang, 'passport.globeActiveBtn') : t(lang, 'passport.openGlobeBtn')}</span>
            </button>

            <button
              type="button"
              id="passport-gps-checkin-btn"
              className="btn btn-xs"
              disabled={gpsCheckinBusy}
              style={{
                background: 'rgba(16,185,129,0.22)',
                color: '#ecfdf5',
                borderColor: 'rgba(167,243,208,0.45)',
                fontWeight: 700,
              }}
              onClick={handleLiveGpsCheckin}
            >
              <Navigation size={12} />
              <span>{gpsCheckinBusy ? t(lang, 'common.loading') : t(lang, 'passport.gpsCheckinBtn')}</span>
            </button>

            {onOpenPhotoDiscovery && (
              <button
                type="button"
                id="passport-photo-discovery-btn"
                className="btn btn-xs"
                style={{
                  background: 'rgba(99,102,241,0.28)',
                  color: '#eef2ff',
                  borderColor: 'rgba(199,210,254,0.48)',
                  fontWeight: 700,
                }}
                onClick={() => onOpenPhotoDiscovery()}
              >
                <Camera size={12} />
                <span>{t(lang, 'photoDiscovery.shortBtn')}</span>
              </button>
            )}

            <button
              type="button"
              id="passport-share-card-btn"
              className="btn btn-xs"
              style={{
                background: 'rgba(251,191,36,0.22)',
                color: '#fef3c7',
                borderColor: 'rgba(252,211,77,0.52)',
                fontWeight: 700,
              }}
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={12} />
              <span>{t(lang, 'shareCard.openBtn')}</span>
            </button>

            {onOpenVault && (
              <button
                type="button"
                id="passport-open-vault-btn"
                className="btn btn-xs"
                style={{
                  background: 'rgba(16,185,129,0.22)',
                  color: '#ecfdf5',
                  borderColor: 'rgba(167,243,208,0.45)',
                  fontWeight: 700,
                }}
                onClick={() => onOpenVault()}
              >
                <Lock size={12} />
                <span>{t(lang, 'vault.openBtn')}</span>
              </button>
            )}

            {onStartTripReplay && (
              <button
                type="button"
                id="passport-replay-btn"
                className="btn btn-xs"
                style={{
                  background: 'rgba(14,165,233,0.24)',
                  color: '#e0f2fe',
                  borderColor: 'rgba(125,211,252,0.48)',
                  fontWeight: 700,
                }}
                onClick={() => onStartTripReplay()}
              >
                <Play size={12} />
                <span>{t(lang, 'replay.startBtn')}</span>
              </button>
            )}
          </div>

          <div className="pill-row">
            <button
              type="button"
              id="passport-subtab-book"
              className="btn btn-xs"
              style={{
                background: subTab === 'book' ? '#ffffff' : 'rgba(255,255,255,0.12)',
                color: subTab === 'book' ? '#0f172a' : '#e2e8f0',
                borderColor: 'rgba(255,255,255,0.28)',
                fontWeight: 700,
              }}
              onClick={() => setSubTab('book')}
            >
              <Stamp size={12} />
              <span>{t(lang, 'passport.tabBook')}</span>
            </button>
            <button
              type="button"
              id="passport-subtab-world"
              className="btn btn-xs"
              style={{
                background: subTab === 'world' ? '#ffffff' : 'rgba(255,255,255,0.12)',
                color: subTab === 'world' ? '#0f172a' : '#e2e8f0',
                borderColor: 'rgba(255,255,255,0.28)',
                fontWeight: 700,
              }}
              onClick={() => setSubTab('world')}
            >
              <Globe size={12} />
              <span>{t(lang, 'passport.tabWorld')}</span>
            </button>
            <button
              type="button"
              id="passport-subtab-calendar"
              className="btn btn-xs"
              style={{
                background: subTab === 'calendar' ? '#ffffff' : 'rgba(255,255,255,0.12)',
                color: subTab === 'calendar' ? '#0f172a' : '#e2e8f0',
                borderColor: 'rgba(255,255,255,0.28)',
                fontWeight: 700,
              }}
              onClick={() => setSubTab('calendar')}
            >
              <Calendar size={12} />
              <span>{t(lang, 'passport.tabCalendar')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== TAB 1: PASSPORT STAMP BOOK ==================== */}
      {subTab === 'book' && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div className="pill-row">
              <button
                type="button"
                id="passport-scope-active"
                className={`pill-btn ${scope === 'active' ? 'active' : ''}`}
                onClick={() => setScope('active')}
              >
                {t(lang, 'passport.scopeActiveTrip')} ({(activeTrip?.stamps || []).length})
              </button>
              <button
                type="button"
                id="passport-scope-all"
                className={`pill-btn ${scope === 'all' ? 'active' : ''}`}
                onClick={() => setScope('all')}
              >
                {t(lang, 'passport.scopeAllTrips')} ({stats.totalStamps})
              </button>
            </div>

            <div className="pill-row">
              <button
                type="button"
                id="passport-import-stops-btn"
                className="btn btn-xs"
                onClick={handleImportStopsAsStamps}
              >
                <Sparkles size={12} />
                <span>{t(lang, 'passport.importStopsBtn')}</span>
              </button>
              <button
                type="button"
                id="passport-add-stamp-btn"
                className="btn btn-xs btn-primary"
                onClick={() =>
                  setEditorState({
                    open: true,
                    targetTripId: activeTrip?.id || trips[0]?.id || '',
                    stamp: {
                      country: String(activeTrip?.country || 'JP').toUpperCase(),
                      city: activeTrip?.region || '',
                      date: activeTrip?.startDate || new Date().toISOString().slice(0, 10),
                    },
                  })
                }
              >
                <Plus size={12} />
                <span>{t(lang, 'passport.addStampBtn')}</span>
              </button>
            </div>
          </div>

          {visibleStamps.length === 0 ? (
            <div className="passport-empty-box">
              <Stamp size={28} color="var(--text-muted)" />
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-secondary)' }}>
                {t(lang, 'passport.emptyBookTitle')}
              </div>
              <p className="panel-subtitle" style={{ margin: 0, textAlign: 'center', maxWidth: 360 }}>
                {t(lang, 'passport.emptyBookHint')}
              </p>
            </div>
          ) : (
            <div id="passport-stamps-grid" className="passport-stamps-grid">
              {visibleStamps.map((st) => {
                const photoIds: string[] = Array.isArray(st.photoMediaIds)
                  ? st.photoMediaIds.filter((id): id is string => typeof id === 'string' && Boolean(id))
                  : [];
                const gpsVerified = Boolean(st.gpsVerified);
                const hasValidCoords =
                  st.lat != null &&
                  st.lng != null &&
                  Number.isFinite(Number(st.lat)) &&
                  Number.isFinite(Number(st.lng));

                return (
                  <div key={st.id} className="passport-stamp-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        minHeight: 112,
                        cursor: 'pointer',
                      }}
                      onClick={() =>
                        setEditorState({
                          open: true,
                          targetTripId: st.tripId || activeTrip?.id || '',
                          stamp: st,
                        })
                      }
                    >
                      <PassportStampSvg stamp={st} size={102} showTilt />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ fontWeight: 800, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                        {iso2ToFlag(st.country)} {st.title}
                      </div>
                      <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {[st.city, st.date].filter(Boolean).join(' · ')}
                      </div>
                      {scope === 'all' && st.tripTitle && (
                        <div style={{ fontSize: 10.5, color: 'var(--accent-text)', fontWeight: 600 }}>
                          {st.tripTitle}
                        </div>
                      )}
                      {st.note && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                            lineHeight: 1.4,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {st.note}
                        </div>
                      )}
                      {photoIds.length > 0 && (
                        <div style={{ display: 'flex', gap: 5, marginTop: 4, overflowX: 'auto' }}>
                          {photoIds.slice(0, 3).map((mid) => (
                            <StampThumbImage key={mid} mediaId={mid} alt={st.title} />
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 'auto', paddingTop: 6, borderTop: '1px dashed var(--border-light)' }}>
                      {gpsVerified ? (
                        <span className="tag tag-green" style={{ fontSize: 10 }}>
                          <CheckCircle2 size={10} /> GPS
                        </span>
                      ) : (
                        <span className="tag num" style={{ fontSize: 10 }}>
                          {st.country}
                        </span>
                      )}
                      <div className="pill-row">
                        {hasValidCoords && onLocatePlace && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => onLocatePlace({ lat: Number(st.lat), lng: Number(st.lng), zoom: 14 })}
                          >
                            <MapPin size={11} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() =>
                            setEditorState({
                              open: true,
                              targetTripId: st.tripId || activeTrip?.id || '',
                              stamp: st,
                            })
                          }
                        >
                          <Pencil size={11} />
                          <span>{t(lang, 'common.edit')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {/* Memories Export & Buddy Exchange Bar (Photo Book PDF + .gtp-memories.zip) */}
          <div
            id="passport-memories-tools-bar"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              flexWrap: 'wrap',
              paddingTop: 8,
              borderTop: '1px dashed var(--border-light)',
            }}
          >
            <div className="pill-row" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                id="passport-photobook-btn"
                className="btn btn-xs"
                disabled={photoBookBusy}
                style={{
                  borderColor: 'var(--warn-amber-border)',
                  color: 'var(--warn-amber-text)',
                  background: 'var(--warn-amber-bg)',
                  fontWeight: 700,
                }}
                onClick={() => void handleExportPhotoBook()}
              >
                <BookOpen size={12} />
                <span>{photoBookBusy ? t(lang, 'summary.pdfGenerating') : t(lang, 'photoBook.btnLabel')}</span>
              </button>
              <button
                type="button"
                id="passport-export-zip-btn"
                className="btn btn-xs"
                disabled={zipBusy}
                onClick={() => void handleExportZip()}
              >
                <Download size={12} />
                <span>{t(lang, 'memoriesZip.exportBtn')}</span>
              </button>
              <button
                type="button"
                id="passport-import-zip-btn"
                className="btn btn-xs"
                disabled={zipBusy}
                onClick={() => zipInputRef.current?.click()}
              >
                <Upload size={12} />
                <span>{t(lang, 'memoriesZip.importBtn')}</span>
              </button>
              <input
                ref={zipInputRef}
                id="passport-import-zip-input"
                type="file"
                accept=".zip,application/zip"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportZipFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: WORLD FOOTPRINT & VISITED COUNTRIES ==================== */}
      {subTab === 'world' && (
        <>
          {/* Home Country & Map Layer Controls */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'passport.worldSettingsTitle')}</strong>
              <div className="pill-row">
                {onToggleVisitedLayer && (
                  <button
                    type="button"
                    id="passport-visited-layer-btn"
                    className={`pill-btn ${showVisitedLayer ? 'active' : ''}`}
                    onClick={() => onToggleVisitedLayer(!showVisitedLayer)}
                  >
                    <Layers size={12} />
                    <span>{t(lang, 'passport.visitedLayerBtn')}</span>
                  </button>
                )}
                {onToggleGlobeMode && (
                  <button
                    type="button"
                    id="passport-globe-toggle-btn"
                    className={`pill-btn ${globeMode ? 'active' : ''}`}
                    onClick={() => onToggleGlobeMode(!globeMode)}
                  >
                    <Globe size={12} />
                    <span>{t(lang, 'map.globeToggle')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid-2" style={{ gap: 8, alignItems: 'end' }}>
              <div>
                <label className="form-label">{t(lang, 'passport.homeCountryLabel')}</label>
                <select
                  id="passport-home-country-select"
                  className="select"
                  value={userProfile?.homeCountry || ''}
                  onChange={(e) => onUpdateUserProfile?.({ homeCountry: e.target.value })}
                >
                  <option value="">{t(lang, 'passport.homeCountryNone')}</option>
                  {fallbackCountryList.map((c) => (
                    <option key={c.code} value={c.code}>
                      {iso2ToFlag(c.code)} {c.code} · {lang === 'zh-HK' || lang === 'zh-CN' ? c.zh || c.name : c.name}
                    </option>
                  ))}
                </select>
              </div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 12,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-light)',
                  cursor: 'pointer',
                }}
              >
                <input
                  id="passport-include-home-checkbox"
                  type="checkbox"
                  checked={Boolean(userProfile?.includeHomeInStats)}
                  onChange={(e) => onUpdateUserProfile?.({ includeHomeInStats: e.target.checked })}
                />
                <span>{t(lang, 'passport.includeHomeLabel')}</span>
              </label>
            </div>
          </div>

          {/* Visited & Planned Countries Wall */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'passport.visitedWallTitle')}</strong>
              <span className="tag tag-green num">
                {stats.visitedCount} / {WORLD_COUNTRY_TOTAL} ({stats.worldCoveragePct}%)
              </span>
            </div>

            {stats.visitedCountries.length === 0 && stats.plannedCountries.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'passport.noVisitedCountries')}</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {stats.visitedCountries.map((iso) => {
                  const stampCnt = stats.countryStampCounts[iso] || 0;
                  const isManual = manualVisitedSet.has(iso);
                  return (
                    <span
                      key={iso}
                      className="passport-country-pill visited"
                    >
                      <span>{iso2ToFlag(iso)}</span>
                      <strong>{getCountryLabel(iso)}</strong>
                      <span className="num" style={{ opacity: 0.75, fontSize: 10.5 }}>
                        {stampCnt > 0 ? `${stampCnt}` : iso}
                      </span>
                      {isManual && (
                        <button
                          type="button"
                          onClick={() => handleToggleManualCountry(iso)}
                          title={t(lang, 'common.delete')}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--live-green-text)',
                            cursor: 'pointer',
                            padding: 0,
                            display: 'inline-flex',
                          }}
                        >
                          <X size={11} />
                        </button>
                      )}
                    </span>
                  );
                })}
                {stats.plannedCountries.map((iso) => (
                  <span key={`plan_${iso}`} className="passport-country-pill planned">
                    <span>{iso2ToFlag(iso)}</span>
                    <strong>{getCountryLabel(iso)}</strong>
                    <span style={{ fontSize: 10 }}>{t(lang, 'passport.plannedBadge')}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Manual Past Visited Countries Picker (203 Countries) */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div>
              <strong style={{ fontSize: 13 }}>{t(lang, 'passport.manualCountriesTitle')}</strong>
              <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
                {t(lang, 'passport.manualCountriesHint')}
              </p>
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                id="passport-country-search"
                type="text"
                className="input"
                style={{ paddingLeft: 30 }}
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={t(lang, 'passport.countrySearchPlaceholder')}
              />
            </div>

            {countrySearch.trim().length > 0 && (
              <div className="aviation-search-list">
                {filteredCountries.map((c) => {
                  const active = manualVisitedSet.has(c.code) || stats.allVisitedCountries.includes(c.code);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      className={`aviation-search-item ${active ? 'active' : ''}`}
                      onClick={() => handleToggleManualCountry(c.code)}
                    >
                      <span>
                        {iso2ToFlag(c.code)} <strong>{c.code}</strong> ·{' '}
                        {lang === 'zh-HK' || lang === 'zh-CN' ? c.zh || c.name : c.name}
                      </span>
                      <span className={`tag ${active ? 'tag-green' : ''}`}>
                        {active ? '✓' : '+'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pill-row" style={{ flexWrap: 'wrap' }}>
              {POPULAR_COUNTRY_CHIPS.map((iso) => {
                const isAdded = manualVisitedSet.has(iso) || stats.allVisitedCountries.includes(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    id={`passport-country-chip-${iso}`}
                    className={`pill-btn ${isAdded ? 'active' : ''}`}
                    onClick={() => handleToggleManualCountry(iso)}
                  >
                    <span>{iso2ToFlag(iso)}</span>
                    <span>{getCountryLabel(iso)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {mediaStats && (
            <div
              className="panel-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
                padding: '9px 12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                <HardDrive size={14} color="var(--accent-text)" />
                <span className="num">
                  {t(lang, 'passport.mediaStorageStatus', {
                    count: mediaStats.count,
                    max: mediaStats.maxCount,
                    mb: (mediaStats.approxKb / 1024).toFixed(1),
                  })}
                </span>
              </div>
              {onPruneOrphanMedia && mediaStats.count > 0 && (
                <button
                  type="button"
                  id="passport-prune-media-btn"
                  className="btn btn-xs"
                  onClick={async () => {
                    await onPruneOrphanMedia();
                    const fresh = await getMediaStorageStats();
                    setMediaStats(fresh);
                  }}
                >
                  <Trash2 size={11} />
                  <span>{t(lang, 'passport.pruneMediaBtn')}</span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 3: CROSS-YEAR TRAVEL CALENDAR ==================== */}
      {subTab === 'calendar' && (
        <TravelCalendarView
          lang={lang}
          trips={trips}
          activeTripId={activeTrip?.id || ''}
          userProfile={userProfile}
          onSelectTrip={(tripId) => {
            onSelectTrip?.(tripId);
            setSubTab('book');
          }}
          onUpdateUserProfile={onUpdateUserProfile}
        />
      )}

      <StampEditorModal
        lang={lang}
        isOpen={editorState.open}
        initialStamp={editorState.stamp}
        tripId={editorState.targetTripId || activeTrip?.id || ''}
        countryList={fallbackCountryList}
        onClose={() => setEditorState({ open: false, stamp: null, targetTripId: '' })}
        onSave={(savedStamp) => {
          onSaveStamp?.(editorState.targetTripId || activeTrip?.id || '', savedStamp);
          setEditorState({ open: false, stamp: null, targetTripId: '' });
          onNotify?.(t(lang, 'passport.stampSavedToast', { title: savedStamp.title }));
        }}
        onDelete={(stampId) => {
          onDeleteStamp?.(editorState.targetTripId || activeTrip?.id || '', stampId);
          setEditorState({ open: false, stamp: null, targetTripId: '' });
          onNotify?.(t(lang, 'passport.stampDeletedToast'));
        }}
        onNotify={onNotify}
      />

      <PassportShareModal
        lang={lang}
        isOpen={shareOpen}
        stats={stats}
        trip={activeTrip}
        expenseHkd={expenseHkd}
        onClose={() => setShareOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
