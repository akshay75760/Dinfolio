// Web Crypto AES-256-GCM encryption + per-username SHA-256 DB scoping for IndexedDB.
// Index keys stay unencrypted so Dexie B-tree queries stay fast; all financial amounts,
// names, emails, descriptions, notes, reflections, and queued payloads are encrypted at rest.

const KEY_VAULT_DB = 'DinfolioKeyVault';
const KEY_VAULT_STORE = 'keys';
const AES_ALGO = 'AES-GCM';

// Only structural index keys / booleans needed by Dexie B-tree indexes & queries
export const INDEX_SAFE_FIELDS = new Set([
  'id',
  'userId',
  'seq',
  'operationId',
  'module',
  'operationType',
  'recordId',
  'status',
  'createdAt',
  'resolved',
  'key',
  'spentDate',
  'category',
  'budgetMonth',
  'dueDay',
  'entryDate',
  'logDate',
  'isActive',
  'sortOrder',
  'targetId',
  'completedDate',
  'weekStartDate',
  'transactionDate',
  'dueDate',
  'dueId',
  'repaymentDate',
  'startMonth',
  'emiId',
  'paidMonth',
  'goalId',
  'deadline',
  'startDate',
  'endDate',
  'version',
  '_pendingSync',
]);

// Metadata table only holds non-PII sync cursors & boolean completion flags
const UNENCRYPTED_TABLES = new Set(['syncMeta']);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let memoryKeyCache = new Map(); // userScopeId -> CryptoKey

export function getActiveUserIdentity() {
  try {
    const raw = localStorage.getItem('dinfolio_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.id == null) return null;
    const normalizedEmail = String(parsed.email || `user-${parsed.id}`).trim().toLowerCase();
    return {
      userId: Number(parsed.id),
      username: normalizedEmail,
    };
  } catch {
    return null;
  }
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function fallbackHashHex(text) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export async function sha256Hex(input) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
    return bytesToHex(new Uint8Array(digest));
  }
  return fallbackHashHex(input);
}

export async function getUserScopeInfo(identity = getActiveUserIdentity()) {
  if (!identity) return null;
  const canonical = `dinfolio-v1:${identity.userId}:${identity.username}`;
  const hash = await sha256Hex(canonical);
  return {
    userId: identity.userId,
    username: identity.username,
    scopeId: hash,
    dbName: `DinfolioDB_${hash.slice(0, 16)}`,
  };
}

function openKeyVault() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KEY_VAULT_DB, 1);
    req.onupgradeneeded = () => {
      const vaultDb = req.result;
      if (!vaultDb.objectStoreNames.contains(KEY_VAULT_STORE)) {
        vaultDb.createObjectStore(KEY_VAULT_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getStoredVaultKey(scopeId) {
  const vaultDb = await openKeyVault();
  return new Promise((resolve, reject) => {
    const tx = vaultDb.transaction(KEY_VAULT_STORE, 'readonly');
    const store = tx.objectStore(KEY_VAULT_STORE);
    const req = store.get(scopeId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => vaultDb.close();
  });
}

async function putStoredVaultKey(scopeId, cryptoKey) {
  const vaultDb = await openKeyVault();
  return new Promise((resolve, reject) => {
    const tx = vaultDb.transaction(KEY_VAULT_STORE, 'readwrite');
    const store = tx.objectStore(KEY_VAULT_STORE);
    store.put(cryptoKey, scopeId);
    tx.oncomplete = () => {
      vaultDb.close();
      resolve();
    };
    tx.onerror = () => {
      vaultDb.close();
      reject(tx.error);
    };
  });
}

export async function getOrCreateUserCryptoKey(scopeInfo) {
  if (!scopeInfo || typeof crypto === 'undefined' || !crypto.subtle) {
    return null;
  }
  if (memoryKeyCache.has(scopeInfo.scopeId)) {
    return memoryKeyCache.get(scopeInfo.scopeId);
  }

  let key = await getStoredVaultKey(scopeInfo.scopeId);
  if (!key) {
    // Non-extractable AES-256-GCM key: JavaScript cannot export raw key bytes
    key = await crypto.subtle.generateKey(
      { name: AES_ALGO, length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    await putStoredVaultKey(scopeInfo.scopeId, key);
  }
  memoryKeyCache.set(scopeInfo.scopeId, key);
  return key;
}

export function clearCryptoCache() {
  memoryKeyCache.clear();
}

function buildAad(tableName, scopeInfo) {
  return encoder.encode(`dinfolio:${tableName}:${scopeInfo.userId}:${scopeInfo.username}`);
}

export async function sealRecord(tableName, record, scopeInfo) {
  if (!record || typeof record !== 'object' || UNENCRYPTED_TABLES.has(tableName)) {
    return record;
  }
  // If already sealed, return as-is
  if (record._v === 1 && typeof record._enc === 'string' && typeof record._iv === 'string') {
    return record;
  }

  const key = await getOrCreateUserCryptoKey(scopeInfo);
  if (!key) {
    return record;
  }

  const plainIndices = {};
  const secretFields = {};
  for (const [k, v] of Object.entries(record)) {
    if (INDEX_SAFE_FIELDS.has(k)) {
      plainIndices[k] = v;
    } else if (v !== undefined) {
      secretFields[k] = v;
    }
  }

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(secretFields));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: AES_ALGO,
      iv,
      additionalData: buildAad(tableName, scopeInfo),
    },
    key,
    plaintext
  );

  return {
    ...plainIndices,
    _v: 1,
    _iv: bytesToBase64(iv),
    _enc: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function unsealRecord(tableName, row, scopeInfo) {
  if (!row || typeof row !== 'object' || UNENCRYPTED_TABLES.has(tableName)) {
    return row;
  }
  if (row._v !== 1 || typeof row._enc !== 'string' || typeof row._iv !== 'string') {
    return row;
  }

  const key = await getOrCreateUserCryptoKey(scopeInfo);
  if (!key) {
    return row;
  }

  const iv = base64ToBytes(row._iv);
  const ciphertext = base64ToBytes(row._enc);
  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: AES_ALGO,
      iv,
      additionalData: buildAad(tableName, scopeInfo),
    },
    key,
    ciphertext
  );

  const secretFields = JSON.parse(decoder.decode(decryptedBuffer));
  const restored = { ...row };
  delete restored._v;
  delete restored._iv;
  delete restored._enc;
  return { ...restored, ...secretFields };
}
