import { useState } from 'react';
import {
  Briefcase,
  Calendar,
  Coins,
  FileSpreadsheet,
  History,
  Map,
  MoreHorizontal,
  Sparkles,
  TrainFront,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { t } from '../utils/i18n';

export default function MobileBottomNav({
  lang,
  activeTab,
  mobileView,
  onSelectMobileView,
  onSelectTab,
  onOpenSnapshots,
  onOpenChangelog,
}) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isTab = (tabId) => mobileView === 'panel' && activeTab === tabId;

  return (
    <>
      {moreOpen && (
        <div className="drawer-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <strong>{t(lang, 'nav.more')}</strong>
              <button type="button" className="btn btn-icon" onClick={() => setMoreOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="drawer-body">
              <div className="grid-2">
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    onSelectTab('rail');
                    onSelectMobileView('panel');
                    setMoreOpen(false);
                  }}
                >
                  <TrainFront size={16} />
                  <span>{t(lang, 'nav.rail')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    onSelectTab('packing');
                    onSelectMobileView('panel');
                    setMoreOpen(false);
                  }}
                >
                  <Briefcase size={16} />
                  <span>{t(lang, 'nav.packing')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    onSelectTab('tools');
                    onSelectMobileView('panel');
                    setMoreOpen(false);
                  }}
                >
                  <Coins size={16} />
                  <span>{t(lang, 'nav.tools')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '12px 10px', justifyContent: 'flex-start' }}
                  onClick={() => {
                    onSelectTab('summary');
                    onSelectMobileView('panel');
                    setMoreOpen(false);
                  }}
                >
                  <FileSpreadsheet size={16} />
                  <span>{t(lang, 'nav.summary')}</span>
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
          className={`mobile-nav-btn ${isTab('gourmet') ? 'active' : ''}`}
          onClick={() => {
            onSelectTab('gourmet');
            onSelectMobileView('panel');
          }}
        >
          <Utensils size={18} />
          <span>{t(lang, 'nav.gourmet')}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${isTab('expenses') ? 'active' : ''}`}
          onClick={() => {
            onSelectTab('expenses');
            onSelectMobileView('panel');
          }}
        >
          <Wallet size={18} />
          <span>{t(lang, 'nav.expenses')}</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${moreOpen || (mobileView === 'panel' && ['rail', 'packing', 'tools', 'summary'].includes(activeTab)) ? 'active' : ''}`}
          onClick={() => setMoreOpen(true)}
        >
          <MoreHorizontal size={18} />
          <span>{t(lang, 'nav.more')}</span>
        </button>
      </nav>
    </>
  );
}
