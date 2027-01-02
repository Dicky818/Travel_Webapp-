---
name: travel-vault-security
description: Security architecture, Web Crypto PBKDF2-SHA256 + AES-GCM-256 key-wrapping specification, Dexie v2 vaultDocs isolation, one-time 12-char Recovery Key flow, idle auto-lock, pure-white QR scan stage, and standalone .gtp-vault encrypted archive contract for Global Travel Pro's Offline Travel Vault. Use whenever editing VaultModal.tsx, src/utils/vaultCrypto.ts, Dexie vaultDocs helpers in src/utils/db.ts, or export/import boundaries in storage.ts and memoriesArchive.ts.
---
# Offline Travel Vault Security & Isolation

## 1. Zero-Cloud Cryptography Specification (`src/utils/vaultCrypto.ts`)
- **Web Crypto Primitives Only**: Use standard browser `globalThis.crypto.subtle` and `globalThis.crypto.getRandomValues` — never ship third-party JS crypto polyfills or store plaintext PINs/passphrases.
- **Two-Layer Envelope Key Wrapping**:
  - When a user enables the optional 6-digit PIN (`isValidSixDigitPin`), generate a random 256-bit Master Data Encryption Key (**DEK**, 32 bytes) and a one-time 12-character human-readable **Recovery Key** (`XXXX-XXXX-XXXX`, Crockford-style unambiguous alphabet excluding `0, O, 1, I, L`).
  - Derive two independent Key Encryption Keys (**KEKs**) via `PBKDF2-SHA256` (`120,000` iterations, random 16-byte salt each) — one from the 6-digit PIN and one from the normalized Recovery Key — and wrap the raw Master DEK with `AES-GCM-256` (random 12-byte IV each).
  - Store only the wrapped DEKs, salts, IVs, and iteration count (`VaultSecurityConfig`) in Dexie `kv` key `vault_config_v1`. Never persist the raw DEK or plaintext PIN to `localStorage`, IndexedDB, URLs, or console logs.
- **Document Payload Encryption**:
  - Each `VaultDocRecord` payload (`image/jpeg` compressed via `compressBoardingPassImage`, `application/pdf` up to `12 MB`, or binary attachment) is sealed via `sealVaultDocPayload(meta, bytes, dek | null)`.
  - When `dek` is non-null: `encrypted: true`, fresh 12-byte IV (`ivB64`), `AES-GCM-256` ciphertext (`ciphertextB64`), and `plainPayloadB64` MUST be omitted (`undefined`).
  - Enabling PIN re-encrypts every existing plaintext document in `vaultDocs`; disabling PIN decrypts and re-seals all documents with `dek = null` before clearing `vault_config_v1`.
  - Recovery Key reset (`recoverVaultWithRecoveryKey`) unwraps the same Master DEK and re-wraps it under the new PIN so existing encrypted documents decrypt with zero data loss.
- **TypeScript 7 Strict TypedArray Rule**: Always pass `Uint8Array<ArrayBuffer>` (allocated from a concrete `new ArrayBuffer(...)`) to `crypto.subtle` and `new Blob([...])` so strict `tsc --noEmit` passes without `ArrayBufferLike` errors.

## 2. Storage & Backup Isolation Invariants (`src/utils/db.ts`, `storage.ts`, `memoriesArchive.ts`)
- **Dedicated Dexie `version(2)` Table**: `vaultDocs: 'id, tripId, category, createdAt, updatedAt'` is strictly separate from `mediaBlobs` so the 600-item photo/receipt FIFO pruning (`pruneOrphanMediaBlobs` / `MAX_MEDIA_BLOBS`) can NEVER evict passports, visas, tickets, or boarding passes.
- **Strict Export Exclusion**:
  - `exportStateAsJson` (`storage.ts`), `#share=` trip links (`shareLink.ts`), GitHub CRDT sync (`yjsSync.ts`), and Buddy Memories Archives (`.gtp-memories.zip` in `memoriesArchive.ts`) MUST NEVER read or embed `vaultDocs` or `vault_config_v1`.
- **Standalone `.gtp-vault` Encrypted Transfer**:
  - Cross-device transfer is allowed ONLY via `encryptVaultArchive` / `decryptVaultArchive` (`format: 'gtp-vault-v1'`), which decrypts docs with the active DEK (if PIN-locked) and re-encrypts the JSON bundle with a user-entered archive passphrase (`PBKDF2-SHA256`, 120,000 iterations, fresh salt + IV, `AES-GCM-256`).

## 3. UX, Accessibility & Scanner Safety (`src/components/VaultModal.tsx`)
- **Portal & A11y**: Render both `#travel-vault-modal` and `#vault-fullscreen-scan-modal` via `createPortal(..., document.body)` with `useDialogA11y`, `role="dialog"`, `aria-modal="true"`, and `Esc` dismissal.
- **Idle Auto-Lock**: While unlocked with `pinEnabled`, reset a 5-minute (`idleLockMinutes`) inactivity timer on `pointerdown` and `keydown`; on timeout, clear in-memory `dek`, revoke any active preview `Blob` object URLs (`URL.revokeObjectURL`), and notify the user.
- **Recovery Key Gate**: Require explicit checkbox acknowledgement (`#vault-recovery-ack-checkbox`) before committing `saveVaultConfig` and encrypting existing docs, since recovery keys cannot be retrieved later in a zero-cloud architecture.
- **6 Categories & Media Handling**: `boarding_pass`, `hotel`, `transit_pass`, `ticket_qr`, `insurance`, `passport_visa`. PDFs open via native browser `Blob` URL viewer / download (no heavy PDF-rendering lib in the Vault chunk). Images support a pure-white (`#ffffff`) high-contrast full-screen scan stage (`#vault-fullscreen-scan-modal`) independent of dark mode so airport/transit QR scanners read reliably.
- **Deep-Link & Offline Readiness**: `?vault=1` (`src/utils/urlState.ts`) and PWA manifest shortcut `./?vault=1` open `VaultModal` directly; `src/utils/offlineReadiness.ts` counts `vaultDocs.length` without ever exposing document contents or decrypting payloads.

## 4. Verification Checklist
- Run `npm run test` verifying `src/__tests__/phase3Features.test.ts` covers PIN unlock, wrong-PIN rejection, Recovery Key PIN rotation preserving ciphertext, and `.gtp-vault` passphrase round-trip + wrong-passphrase rejection.
- Verify in Playwright (Light & Dark, Desktop & Mobile) that `#vault-fullscreen-scan-modal` renders with computed background `rgb(255, 255, 255)` even in Dark Mode and that wrong PIN keeps `#vault-unlock-form` locked.
