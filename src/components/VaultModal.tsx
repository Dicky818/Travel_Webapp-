import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Maximize2,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { LangCode, Trip } from '../types/travel';
import { compressBoardingPassImage } from '../utils/boardingPassImage';
import {
  clearAllVaultDocs,
  clearVaultConfig,
  deleteVaultDoc,
  listVaultDocs,
  loadVaultConfig,
  saveVaultConfig,
  saveVaultDoc,
} from '../utils/db';
import { t } from '../utils/i18n';
import {
  VAULT_CATEGORIES,
  base64ToBytes,
  decryptVaultArchive,
  encryptVaultArchive,
  isValidSixDigitPin,
  openVaultDocPayload,
  recoverVaultWithRecoveryKey,
  sealVaultDocPayload,
  setupVaultPinEncryption,
  unlockVaultWithPin,
  type VaultDocCategory,
  type VaultDocRecord,
  type VaultSecurityConfig,
} from '../utils/vaultCrypto';

export interface VaultModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  activeTrip: Trip | null | undefined;
  onNotify?: (msg: string) => void;
}

type VaultViewMode = 'main' | 'setup_pin' | 'recovery_confirm' | 'recover_pin' | 'export_vault' | 'import_vault';

const MAX_PDF_BYTES = 12 * 1024 * 1024;

function dataUrlToBytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return base64ToBytes(b64);
}

export default function VaultModal({
  open,
  onClose,
  lang,
  activeTrip,
  onNotify,
}: VaultModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const scanDialogRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const archiveInputRef = useRef<HTMLInputElement | null>(null);

  const [config, setConfig] = useState<VaultSecurityConfig | null>(null);
  const [docs, setDocs] = useState<VaultDocRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [viewMode, setViewMode] = useState<VaultViewMode>('main');

  // Unlock / PIN / Recovery states
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState('');
  const [pendingPinSetup, setPendingPinSetup] = useState<{
    config: VaultSecurityConfig;
    dek: CryptoKey;
  } | null>(null);
  const [recoverySavedAck, setRecoverySavedAck] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busyAuth, setBusyAuth] = useState(false);

  // Add doc form
  const [addOpen, setAddOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<VaultDocCategory>('boarding_pass');
  const [docRefCode, setDocRefCode] = useState('');
  const [docDate, setDocDate] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [savingDoc, setSavingDoc] = useState(false);

  // Filters & preview
  const [catFilter, setCatFilter] = useState<'all' | VaultDocCategory>('all');
  const [scopeAllTrips, setScopeAllTrips] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    doc: VaultDocRecord;
    objectUrl: string;
    isPdf: boolean;
  } | null>(null);
  const [scanFullscreen, setScanFullscreen] = useState(false);

  // Backup export/import
  const [archivePassphrase, setArchivePassphrase] = useState('');
  const [archiveFileText, setArchiveFileText] = useState('');
  const [archiveBusy, setArchiveBusy] = useState(false);

  const isLocked = Boolean(config?.pinEnabled && !dek);

  useDialogA11y(open && !scanFullscreen, onClose, dialogRef);
  useDialogA11y(scanFullscreen, () => setScanFullscreen(false), scanDialogRef);

  const revokePreviewUrl = useCallback(() => {
    setPreviewDoc((prev) => {
      if (prev?.objectUrl) {
        try {
          URL.revokeObjectURL(prev.objectUrl);
        } catch {
          // Ignore revoke errors
        }
      }
      return null;
    });
    setScanFullscreen(false);
  }, []);

  const refreshVault = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, allDocs] = await Promise.all([loadVaultConfig(), listVaultDocs()]);
      setConfig(cfg);
      setDocs(allDocs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      revokePreviewUrl();
      setAuthError('');
      setPinInput('');
      setPinConfirm('');
      setRecoveryInput('');
      return;
    }
    setViewMode('main');
    void refreshVault();
  }, [open, refreshVault, revokePreviewUrl]);

  // Idle auto-lock timer when PIN protection is enabled and vault is unlocked
  useEffect(() => {
    if (!open || !config?.pinEnabled || !dek) return undefined;
    const ms = Math.max(1, config.idleLockMinutes || 5) * 60_000;
    let timer = window.setTimeout(() => {
      setDek(null);
      revokePreviewUrl();
      onNotify?.(t(lang, 'vault.autoLockedToast'));
    }, ms);
    const resetTimer = (): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setDek(null);
        revokePreviewUrl();
        onNotify?.(t(lang, 'vault.autoLockedToast'));
      }, ms);
    };
    window.addEventListener('pointerdown', resetTimer);
    window.addEventListener('keydown', resetTimer);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [open, config, dek, lang, onNotify, revokePreviewUrl]);

  const activeTripId = activeTrip?.id || '';
  const filteredDocs = useMemo(() => {
    return docs.filter((doc) => {
      if (!scopeAllTrips && activeTripId && doc.tripId && doc.tripId !== activeTripId) {
        return false;
      }
      if (catFilter !== 'all' && doc.category !== catFilter) return false;
      return true;
    });
  }, [docs, scopeAllTrips, activeTripId, catFilter]);

  const handleUnlockPin = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!config) return;
    setAuthError('');
    if (!isValidSixDigitPin(pinInput)) {
      setAuthError(t(lang, 'vault.pinFormatError'));
      return;
    }
    setBusyAuth(true);
    try {
      const unlockedKey = await unlockVaultWithPin(config, pinInput);
      if (!unlockedKey) {
        setAuthError(t(lang, 'vault.pinWrongError'));
        return;
      }
      setDek(unlockedKey);
      setPinInput('');
      setViewMode('main');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleStartPinSetup = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setAuthError('');
    if (!isValidSixDigitPin(pinInput)) {
      setAuthError(t(lang, 'vault.pinFormatError'));
      return;
    }
    if (pinInput !== pinConfirm) {
      setAuthError(t(lang, 'vault.pinMismatchError'));
      return;
    }
    setBusyAuth(true);
    try {
      const res = await setupVaultPinEncryption(pinInput, 5);
      setPendingPinSetup({ config: res.config, dek: res.dek });
      setGeneratedRecoveryKey(res.recoveryKey);
      setRecoverySavedAck(false);
      setCopiedRecovery(false);
      setViewMode('recovery_confirm');
    } catch {
      setAuthError(t(lang, 'vault.cryptoUnavailable'));
    } finally {
      setBusyAuth(false);
    }
  };

  const handleFinalizePinSetup = async (): Promise<void> => {
    if (!pendingPinSetup || !recoverySavedAck) return;
    setBusyAuth(true);
    try {
      // Re-encrypt all existing plaintext documents under the new AES-GCM DEK
      for (const doc of docs) {
        if (!doc.encrypted) {
          const bytes = base64ToBytes(doc.plainPayloadB64 || '');
          const sealed = await sealVaultDocPayload(
            {
              id: doc.id,
              tripId: doc.tripId,
              category: doc.category,
              title: doc.title,
              refCode: doc.refCode,
              docDate: doc.docDate,
              notes: doc.notes,
              mimeType: doc.mimeType,
              fileName: doc.fileName,
              sizeBytes: doc.sizeBytes,
              createdAt: doc.createdAt,
              updatedAt: Date.now(),
            },
            bytes,
            pendingPinSetup.dek,
          );
          await saveVaultDoc(sealed);
        }
      }
      await saveVaultConfig(pendingPinSetup.config);
      setConfig(pendingPinSetup.config);
      setDek(pendingPinSetup.dek);
      setPendingPinSetup(null);
      setGeneratedRecoveryKey('');
      setPinInput('');
      setPinConfirm('');
      setViewMode('main');
      await refreshVault();
      onNotify?.(t(lang, 'vault.pinEnabledToast'));
    } finally {
      setBusyAuth(false);
    }
  };

  const handleRecoverWithKey = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!config) return;
    setAuthError('');
    if (!isValidSixDigitPin(pinInput)) {
      setAuthError(t(lang, 'vault.pinFormatError'));
      return;
    }
    setBusyAuth(true);
    try {
      const recovered = await recoverVaultWithRecoveryKey(config, recoveryInput, pinInput);
      if (!recovered) {
        setAuthError(t(lang, 'vault.recoveryInvalidError'));
        return;
      }
      await saveVaultConfig(recovered.config);
      setConfig(recovered.config);
      setDek(recovered.dek);
      setPinInput('');
      setRecoveryInput('');
      setViewMode('main');
      onNotify?.(t(lang, 'vault.recoverySuccessToast'));
    } finally {
      setBusyAuth(false);
    }
  };

  const handleWipeReset = async (): Promise<void> => {
    if (!window.confirm(t(lang, 'vault.wipeConfirm'))) return;
    await Promise.all([clearAllVaultDocs(), clearVaultConfig()]);
    setConfig(null);
    setDek(null);
    setDocs([]);
    revokePreviewUrl();
    setViewMode('main');
    onNotify?.(t(lang, 'vault.wipedToast'));
  };

  const handleDisablePin = async (): Promise<void> => {
    if (!config?.pinEnabled || !dek) return;
    if (!window.confirm(t(lang, 'vault.disablePinConfirm'))) return;
    setBusyAuth(true);
    try {
      for (const doc of docs) {
        if (doc.encrypted) {
          const bytes = await openVaultDocPayload(doc, dek);
          const unsealed = await sealVaultDocPayload(
            {
              id: doc.id,
              tripId: doc.tripId,
              category: doc.category,
              title: doc.title,
              refCode: doc.refCode,
              docDate: doc.docDate,
              notes: doc.notes,
              mimeType: doc.mimeType,
              fileName: doc.fileName,
              sizeBytes: doc.sizeBytes,
              createdAt: doc.createdAt,
              updatedAt: Date.now(),
            },
            bytes,
            null,
          );
          await saveVaultDoc(unsealed);
        }
      }
      await clearVaultConfig();
      setConfig(null);
      setDek(null);
      await refreshVault();
      onNotify?.(t(lang, 'vault.pinDisabledToast'));
    } finally {
      setBusyAuth(false);
    }
  };

  const handleAddDocument = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!docTitle.trim() && !docFile) return;
    setSavingDoc(true);
    try {
      let bytes: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
      let mimeType = 'text/plain';
      let fileName = '';

      if (docFile) {
        const isPdf = docFile.type === 'application/pdf' || docFile.name.toLowerCase().endsWith('.pdf');
        if (isPdf) {
          if (docFile.size > MAX_PDF_BYTES) {
            onNotify?.(t(lang, 'vault.fileTooLarge'));
            return;
          }
          const ab = await docFile.arrayBuffer();
          bytes = new Uint8Array(ab);
          mimeType = 'application/pdf';
          fileName = docFile.name;
        } else if (docFile.type.startsWith('image/')) {
          const dataUrl = await compressBoardingPassImage(docFile, 1600, 0.9);
          bytes = dataUrlToBytes(dataUrl);
          mimeType = 'image/jpeg';
          fileName = docFile.name;
        } else {
          const ab = await docFile.arrayBuffer();
          bytes = new Uint8Array(ab);
          mimeType = docFile.type || 'application/octet-stream';
          fileName = docFile.name;
        }
      }

      const now = Date.now();
      const record = await sealVaultDocPayload(
        {
          id: `vault_${now}_${Math.random().toString(36).slice(2, 6)}`,
          tripId: activeTrip?.id || '',
          category: docCategory,
          title: docTitle.trim() || fileName || t(lang, `vault.cat.${docCategory}`),
          refCode: docRefCode.trim(),
          docDate: docDate.trim(),
          notes: docNotes.trim(),
          mimeType,
          fileName,
          sizeBytes: bytes.byteLength,
          createdAt: now,
          updatedAt: now,
        },
        bytes,
        config?.pinEnabled ? dek : null,
      );

      await saveVaultDoc(record);
      setDocTitle('');
      setDocRefCode('');
      setDocDate('');
      setDocNotes('');
      setDocFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setAddOpen(false);
      await refreshVault();
      onNotify?.(t(lang, 'vault.docSavedToast'));
    } catch {
      onNotify?.(t(lang, 'vault.docSaveError'));
    } finally {
      setSavingDoc(false);
    }
  };

  const handleOpenPreview = async (doc: VaultDocRecord, startFullscreen = false): Promise<void> => {
    revokePreviewUrl();
    if (doc.sizeBytes === 0) {
      setPreviewDoc({ doc, objectUrl: '', isPdf: false });
      return;
    }
    try {
      const bytes = await openVaultDocPayload(doc, config?.pinEnabled ? dek : null);
      const isPdf = doc.mimeType === 'application/pdf';
      const blob = new Blob([bytes], { type: doc.mimeType || 'application/octet-stream' });
      const objectUrl = URL.createObjectURL(blob);
      setPreviewDoc({ doc, objectUrl, isPdf });
      if (startFullscreen && !isPdf) {
        setScanFullscreen(true);
      }
    } catch {
      onNotify?.(t(lang, 'vault.decryptError'));
    }
  };

  const handleDeleteDoc = async (docId: string): Promise<void> => {
    if (!window.confirm(t(lang, 'vault.deleteConfirm'))) return;
    await deleteVaultDoc(docId);
    if (previewDoc?.doc.id === docId) revokePreviewUrl();
    await refreshVault();
  };

  const handleExportVault = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setAuthError('');
    if (archivePassphrase.trim().length < 4) {
      setAuthError(t(lang, 'vault.passphraseShort'));
      return;
    }
    setArchiveBusy(true);
    try {
      const archive = await encryptVaultArchive(
        docs,
        config?.pinEnabled ? dek : null,
        archivePassphrase.trim(),
      );
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `global-travel-vault-${new Date().toISOString().slice(0, 10)}.gtp-vault`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setArchivePassphrase('');
      setViewMode('main');
      onNotify?.(t(lang, 'vault.exportSuccessToast', { n: docs.length }));
    } catch {
      setAuthError(t(lang, 'vault.exportError'));
    } finally {
      setArchiveBusy(false);
    }
  };

  const handleImportVault = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setAuthError('');
    if (!archiveFileText || archivePassphrase.trim().length < 4) {
      setAuthError(t(lang, 'vault.passphraseShort'));
      return;
    }
    setArchiveBusy(true);
    try {
      const importedDocs = await decryptVaultArchive(
        archiveFileText,
        archivePassphrase.trim(),
        config?.pinEnabled ? dek : null,
      );
      for (const doc of importedDocs) {
        await saveVaultDoc(doc);
      }
      setArchivePassphrase('');
      setArchiveFileText('');
      setViewMode('main');
      await refreshVault();
      onNotify?.(t(lang, 'vault.importSuccessToast', { n: importedDocs.length }));
    } catch {
      setAuthError(t(lang, 'vault.importError'));
    } finally {
      setArchiveBusy(false);
    }
  };

  if (!open) return null;

  return (
    <>
      {createPortal(
        <div className="modal-backdrop" onClick={onClose}>
          <div
            ref={dialogRef}
            id="travel-vault-modal"
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="travel-vault-title"
            tabIndex={-1}
            style={{ maxWidth: 680 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {isLocked ? (
                  <Lock size={17} style={{ color: 'var(--warn-amber)' }} />
                ) : (
                  <ShieldCheck size={17} style={{ color: 'var(--live-green)' }} />
                )}
                <div>
                  <h3 id="travel-vault-title" style={{ margin: 0, fontSize: 15 }}>
                    {t(lang, 'vault.title')}
                  </h3>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {t(lang, 'vault.subtitle')}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span
                  className={`tag ${config?.pinEnabled ? 'tag-green' : 'tag-amber'}`}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {config?.pinEnabled ? t(lang, 'vault.aesBadge') : t(lang, 'vault.unencryptedBadge')}
                </span>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={onClose}
                  aria-label={t(lang, 'common.close')}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="modal-body">
              {/* LOCKED SCREEN */}
              {isLocked && viewMode !== 'recover_pin' && (
                <form
                  id="vault-unlock-form"
                  onSubmit={(e) => void handleUnlockPin(e)}
                  style={{
                    padding: '20px 16px',
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'center',
                  }}
                >
                  <Lock size={34} style={{ color: 'var(--accent-text)' }} />
                  <strong style={{ fontSize: 15 }}>{t(lang, 'vault.lockedTitle')}</strong>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)', maxWidth: 380 }}>
                    {t(lang, 'vault.lockedDesc', { n: docs.length })}
                  </p>
                  <input
                    id="vault-unlock-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    className="input num"
                    data-autofocus="true"
                    style={{ maxWidth: 200, textAlign: 'center', letterSpacing: '0.35em', fontSize: 18 }}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    aria-label={t(lang, 'vault.pinLabel')}
                  />
                  {authError && (
                    <div style={{ color: 'var(--danger-red)', fontSize: 12, fontWeight: 700 }}>
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    id="vault-unlock-submit-btn"
                    className="btn btn-primary"
                    disabled={busyAuth || pinInput.length !== 6}
                  >
                    <Unlock size={14} />
                    <span>{t(lang, 'vault.unlockBtn')}</span>
                  </button>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                    <button
                      type="button"
                      id="vault-goto-recover-btn"
                      className="btn btn-xs"
                      onClick={() => {
                        setAuthError('');
                        setPinInput('');
                        setViewMode('recover_pin');
                      }}
                    >
                      <KeyRound size={12} />
                      <span>{t(lang, 'vault.useRecoveryKeyBtn')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      onClick={() => void handleWipeReset()}
                    >
                      <Trash2 size={12} />
                      <span>{t(lang, 'vault.wipeResetBtn')}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* RECOVERY KEY RESET FLOW */}
              {isLocked && viewMode === 'recover_pin' && (
                <form
                  id="vault-recover-form"
                  onSubmit={(e) => void handleRecoverWithKey(e)}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{t(lang, 'vault.recoverTitle')}</strong>
                  <div className="form-row">
                    <label className="label">{t(lang, 'vault.recoveryKeyLabel')}</label>
                    <input
                      id="vault-recovery-key-input"
                      type="text"
                      className="input num"
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX"
                    />
                  </div>
                  <div className="form-row">
                    <label className="label">{t(lang, 'vault.newPinLabel')}</label>
                    <input
                      id="vault-recovery-new-pin-input"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      className="input num"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6 digits"
                    />
                  </div>
                  {authError && (
                    <div style={{ color: 'var(--danger-red)', fontSize: 12, fontWeight: 700 }}>
                      {authError}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setAuthError('');
                        setViewMode('main');
                      }}
                    >
                      {t(lang, 'common.cancel')}
                    </button>
                    <button
                      type="submit"
                      id="vault-recover-submit-btn"
                      className="btn btn-sm btn-primary"
                      disabled={busyAuth}
                    >
                      {t(lang, 'vault.recoverSubmitBtn')}
                    </button>
                  </div>
                </form>
              )}

              {/* SETUP 6-DIGIT PIN */}
              {!isLocked && viewMode === 'setup_pin' && (
                <form
                  id="vault-setup-pin-form"
                  onSubmit={(e) => void handleStartPinSetup(e)}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{t(lang, 'vault.setupPinTitle')}</strong>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                    {t(lang, 'vault.setupPinDesc')}
                  </p>
                  <div className="grid-2">
                    <div className="form-row">
                      <label className="label">{t(lang, 'vault.pinLabel')}</label>
                      <input
                        id="vault-setup-pin-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        className="input num"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6 digits"
                      />
                    </div>
                    <div className="form-row">
                      <label className="label">{t(lang, 'vault.pinConfirmLabel')}</label>
                      <input
                        id="vault-setup-pin-confirm"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        className="input num"
                        value={pinConfirm}
                        onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6 digits"
                      />
                    </div>
                  </div>
                  {authError && (
                    <div style={{ color: 'var(--danger-red)', fontSize: 12, fontWeight: 700 }}>
                      {authError}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setAuthError('');
                        setViewMode('main');
                      }}
                    >
                      {t(lang, 'common.cancel')}
                    </button>
                    <button
                      type="submit"
                      id="vault-generate-recovery-btn"
                      className="btn btn-sm btn-primary"
                      disabled={busyAuth || pinInput.length !== 6 || pinConfirm.length !== 6}
                    >
                      {t(lang, 'vault.continueBtn')}
                    </button>
                  </div>
                </form>
              )}

              {/* ONE-TIME 12-CHAR RECOVERY KEY ACKNOWLEDGEMENT */}
              {!isLocked && viewMode === 'recovery_confirm' && (
                <div
                  id="vault-recovery-key-card"
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--warn-amber-bg)',
                    border: '1px solid var(--warn-amber-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--warn-amber-text)' }}>
                    <AlertTriangle size={17} />
                    <strong>{t(lang, 'vault.recoveryNoticeTitle')}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--warn-amber-text)' }}>
                    {t(lang, 'vault.recoveryNoticeDesc')}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 14px',
                      borderRadius: 9,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-med)',
                    }}
                  >
                    <code
                      id="vault-generated-recovery-key"
                      className="num"
                      style={{ fontSize: 18, fontWeight: 900, letterSpacing: '0.1em', color: 'var(--text-primary)' }}
                    >
                      {generatedRecoveryKey}
                    </code>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() => {
                        void navigator.clipboard?.writeText(generatedRecoveryKey);
                        setCopiedRecovery(true);
                      }}
                    >
                      {copiedRecovery ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedRecovery ? t(lang, 'vault.copied') : t(lang, 'vault.copyBtn')}</span>
                    </button>
                  </div>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      id="vault-recovery-ack-checkbox"
                      type="checkbox"
                      checked={recoverySavedAck}
                      onChange={(e) => setRecoverySavedAck(e.target.checked)}
                    />
                    <span>{t(lang, 'vault.recoverySavedAck')}</span>
                  </label>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setPendingPinSetup(null);
                        setGeneratedRecoveryKey('');
                        setViewMode('main');
                      }}
                    >
                      {t(lang, 'common.cancel')}
                    </button>
                    <button
                      type="button"
                      id="vault-activate-pin-btn"
                      className="btn btn-sm btn-primary"
                      disabled={!recoverySavedAck || busyAuth}
                      onClick={() => void handleFinalizePinSetup()}
                    >
                      <Lock size={13} />
                      <span>{t(lang, 'vault.activatePinBtn')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* EXPORT / IMPORT ENCRYPTED .gtp-vault */}
              {!isLocked && (viewMode === 'export_vault' || viewMode === 'import_vault') && (
                <form
                  onSubmit={(e) =>
                    void (viewMode === 'export_vault' ? handleExportVault(e) : handleImportVault(e))
                  }
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <strong>
                    {viewMode === 'export_vault'
                      ? t(lang, 'vault.exportTitle')
                      : t(lang, 'vault.importTitle')}
                  </strong>
                  {viewMode === 'import_vault' && (
                    <div className="form-row">
                      <label className="label">.gtp-vault</label>
                      <input
                        ref={archiveInputRef}
                        type="file"
                        accept=".gtp-vault,application/json"
                        className="input"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          void f.text().then(setArchiveFileText);
                        }}
                      />
                    </div>
                  )}
                  <div className="form-row">
                    <label className="label">{t(lang, 'vault.archivePassphraseLabel')}</label>
                    <input
                      type="password"
                      className="input"
                      value={archivePassphrase}
                      onChange={(e) => setArchivePassphrase(e.target.value)}
                      placeholder={t(lang, 'vault.archivePassphrasePlaceholder')}
                    />
                  </div>
                  {authError && (
                    <div style={{ color: 'var(--danger-red)', fontSize: 12, fontWeight: 700 }}>
                      {authError}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" className="btn btn-sm" onClick={() => setViewMode('main')}>
                      {t(lang, 'common.cancel')}
                    </button>
                    <button type="submit" className="btn btn-sm btn-primary" disabled={archiveBusy}>
                      {viewMode === 'export_vault'
                        ? t(lang, 'vault.exportBtn')
                        : t(lang, 'vault.importBtn')}
                    </button>
                  </div>
                </form>
              )}

              {/* MAIN UNLOCKED VAULT CONTENT */}
              {!isLocked && viewMode === 'main' && (
                <>
                  {/* Security & Backup Toolbar */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-light)',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button
                        type="button"
                        id="vault-add-doc-toggle-btn"
                        className="btn btn-xs btn-primary"
                        data-autofocus="true"
                        onClick={() => setAddOpen((v) => !v)}
                      >
                        <Plus size={12} />
                        <span>{t(lang, 'vault.addDocBtn')}</span>
                      </button>

                      {!config?.pinEnabled ? (
                        <button
                          type="button"
                          id="vault-enable-pin-btn"
                          className="btn btn-xs"
                          onClick={() => {
                            setAuthError('');
                            setPinInput('');
                            setPinConfirm('');
                            setViewMode('setup_pin');
                          }}
                        >
                          <Lock size={12} />
                          <span>{t(lang, 'vault.enablePinBtn')}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            id="vault-lock-now-btn"
                            className="btn btn-xs"
                            onClick={() => {
                              setDek(null);
                              revokePreviewUrl();
                            }}
                          >
                            <Lock size={12} />
                            <span>{t(lang, 'vault.lockNowBtn')}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => void handleDisablePin()}
                          >
                            <ShieldOff size={12} />
                            <span>{t(lang, 'vault.disablePinBtn')}</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        type="button"
                        className="btn btn-xs"
                        disabled={docs.length === 0}
                        onClick={() => {
                          setAuthError('');
                          setArchivePassphrase('');
                          setViewMode('export_vault');
                        }}
                      >
                        <Download size={12} />
                        <span>.gtp-vault</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => {
                          setAuthError('');
                          setArchivePassphrase('');
                          setArchiveFileText('');
                          setViewMode('import_vault');
                        }}
                      >
                        <Upload size={12} />
                        <span>{t(lang, 'vault.importShort')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Document Form */}
                  {addOpen && (
                    <form
                      id="vault-add-doc-form"
                      onSubmit={(e) => void handleAddDocument(e)}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--info-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div className="grid-2">
                        <div className="form-row">
                          <label className="label">{t(lang, 'vault.docTitleLabel')}</label>
                          <input
                            id="vault-doc-title-input"
                            type="text"
                            className="input"
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder={t(lang, 'vault.docTitlePlaceholder')}
                          />
                        </div>
                        <div className="form-row">
                          <label className="label">{t(lang, 'vault.categoryLabel')}</label>
                          <select
                            id="vault-doc-category-select"
                            className="select"
                            value={docCategory}
                            onChange={(e) => setDocCategory(e.target.value as VaultDocCategory)}
                          >
                            {VAULT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {t(lang, `vault.cat.${cat}`)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid-2">
                        <div className="form-row">
                          <label className="label">{t(lang, 'vault.refCodeLabel')}</label>
                          <input
                            id="vault-doc-ref-input"
                            type="text"
                            className="input num"
                            value={docRefCode}
                            onChange={(e) => setDocRefCode(e.target.value)}
                            placeholder="PNR / Booking #"
                          />
                        </div>
                        <div className="form-row">
                          <label className="label">{t(lang, 'vault.dateLabel')}</label>
                          <input
                            type="date"
                            className="input"
                            value={docDate}
                            onChange={(e) => setDocDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <label className="label">{t(lang, 'vault.fileLabel')}</label>
                        <input
                          ref={fileInputRef}
                          id="vault-doc-file-input"
                          type="file"
                          accept="image/*,application/pdf,.pdf"
                          className="input"
                          onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                        />
                      </div>

                      <div className="form-row">
                        <label className="label">{t(lang, 'itinerary.editor.notes')}</label>
                        <input
                          type="text"
                          className="input"
                          value={docNotes}
                          onChange={(e) => setDocNotes(e.target.value)}
                          placeholder={t(lang, 'vault.notesPlaceholder')}
                        />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button type="button" className="btn btn-xs" onClick={() => setAddOpen(false)}>
                          {t(lang, 'common.cancel')}
                        </button>
                        <button
                          type="submit"
                          id="vault-save-doc-btn"
                          className="btn btn-xs btn-primary"
                          disabled={savingDoc || (!docTitle.trim() && !docFile)}
                        >
                          {t(lang, 'common.save')}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Category Filter Pills */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div className="pill-row">
                      <button
                        type="button"
                        className={`pill-btn ${catFilter === 'all' ? 'active' : ''}`}
                        onClick={() => setCatFilter('all')}
                      >
                        {t(lang, 'common.all')} ({docs.length})
                      </button>
                      {VAULT_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className={`pill-btn ${catFilter === cat ? 'active' : ''}`}
                          onClick={() => setCatFilter(cat)}
                        >
                          {t(lang, `vault.cat.${cat}`)}
                        </button>
                      ))}
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={scopeAllTrips}
                        onChange={(e) => setScopeAllTrips(e.target.checked)}
                      />
                      <span>{t(lang, 'vault.showAllTrips')}</span>
                    </label>
                  </div>

                  {/* Preview Panel */}
                  {previewDoc && (
                    <div
                      id="vault-doc-preview"
                      style={{
                        padding: 12,
                        borderRadius: 11,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--info-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div>
                          <strong style={{ fontSize: 13.5 }}>{previewDoc.doc.title}</strong>
                          {previewDoc.doc.refCode && (
                            <span className="tag tag-blue num" style={{ marginLeft: 8 }}>
                              {previewDoc.doc.refCode}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {!previewDoc.isPdf && previewDoc.objectUrl && (
                            <button
                              type="button"
                              id="vault-fullscreen-qr-btn"
                              className="btn btn-xs btn-primary"
                              onClick={() => setScanFullscreen(true)}
                            >
                              <Maximize2 size={12} />
                              <span>{t(lang, 'vault.fullscreenScanBtn')}</span>
                            </button>
                          )}
                          {previewDoc.isPdf && previewDoc.objectUrl && (
                            <a
                              href={previewDoc.objectUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-xs btn-primary"
                            >
                              <ExternalLink size={12} />
                              <span>{t(lang, 'vault.openPdfNativeBtn')}</span>
                            </a>
                          )}
                          <button type="button" className="btn btn-xs" onClick={revokePreviewUrl}>
                            <X size={12} />
                          </button>
                        </div>
                      </div>

                      {previewDoc.objectUrl && !previewDoc.isPdf && (
                        <div
                          style={{
                            background: '#ffffff',
                            padding: 10,
                            borderRadius: 9,
                            textAlign: 'center',
                          }}
                        >
                          <img
                            src={previewDoc.objectUrl}
                            alt={previewDoc.doc.title}
                            style={{ maxWidth: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 6 }}
                          />
                        </div>
                      )}

                      {previewDoc.isPdf && previewDoc.objectUrl && (
                        <div
                          style={{
                            padding: '12px 14px',
                            borderRadius: 9,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-light)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5 }}>
                            <FileText size={16} style={{ color: 'var(--danger-red)' }} />
                            <span>{previewDoc.doc.fileName || `${previewDoc.doc.title}.pdf`}</span>
                          </span>
                          <a
                            href={previewDoc.objectUrl}
                            download={previewDoc.doc.fileName || `${previewDoc.doc.title}.pdf`}
                            className="btn btn-xs"
                          >
                            <Download size={12} />
                            <span>PDF</span>
                          </a>
                        </div>
                      )}

                      {previewDoc.doc.notes && (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {previewDoc.doc.notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Document List */}
                  {loading ? (
                    <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                      {t(lang, 'common.loading')}
                    </div>
                  ) : filteredDocs.length === 0 ? (
                    <div
                      style={{
                        padding: '24px 14px',
                        textAlign: 'center',
                        borderRadius: 10,
                        border: '1.5px dashed var(--border-med)',
                        color: 'var(--text-muted)',
                        fontSize: 12.5,
                      }}
                    >
                      {t(lang, 'vault.emptyHint')}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {filteredDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="vault-doc-row"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '9px 11px',
                            borderRadius: 9,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-light)',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                                {doc.title}
                              </strong>
                              <span className="tag tag-blue">{t(lang, `vault.cat.${doc.category}`)}</span>
                              {doc.encrypted && (
                                <span className="tag tag-green">
                                  <Lock size={10} /> AES
                                </span>
                              )}
                              {doc.mimeType === 'application/pdf' && <span className="tag tag-red">PDF</span>}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }} className="num">
                              {[doc.refCode, doc.docDate, doc.sizeBytes > 0 ? `${Math.max(1, Math.round(doc.sizeBytes / 1024))} KB` : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn-xs"
                              onClick={() => void handleOpenPreview(doc, false)}
                            >
                              <Eye size={12} />
                              <span>{t(lang, 'vault.viewBtn')}</span>
                            </button>
                            {doc.sizeBytes > 0 && doc.mimeType !== 'application/pdf' && (
                              <button
                                type="button"
                                className="btn btn-xs btn-primary"
                                onClick={() => void handleOpenPreview(doc, true)}
                                title={t(lang, 'vault.fullscreenScanBtn')}
                                aria-label={t(lang, 'vault.fullscreenScanBtn')}
                              >
                                <Maximize2 size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-xs btn-danger"
                              onClick={() => void handleDeleteDoc(doc.id)}
                              aria-label={t(lang, 'common.delete')}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {t(lang, 'vault.isolationNote')}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* FULL-SCREEN HIGH-CONTRAST PURE-WHITE QR / BARCODE SCAN STAGE */}
      {scanFullscreen &&
        previewDoc &&
        previewDoc.objectUrl &&
        !previewDoc.isPdf &&
        createPortal(
          <div
            ref={scanDialogRef}
            id="vault-fullscreen-scan-modal"
            role="dialog"
            aria-modal="true"
            aria-label={previewDoc.doc.title}
            tabIndex={-1}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 3200,
              background: '#ffffff',
              color: '#0f172a',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 16px calc(22px + env(safe-area-inset-bottom, 0px))',
            }}
          >
            <div style={{ width: '100%', maxWidth: 560, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{previewDoc.doc.title}</div>
                {previewDoc.doc.refCode && (
                  <div className="num" style={{ fontSize: 14, fontWeight: 800, color: '#0b5cab' }}>
                    {previewDoc.doc.refCode}
                  </div>
                )}
              </div>
              <button
                type="button"
                id="vault-close-fullscreen-scan-btn"
                data-autofocus="true"
                onClick={() => setScanFullscreen(false)}
                style={{
                  border: '1px solid #cbd5e1',
                  background: '#f1f5f9',
                  color: '#0f172a',
                  borderRadius: 999,
                  padding: '8px 14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <X size={16} />
                <span>{t(lang, 'common.close')}</span>
              </button>
            </div>

            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: '12px 0' }}>
              <img
                src={previewDoc.objectUrl}
                alt={previewDoc.doc.title}
                style={{ maxWidth: '100%', maxHeight: '72dvh', objectFit: 'contain' }}
              />
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', textAlign: 'center' }}>
              {t(lang, 'vault.scanBrightnessHint')}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
