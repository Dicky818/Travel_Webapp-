import { useEffect, useState } from 'react';
import { BookOpen, History, Sparkles, X } from 'lucide-react';
import {
  APP_RELEASE_DATE,
  APP_VERSION,
  CHANGELOG_RELEASES,
  QUICK_GUIDE_SECTIONS,
} from '../data/changelogData';
import { pickLocalized, t } from '../utils/i18n';

const BADGE_STYLE = {
  feat: 'tag-green',
  improve: 'tag-blue',
  fix: 'tag-amber',
};

export default function ChangelogModal({ lang, isOpen, onClose }) {
  const [tab, setTab] = useState('changelog');
  const [filterType, setFilterType] = useState('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="#0b5cab" />
            <div>
              <strong style={{ fontSize: 14 }}>{t(lang, 'changelog.title')}</strong>
              <div style={{ fontSize: 11, color: '#64748b' }} className="num">
                {APP_VERSION} · {APP_RELEASE_DATE}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="pill-row" style={{ justifyContent: 'space-between' }}>
            <div className="pill-row">
              <button
                type="button"
                className={`pill-btn ${tab === 'changelog' ? 'active' : ''}`}
                onClick={() => setTab('changelog')}
              >
                <History size={13} />
                <span>{t(lang, 'changelog.tabChangelog')}</span>
              </button>
              <button
                type="button"
                className={`pill-btn ${tab === 'guide' ? 'active' : ''}`}
                onClick={() => setTab('guide')}
              >
                <BookOpen size={13} />
                <span>{t(lang, 'changelog.tabGuide')}</span>
              </button>
            </div>

            {tab === 'changelog' && (
              <div className="pill-row">
                {['all', 'feat', 'improve', 'fix'].map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    className={`pill-btn ${filterType === ft ? 'active' : ''}`}
                    onClick={() => setFilterType(ft)}
                  >
                    {ft === 'all' ? t(lang, 'changelog.filterAll') : t(lang, `changelog.${ft}`)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === 'changelog' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {CHANGELOG_RELEASES.map((rel) => {
                const items =
                  filterType === 'all'
                    ? rel.items
                    : rel.items.filter((it) => it.type === filterType);
                return (
                  <div key={rel.version} className="panel-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{pickLocalized(rel.title, lang)}</strong>
                      <span className="tag tag-blue num">
                        {rel.version} · {rel.date}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {items.map((item, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                            fontSize: 12.5,
                            lineHeight: 1.5,
                          }}
                        >
                          <span className={`tag ${BADGE_STYLE[item.type] || 'tag-blue'}`}>
                            {t(lang, `changelog.${item.type}`)}
                          </span>
                          <span>{pickLocalized(item.text, lang)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {QUICK_GUIDE_SECTIONS.map((sec, idx) => (
                <div key={idx} className="panel-card">
                  <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 4 }}>
                    {pickLocalized(sec.title, lang)}
                  </strong>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#334155', lineHeight: 1.55 }}>
                    {pickLocalized(sec.body, lang)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
