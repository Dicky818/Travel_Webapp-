import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Briefcase,
  Calendar,
  Coins,
  Compass,
  Download,
  FileSpreadsheet,
  Globe,
  History,
  Lock,
  MapPin,
  Moon,
  Plane,
  Play,
  Plus,
  Radio,
  Redo2,
  Search,
  Share2,
  ShieldCheck,
  Stamp,
  Sun,
  Monitor,
  TrainFront,
  Undo2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { loadGlobalAirports, type AirportRecord } from '../services/airportService';
import {
  buildCountryDirectoryList,
  loadEmergencyDataset,
  type CountryDirectoryEntry,
} from '../services/destinationGuideService';
import type { ActiveTabId, LangCode, ThemeMode, Trip } from '../types/travel';
import {
  parseCurrencyExpression,
  searchCommandPaletteItems,
  type CommandSearchItem,
} from '../utils/commandPaletteEngine';
import { formatMoney, type FxRatesMap } from '../utils/currency';
import { t } from '../utils/i18n';

export interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  themeMode: ThemeMode;
  activeTrip: Trip | null | undefined;
  trips: Trip[];
  ratesFromHkd: FxRatesMap;
  baseCurrency: string;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTab: (tab: ActiveTabId) => void;
  onSelectTrip: (tripId: string) => void;
  onFocusStop: (stopId: string, dayIndex: number, lat?: number, lng?: number) => void;
  onSelectAirport: (iata: string) => void;
  onSelectGuideCountry: (iso2: string) => void;
  onChangeTheme: (mode: ThemeMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onNewTrip: () => void;
  onOpenSnapshots: () => void;
  onOpenOfflineChecker: () => void;
  onOpenVault: () => void;
  onOpenShareTrip: () => void;
  onExportJson: () => void;
  onToggleGlobe: () => void;
  onStartReplay: () => void;
}

export default function CommandPaletteModal({
  open,
  onClose,
  lang,
  themeMode,
  activeTrip,
  trips,
  ratesFromHkd,
  baseCurrency,
  canUndo,
  canRedo,
  onSelectTab,
  onSelectTrip,
  onFocusStop,
  onSelectAirport,
  onSelectGuideCountry,
  onChangeTheme,
  onUndo,
  onRedo,
  onNewTrip,
  onOpenSnapshots,
  onOpenOfflineChecker,
  onOpenVault,
  onOpenShareTrip,
  onExportJson,
  onToggleGlobe,
  onStartReplay,
}: CommandPaletteModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [airports, setAirports] = useState<AirportRecord[]>([]);
  const [countries, setCountries] = useState<CountryDirectoryEntry[]>([]);

  useDialogA11y(open, onClose, dialogRef);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
  }, [open]);

  // Lazily warm airports (5,341) + emergency countries (203) when palette opens
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadGlobalAirports()
      .then((store) => {
        if (alive) setAirports(store.list || []);
      })
      .catch(() => {});
    void loadEmergencyDataset()
      .then((ds) => {
        if (alive) setCountries(buildCountryDirectoryList(ds, lang));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, lang]);

  const fxCalc = useMemo(
    () => parseCurrencyExpression(query, ratesFromHkd, baseCurrency),
    [query, ratesFromHkd, baseCurrency],
  );

  const navAndActionItems = useMemo<CommandSearchItem[]>(() => {
    const items: CommandSearchItem[] = [
      { id: 'nav:now', kind: 'nav', tab: 'now', title: t(lang, 'nav.now'), subtitle: t(lang, 'now.title'), badge: 'Live', keywords: 'now today live walk dashboard' },
      { id: 'act:vault', kind: 'action', actionId: 'vault', title: t(lang, 'vault.menuBtn'), subtitle: t(lang, 'vault.subtitle'), badge: 'AES', keywords: 'vault pin ticket qr pdf boarding pass passport' },
      { id: 'nav:itinerary', kind: 'nav', tab: 'itinerary', title: t(lang, 'nav.itinerary'), badge: 'Tab', keywords: 'schedule timeline plan day' },
      { id: 'nav:aviation', kind: 'nav', tab: 'aviation', title: t(lang, 'nav.aviation'), badge: 'Tab', keywords: 'flight airport radar iata' },
      { id: 'nav:guide', kind: 'nav', tab: 'guide', title: t(lang, 'nav.guide'), badge: 'Tab', keywords: 'sos emergency police phrase culture' },
      { id: 'nav:gourmet', kind: 'nav', tab: 'gourmet', title: t(lang, 'nav.gourmet'), badge: 'Tab', keywords: 'food restaurant ramen tabelog' },
      { id: 'nav:expenses', kind: 'nav', tab: 'expenses', title: t(lang, 'nav.expenses'), badge: 'Tab', keywords: 'money budget split receipt ocr' },
      { id: 'nav:passport', kind: 'nav', tab: 'passport', title: t(lang, 'nav.passport'), badge: 'Tab', keywords: 'stamp globe memories photo' },
      { id: 'nav:packing', kind: 'nav', tab: 'packing', title: t(lang, 'nav.packing'), badge: 'Tab', keywords: 'luggage checklist pack' },
      { id: 'nav:tools', kind: 'nav', tab: 'tools', title: t(lang, 'nav.tools'), badge: 'Tab', keywords: 'fx currency tax free' },
      { id: 'nav:rail', kind: 'nav', tab: 'rail', title: t(lang, 'nav.rail'), badge: 'JP', keywords: 'jr shinkansen train station' },
      { id: 'nav:summary', kind: 'nav', tab: 'summary', title: t(lang, 'nav.summary'), badge: 'Tab', keywords: 'pdf ics export overview' },
      { id: 'act:offline', kind: 'action', actionId: 'offline', title: t(lang, 'offline.menuBtn'), subtitle: t(lang, 'offline.subtitle'), badge: 'PWA', keywords: 'offline readiness preload cache' },
      { id: 'act:theme-dark', kind: 'action', actionId: 'theme:dark', title: `${t(lang, 'theme.label')}: ${t(lang, 'theme.dark')}`, badge: themeMode === 'dark' ? '✓' : 'Dark', keywords: 'dark mode night' },
      { id: 'act:theme-light', kind: 'action', actionId: 'theme:light', title: `${t(lang, 'theme.label')}: ${t(lang, 'theme.light')}`, badge: themeMode === 'light' ? '✓' : 'Light', keywords: 'light mode day' },
      { id: 'act:theme-system', kind: 'action', actionId: 'theme:system', title: `${t(lang, 'theme.label')}: ${t(lang, 'theme.system')}`, badge: themeMode === 'system' ? '✓' : 'Auto', keywords: 'system auto theme' },
      { id: 'act:new-trip', kind: 'action', actionId: 'new-trip', title: t(lang, 'trip.newTrip'), keywords: 'create trip' },
      { id: 'act:snapshots', kind: 'action', actionId: 'snapshots', title: t(lang, 'nav.snapshots'), keywords: 'history version rollback' },
      { id: 'act:share-trip', kind: 'action', actionId: 'share-trip', title: t(lang, 'share.title'), keywords: 'qr link collaborate' },
      { id: 'act:export-json', kind: 'action', actionId: 'export-json', title: t(lang, 'trip.backupJson'), keywords: 'backup download json' },
      { id: 'act:globe', kind: 'action', actionId: 'globe', title: t(lang, 'passport.openGlobeBtn'), keywords: '3d world map' },
      { id: 'act:replay', kind: 'action', actionId: 'replay', title: t(lang, 'replay.startBtn'), keywords: 'fly animation video' },
    ];
    if (canUndo) {
      items.unshift({
        id: 'act:undo',
        kind: 'action',
        actionId: 'undo',
        title: t(lang, 'undo.undoBtn'),
        badge: '⌘Z',
        keywords: 'undo revert ctrl+z',
      });
    }
    if (canRedo) {
      items.unshift({
        id: 'act:redo',
        kind: 'action',
        actionId: 'redo',
        title: t(lang, 'undo.redoBtn'),
        badge: '⌘⇧Z',
        keywords: 'redo ctrl+shift+z',
      });
    }
    return items;
  }, [lang, themeMode, canUndo, canRedo]);

  const results = useMemo(
    () =>
      searchCommandPaletteItems({
        query,
        lang,
        activeTrip,
        trips,
        navAndActionItems,
        airports,
        countries,
        limit: 24,
      }),
    [query, lang, activeTrip, trips, navAndActionItems, airports, countries],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const executeItem = (item: CommandSearchItem): void => {
    onClose();
    if (item.kind === 'nav' && item.tab) {
      onSelectTab(item.tab);
      return;
    }
    if (item.kind === 'stop' && item.stopId !== undefined && item.dayIndex !== undefined) {
      onFocusStop(item.stopId, item.dayIndex, item.lat, item.lng);
      return;
    }
    if (item.kind === 'trip' && item.tripId) {
      onSelectTrip(item.tripId);
      return;
    }
    if (item.kind === 'airport' && item.airportCode) {
      onSelectAirport(item.airportCode);
      return;
    }
    if (item.kind === 'country' && item.countryCode) {
      onSelectGuideCountry(item.countryCode);
      return;
    }
    switch (item.actionId) {
      case 'vault':
        onOpenVault();
        break;
      case 'offline':
        onOpenOfflineChecker();
        break;
      case 'theme:dark':
        onChangeTheme('dark');
        break;
      case 'theme:light':
        onChangeTheme('light');
        break;
      case 'theme:system':
        onChangeTheme('system');
        break;
      case 'undo':
        onUndo();
        break;
      case 'redo':
        onRedo();
        break;
      case 'new-trip':
        onNewTrip();
        break;
      case 'snapshots':
        onOpenSnapshots();
        break;
      case 'share-trip':
        onOpenShareTrip();
        break;
      case 'export-json':
        onExportJson();
        break;
      case 'globe':
        onToggleGlobe();
        break;
      case 'replay':
        onStartReplay();
        break;
      default:
        break;
    }
  };

  const renderIcon = (item: CommandSearchItem) => {
    if (item.kind === 'stop') return <MapPin size={15} />;
    if (item.kind === 'trip') return <Globe size={15} />;
    if (item.kind === 'airport') return <Plane size={15} />;
    if (item.kind === 'country') return <Compass size={15} />;
    if (item.tab === 'now') return <Radio size={15} />;
    if (item.tab === 'itinerary') return <Calendar size={15} />;
    if (item.tab === 'aviation') return <Plane size={15} />;
    if (item.tab === 'guide') return <Compass size={15} />;
    if (item.tab === 'gourmet') return <Utensils size={15} />;
    if (item.tab === 'expenses') return <Wallet size={15} />;
    if (item.tab === 'passport') return <Stamp size={15} />;
    if (item.tab === 'packing') return <Briefcase size={15} />;
    if (item.tab === 'tools') return <Coins size={15} />;
    if (item.tab === 'rail') return <TrainFront size={15} />;
    if (item.tab === 'summary') return <FileSpreadsheet size={15} />;
    if (item.actionId === 'vault') return <Lock size={15} />;
    if (item.actionId === 'offline') return <ShieldCheck size={15} />;
    if (item.actionId === 'theme:dark') return <Moon size={15} />;
    if (item.actionId === 'theme:light') return <Sun size={15} />;
    if (item.actionId === 'theme:system') return <Monitor size={15} />;
    if (item.actionId === 'undo') return <Undo2 size={15} />;
    if (item.actionId === 'redo') return <Redo2 size={15} />;
    if (item.actionId === 'new-trip') return <Plus size={15} />;
    if (item.actionId === 'snapshots') return <History size={15} />;
    if (item.actionId === 'share-trip') return <Share2 size={15} />;
    if (item.actionId === 'export-json') return <Download size={15} />;
    if (item.actionId === 'replay') return <Play size={15} />;
    return <Globe size={15} />;
  };

  return createPortal(
    <div className="cmd-palette-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        id="command-palette-modal"
        className="cmd-palette-card"
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'cmd.title')}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((idx) => (results.length ? (idx + 1) % results.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((idx) => (results.length ? (idx - 1 + results.length) % results.length : 0));
          } else if (e.key === 'Enter' && results[activeIndex]) {
            e.preventDefault();
            executeItem(results[activeIndex]);
          }
        }}
      >
        <div className="cmd-palette-input-row">
          <Search size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            id="command-palette-input"
            type="text"
            className="cmd-palette-input"
            data-autofocus="true"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(lang, 'cmd.placeholder')}
            aria-label={t(lang, 'cmd.placeholder')}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 26, height: 26 }}
              onClick={() => setQuery('')}
              aria-label={t(lang, 'common.close')}
            >
              <X size={13} />
            </button>
          )}
          <span className="cmd-palette-kbd desktop-only">ESC</span>
        </div>

        <div className="cmd-palette-list" role="listbox" aria-label={t(lang, 'cmd.results')}>
          {fxCalc && (
            <div className="cmd-palette-fx-card" id="command-palette-fx-result">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--info-text)' }}>
                  <Coins size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'cmd.fxInstant')} · <span className="num">{formatMoney(fxCalc.amount, fxCalc.from)}</span>
                </span>
                <span className="tag tag-blue">{fxCalc.from}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {fxCalc.targets.map((tgt) => (
                  <div
                    key={tgt.code}
                    style={{
                      padding: '5px 9px',
                      borderRadius: 8,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-light)',
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', marginRight: 5, fontSize: 11 }}>{tgt.code}</span>
                    <span className="num" style={{ color: 'var(--text-primary)' }}>
                      {formatMoney(tgt.value, tgt.code)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {results.length === 0 && !fxCalc && (
            <div style={{ padding: '26px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {t(lang, 'cmd.noResults')}
            </div>
          )}

          {results.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`cmd-palette-item ${idx === activeIndex ? 'active' : ''}`}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => executeItem(item)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span style={{ color: 'var(--accent-text)', display: 'inline-flex', flexShrink: 0 }}>
                  {renderIcon(item)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </div>
              {item.badge && <span className="tag tag-blue num">{item.badge}</span>}
            </button>
          ))}
        </div>

        <div className="cmd-palette-footer">
          <span>{t(lang, 'cmd.tipFx')}</span>
          <span className="desktop-only" style={{ display: 'inline-flex', gap: 6 }}>
            <span className="cmd-palette-kbd">↑↓</span>
            <span className="cmd-palette-kbd">↵</span>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
