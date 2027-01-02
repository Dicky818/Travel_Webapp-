import { useRef, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Coins,
  Compass,
  FileSpreadsheet,
  History,
  Lock,
  Map,
  Monitor,
  Moon,
  MoreHorizontal,
  Plane,
  Radio,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  TrainFront,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { ActiveTabId, LangCode, MobileViewMode, ThemeMode } from '../types/travel';
import { t } from '../utils/i18n';

const MORE_DRAWER_TABS: readonly ActiveTabId[] = [
  'now',
  'passport',
  'gourmet',
  'expenses',
  'packing',
  'tools',
  'rail',
  'summary',
];

export interface MobileBottomNavProps {
  lang: LangCode;
  activeTab: ActiveTabId;
  mobileView: MobileViewMode;
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  onOpenOfflineChecker: () => void;
  onOpenVault: () => void;
  onSelectMobileView: (view: MobileViewMode) => void;
  onSelectTab: (tabId: ActiveTabId) => void;
  onOpenSnapshots: () => void;
  onOpenChangelog: () => void;
}

export default function MobileBottomNav({
  lang,
  activeTab,
  mobileView,
  themeMode,
  onCycleTheme,
  onOpenOfflineChecker,
  onOpenVault,
  onSelectMobileView,
  onSelectTab,
  onOpenSnapshots,
  onOpenChangelog,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(moreOpen, () => setMoreOpen(false), drawerRef);

  const isTab = (tabId: ActiveTabId): boolean => mobileView === 'panel' && activeTab === tabId;

  const openPanelTab = (tabId: ActiveTabId): void => {
    onSelectTab(tabId);
    onSelectMobileView('panel');
    setMoreOpen(false);
  };

  const themeLabel =
    themeMode === 'dark'
      ? t(lang, 'theme.dark')
      : themeMode === 'light'
        ? t(lang, 'theme.light')
        : t(lang, 'theme.system');

  return (
    <>
      {moreOpen && (
        <div className="drawer-backdrop" onClick={() => setMoreOpen(false)}>
          <div
            ref={drawerRef}
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t(lang, 'nav.more')}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-header">
              <strong>{t(lang, 'nav.more')}</strong>
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setMoreOpen(false)}
                aria-label={t(lang, 'common.close')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="drawer-body">
              <div className="grid-2">
                <button
                  type="button"
                  id="mobile-more-now-btn"
                  className={`btn ${isTab('now') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('now')}
                >
                  <Radio size={16} style={{ color: isTab('now') ? '#ffffff' : 'var(--live-green)' }} />
                  <span>{t(lang, 'nav.now')}</span>
                </button>
                <button
                  type="button"
                  id="mobile-more-vault-btn"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenVault();
                  }}
                >
                  <Lock size={16} style={{ color: 'var(--warn-amber)' }} />
                  <span>{t(lang, 'vault.menuBtn')}</span>
                </button>
                <button
                  type="button"
                  id="mobile-more-passport-btn"
                  className={`btn ${isTab('passport') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('passport')}
                >
                  <Stamp size={16} />
                  <span>{t(lang, 'nav.passport')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('gourmet') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('gourmet')}
                >
                  <Utensils size={16} />
                  <span>{t(lang, 'nav.gourmet')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('expenses') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('expenses')}
                >
                  <Wallet size={16} />
                  <span>{t(lang, 'nav.expenses')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('packing') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('packing')}
                >
                  <Briefcase size={16} />
                  <span>{t(lang, 'nav.packing')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('tools') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('tools')}
                >
                  <Coins size={16} />
                  <span>{t(lang, 'nav.tools')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('rail') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('rail')}
                >
                  <TrainFront size={16} />
                  <span>{t(lang, 'nav.rail')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${isTab('summary') ? 'btn-primary' : ''}`}
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => openPanelTab('summary')}
                >
                  <FileSpreadsheet size={16} />
                  <span>{t(lang, 'nav.summary')}</span>
                </button>
                <button
                  type="button"
                  id="mobile-more-offline-btn"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenOfflineChecker();
                  }}
                >
                  <ShieldCheck size={16} style={{ color: 'var(--live-green)' }} />
                  <span>{t(lang, 'offline.menuBtn')}</span>
                </button>
                <button
                  type="button"
                  id="mobile-more-theme-btn"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={onCycleTheme}
                >
                  {themeMode === 'dark' ? (
                    <Moon size={16} />
                  ) : themeMode === 'light' ? (
                    <Sun size={16} />
                  ) : (
                    <Monitor size={16} />
                  )}
                  <span>{themeLabel}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenSnapshots();
                  }}
                >
                  <History size={16} />
                  <span>{t(lang, 'nav.snapshots')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenChangelog();
                  }}
                >
                  <Sparkles size={16} />
                  <span>{t(lang, 'nav.changelog')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <nav className="mobile-bottom-nav" aria-label="Mobile single-hand navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${isTab('itinerary') ? 'active' : ''}`}
          onClick={() => {
            onSelectTab('itinerary');
            onSelectMobileView('panel');
          }}
        >
          <Calendar size={18} />
          <span>{t(lang, 'nav.itinerary')}</span>
        </button>

        <button
          type="button"
          id="mobile-nav-map"
          className={`mobile-nav-btn ${mobileView === 'map' ? 'active' : ''}`}
          onClick={() => onSelectMobileView('map')}
        >
          <Map size={18} />
          <span>{t(lang, 'nav.map')}</span>
        </button>

        <button
          type="button"
          id="mobile-nav-aviation"
          className={`mobile-nav-btn ${isTab('aviation') ? 'active' : ''}`}
          onClick={() => {
            onSelectTab('aviation');
            onSelectMobileView('panel');
          }}
        >
          <Plane size={18} />
          <span>{t(lang, 'nav.aviationShort')}</span>
        </button>

        <button
          type="button"
          id="mobile-nav-guide"
          className={`mobile-nav-btn ${isTab('guide') ? 'active' : ''}`}
          onClick={() => {
            onSelectTab('guide');
            onSelectMobileView('panel');
          }}
        >
          <Compass size={18} />
          <span>{t(lang, 'nav.guideShort')}</span>
        </button>

        <button
          type="button"
          id="mobile-nav-more"
          className={`mobile-nav-btn ${moreOpen || (mobileView === 'panel' && MORE_DRAWER_TABS.includes(activeTab)) ? 'active' : ''}`}
          onClick={() => setMoreOpen(true)}
        >
          <MoreHorizontal size={18} />
          <span>{t(lang, 'nav.more')}</span>
        </button>
      </nav>
    </>
  );
}
