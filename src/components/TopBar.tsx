import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  Calendar,
  ChevronDown,
  Coins,
  Compass,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  History,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Pencil,
  Plane,
  Plus,
  Radio,
  Redo2,
  Search,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  TrainFront,
  Trash2,
  Undo2,
  Upload,
  Utensils,
  Wallet,
  Wrench,
} from 'lucide-react';
import { APP_VERSION } from '../data/appVersion';
import type { ActiveTabId, LangCode, ThemeMode, Trip } from '../types/travel';
import { LANG_LABELS, LANG_SHORT, SUPPORTED_LANGS, t } from '../utils/i18n';

interface DesktopTabMeta {
  id: ActiveTabId;
  icon: LucideIcon;
  key: string;
  jpBadge?: boolean;
}

const PRIMARY_DESKTOP_TABS: readonly DesktopTabMeta[] = [
  { id: 'itinerary', icon: Calendar, key: 'nav.itinerary' },
  { id: 'aviation', icon: Plane, key: 'nav.aviation' },
  { id: 'guide', icon: Compass, key: 'nav.guide' },
  { id: 'gourmet', icon: Utensils, key: 'nav.gourmet' },
  { id: 'expenses', icon: Wallet, key: 'nav.expenses' },
];

const TOOLBOX_TABS: readonly DesktopTabMeta[] = [
  { id: 'passport', icon: Stamp, key: 'nav.passport' },
  { id: 'packing', icon: Briefcase, key: 'nav.packing' },
  { id: 'tools', icon: Coins, key: 'nav.tools' },
  { id: 'rail', icon: TrainFront, key: 'nav.rail', jpBadge: true },
  { id: 'summary', icon: FileSpreadsheet, key: 'nav.summary' },
];

export interface TopBarProps {
  lang: LangCode;
  onChangeLang: (code: LangCode) => void;
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  onOpenCommandPalette: () => void;
  onOpenOfflineChecker: () => void;
  onOpenVault: () => void;
  isInTrip?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  trips: Trip[];
  activeTrip: Trip | null | undefined;
  onSelectTrip: (tripId: string) => void;
  onNewTrip: () => void;
  onEditTrip: () => void;
  onDuplicateTrip: () => void;
  onDeleteTrip: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onOpenSync?: () => void;
  activeTab: ActiveTabId;
  onSelectTab: (tabId: ActiveTabId) => void;
  panelExpanded: boolean;
  onToggleExpand: () => void;
  onOpenSnapshots: () => void;
  onOpenChangelog: () => void;
}

export default function TopBar({
  lang,
  onChangeLang,
  themeMode,
  onCycleTheme,
  onOpenCommandPalette,
  onOpenOfflineChecker,
  onOpenVault,
  isInTrip = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  trips,
  activeTrip,
  onSelectTrip,
  onNewTrip,
  onEditTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onExportJson,
  onImportJsonFile,
  onOpenSync,
  activeTab,
  onSelectTab,
  panelExpanded,
  onToggleExpand,
  onOpenSnapshots,
  onOpenChangelog,
}: TopBarProps) {
  const [tripMenuOpen, setTripMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const tripMenuRef = useRef<HTMLDivElement | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeToolboxTab = TOOLBOX_TABS.find((item) => item.id === activeTab) || null;
  const isJapanTrip = String(activeTrip?.country || 'JP').toUpperCase() === 'JP';
  const themeLabel =
    themeMode === 'dark'
      ? t(lang, 'theme.dark')
      : themeMode === 'light'
        ? t(lang, 'theme.light')
        : t(lang, 'theme.system');

  useEffect(() => {
    const onDocClick = (e: MouseEvent): void => {
      const target = e.target as Node | null;
      if (tripMenuRef.current && target && !tripMenuRef.current.contains(target)) {
        setTripMenuOpen(false);
      }
      if (toolsMenuRef.current && target && !toolsMenuRef.current.contains(target)) {
        setToolsMenuOpen(false);
      }
      if (langMenuRef.current && target && !langMenuRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="topbar">
      <div className="brand-group">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Globe size={17} />
          </div>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <h1 className="brand-title">{t(lang, 'app.title')}</h1>
            <div className="brand-subtitle">{t(lang, 'app.subtitle')}</div>
          </div>
        </div>

        <div className="dropdown-wrap" ref={tripMenuRef}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setTripMenuOpen((v) => !v)}
            title={t(lang, 'trip.switchTrip')}
            id="trip-switcher-btn"
            aria-expanded={tripMenuOpen}
          >
            <span className="trip-switcher-label">
              {activeTrip?.title || t(lang, 'trip.switchTrip')}
            </span>
            <ChevronDown size={13} />
          </button>

          {tripMenuOpen && (
            <div className="dropdown-menu">
              {trips.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  className={`dropdown-item ${tr.id === activeTrip?.id ? 'active' : ''}`}
                  onClick={() => {
                    onSelectTrip(tr.id);
                    setTripMenuOpen(false);
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tr.title}</span>
                  <span className="tag tag-blue num">
                    {(tr.country || 'JP').toUpperCase()} · {tr.days?.length || 0}D
                  </span>
                </button>
              ))}
              <div className="dropdown-divider" />
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setTripMenuOpen(false);
                  onNewTrip();
                }}
              >
                <span>
                  <Plus size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.newTrip')}
                </span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setTripMenuOpen(false);
                  onEditTrip();
                }}
              >
                <span>
                  <Pencil size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.editTrip')}
                </span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setTripMenuOpen(false);
                  onDuplicateTrip();
                }}
              >
                <span>
                  <Copy size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.duplicateTrip')}
                </span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                style={{ color: 'var(--danger-red)' }}
                onClick={() => {
                  setTripMenuOpen(false);
                  onDeleteTrip();
                }}
              >
                <span>
                  <Trash2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.deleteTrip')}
                </span>
              </button>
              <div className="dropdown-divider" />
              <button
                type="button"
                id="open-private-sync-btn"
                className="dropdown-item"
                onClick={() => {
                  setTripMenuOpen(false);
                  onOpenSync?.();
                }}
              >
                <span>
                  <Lock size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'sync.menuBtn')}
                </span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setTripMenuOpen(false);
                  onExportJson();
                }}
              >
                <span>
                  <Download size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.backupJson')}
                </span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
              >
                <span>
                  <Upload size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'trip.restoreJson')}
                </span>
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJsonFile(file);
              e.target.value = '';
              setTripMenuOpen(false);
            }}
          />
        </div>
      </div>

      <nav className="nav-tabs desktop-only" aria-label="Main navigation">
        <button
          type="button"
          id="nav-tab-now"
          className={`nav-tab nav-tab-now ${activeTab === 'now' ? 'active' : ''}`}
          onClick={() => onSelectTab('now')}
          title={t(lang, 'now.title')}
        >
          <Radio size={13} style={{ color: isInTrip ? 'var(--live-green)' : undefined }} />
          <span>{t(lang, 'nav.now')}</span>
        </button>

        {PRIMARY_DESKTOP_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`nav-tab-${item.id}`}
              className={`nav-tab ${active ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={14} />
              <span>{t(lang, item.key)}</span>
            </button>
          );
        })}

        <div className="dropdown-wrap" ref={toolsMenuRef}>
          <button
            type="button"
            id="nav-tab-toolbox"
            className={`nav-tab ${activeToolboxTab ? 'active' : ''}`}
            onClick={() => setToolsMenuOpen((v) => !v)}
            aria-expanded={toolsMenuOpen}
          >
            {activeToolboxTab ? <activeToolboxTab.icon size={14} /> : <Wrench size={14} />}
            <span>
              {activeToolboxTab ? t(lang, activeToolboxTab.key) : t(lang, 'nav.toolbox')}
            </span>
            <ChevronDown size={12} />
          </button>

          {toolsMenuOpen && (
            <div className="dropdown-menu right" style={{ minWidth: 215 }}>
              {TOOLBOX_TABS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`nav-tab-${item.id}`}
                    className={`dropdown-item ${active ? 'active' : ''}`}
                    onClick={() => {
                      onSelectTab(item.id);
                      setToolsMenuOpen(false);
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Icon size={14} />
                      <span>{t(lang, item.key)}</span>
                    </span>
                    {item.jpBadge && isJapanTrip && <span className="tag tag-blue">JP</span>}
                  </button>
                );
              })}
              <div className="dropdown-divider" />
              <button
                type="button"
                id="nav-vault-btn"
                className="dropdown-item"
                onClick={() => {
                  setToolsMenuOpen(false);
                  onOpenVault();
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <Lock size={14} style={{ color: 'var(--warn-amber)' }} />
                  <span>{t(lang, 'vault.menuBtn')}</span>
                </span>
                <span className="tag tag-amber">AES</span>
              </button>
              <button
                type="button"
                id="nav-offline-readiness-btn"
                className="dropdown-item"
                onClick={() => {
                  setToolsMenuOpen(false);
                  onOpenOfflineChecker();
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <ShieldCheck size={14} style={{ color: 'var(--live-green)' }} />
                  <span>{t(lang, 'offline.menuBtn')}</span>
                </span>
                <span className="tag tag-green">PWA</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      <div className="topbar-actions">
        <button
          type="button"
          id="cmd-palette-trigger-btn"
          className="btn btn-sm topbar-cmd-btn"
          onClick={onOpenCommandPalette}
          title={`${t(lang, 'cmd.trigger')} (⌘K / Ctrl+K)`}
          aria-label={t(lang, 'cmd.trigger')}
        >
          <Search size={13} />
          <span className="cmd-palette-kbd wide-desktop-only">⌘K</span>
        </button>

        {(canUndo || canRedo) && (
          <div className="desktop-only" style={{ display: 'inline-flex', gap: 3 }}>
            <button
              type="button"
              id="topbar-undo-btn"
              className="btn btn-sm"
              disabled={!canUndo}
              onClick={onUndo}
              title={`${t(lang, 'undo.undoBtn')} (⌘Z)`}
              aria-label={t(lang, 'undo.undoBtn')}
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              id="topbar-redo-btn"
              className="btn btn-sm"
              disabled={!canRedo}
              onClick={onRedo}
              title={`${t(lang, 'undo.redoBtn')} (⌘⇧Z)`}
              aria-label={t(lang, 'undo.redoBtn')}
            >
              <Redo2 size={13} />
            </button>
          </div>
        )}

        <button
          type="button"
          id="theme-switcher-btn"
          className="btn btn-sm"
          onClick={onCycleTheme}
          title={`${t(lang, 'theme.switchTooltip')} (${themeLabel})`}
          aria-label={`${t(lang, 'theme.label')}: ${themeLabel}`}
        >
          {themeMode === 'dark' ? (
            <Moon size={13} />
          ) : themeMode === 'light' ? (
            <Sun size={13} />
          ) : (
            <Monitor size={13} />
          )}
        </button>

        <button
          type="button"
          className="btn btn-sm desktop-only"
          onClick={onToggleExpand}
          title={panelExpanded ? t(lang, 'nav.splitView') : t(lang, 'nav.expandPanel')}
          aria-label={panelExpanded ? t(lang, 'nav.splitView') : t(lang, 'nav.expandPanel')}
        >
          {panelExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          <span className="wide-desktop-only">
            {panelExpanded ? t(lang, 'nav.splitView') : t(lang, 'nav.expandPanel')}
          </span>
        </button>

        <button
          type="button"
          id="open-snapshots-btn"
          className="btn btn-sm desktop-only"
          onClick={onOpenSnapshots}
          title={t(lang, 'nav.snapshots')}
        >
          <History size={13} />
          <span className="wide-desktop-only">{t(lang, 'nav.snapshots')}</span>
          <span className="tag tag-blue num">{activeTrip?.snapshots?.length || 0}</span>
        </button>

        <button
          type="button"
          id="open-changelog-btn"
          className="btn btn-sm desktop-only"
          onClick={onOpenChangelog}
          title={t(lang, 'nav.changelog')}
        >
          <Sparkles size={13} />
          <span className="num">{APP_VERSION}</span>
        </button>

        <div className="dropdown-wrap" ref={langMenuRef}>
          <button
            type="button"
            id="lang-switcher-btn"
            className="btn btn-sm"
            onClick={() => setLangMenuOpen((v) => !v)}
            aria-expanded={langMenuOpen}
            aria-label="Language"
          >
            <Globe size={13} />
            <span>{LANG_SHORT[lang]}</span>
          </button>
          {langMenuOpen && (
            <div className="dropdown-menu right" style={{ minWidth: 165 }}>
              {SUPPORTED_LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  id={`lang-option-${code}`}
                  className={`dropdown-item ${lang === code ? 'active' : ''}`}
                  onClick={() => {
                    onChangeLang(code);
                    setLangMenuOpen(false);
                  }}
                >
                  <span>{LANG_LABELS[code]}</span>
                  <span className="tag">{LANG_SHORT[code]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
