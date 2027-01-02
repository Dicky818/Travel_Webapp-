export type VaultDocCategory =
  | 'boarding_pass'
  | 'hotel'
  | 'transit_pass'
  | 'ticket_qr'
  | 'insurance'
  | 'passport_visa';

export const VAULT_CATEGORIES: readonly VaultDocCategory[] = [
  'boarding_pass',
  'hotel',
  'transit_pass',
  'ticket_qr',
  'insurance',
  'passport_visa',
] as const;

export interface VaultDocRecord {
  id: string;
  tripId: string;
  category: VaultDocCategory;
  title: string;
  refCode: string;
  docDate: string;
  notes: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  encrypted: boolean;
  /** When encrypted === false, raw base64 data payload (without data:... prefix) */
  plainPayloadB64?: string;
  /** When encrypted === true, AES-GCM-256 IV (12 bytes base64) & ciphertext base64 */
  ivB64?: string;
  ciphertextB64?: string;
  createdAt: number;
  updatedAt: number;
}

export interface VaultSecurityConfig {
  pinEnabled: boolean;
  iterations: number;
  pinSaltB64: string;
  pinIvB64: string;
  pinWrappedDekB64: string;
  recoverySaltB64: string;
  recoveryIvB64: string;
  recoveryWrappedDekB64: string;
  idleLockMinutes: number;
  updatedAt: number;
}

export interface VaultArchiveFileV1 {
  format: 'gtp-vault-v1';
  exportedAt: string;
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
}

const PBKDF2_ITERATIONS = 120_000;
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }
  return globalThis.crypto.subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const out = new Uint8Array(buffer);
  globalThis.crypto.getRandomValues(out);
  return out;
}

export function isValidSixDigitPin(pin: string): boolean {
  return /^\d{6}$/.test(String(pin || '').trim());
}

export function normalizeRecoveryKey(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Generates a one-time 12-character human-readable Recovery Key (`XXXX-XXXX-XXXX`)
 * using an unambiguous Crockford-style alphabet (excludes 0, O, 1, I, L).
 */
export function generateRecoveryKey(): string {
  const rand = generateRandomBytes(12);
  let chars = '';
  for (let i = 0; i < 12; i += 1) {
    chars += RECOVERY_ALPHABET[rand[i] % RECOVERY_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

async function deriveAesKeyFromSecret(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function generateMasterDekBytes(): Promise<Uint8Array<ArrayBuffer>> {
  return generateRandomBytes(32);
}

export async function importDekCryptoKey(rawDek: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  return subtle.importKey('raw', rawDek, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

async function wrapDekWithSecret(
  rawDek: Uint8Array<ArrayBuffer>,
  secret: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<{ saltB64: string; ivB64: string; wrappedB64: string }> {
  const subtle = getSubtleCrypto();
  const salt = generateRandomBytes(16);
  const iv = generateRandomBytes(12);
  const kek = await deriveAesKeyFromSecret(secret, salt, iterations);
  const wrapped = await subtle.encrypt({ name: 'AES-GCM', iv }, kek, rawDek);
  return {
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    wrappedB64: bytesToBase64(new Uint8Array(wrapped)),
  };
}

async function unwrapDekWithSecret(
  wrappedB64: string,
  saltB64: string,
  ivB64: string,
  secret: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const subtle = getSubtleCrypto();
  try {
    const salt = base64ToBytes(saltB64);
    const iv = base64ToBytes(ivB64);
    const wrapped = base64ToBytes(wrappedB64);
    const kek = await deriveAesKeyFromSecret(secret, salt, iterations);
    const decrypted = await subtle.decrypt({ name: 'AES-GCM', iv }, kek, wrapped);
    return new Uint8Array(decrypted);
  } catch {
    return null;
  }
}

/**
 * Enables 6-digit PIN encryption for the Vault:
 * Generates a 256-bit Master DEK + 12-char Recovery Key, wraps the DEK under both
 * the PIN and the Recovery Key via PBKDF2-SHA256 + AES-GCM-256.
 */
export async function setupVaultPinEncryption(
  pin: string,
  idleLockMinutes = 5,
): Promise<{ config: VaultSecurityConfig; dek: CryptoKey; recoveryKey: string }> {
  if (!isValidSixDigitPin(pin)) {
    throw new Error('PIN must be exactly 6 digits.');
  }
  const rawDek = await generateMasterDekBytes();
  const recoveryKey = generateRecoveryKey();
  const normalizedRecovery = normalizeRecoveryKey(recoveryKey);

  const [pinWrap, recWrap, dek] = await Promise.all([
    wrapDekWithSecret(rawDek, pin.trim(), PBKDF2_ITERATIONS),
    wrapDekWithSecret(rawDek, normalizedRecovery, PBKDF2_ITERATIONS),
    importDekCryptoKey(rawDek),
  ]);

  const config: VaultSecurityConfig = {
    pinEnabled: true,
    iterations: PBKDF2_ITERATIONS,
    pinSaltB64: pinWrap.saltB64,
    pinIvB64: pinWrap.ivB64,
    pinWrappedDekB64: pinWrap.wrappedB64,
    recoverySaltB64: recWrap.saltB64,
    recoveryIvB64: recWrap.ivB64,
    recoveryWrappedDekB64: recWrap.wrappedB64,
    idleLockMinutes,
    updatedAt: Date.now(),
  };

  return { config, dek, recoveryKey };
}

export async function unlockVaultWithPin(
  config: VaultSecurityConfig,
  pin: string,
): Promise<CryptoKey | null> {
  if (!config?.pinEnabled || !isValidSixDigitPin(pin)) return null;
  const rawDek = await unwrapDekWithSecret(
    config.pinWrappedDekB64,
    config.pinSaltB64,
    config.pinIvB64,
    pin.trim(),
    config.iterations || PBKDF2_ITERATIONS,
  );
  if (!rawDek) return null;
  return importDekCryptoKey(rawDek);
}

/**
 * Recovers vault access using the one-time 12-char Recovery Key, sets a new 6-digit PIN,
 * and re-wraps the same DEK so all existing encrypted documents decrypt without data loss.
 */
export async function recoverVaultWithRecoveryKey(
  config: VaultSecurityConfig,
  recoveryKey: string,
  newPin: string,
): Promise<{ config: VaultSecurityConfig; dek: CryptoKey } | null> {
  if (!config?.pinEnabled || !isValidSixDigitPin(newPin)) return null;
  const norm = normalizeRecoveryKey(recoveryKey);
  if (norm.length < 12) return null;
  const rawDek = await unwrapDekWithSecret(
    config.recoveryWrappedDekB64,
    config.recoverySaltB64,
    config.recoveryIvB64,
    norm,
    config.iterations || PBKDF2_ITERATIONS,
  );
  if (!rawDek) return null;

  const pinWrap = await wrapDekWithSecret(
    rawDek,
    newPin.trim(),
    config.iterations || PBKDF2_ITERATIONS,
  );
  const dek = await importDekCryptoKey(rawDek);

  return {
    dek,
    config: {
      ...config,
      pinSaltB64: pinWrap.saltB64,
      pinIvB64: pinWrap.ivB64,
      pinWrappedDekB64: pinWrap.wrappedB64,
      updatedAt: Date.now(),
    },
  };
}

export async function encryptBytesWithDek(
  dek: CryptoKey,
  plainBytes: Uint8Array<ArrayBuffer>,
): Promise<{ ivB64: string; ciphertextB64: string }> {
  const subtle = getSubtleCrypto();
  const iv = generateRandomBytes(12);
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, dek, plainBytes);
  return {
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptBytesWithDek(
  dek: CryptoKey,
  ivB64: string,
  ciphertextB64: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const subtle = getSubtleCrypto();
  const iv = base64ToBytes(ivB64);
  const cipher = base64ToBytes(ciphertextB64);
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv }, dek, cipher);
  return new Uint8Array(plain);
}

export async function sealVaultDocPayload(
  doc: Omit<VaultDocRecord, 'encrypted' | 'plainPayloadB64' | 'ivB64' | 'ciphertextB64'>,
  plainBytes: Uint8Array<ArrayBuffer>,
  dek: CryptoKey | null,
): Promise<VaultDocRecord> {
  if (!dek) {
    return {
      ...doc,
      encrypted: false,
      plainPayloadB64: bytesToBase64(plainBytes),
    };
  }
  const { ivB64, ciphertextB64 } = await encryptBytesWithDek(dek, plainBytes);
  return {
    ...doc,
    encrypted: true,
    ivB64,
    ciphertextB64,
  };
}

export async function openVaultDocPayload(
  doc: VaultDocRecord,
  dek: CryptoKey | null,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!doc.encrypted) {
    return base64ToBytes(doc.plainPayloadB64 || '');
  }
  if (!dek || !doc.ivB64 || !doc.ciphertextB64) {
    throw new Error('Vault is locked.');
  }
  return decryptBytesWithDek(dek, doc.ivB64, doc.ciphertextB64);
}

/**
 * Exports all Vault documents into a dedicated PBKDF2 + AES-GCM encrypted `.gtp-vault` JSON file,
 * strictly isolated from regular JSON backups and `.gtp-memories.zip`.
 */
export async function encryptVaultArchive(
  docs: VaultDocRecord[],
  dek: CryptoKey | null,
  passphrase: string,
): Promise<VaultArchiveFileV1> {
  const cleanPass = String(passphrase || '').trim();
  if (cleanPass.length < 4) {
    throw new Error('Passphrase must be at least 4 characters.');
  }

  const decryptedDocs: Array<Omit<VaultDocRecord, 'encrypted' | 'ivB64' | 'ciphertextB64'> & { payloadB64: string }> = [];
  for (const doc of docs) {
    const bytes = await openVaultDocPayload(doc, dek);
    decryptedDocs.push({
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
      updatedAt: doc.updatedAt,
      payloadB64: bytesToBase64(bytes),
    });
  }

  const encoder = new TextEncoder();
  const payloadBytes = new Uint8Array(encoder.encode(JSON.stringify({ docs: decryptedDocs })).buffer);
  const salt = generateRandomBytes(16);
  const iv = generateRandomBytes(12);
  const key = await deriveAesKeyFromSecret(cleanPass, salt, PBKDF2_ITERATIONS);
  const subtle = getSubtleCrypto();
  const cipher = await subtle.encrypt({ name: 'AES-GCM', iv }, key, payloadBytes);

  return {
    format: 'gtp-vault-v1',
    exportedAt: new Date().toISOString(),
    iterations: PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipher)),
  };
}

export async function decryptVaultArchive(
  archiveRaw: string,
  passphrase: string,
  targetDek: CryptoKey | null,
): Promise<VaultDocRecord[]> {
  const parsed = JSON.parse(archiveRaw) as Partial<VaultArchiveFileV1>;
  if (
    parsed.format !== 'gtp-vault-v1' ||
    !parsed.saltB64 ||
    !parsed.ivB64 ||
    !parsed.ciphertextB64
  ) {
    throw new Error('Invalid .gtp-vault archive format.');
  }

  const salt = base64ToBytes(parsed.saltB64);
  const iv = base64ToBytes(parsed.ivB64);
  const cipher = base64ToBytes(parsed.ciphertextB64);
  const key = await deriveAesKeyFromSecret(
    String(passphrase || '').trim(),
    salt,
    parsed.iterations || PBKDF2_ITERATIONS,
  );
  const subtle = getSubtleCrypto();
  const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  const decoded = JSON.parse(new TextDecoder().decode(plainBuf)) as {
    docs?: Array<Omit<VaultDocRecord, 'encrypted' | 'ivB64' | 'ciphertextB64'> & { payloadB64: string }>;
  };

  const out: VaultDocRecord[] = [];
  for (const item of decoded.docs || []) {
    const bytes = base64ToBytes(item.payloadB64 || '');
    const sealed = await sealVaultDocPayload(
      {
        id: item.id || `vault_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tripId: item.tripId || '',
        category: VAULT_CATEGORIES.includes(item.category) ? item.category : 'ticket_qr',
        title: item.title || 'Document',
        refCode: item.refCode || '',
        docDate: item.docDate || '',
        notes: item.notes || '',
        mimeType: item.mimeType || 'image/jpeg',
        fileName: item.fileName || 'document',
        sizeBytes: bytes.byteLength,
        createdAt: item.createdAt || Date.now(),
        updatedAt: Date.now(),
      },
      bytes,
      targetDek,
    );
    out.push(sealed);
  }
  return out;
}
