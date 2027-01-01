import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloudDownload, CloudUpload, FolderUp, GitMerge, Lock, ShieldCheck, X } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  loadSyncConfig,
  pullTripsFromPrivateRepo,
  pushStateToPrivateRepo,
  saveSyncConfig,
  type GitHubPullResult,
} from '../services/githubSyncApi';
import type { AppState, LangCode } from '../types/travel';
import { t } from '../utils/i18n';

export type PrivateSyncPullResult = GitHubPullResult;

export interface PrivateSyncModalProps {
  lang: LangCode;
  isOpen: boolean;
  appState: AppState;
  onClose: () => void;
  onApplyPullResult: (result: GitHubPullResult) => void;
  onImportMultipleFiles: (files: File[]) => void | Promise<void>;
  onNotify?: (message: string) => void;
}

export default function PrivateSyncModal({
  lang,
  isOpen,
  appState,
  onClose,
  onApplyPullResult,
  onImportMultipleFiles,
  onNotify,
}: PrivateSyncModalProps) {
  const [owner, setOwner] = useState('Dicky818');
  const [repo, setRepo] = useState('Travel_Webapp_Data');
  const [branch, setBranch] = useState('main');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const multiFileRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    const cfg = loadSyncConfig();
    setOwner(cfg.owner);
    setRepo(cfg.repo);
    setBranch(cfg.branch);
    setToken(cfg.token);
    setStatusMsg('');
  }, [isOpen]);

  if (!isOpen) return null;

  const persistCfg = (): void => {
    saveSyncConfig({
      owner: owner.trim(),
      repo: repo.trim(),
      branch: branch.trim() || 'main',
      token: token.trim(),
    });
  };

  const handlePull = async (): Promise<void> => {
    if (!owner.trim() || !repo.trim() || !token.trim()) {
      setStatusMsg(t(lang, 'sync.missingFields'));
      return;
    }
    persistCfg();
    setBusy(true);
    setStatusMsg('');
    try {
      const result = await pullTripsFromPrivateRepo({
        owner: owner.trim(),
        repo: repo.trim(),
        branch: branch.trim() || 'main',
        token: token.trim(),
      });
      onApplyPullResult(result);
      const msg = t(lang, 'sync.pullSuccess', { n: result.count });
      setStatusMsg(msg);
      onNotify?.(msg);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setStatusMsg(message || 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async (): Promise<void> => {
    if (!owner.trim() || !repo.trim() || !token.trim()) {
      setStatusMsg(t(lang, 'sync.missingFields'));
      return;
    }
    persistCfg();
    setBusy(true);
    setStatusMsg('');
    try {
      await pushStateToPrivateRepo({
        owner: owner.trim(),
        repo: repo.trim(),
        branch: branch.trim() || 'main',
        token: token.trim(),
        state: appState,
      });
      const msg = t(lang, 'sync.pushSuccess');
      setStatusMsg(msg);
      onNotify?.(msg);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setStatusMsg(message || 'Push failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCrdtSync = async (): Promise<void> => {
    if (!owner.trim() || !repo.trim() || !token.trim()) {
      setStatusMsg(t(lang, 'sync.missingFields'));
      return;
    }
    persistCfg();
    setBusy(true);
    setStatusMsg(t(lang, 'sync.crdtMerging'));
    try {
      const { syncWithGitHubCrdt } = await import('../services/yjsSync');
      const result = await syncWithGitHubCrdt({
        owner: owner.trim(),
        repo: repo.trim(),
        branch: branch.trim() || 'main',
        token: token.trim(),
        localState: appState,
      });
      onApplyPullResult({
        mode: 'full_state',
        state: result.mergedState,
        count: result.stats.tripsCount,
        customGourmet: [],
        savedGourmetIds: [],
        visitedGourmetIds: [],
      });
      const msg = t(lang, 'sync.crdtSuccess', {
        trips: result.stats.tripsCount,
        stops: result.stats.stopsCount,
        expenses: result.stats.expensesCount,
      });
      setStatusMsg(msg);
      onNotify?.(msg);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setStatusMsg(message || 'CRDT sync failed');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="modal-card"
        id="private-sync-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={16} color="var(--accent-text)" />
            <div>
              <strong style={{ fontSize: 14 }}>{t(lang, 'sync.title')}</strong>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t(lang, 'sync.subtitle')}</div>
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
          {/* Option 1: Multi-File Local JSON Import */}
          <div className="panel-card" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 13 }}>{t(lang, 'sync.localMultiTitle')}</strong>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t(lang, 'sync.localMultiDesc')}
                </div>
              </div>
              <button
                type="button"
                id="multi-import-json-btn"
                className="btn btn-sm btn-primary"
                onClick={() => multiFileRef.current?.click()}
              >
                <FolderUp size={13} />
                <span>{t(lang, 'sync.selectFiles')}</span>
              </button>
              <input
                ref={multiFileRef}
                type="file"
                accept=".json,application/json"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length) void onImportMultipleFiles(files);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Option 2: Private GitHub Repo Sync */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={15} color="var(--live-green)" />
              <strong style={{ fontSize: 13 }}>{t(lang, 'sync.ghTitle')}</strong>
            </div>
            <p style={{ margin: 0, fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {t(lang, 'sync.ghDesc')}
            </p>

            <div className="grid-3">
              <div>
                <label className="form-label">{t(lang, 'sync.owner')}</label>
                <input className="input" value={owner} onChange={(e) => setOwner(e.target.value)} />
              </div>
              <div>
                <label className="form-label">{t(lang, 'sync.repo')}</label>
                <input className="input" value={repo} onChange={(e) => setRepo(e.target.value)} />
              </div>
              <div>
                <label className="form-label">{t(lang, 'sync.branch')}</label>
                <input className="input" value={branch} onChange={(e) => setBranch(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="form-label">{t(lang, 'sync.tokenLabel')}</label>
              <input
                type="password"
                className="input num"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="github_pat_..."
              />
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                {t(lang, 'sync.tokenHint')}
              </div>
            </div>

            <div className="pill-row">
              <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void handlePull()}>
                <CloudDownload size={13} />
                <span>{busy ? t(lang, 'common.loading') : t(lang, 'sync.pullBtn')}</span>
              </button>
              <button type="button" className="btn btn-sm btn-live" disabled={busy} onClick={() => void handlePush()}>
                <CloudUpload size={13} />
                <span>{busy ? t(lang, 'common.loading') : t(lang, 'sync.pushBtn')}</span>
              </button>
              <button
                type="button"
                id="crdt-merge-sync-btn"
                className="btn btn-sm"
                style={{ borderColor: 'var(--accent-text)', color: 'var(--accent-text)', fontWeight: 700 }}
                disabled={busy}
                onClick={() => void handleCrdtSync()}
              >
                <GitMerge size={13} />
                <span>{busy ? t(lang, 'common.loading') : t(lang, 'sync.crdtBtn')}</span>
              </button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {t(lang, 'sync.crdtDesc')}
            </div>

            {statusMsg && (
              <div
                style={{
                  fontSize: 12,
                  padding: '7px 10px',
                  borderRadius: 7,
                  background: 'var(--bg-muted)',
                  color: 'var(--text-primary)',
                  wordBreak: 'break-word',
                }}
              >
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
