import Dexie from 'dexie';
import {
  clearCryptoCache,
  getActiveUserIdentity,
  getOrCreateUserCryptoKey,
  getUserScopeInfo,
  sealRecord,
  unsealRecord,
} from './dbCrypto';

const LEGACY_SHARED_DB_NAME = 'DinfolioOfflineDB';

const STORE_SCHEMA_V1 = {
  expenses: '[userId+id], userId, spentDate, category, [userId+spentDate]',
  expenseCategories: '[userId+id], userId, name',
  monthlyBudgets: '[userId+id], userId, budgetMonth, [userId+budgetMonth]',
  recurringBills: '[userId+id], userId, dueDay',
  tiffinEntries: '[userId+id], userId, entryDate, [userId+entryDate]',
  dailyLogs: '[userId+id], userId, logDate, [userId+logDate]',
  dailyTargets: '[userId+id], userId, isActive, sortOrder',
  targetCompletions: '[userId+id], userId, targetId, completedDate, [userId+completedDate], [userId+targetId+completedDate]',
  weeklyLearning: '[userId+id], userId, weekStartDate, [userId+weekStartDate]',
  dues: '[userId+id], userId, transactionDate, dueDate',
  dueRepayments: '[userId+id], userId, dueId, repaymentDate',
  emiPlans: '[userId+id], userId, startMonth',
  emiPayments: '[userId+id], userId, emiId, paidMonth',
  savingsGoals: '[userId+id], userId, status, deadline',
  savingsTransactions: '[userId+id], userId, goalId, transactionDate',
  weeklyReviews: '[userId+id], userId, weekStartDate, [userId+weekStartDate]',
  calendarEvents: '[userId+id], userId, startDate, endDate',
  userPreferences: '[userId+id], userId',
  syncMeta: '[userId+key], userId',
  mutationQueue: '++seq, &operationId, userId, module, recordId, status, createdAt',
  syncConflicts: '++id, userId, module, recordId, resolved, createdAt',
};

let activeDexieDb = null;
let activeScope = null;
let openPromise = null;
let legacyCleaned = false;

async function cleanupLegacySharedDbOnce() {
  if (legacyCleaned) return;
  legacyCleaned = true;
  try {
    const exists = await Dexie.exists(LEGACY_SHARED_DB_NAME);
    if (exists) {
      await Dexie.delete(LEGACY_SHARED_DB_NAME);
    }
  } catch {
    // Non-fatal if browser denies cleanup or legacy DB is open elsewhere
  }
}

export async function ensureActiveDb() {
  const identity = getActiveUserIdentity();
  if (!identity) {
    throw new Error('No authenticated user session for IndexedDB');
  }
  const scope = await getUserScopeInfo(identity);
  if (activeDexieDb && activeScope && activeScope.scopeId === scope.scopeId) {
    return { dexieDb: activeDexieDb, scope: activeScope };
  }

  if (openPromise) {
    await openPromise;
    if (activeDexieDb && activeScope && activeScope.scopeId === scope.scopeId) {
      return { dexieDb: activeDexieDb, scope: activeScope };
    }
  }

  openPromise = (async () => {
    if (activeDexieDb && (!activeScope || activeScope.scopeId !== scope.scopeId)) {
      activeDexieDb.close();
      activeDexieDb = null;
      activeScope = null;
    }

    const instance = new Dexie(scope.dbName);
    instance.version(1).stores(STORE_SCHEMA_V1);
    await instance.open();
    await getOrCreateUserCryptoKey(scope);
    await cleanupLegacySharedDbOnce();

    activeDexieDb = instance;
    activeScope = scope;
  })().finally(() => {
    openPromise = null;
  });

  await openPromise;
  return { dexieDb: activeDexieDb, scope: activeScope };
}

export function closeActiveDb() {
  if (activeDexieDb) {
    activeDexieDb.close();
    activeDexieDb = null;
  }
  activeScope = null;
  clearCryptoCache();
}

function wrapCollection(tableName, buildCollection) {
  const wrapper = {
    and(predicate) {
      return wrapCollection(tableName, async () => {
        const ctx = await buildCollection();
        return {
          ...ctx,
          collection: ctx.collection.and(predicate),
        };
      });
    },
    async first() {
      const { collection, scope } = await buildCollection();
      const row = await collection.first();
      return unsealRecord(tableName, row, scope);
    },
    async toArray() {
      const { collection, scope } = await buildCollection();
      const rows = await collection.toArray();
      return Promise.all(rows.map((row) => unsealRecord(tableName, row, scope)));
    },
    async sortBy(field) {
      const list = await wrapper.toArray();
      return list.sort((a, b) => {
        const va = a?.[field];
        const vb = b?.[field];
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (va < vb) return -1;
        if (va > vb) return 1;
        return 0;
      });
    },
    async count() {
      const { collection } = await buildCollection();
      return collection.count();
    },
    async delete() {
      const { collection } = await buildCollection();
      return collection.delete();
    },
  };
  return wrapper;
}

function createTableProxy(tableName) {
  return {
    async get(key) {
      const { dexieDb, scope } = await ensureActiveDb();
      const row = await dexieDb[tableName].get(key);
      return unsealRecord(tableName, row, scope);
    },
    async put(record) {
      const { dexieDb, scope } = await ensureActiveDb();
      const sealed = await sealRecord(tableName, record, scope);
      return dexieDb[tableName].put(sealed);
    },
    async add(record) {
      const { dexieDb, scope } = await ensureActiveDb();
      const sealed = await sealRecord(tableName, record, scope);
      return dexieDb[tableName].add(sealed);
    },
    async bulkPut(records) {
      if (!Array.isArray(records) || records.length === 0) return [];
      const { dexieDb, scope } = await ensureActiveDb();
      const sealedRows = await Promise.all(
        records.map((record) => sealRecord(tableName, record, scope))
      );
      return dexieDb[tableName].bulkPut(sealedRows);
    },
    async update(key, patch) {
      const { dexieDb, scope } = await ensureActiveDb();
      const existingRaw = await dexieDb[tableName].get(key);
      if (!existingRaw) return 0;
      const existingPlain = await unsealRecord(tableName, existingRaw, scope);
      const merged = { ...existingPlain, ...patch };
      const sealed = await sealRecord(tableName, merged, scope);
      await dexieDb[tableName].put(sealed);
      return 1;
    },
    async delete(key) {
      const { dexieDb } = await ensureActiveDb();
      return dexieDb[tableName].delete(key);
    },
    where(index) {
      return {
        equals(val) {
          return wrapCollection(tableName, async () => {
            const { dexieDb, scope } = await ensureActiveDb();
            return {
              scope,
              collection: dexieDb[tableName].where(index).equals(val),
            };
          });
        },
        between(lower, upper, includeLower = true, includeUpper = false) {
          return wrapCollection(tableName, async () => {
            const { dexieDb, scope } = await ensureActiveDb();
            return {
              scope,
              collection: dexieDb[tableName]
                .where(index)
                .between(lower, upper, includeLower, includeUpper),
            };
          });
        },
      };
    },
  };
}

const tableProxyCache = new Map();

const dbApi = {
  ensureActiveDb,
  closeActiveDb,
  async seal(tableName, record) {
    const { scope } = await ensureActiveDb();
    return sealRecord(tableName, record, scope);
  },
  async runPresealedTransaction(tableNames, fn) {
    const { dexieDb, scope } = await ensureActiveDb();
    const rawTables = tableNames.map((name) => dexieDb[name]);
    return dexieDb.transaction('rw', rawTables, () => fn(dexieDb, scope));
  },
};

export const db = new Proxy(dbApi, {
  get(target, prop) {
    if (prop in target) {
      return target[prop];
    }
    if (typeof prop === 'string' && prop in STORE_SCHEMA_V1) {
      if (!tableProxyCache.has(prop)) {
        tableProxyCache.set(prop, createTableProxy(prop));
      }
      return tableProxyCache.get(prop);
    }
    return undefined;
  },
});

export const MODULE_TO_TABLE = {
  EXPENSE: 'expenses',
  EXPENSE_CATEGORY: 'expenseCategories',
  MONTHLY_BUDGET: 'monthlyBudgets',
  RECURRING_BILL: 'recurringBills',
  TIFFIN_ENTRY: 'tiffinEntries',
  DAILY_LOG: 'dailyLogs',
  DAILY_TARGET: 'dailyTargets',
  TARGET_COMPLETION: 'targetCompletions',
  WEEKLY_LEARNING: 'weeklyLearning',
  DUE_ENTRY: 'dues',
  DUE_REPAYMENT: 'dueRepayments',
  EMI_PLAN: 'emiPlans',
  EMI_PAYMENT: 'emiPayments',
  SAVINGS_GOAL: 'savingsGoals',
  SAVINGS_TRANSACTION: 'savingsTransactions',
  WEEKLY_REVIEW: 'weeklyReviews',
  CALENDAR_EVENT: 'calendarEvents',
  USER_PREFERENCE: 'userPreferences',
};

export const HISTORICAL_MODULES = [
  'EXPENSE',
  'DAILY_LOG',
  'TARGET_COMPLETION',
  'WEEKLY_LEARNING',
  'TIFFIN_ENTRY',
  'DUE_REPAYMENT',
  'EMI_PAYMENT',
  'SAVINGS_TRANSACTION',
  'WEEKLY_REVIEW',
  'CALENDAR_EVENT',
];

export const CHILD_CASCADE_RULES = {
  DAILY_TARGET: { table: 'targetCompletions', fk: 'targetId' },
  DUE_ENTRY: { table: 'dueRepayments', fk: 'dueId' },
  EMI_PLAN: { table: 'emiPayments', fk: 'emiId' },
  SAVINGS_GOAL: { table: 'savingsTransactions', fk: 'goalId' },
};

export async function ensurePersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (!already) {
        return await navigator.storage.persist();
      }
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function generateTempId() {
  const randomOffset = Math.floor(Math.random() * 1000);
  return -(Date.now() * 1000 + randomOffset);
}

export function generateOperationId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}
