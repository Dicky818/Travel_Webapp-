import { useRef, useState } from 'react';
import { BookOpen, History, Sparkles, X } from 'lucide-react';
import {
  APP_RELEASE_DATE,
  APP_VERSION,
  CHANGELOG_RELEASES,
  QUICK_GUIDE_SECTIONS,
  type ChangelogItemType,
} from '../data/changelogData';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode } from '../types/travel';
import { pickLocalized, t } from '../utils/i18n';

type ChangelogTab = 'changelog' | 'guide';
type ChangelogFilterType = 'all' | ChangelogItemType;

const FILTER_TYPES: readonly ChangelogFilterType[] = ['all', 'feat', 'improve', 'fix'];

const BADGE_STYLE: Record<ChangelogItemType, string> = {
  feat: 'tag-green',
  improve: 'tag-blue',
  fix: 'tag-amber',
};

export interface ChangelogModalProps {
  lang: LangCode;
  isOpen: boolean;
  onClose?: () => void;
}

export default function ChangelogModal({ lang, isOpen, onClose }: ChangelogModalProps) {
  const [tab, setTab] = useState<ChangelogTab>('changelog');
  const [filterType, setFilterType] = useState<ChangelogFilterType>('all');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--accent-text)" />
            <div>
              <strong style={{ fontSize: 14 }}>{t(lang, 'changelog.title')}</strong>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                {APP_VERSION} · {APP_RELEASE_DATE}
              </div>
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
                {FILTER_TYPES.map((ft) => (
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
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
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
