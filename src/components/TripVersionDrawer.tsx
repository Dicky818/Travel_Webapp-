import { useRef, useState, type FormEvent } from 'react';
import { History, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { formatMoney } from '../utils/currency';
import { t } from '../utils/i18n';
import { diffSnapshots } from '../utils/snapshots';

export interface TripVersionDrawerProps {
  lang: LangCode;
  isOpen: boolean;
  trip: Trip | null | undefined;
  ratesFromHkd?: Record<string, number>;
  onClose: () => void;
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
}

export default function TripVersionDrawer({
  lang,
  isOpen,
  trip,
  ratesFromHkd,
  onClose,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
}: TripVersionDrawerProps) {
  const [label, setLabel] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(Boolean(isOpen && trip), onClose, dialogRef);

  if (!isOpen || !trip) return null;

  const snapshots = trip.snapshots || [];

  const handleCreate = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    onCreateSnapshot(label.trim());
    setLabel('');
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="drawer-panel"
        id="trip-snapshots-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={17} color="var(--accent-text)" />
            <div>
              <strong style={{ fontSize: 14 }}>{t(lang, 'snapshots.title')}</strong>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{trip.title}</div>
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

        <div className="drawer-body">
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {t(lang, 'snapshots.subtitle')}
          </p>

          <form onSubmit={handleCreate} style={{ display: 'flex', gap: 6 }}>
            <input
              id="snapshot-label-input"
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t(lang, 'snapshots.createPlaceholder')}
            />
            <button type="submit" id="save-snapshot-btn" className="btn btn-primary">
              <Save size={14} />
              <span>{t(lang, 'snapshots.createBtn')}</span>
            </button>
          </form>

          {snapshots.length === 0 ? (
            <div className="panel-card" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t(lang, 'snapshots.empty')}
            </div>
          ) : (
            snapshots.map((snap) => {
              const diff = diffSnapshots(snap.payload, trip, ratesFromHkd);
              const dateStr = new Date(snap.createdAt).toLocaleString();
              return (
                <div key={snap.id} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <strong style={{ fontSize: 13 }}>{snap.label}</strong>
                      <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {dateStr} · {diff.oldStopCount} stops
                      </div>
                    </div>
                    {snap.auto && <span className="tag tag-amber">{t(lang, 'snapshots.autoTag')}</span>}
                  </div>

                  <div
                    style={{
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 7,
                      padding: '7px 9px',
                      fontSize: 11.5,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <strong style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {t(lang, 'snapshots.diffLabel')}
                    </strong>
                    {diff.addedStops.length === 0 && diff.removedStops.length === 0 ? (
                      <span style={{ color: 'var(--live-green)' }}>{t(lang, 'snapshots.noStopDiff')}</span>
                    ) : (
                      <>
                        {diff.addedStops.length > 0 && (
                          <span style={{ color: 'var(--live-green-text)' }}>
                            {t(lang, 'snapshots.added', { items: diff.addedStops.join('、') })}
                          </span>
                        )}
                        {diff.removedStops.length > 0 && (
                          <span style={{ color: 'var(--danger-red)' }}>
                            {t(lang, 'snapshots.removed', { items: diff.removedStops.join('、') })}
                          </span>
                        )}
                      </>
                    )}
                    <div className="num" style={{ color: 'var(--text-muted)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <span>
                        {t(lang, 'snapshots.daysDiff', {
                          delta: diff.daysDelta >= 0 ? `+${diff.daysDelta}` : diff.daysDelta,
                        })}
                      </span>
                      <span>
                        {t(lang, 'snapshots.spendDiff', {
                          delta: `${diff.spendDeltaHkd >= 0 ? '+' : ''}${formatMoney(diff.spendDeltaHkd, 'HKD')}`,
                        })}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteSnapshot(snap.id)}
                    >
                      <Trash2 size={12} />
                      <span>{t(lang, 'snapshots.deleteBtn')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onRestoreSnapshot(snap.id)}
                    >
                      <RotateCcw size={12} />
                      <span>{t(lang, 'snapshots.restoreBtn')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
