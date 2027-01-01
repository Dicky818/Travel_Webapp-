import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookmarkPlus,
  Building2,
  Check,
  Compass,
  Copy,
  Crosshair,
  Edit3,
  ExternalLink,
  Flame,
  Gift,
  Globe,
  HeartPulse,
  Languages,
  MapPin,
  Phone,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Utensils,
  Volume2,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  CORE_PASSPORT_CODES,
  buildCountryDirectoryList,
  fetchOnlineCountryGuide,
  getConsularSupportForCountry,
  getCultureGuideForCountry,
  getEmergencyInfoForCountry,
  isSpeechSynthesisSupported,
  isTier1CultureCountry,
  iso2ToFlag,
  loadEmbassiesDataset,
  loadEmergencyDataset,
  sanitizeTelHref,
  speakLocalPhrase,
  type CultureAttraction,
  type CultureGuideResult,
  type CulturePhraseCard,
  type EmbassiesDataset,
  type EmergencyDataset,
  type OnlineCountryGuide,
  type PassportConsularInfo,
} from '../services/destinationGuideService';
import type {
  GuideSubTabId,
  LangCode,
  LocalizedText,
  Trip,
  UserInsurance,
  UserProfile,
  WishlistItem,
} from '../types/travel';
import { pickLocalized, t } from '../utils/i18n';

const PHRASE_CAT_ORDER: readonly string[] = [
  'all',
  'greeting',
  'dining',
  'allergy',
  'shopping',
  'transit',
  'emergency',
];

type PassportConsularWithFlag = PassportConsularInfo & { flag?: string };

interface PassportChoiceItem {
  code: string;
  flag: string;
  name: LocalizedText;
}

interface GpsState {
  loading: boolean;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  error: string;
}

interface DisplayPhrase {
  local: string;
  phonetic: string;
  meaning: LocalizedText;
}

export interface GuideLocatePlaceTarget {
  lat: number;
  lng: number;
  zoom?: number;
}

export interface DestinationGuidePanelProps {
  lang: LangCode;
  trip?: Trip | null;
  userProfile?: Partial<UserProfile> | null;
  initialSubTab?: GuideSubTabId;
  selectedCountryCode?: string;
  onSelectCountryCode?: (code: string) => void;
  onUpdateUserProfile?: (nextProfile: Partial<UserProfile>) => void;
  onLocatePlace?: (target: GuideLocatePlaceTarget) => void;
  onAddWishlistItem?: (stopObj: WishlistItem) => void;
  onNotify?: (message: string) => void;
}

function getPassportFlag(passport: PassportConsularInfo | undefined, code: string): string {
  const maybeFlag = (passport as PassportConsularWithFlag | undefined)?.flag;
  return typeof maybeFlag === 'string' && maybeFlag ? maybeFlag : iso2ToFlag(code);
}

export default function DestinationGuidePanel({
  lang,
  trip,
  userProfile = {},
  initialSubTab = 'emergency',
  selectedCountryCode = '',
  onSelectCountryCode,
  onUpdateUserProfile,
  onLocatePlace,
  onAddWishlistItem,
  onNotify,
}: DestinationGuidePanelProps) {
  const tripCountry = String(trip?.country || 'JP').trim().toUpperCase();
  const normalizedOverride = String(selectedCountryCode || '').trim().toUpperCase();
  const [selectedCountry, setSelectedCountry] = useState<string>(normalizedOverride || tripCountry);
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [subTab, setSubTab] = useState<GuideSubTabId>(initialSubTab || 'emergency');

  // Datasets (lazy loaded)
  const [emergencyDataset, setEmergencyDataset] = useState<EmergencyDataset | null>(null);
  const [embassiesDataset, setEmbassiesDataset] = useState<EmbassiesDataset | null>(null);
  const [datasetsLoading, setDatasetsLoading] = useState<boolean>(true);

  // Culture state (Tier-1 offline or Tier-2 online)
  const [cultureResult, setCultureResult] = useState<CultureGuideResult>({
    tier: 1,
    code: normalizedOverride || tripCountry,
    guide: null,
    phrases: [],
  });
  const [cultureLoading, setCultureLoading] = useState<boolean>(false);
  const [onlineGuide, setOnlineGuide] = useState<OnlineCountryGuide | null>(null);
  const [onlineLoading, setOnlineLoading] = useState<boolean>(false);

  // Phrasebook & Modals
  const [phraseCat, setPhraseCat] = useState<string>('all');
  const [activePhrase, setActivePhrase] = useState<CulturePhraseCard | null>(null);
  const [sosModalOpen, setSosModalOpen] = useState<boolean>(false);
  const phraseDialogRef = useRef<HTMLDivElement | null>(null);
  const sosDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(Boolean(activePhrase), () => setActivePhrase(null), phraseDialogRef);
  useDialogA11y(sosModalOpen, () => setSosModalOpen(false), sosDialogRef);

  // Field SOS GPS state
  const [gpsState, setGpsState] = useState<GpsState>({
    loading: false,
    lat: null,
    lng: null,
    accuracy: null,
    error: '',
  });

  // Local-First Insurance Card state
  const insurance: UserInsurance = userProfile?.insurance || {
    provider: '',
    hotline: '',
    policyNo: '',
    medicalNote: '',
  };
  const homePassports = Array.isArray(userProfile?.homePassports) ? userProfile.homePassports : [];
  const [editingInsurance, setEditingInsurance] = useState<boolean>(false);
  const [insDraft, setInsDraft] = useState<UserInsurance>(insurance);

  const ttsSupported = useMemo<boolean>(() => isSpeechSynthesisSupported(), []);

  useEffect(() => {
    setSelectedCountry(normalizedOverride || tripCountry);
    setCountrySearch('');
  }, [trip?.id, tripCountry, normalizedOverride]);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setInsDraft(insurance);
  }, [insurance.provider, insurance.hotline, insurance.policyNo, insurance.medicalNote]);

  // Lazy load emergency & embassies datasets once
  useEffect(() => {
    let active = true;
    setDatasetsLoading(true);
    Promise.all([loadEmergencyDataset(), loadEmbassiesDataset()])
      .then(([emData, embData]) => {
        if (!active) return;
        setEmergencyDataset(emData);
        setEmbassiesDataset(embData);
        setDatasetsLoading(false);
      })
      .catch(() => {
        if (active) setDatasetsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Lazy load Tier-1 culture pack whenever selectedCountry changes
  useEffect(() => {
    let active = true;
    setPhraseCat('all');
    setOnlineGuide(null);
    setCultureLoading(true);
    getCultureGuideForCountry(selectedCountry)
      .then((res) => {
        if (!active) return;
        setCultureResult(res);
        setCultureLoading(false);
      })
      .catch(() => {
        if (active) {
          setCultureResult({ tier: 2, code: selectedCountry, guide: null, phrases: [] });
          setCultureLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedCountry]);

  const directoryList = useMemo(
    () => buildCountryDirectoryList(emergencyDataset, lang),
    [emergencyDataset, lang],
  );

  const filteredDirectory = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return directoryList;
    return directoryList.filter((item) => item.searchBlob.includes(q));
  }, [directoryList, countrySearch]);

  const selectedDirEntry = useMemo(
    () => directoryList.find((d) => d.code === selectedCountry) || null,
    [directoryList, selectedCountry],
  );

  // Tier-2 Online fallback fetch when viewing Culture tab for non-Tier-1 country
  useEffect(() => {
    if (subTab !== 'culture' || cultureLoading || cultureResult.tier !== 2) return undefined;
    const ctrl = new AbortController();
    let active = true;
    setOnlineLoading(true);
    fetchOnlineCountryGuide(
      selectedCountry,
      selectedDirEntry?.name || selectedCountry,
      lang,
      ctrl.signal,
    )
      .then((res) => {
        if (!active) return;
        setOnlineGuide(res);
        setOnlineLoading(false);
      })
      .catch(() => {
        if (active) setOnlineLoading(false);
      });
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [subTab, cultureLoading, cultureResult.tier, selectedCountry, selectedDirEntry?.name, lang]);

  const emergencyInfo = useMemo(
    () => getEmergencyInfoForCountry(selectedCountry, emergencyDataset),
    [selectedCountry, emergencyDataset],
  );

  const consularSupport = useMemo(
    () =>
      getConsularSupportForCountry(
        selectedCountry,
        homePassports,
        embassiesDataset,
        selectedDirEntry?.name || emergencyInfo.name || selectedCountry,
      ),
    [selectedCountry, homePassports, embassiesDataset, selectedDirEntry?.name, emergencyInfo.name],
  );

  const passportChoices = useMemo<PassportChoiceItem[]>(() => {
    const map = embassiesDataset?.passports || {};
    return CORE_PASSPORT_CODES.map((code) => {
      const info = map[code];
      return {
        code,
        flag: getPassportFlag(info, code),
        name: info?.name || { 'zh-HK': code, en: code },
      };
    });
  }, [embassiesDataset]);

  const guide = cultureResult.guide;
  const allPhrases = cultureResult.phrases || [];
  const availablePhraseCats = useMemo<string[]>(() => {
    const set = new Set<string>(['all']);
    for (const p of allPhrases) {
      if (p.cat) set.add(p.cat);
    }
    return PHRASE_CAT_ORDER.filter((c) => set.has(c));
  }, [allPhrases]);

  const filteredPhrases = useMemo(
    () => allPhrases.filter((p) => phraseCat === 'all' || p.cat === phraseCat),
    [allPhrases, phraseCat],
  );

  const wishlistNameSet = useMemo<Set<string>>(
    () => new Set((trip?.wishlist || []).map((w) => String(w.name || '').trim().toLowerCase())),
    [trip?.wishlist],
  );

  const selectedCountryDisplay = useMemo<string>(() => {
    if (guide?.names) return pickLocalized(guide.names, lang);
    if (selectedDirEntry) {
      return lang === 'zh-HK' || lang === 'zh-CN' ? selectedDirEntry.zh : selectedDirEntry.name;
    }
    return selectedCountry;
  }, [guide, selectedDirEntry, lang, selectedCountry]);

  const sosPhrase = useMemo<DisplayPhrase>(() => {
    const emPhrase = allPhrases.find((p) => p.cat === 'emergency');
    if (emPhrase) return emPhrase;
    const nums = Array.from(
      new Set([
        ...(emergencyInfo.dispatch || []),
        ...(emergencyInfo.police || []),
        ...(emergencyInfo.ambulance || []),
      ]),
    ).join(' / ');
    return {
      local: nums ? `EMERGENCY! Please call ${nums}!` : 'EMERGENCY! Please call local police / 112!',
      phonetic: selectedCountryDisplay,
      meaning: {
        'zh-HK': `緊急求助！請幫忙致電當地緊急電話 ${nums || '112'}！`,
        en: `Emergency! Please help call ${nums || '112'}!`,
        ja: `緊急事態です！現地の緊急電話 (${nums || '112'}) に連絡してください！`,
        'zh-CN': `紧急求助！请帮忙拨打当地紧急电话 ${nums || '112'}！`,
        ko: `긴급 상황입니다! 현지 긴급전화(${nums || '112'})로 연락해 주세요!`,
      },
    };
  }, [allPhrases, emergencyInfo, selectedCountryDisplay]);

  const togglePassport = (code: string): void => {
    const exists = homePassports.includes(code);
    const next = exists ? homePassports.filter((c) => c !== code) : [...homePassports, code];
    onUpdateUserProfile?.({
      ...(userProfile || {}),
      homePassports: next,
    });
  };

  const handleSaveInsurance = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    onUpdateUserProfile?.({
      ...(userProfile || {}),
      insurance: {
        provider: insDraft.provider.trim(),
        hotline: insDraft.hotline.trim(),
        policyNo: insDraft.policyNo.trim(),
        medicalNote: insDraft.medicalNote.trim(),
      },
    });
    setEditingInsurance(false);
    onNotify?.(t(lang, 'guide.insuranceSavedToast'));
  };

  const handleLocateGps = (): void => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState({ loading: false, lat: null, lng: null, accuracy: null, error: t(lang, 'guide.gpsUnavailable') });
      return;
    }
    setGpsState((prev) => ({ ...prev, loading: true, error: '' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsState({
          loading: false,
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy || 0),
          error: '',
        });
      },
      () => {
        setGpsState({ loading: false, lat: null, lng: null, accuracy: null, error: t(lang, 'guide.gpsDenied') });
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 },
    );
  };

  const handleCopyGps = async (): Promise<void> => {
    if (
      gpsState.lat === null ||
      gpsState.lng === null ||
      !Number.isFinite(gpsState.lat) ||
      !Number.isFinite(gpsState.lng)
    ) {
      return;
    }
    const text = `${gpsState.lat}, ${gpsState.lng}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.(t(lang, 'guide.gpsCopiedToast', { coords: text }));
    } catch {
      onNotify?.(text);
    }
  };

  const handleAddAttractionWishlist = (attr: CultureAttraction): void => {
    const label = lang === 'en' ? attr.en || attr.name : attr.name;
    const stopObj: WishlistItem = {
      id: `wl_guide_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: label,
      category: 'sight',
      time: '10:00',
      stayMin: 90,
      lat: Number(attr.lat),
      lng: Number(attr.lng),
      estJpy: 0,
      bookingCode: '',
      notes: [attr.city, attr.tip].filter(Boolean).join(' · '),
      modeFromPrev: 'rail',
    };
    onAddWishlistItem?.(stopObj);
    onNotify?.(t(lang, 'guide.addedWishlistToast', { name: label }));
  };

  const hasInsuranceData = Boolean(
    insurance.provider || insurance.hotline || insurance.policyNo || insurance.medicalNote,
  );
  const hasGpsCoords =
    gpsState.lat !== null &&
    gpsState.lng !== null &&
    Number.isFinite(gpsState.lat) &&
    Number.isFinite(gpsState.lng);

  return (
    <div className="pane-scroll">
      {/* Header + 203-Country Destination Switcher + Sub-tabs */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">
              {iso2ToFlag(selectedCountry)} {selectedCountryDisplay} · {t(lang, 'guide.title')}
            </h2>
            <p className="panel-subtitle">
              {isTier1CultureCountry(selectedCountry)
                ? t(lang, 'guide.tier1Badge')
                : t(lang, 'guide.tier2Badge')}
            </p>
          </div>
          <span className={`tag ${isTier1CultureCountry(selectedCountry) ? 'tag-blue' : 'tag-green'}`}>
            {selectedCountry}
          </span>
        </div>

        {/* Searchable 203-Country Selector */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 140px', minWidth: 130 }}>
            <Search
              size={13}
              style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              id="guide-country-search"
              type="text"
              className="input"
              style={{ paddingLeft: 28 }}
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder={t(lang, 'guide.searchCountryPlaceholder', { n: directoryList.length || 203 })}
            />
          </div>
          <select
            id="guide-country-select"
            className="select"
            style={{ flex: '1.3 1 175px', minWidth: 160 }}
            value={selectedCountry}
            onChange={(e) => {
              setSelectedCountry(e.target.value);
              onSelectCountryCode?.(e.target.value);
            }}
          >
            {filteredDirectory.length === 0 ? (
              <option value={selectedCountry}>{selectedCountry}</option>
            ) : (
              filteredDirectory.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.flag} {item.displayName} {item.isTier1 ? '★' : ''}
                </option>
              ))
            )}
          </select>
          {selectedCountry !== tripCountry && (
            <button
              type="button"
              id="guide-reset-trip-country-btn"
              className="btn btn-xs"
              onClick={() => {
                setSelectedCountry(tripCountry);
                setCountrySearch('');
                onSelectCountryCode?.('');
              }}
            >
              {t(lang, 'guide.backToTripCountry', { code: tripCountry })}
            </button>
          )}
        </div>

        <div className="pill-row">
          <button
            type="button"
            id="guide-subtab-emergency"
            className={`pill-btn ${subTab === 'emergency' ? 'active' : ''}`}
            onClick={() => setSubTab('emergency')}
          >
            <ShieldAlert size={13} />
            <span>{t(lang, 'guide.tabEmergency')}</span>
          </button>
          <button
            type="button"
            id="guide-subtab-culture"
            className={`pill-btn ${subTab === 'culture' ? 'active' : ''}`}
            onClick={() => setSubTab('culture')}
          >
            <Compass size={13} />
            <span>{t(lang, 'guide.tabCulture')}</span>
          </button>
        </div>
      </div>

      {/* ==================== EMERGENCY & EMBASSIES TAB ==================== */}
      {subTab === 'emergency' && (
        <>
          {/* Local Emergency Numbers Card */}
          <div
            id="guide-local-emergency-card"
            className="panel-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldAlert size={16} color="var(--danger-red)" />
                <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.localEmergencyTitle')}</strong>
              </div>
              {emergencyInfo.member112 && (
                <a href="tel:112" className="tag tag-green" style={{ textDecoration: 'none' }}>
                  GSM 112 ✓
                </a>
              )}
            </div>

            {datasetsLoading ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'common.loading')}</p>
            ) : !emergencyInfo.found ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 9,
                  background: 'var(--warn-amber-bg)',
                  border: '1px solid var(--warn-amber-border)',
                  fontSize: 12.5,
                  color: 'var(--warn-amber-text)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                  <AlertTriangle size={15} />
                  <span>{t(lang, 'guide.unverifiedCountryTitle', { code: selectedCountry })}</span>
                </div>
                <p style={{ margin: 0, lineHeight: 1.5 }}>{t(lang, 'guide.unverifiedCountryDesc')}</p>
                <div className="pill-row">
                  <a href="tel:112" className="btn btn-xs btn-primary num">
                    <Phone size={11} />
                    <span>GSM 112</span>
                  </a>
                </div>
              </div>
            ) : (
              <>
                <div className="guide-em-grid">
                  {/* Police */}
                  <div className="guide-em-tile police">
                    <div className="guide-em-label" style={{ color: 'var(--danger-red-text)' }}>
                      <Shield size={13} />
                      <span>{t(lang, 'guide.policeLabel')}</span>
                    </div>
                    {emergencyInfo.police.length > 0 ? (
                      emergencyInfo.police.map((num) => (
                        <a key={`pol_${num}`} href={sanitizeTelHref(num)} className="guide-em-dial num">
                          <Phone size={13} />
                          <span>{num}</span>
                        </a>
                      ))
                    ) : (
                      <span className="panel-subtitle">—</span>
                    )}
                  </div>

                  {/* Fire */}
                  <div className="guide-em-tile fire">
                    <div className="guide-em-label" style={{ color: 'var(--orange-text)' }}>
                      <Flame size={13} />
                      <span>{t(lang, 'guide.fireLabel')}</span>
                    </div>
                    {emergencyInfo.fire.length > 0 ? (
                      emergencyInfo.fire.map((num) => (
                        <a key={`fire_${num}`} href={sanitizeTelHref(num)} className="guide-em-dial num">
                          <Phone size={13} />
                          <span>{num}</span>
                        </a>
                      ))
                    ) : (
                      <span className="panel-subtitle">—</span>
                    )}
                  </div>

                  {/* Ambulance */}
                  <div className="guide-em-tile ambulance">
                    <div className="guide-em-label" style={{ color: 'var(--info-text)' }}>
                      <HeartPulse size={13} />
                      <span>{t(lang, 'guide.ambulanceLabel')}</span>
                    </div>
                    {emergencyInfo.ambulance.length > 0 ? (
                      emergencyInfo.ambulance.map((num) => (
                        <a key={`amb_${num}`} href={sanitizeTelHref(num)} className="guide-em-dial num">
                          <Phone size={13} />
                          <span>{num}</span>
                        </a>
                      ))
                    ) : (
                      <span className="panel-subtitle">—</span>
                    )}
                  </div>
                </div>

                {/* Tourist / Multilingual Helplines */}
                {emergencyInfo.tourist.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--text-secondary)' }}>
                      {t(lang, 'guide.touristHelplinesTitle')}
                    </div>
                    <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                      {emergencyInfo.tourist.map((hl, idx) => (
                        <a
                          key={`thl_${idx}`}
                          href={sanitizeTelHref(hl.num)}
                          className="btn btn-xs"
                          style={{ background: 'var(--bg-subtle)' }}
                        >
                          <Phone size={11} color="var(--accent-text)" />
                          <span>{hl.label}:</span>
                          <strong className="num" style={{ color: 'var(--accent-text)' }}>{hl.num}</strong>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Verification Metadata & Source Link */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    paddingTop: 6,
                    borderTop: '1px solid var(--border-light)',
                    fontSize: 11,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span className="num">
                    {t(lang, 'guide.verifiedAtLabel', { date: emergencyInfo.verifiedAt || '2026-12-30' })}
                  </span>
                  {emergencyInfo.source && (
                    <a
                      href={emergencyInfo.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent-text)', fontWeight: 600 }}
                    >
                      <span>{t(lang, 'guide.officialSource')}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Multi-Nationality Passport Selector & Local Embassies */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Building2 size={15} color="var(--accent-text)" />
                <strong style={{ fontSize: 13 }}>{t(lang, 'guide.passportTitle')}</strong>
              </div>
              <span className="tag tag-blue num">{homePassports.length}</span>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'guide.passportHint')}
            </p>
            <div className="pill-row" style={{ flexWrap: 'wrap' }}>
              {passportChoices.map((p) => {
                const active = homePassports.includes(p.code);
                return (
                  <button
                    key={p.code}
                    type="button"
                    id={`passport-chip-${p.code}`}
                    className={`pill-btn ${active ? 'active' : ''}`}
                    onClick={() => togglePassport(p.code)}
                  >
                    <span>{p.flag}</span>
                    <span>{pickLocalized(p.name, lang)}</span>
                  </button>
                );
              })}
            </div>

            {consularSupport.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0, paddingTop: 4 }}>
                {t(lang, 'guide.passportEmpty')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 2 }}>
                {consularSupport.map(({ code, passport, localMissions, directoryUrl, mapsSearchUrl }) => (
                  <div
                    key={code}
                    id={`consular-card-${code}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                      padding: '10px 11px',
                      borderRadius: 9,
                      background: 'var(--danger-red-bg)',
                      border: '1px solid var(--danger-red-border)',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 800, color: 'var(--danger-red-text)' }}>
                      {getPassportFlag(passport, code)} {pickLocalized(passport.agency, lang)}
                    </div>
                    <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                      <a href={sanitizeTelHref(passport.tel || passport.phone)} className="btn btn-xs btn-primary num">
                        <Phone size={11} />
                        <span>{passport.phone}</span>
                      </a>
                      {passport.secondaryPhone && (
                        <a href={sanitizeTelHref(passport.secondaryPhone)} className="btn btn-xs num">
                          <Phone size={11} />
                          <span>{passport.secondaryPhone}</span>
                        </a>
                      )}
                      {directoryUrl && (
                        <a
                          href={directoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-xs"
                        >
                          <span>{t(lang, 'guide.embassyDirectoryBtn')}</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>

                    {/* Verified Local Missions in Selected Country */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--danger-red-text)' }}>
                        {t(lang, 'guide.localMissionsHeader', { country: selectedCountryDisplay })}
                      </div>
                      {localMissions.length > 0 ? (
                        localMissions.map((m, idx) => (
                          <div key={`${code}_m_${idx}`} className="guide-mission-card">
                            <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>{m.name}</div>
                            {m.address && (
                              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{m.address}</div>
                            )}
                            <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                              <a href={sanitizeTelHref(m.phone)} className="btn btn-xs btn-primary num">
                                <Phone size={11} />
                                <span>{m.phone}</span>
                              </a>
                              {m.emergencyPhone && (
                                <a href={sanitizeTelHref(m.emergencyPhone)} className="btn btn-xs num">
                                  <Phone size={11} />
                                  <span>SOS {m.emergencyPhone}</span>
                                </a>
                              )}
                              {Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)) && onLocatePlace && (
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  onClick={() => onLocatePlace({ lat: Number(m.lat), lng: Number(m.lng), zoom: 16 })}
                                >
                                  <MapPin size={11} />
                                  <span>{t(lang, 'guide.locateMapBtn')}</span>
                                </button>
                              )}
                              {m.url && (
                                <a
                                  href={m.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-xs"
                                >
                                  <span>{t(lang, 'guide.officialSource')}</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="guide-mission-card">
                          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            {t(lang, 'guide.noBundledMissionHint')}
                          </span>
                          <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                            {directoryUrl && (
                              <a
                                href={directoryUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-xs btn-primary"
                              >
                                <span>{t(lang, 'guide.embassyDirectoryBtn')}</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                            <a
                              href={mapsSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-xs"
                            >
                              <MapPin size={11} />
                              <span>{t(lang, 'guide.searchEmbassyMapsBtn')}</span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Field SOS Toolkit: Live GPS + Full-Screen Local SOS Card + Local Travel Insurance */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'guide.sosToolkitTitle')}</strong>
              <div className="pill-row">
                <button
                  type="button"
                  id="guide-gps-btn"
                  className="btn btn-xs"
                  disabled={gpsState.loading}
                  onClick={handleLocateGps}
                >
                  <Crosshair size={12} />
                  <span>{gpsState.loading ? t(lang, 'common.loading') : t(lang, 'guide.myGpsBtn')}</span>
                </button>
                <button
                  type="button"
                  id="guide-sos-card-btn"
                  className="btn btn-xs btn-primary"
                  style={{ background: '#dc2626', borderColor: '#dc2626' }}
                  onClick={() => setSosModalOpen(true)}
                >
                  <ShieldAlert size={12} />
                  <span>{t(lang, 'guide.sosFullscreenBtn')}</span>
                </button>
              </div>
            </div>

            {gpsState.error && (
              <div style={{ fontSize: 11.5, color: 'var(--warn-amber-text)' }}>{gpsState.error}</div>
            )}
            {hasGpsCoords && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-med)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  fontSize: 12,
                }}
              >
                <span className="num" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  GPS: {gpsState.lat}, {gpsState.lng} (±{gpsState.accuracy}m)
                </span>
                <div className="pill-row">
                  <button type="button" className="btn btn-xs" onClick={handleCopyGps}>
                    <Copy size={11} />
                    <span>{t(lang, 'guide.copyCoordsBtn')}</span>
                  </button>
                  {onLocatePlace && (
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() => {
                        if (gpsState.lat !== null && gpsState.lng !== null) {
                          onLocatePlace({ lat: gpsState.lat, lng: gpsState.lng, zoom: 16 });
                        }
                      }}
                    >
                      <MapPin size={11} />
                      <span>{t(lang, 'guide.locateMapBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Local-First Travel Insurance & Medical Card */}
            <div
              style={{
                padding: '10px 11px',
                borderRadius: 9,
                background: 'var(--bg-selected)',
                border: '1px solid var(--info-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: 12.5, color: 'var(--accent-text)' }}>
                  {t(lang, 'guide.insuranceTitle')}
                </strong>
                <button
                  type="button"
                  id="guide-insurance-edit-btn"
                  className="btn btn-xs"
                  onClick={() => setEditingInsurance((v) => !v)}
                >
                  <Edit3 size={11} />
                  <span>{editingInsurance ? t(lang, 'common.cancel') : t(lang, 'common.edit')}</span>
                </button>
              </div>

              {editingInsurance ? (
                <form onSubmit={handleSaveInsurance} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="grid-2" style={{ gap: 7 }}>
                    <div>
                      <label className="form-label">{t(lang, 'guide.insuranceProvider')}</label>
                      <input
                        id="guide-ins-provider"
                        type="text"
                        className="input"
                        value={insDraft.provider}
                        onChange={(e) => setInsDraft((p) => ({ ...p, provider: e.target.value }))}
                        placeholder="e.g. Starr / Zurich / AXA"
                      />
                    </div>
                    <div>
                      <label className="form-label">{t(lang, 'guide.insuranceHotline')}</label>
                      <input
                        id="guide-ins-hotline"
                        type="tel"
                        className="input num"
                        value={insDraft.hotline}
                        onChange={(e) => setInsDraft((p) => ({ ...p, hotline: e.target.value }))}
                        placeholder="+852 ..."
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'guide.insurancePolicyNo')}</label>
                    <input
                      id="guide-ins-policy"
                      type="text"
                      className="input num"
                      value={insDraft.policyNo}
                      onChange={(e) => setInsDraft((p) => ({ ...p, policyNo: e.target.value }))}
                      placeholder="Policy #"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'guide.insuranceMedicalNote')}</label>
                    <input
                      id="guide-ins-medical"
                      type="text"
                      className="input"
                      value={insDraft.medicalNote}
                      onChange={(e) => setInsDraft((p) => ({ ...p, medicalNote: e.target.value }))}
                      placeholder={t(lang, 'guide.insuranceMedicalPlaceholder')}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button type="submit" id="guide-ins-save-btn" className="btn btn-xs btn-primary">
                      {t(lang, 'common.save')}
                    </button>
                  </div>
                </form>
              ) : hasInsuranceData ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{insurance.provider || t(lang, 'guide.insuranceTitle')}</strong>
                    {insurance.policyNo && <span className="tag num">{insurance.policyNo}</span>}
                  </div>
                  {insurance.hotline && (
                    <div>
                      <a href={sanitizeTelHref(insurance.hotline)} className="btn btn-xs btn-primary num">
                        <Phone size={11} />
                        <span>{insurance.hotline}</span>
                      </a>
                    </div>
                  )}
                  {insurance.medicalNote && (
                    <div style={{ color: 'var(--text-secondary)', lineHeight: 1.45 }}>{insurance.medicalNote}</div>
                  )}
                </div>
              ) : (
                <p className="panel-subtitle" style={{ margin: 0 }}>
                  {t(lang, 'guide.insuranceEmptyHint')}
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* ==================== CULTURE, FOOD, SOUVENIRS & PHRASEBOOK TAB ==================== */}
      {subTab === 'culture' && (
        <>
          {cultureLoading ? (
            <div className="panel-card">
              <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'common.loading')}</p>
            </div>
          ) : cultureResult.tier === 1 && guide ? (
            <>
              {/* Quick Practical Facts */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={15} color="var(--accent-text)" />
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.quickFactsTitle')}</strong>
                </div>
                <div className="guide-facts-grid">
                  <div className="guide-fact-item">
                    <div className="guide-fact-label">🔌 {t(lang, 'guide.factPlug')}</div>
                    <div>{guide.quickFacts?.plug}</div>
                  </div>
                  <div className="guide-fact-item">
                    <div className="guide-fact-label">💵 {t(lang, 'guide.factTipping')}</div>
                    <div>{guide.quickFacts?.tipping}</div>
                  </div>
                  <div className="guide-fact-item">
                    <div className="guide-fact-label">🚰 {t(lang, 'guide.factWater')}</div>
                    <div>{guide.quickFacts?.water}</div>
                  </div>
                  <div className="guide-fact-item">
                    <div className="guide-fact-label">💳 {t(lang, 'guide.factPayment')}</div>
                    <div>{guide.quickFacts?.payment}</div>
                  </div>
                  <div className="guide-fact-item" style={{ gridColumn: '1 / -1' }}>
                    <div className="guide-fact-label">🧾 {t(lang, 'guide.factTaxFree')}</div>
                    <div>{guide.quickFacts?.taxFree}</div>
                  </div>
                </div>
              </div>

              {/* Famous Attractions (with Map Locate + Add to Wishlist) */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Compass size={15} color="var(--accent-text)" />
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.attractionsTitle')}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {(guide.attractions || []).map((attr, idx) => {
                    const displayLabel = lang === 'en' ? attr.en || attr.name : attr.name;
                    const alreadySaved = wishlistNameSet.has(displayLabel.trim().toLowerCase());
                    return (
                      <div
                        key={`attr_${idx}`}
                        style={{
                          padding: '9px 10px',
                          borderRadius: 9,
                          border: '1px solid var(--border-light)',
                          background: 'var(--bg-elevated)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>{displayLabel}</strong>
                          <span className="tag">{attr.city}</span>
                        </div>
                        {attr.en && lang !== 'en' && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{attr.en}</div>
                        )}
                        {attr.tip && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{attr.tip}</div>
                        )}
                        <div className="pill-row" style={{ marginTop: 2 }}>
                          {onLocatePlace && (
                            <button
                              type="button"
                              className="btn btn-xs"
                              onClick={() => onLocatePlace({ lat: Number(attr.lat), lng: Number(attr.lng), zoom: 14 })}
                            >
                              <MapPin size={11} />
                              <span>{t(lang, 'guide.locateMapBtn')}</span>
                            </button>
                          )}
                          {onAddWishlistItem && (
                            <button
                              type="button"
                              id={`guide-add-wishlist-${idx}`}
                              className={`btn btn-xs ${alreadySaved ? '' : 'btn-primary'}`}
                              disabled={alreadySaved}
                              onClick={() => handleAddAttractionWishlist(attr)}
                            >
                              {alreadySaved ? <Check size={11} /> : <BookmarkPlus size={11} />}
                              <span>
                                {alreadySaved ? t(lang, 'guide.inWishlistBtn') : t(lang, 'guide.addWishlistBtn')}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Iconic Local Foods */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Utensils size={15} color="var(--orange-text)" />
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.foodsTitle')}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(guide.foods || []).map((food, idx) => (
                    <div
                      key={`food_${idx}`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--orange-bg)',
                        border: '1px solid var(--orange-border)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: 'var(--orange-text)' }}>
                        {food.name}{' '}
                        {food.local && (
                          <span style={{ fontWeight: 600, color: 'var(--orange-text)' }}>· {food.local}</span>
                        )}
                      </div>
                      {food.tip && (
                        <div style={{ color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.45 }}>{food.tip}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Must-Buy Souvenirs */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Gift size={15} color="var(--purple-text)" />
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.souvenirsTitle')}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(guide.souvenirs || []).map((item, idx) => (
                    <div
                      key={`souv_${idx}`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--purple-bg)',
                        border: '1px solid var(--purple-border)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: 'var(--purple-text)' }}>{item.name}</div>
                      {item.tip && (
                        <div style={{ color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.45 }}>{item.tip}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Local Etiquette Do's & Don'ts */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>{t(lang, 'guide.etiquetteTitle')}</strong>
                <div className="guide-etiquette-grid">
                  <div className="guide-etiquette-box dos">
                    <strong style={{ color: 'var(--live-green-text)' }}>✅ {t(lang, 'guide.etiquetteDos')}</strong>
                    <ul>
                      {(guide.etiquette?.dos || []).map((tip, idx) => (
                        <li key={`do_${idx}`}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="guide-etiquette-box donts">
                    <strong style={{ color: 'var(--danger-red-text)' }}>🚫 {t(lang, 'guide.etiquetteDonts')}</strong>
                    <ul>
                      {(guide.etiquette?.donts || []).map((tip, idx) => (
                        <li key={`dont_${idx}`}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Multi-Language Point-and-Speak Phrasebook with Web Speech TTS */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Languages size={16} color="var(--accent-text)" />
                    <div>
                      <h3 className="panel-title">{t(lang, 'guide.phrasebookTitle')}</h3>
                      <p className="panel-subtitle">
                        {guide.langLabel} · {allPhrases.length} {t(lang, 'guide.phrasesCountSuffix')}
                      </p>
                    </div>
                  </div>
                  <span className="tag tag-blue">{guide.speechLang}</span>
                </div>

                {availablePhraseCats.length > 2 && (
                  <div className="pill-scroll">
                    {availablePhraseCats.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`pill-btn ${phraseCat === cat ? 'active' : ''}`}
                        onClick={() => setPhraseCat(cat)}
                      >
                        {t(lang, `tools.phraseCat.${cat}`)}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {filteredPhrases.map((card) => (
                    <div key={card.id} className="phrase-row-card">
                      <button
                        type="button"
                        className="phrase-row-main"
                        onClick={() => setActivePhrase(card)}
                      >
                        <div className="phrase-jp">{card.local}</div>
                        {card.phonetic && <div className="phrase-romaji">{card.phonetic}</div>}
                        <div className="phrase-meaning">{pickLocalized(card.meaning, lang)}</div>
                      </button>
                      {ttsSupported && (
                        <button
                          type="button"
                          className="btn btn-icon"
                          title={t(lang, 'guide.speakBtn')}
                          aria-label={t(lang, 'guide.speakBtn')}
                          onClick={(e) => {
                            e.stopPropagation();
                            speakLocalPhrase(card.local, guide.speechLang);
                          }}
                        >
                          <Volume2 size={15} color="var(--accent-text)" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* Tier-2 Online Fallback Card (REST Countries + Wikipedia / Wikivoyage) */
            <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Globe size={16} color="var(--accent-text)" />
                  <strong>{t(lang, 'guide.tier2OverviewTitle', { country: selectedCountryDisplay })}</strong>
                </div>
                <span className="tag tag-green">Tier-2</span>
              </div>

              {onlineLoading ? (
                <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'guide.tier2Loading')}</p>
              ) : onlineGuide ? (
                <>
                  <div className="guide-facts-grid">
                    {onlineGuide.capital && (
                      <div className="guide-fact-item">
                        <div className="guide-fact-label">{t(lang, 'guide.factCapital')}</div>
                        <div>{onlineGuide.capital}</div>
                      </div>
                    )}
                    {onlineGuide.currencies && (
                      <div className="guide-fact-item">
                        <div className="guide-fact-label">{t(lang, 'guide.factCurrency')}</div>
                        <div>{onlineGuide.currencies}</div>
                      </div>
                    )}
                    {onlineGuide.languages && (
                      <div className="guide-fact-item">
                        <div className="guide-fact-label">{t(lang, 'guide.factLanguage')}</div>
                        <div>{onlineGuide.languages}</div>
                      </div>
                    )}
                    {onlineGuide.drivingSide && (
                      <div className="guide-fact-item">
                        <div className="guide-fact-label">{t(lang, 'guide.factDriving')}</div>
                        <div>{onlineGuide.drivingSide}</div>
                      </div>
                    )}
                    {onlineGuide.timezones && (
                      <div className="guide-fact-item" style={{ gridColumn: '1 / -1' }}>
                        <div className="guide-fact-label">{t(lang, 'guide.factTimezone')}</div>
                        <div className="num">{onlineGuide.timezones}</div>
                      </div>
                    )}
                  </div>

                  {onlineGuide.summary && (
                    <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                      {onlineGuide.summary}
                    </p>
                  )}

                  <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                    <a
                      href={onlineGuide.wikivoyageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-xs btn-primary"
                    >
                      <span>Wikivoyage</span>
                      <ExternalLink size={11} />
                    </a>
                    <a
                      href={onlineGuide.wikiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-xs"
                    >
                      <span>Wikipedia</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {t(lang, 'guide.tier2SourceNote')}
                  </div>
                </>
              ) : (
                <p className="panel-subtitle" style={{ margin: 0 }}>
                  {t(lang, 'guide.tier2OfflineHint')}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Full-Screen Point-and-Speak Phrase Modal (Portal) */}
      {activePhrase &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setActivePhrase(null)}>
            <div
              ref={phraseDialogRef}
              className="modal-card narrow"
              id="guide-phrase-modal"
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <strong>{t(lang, `tools.phraseCat.${activePhrase.cat}`)}</strong>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setActivePhrase(null)}
                  aria-label={t(lang, 'common.close')}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body" style={{ textAlign: 'center', padding: '24px 18px', gap: 10 }}>
                <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.4, color: 'var(--text-primary)' }}>
                  {activePhrase.local}
                </div>
                {activePhrase.phonetic && (
                  <div style={{ fontSize: 13.5, color: 'var(--accent-text)', fontWeight: 600 }}>
                    {activePhrase.phonetic}
                  </div>
                )}
                <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  {pickLocalized(activePhrase.meaning, lang)}
                </div>
                {ttsSupported && (
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      id="guide-phrase-speak-btn"
                      className="btn btn-primary"
                      onClick={() => speakLocalPhrase(activePhrase.local, guide?.speechLang || 'en-US')}
                    >
                      <Volume2 size={15} />
                      <span>{t(lang, 'guide.speakBtn')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Full-Screen Emergency SOS Card Modal (Portal) */}
      {sosModalOpen &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setSosModalOpen(false)}>
            <div
              ref={sosDialogRef}
              className="modal-card narrow"
              id="guide-sos-modal"
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              style={{ border: '2px solid #dc2626' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header" style={{ background: '#dc2626', color: '#ffffff' }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldAlert size={16} />
                  <span>SOS · {iso2ToFlag(selectedCountry)} {selectedCountryDisplay}</span>
                </strong>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ background: 'rgba(255,255,255,0.18)', borderColor: 'transparent', color: '#ffffff' }}
                  onClick={() => setSosModalOpen(false)}
                  aria-label={t(lang, 'common.close')}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body" style={{ textAlign: 'center', padding: '22px 18px', gap: 12 }}>
                <div style={{ fontSize: 25, fontWeight: 900, lineHeight: 1.38, color: 'var(--danger-red-text)' }}>
                  {sosPhrase.local}
                </div>
                {sosPhrase.phonetic && (
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--danger-red)' }}>
                    {sosPhrase.phonetic}
                  </div>
                )}
                <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  {pickLocalized(sosPhrase.meaning, lang)}
                </div>

                {emergencyInfo.found && (
                  <div className="pill-row" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                    {emergencyInfo.police[0] && (
                      <a href={sanitizeTelHref(emergencyInfo.police[0])} className="btn btn-primary num" style={{ background: '#dc2626', borderColor: '#dc2626' }}>
                        <Phone size={13} />
                        <span>{t(lang, 'guide.policeLabel')} {emergencyInfo.police[0]}</span>
                      </a>
                    )}
                    {emergencyInfo.ambulance[0] && emergencyInfo.ambulance[0] !== emergencyInfo.police[0] && (
                      <a href={sanitizeTelHref(emergencyInfo.ambulance[0])} className="btn btn-primary num">
                        <Phone size={13} />
                        <span>{t(lang, 'guide.ambulanceLabel')} {emergencyInfo.ambulance[0]}</span>
                      </a>
                    )}
                  </div>
                )}

                {ttsSupported && (
                  <div>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => speakLocalPhrase(sosPhrase.local, guide?.speechLang || 'en-US')}
                    >
                      <Volume2 size={14} />
                      <span>{t(lang, 'guide.speakBtn')}</span>
                    </button>
                  </div>
                )}

                {hasInsuranceData && (
                  <div
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-med)',
                      fontSize: 12,
                    }}
                  >
                    <strong>{insurance.provider}</strong> {insurance.policyNo ? `(${insurance.policyNo})` : ''}
                    {insurance.hotline && <div className="num">Tel: {insurance.hotline}</div>}
                    {insurance.medicalNote && <div>{insurance.medicalNote}</div>}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
