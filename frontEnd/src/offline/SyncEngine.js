import apiClient from '../api/apiClient';
import {
  db,
  MODULE_TO_TABLE,
  HISTORICAL_MODULES,
  CHILD_CASCADE_RULES,
  ensurePersistentStorage,
} from './db';
import { MutationQueue, getDeviceClientId } from './MutationQueue';
import { networkManager } from './NetworkManager';
import { ConflictResolver } from './ConflictResolver';

const FOREIGN_KEY_LINKS = [
  { childModule: 'TARGET_COMPLETION', parentModule: 'DAILY_TARGET', fkField: 'targetId' },
  { childModule: 'DUE_REPAYMENT', parentModule: 'DUE_ENTRY', fkField: 'dueId' },
  { childModule: 'EMI_PAYMENT', parentModule: 'EMI_PLAN', fkField: 'emiId' },
  { childModule: 'SAVINGS_TRANSACTION', parentModule: 'SAVINGS_GOAL', fkField: 'goalId' },
];

function isTokenExpired(token) {
  if (!token) return true;
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return true;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return !payload?.exp || Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

class SyncEngine {
  constructor() {
    this.listeners = new Set();
    this.dataChangeListeners = new Set();
    this.snapshot = {
      status: 'IDLE',
      lastSyncedAt: null,
      pendingCount: 0,
      conflictCount: 0,
      failedCount: 0,
      historicalComplete: false,
      priorityComplete: false,
      bootstrapProgress: { completedModules: 0, totalModules: HISTORICAL_MODULES.length, pct: 0 },
      lastError: null,
      storageQuotaWarning: false,
    };
    this.activePromise = null;
    this.channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('dinfolio_sync_channel') : null;
    if (this.channel) {
      this.channel.onmessage = (event) => {
        if (event.data?.type === 'SYNC_UPDATED') {
          this.refreshCounts(event.data.userId).then(() => this.notifyDataChanged());
        }
      };
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  onDataChanged(listener) {
    this.dataChangeListeners.add(listener);
    return () => this.dataChangeListeners.delete(listener);
  }

  notifyDataChanged() {
    this.dataChangeListeners.forEach((fn) => fn());
  }

  updateSnapshot(patch) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((fn) => fn(this.snapshot));
  }

  async getMeta(userId, key, fallback = null) {
    if (!userId) return fallback;
    const row = await db.syncMeta.get([userId, key]);
    return row ? row.value : fallback;
  }

  async setMeta(userId, key, value) {
    if (!userId) return;
    await db.syncMeta.put({ userId, key, value });
  }

  async refreshCounts(userId) {
    if (!userId) {
      this.updateSnapshot({
        pendingCount: 0,
        conflictCount: 0,
        failedCount: 0,
        priorityComplete: false,
        historicalComplete: false,
      });
      return;
    }
    const [pendingList, failedList, conflicts, priorityDone, histDone, lastSyncedAt, progress] =
      await Promise.all([
        MutationQueue.getPending(userId),
        MutationQueue.getFailed(userId),
        ConflictResolver.getUnresolved(userId),
        this.getMeta(userId, 'priorityComplete', false),
        this.getMeta(userId, 'historicalComplete', false),
        this.getMeta(userId, 'lastSyncedAt', null),
        this.getMeta(userId, 'bootstrapProgress', {
          completedModules: 0,
          totalModules: HISTORICAL_MODULES.length,
          pct: 0,
        }),
      ]);

    this.updateSnapshot({
      pendingCount: pendingList.length,
      failedCount: failedList.length,
      conflictCount: conflicts.length,
      priorityComplete: !!priorityDone,
      historicalComplete: !!histDone,
      lastSyncedAt,
      bootstrapProgress: progress,
    });
  }

  async initializeForUser(userId) {
    if (!userId) return;
    await ensurePersistentStorage();
    await this.refreshCounts(userId);
    await this.syncNow(userId, { runBackgroundHistory: true });
  }

  async syncNow(userId, { runBackgroundHistory = true } = {}) {
    if (!userId) return;

    const token = localStorage.getItem('dinfolio_token');
    if (!token || isTokenExpired(token)) {
      await this.refreshCounts(userId);
      this.updateSnapshot({ status: 'AUTH_REQUIRED' });
      return;
    }

    const netState = networkManager.getState();
    if (netState === 'OFFLINE') {
      await this.refreshCounts(userId);
      this.updateSnapshot({ status: 'OFFLINE' });
      return;
    }

    if (this.activePromise) {
      return this.activePromise;
    }

    const runWithLock = async () => {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        let ran = false;
        await navigator.locks.request(`dinfolio-sync-${userId}`, { ifAvailable: true }, async (lock) => {
          if (!lock) return;
          ran = true;
          await this.executeSyncCycle(userId, runBackgroundHistory);
        });
        if (!ran) {
          await this.refreshCounts(userId);
        }
      } else {
        await this.executeSyncCycle(userId, runBackgroundHistory);
      }
    };

    this.activePromise = runWithLock().finally(() => {
      this.activePromise = null;
    });
    return this.activePromise;
  }

  async executeSyncCycle(userId, runBackgroundHistory) {
    try {
      await this.refreshCounts(userId);

      const reachable = networkManager.isBackendReachable() || (await networkManager.checkBackend());
      if (!reachable) {
        this.updateSnapshot({
          status: navigator.onLine ? 'CONNECTING' : 'OFFLINE',
        });
        return;
      }

      const priorityDone = await this.getMeta(userId, 'priorityComplete', false);
      if (!priorityDone) {
        this.updateSnapshot({ status: 'INITIAL_SYNCING', lastError: null });
        await this.runPriorityBootstrap(userId);
        this.notifyDataChanged();
      } else {
        this.updateSnapshot({ status: 'SYNCING', lastError: null });
      }

      // 1. Push local mutations first
      await this.pushPendingMutations(userId);

      // 2. Pull incremental server changes
      await this.pullIncrementalChanges(userId);

      // 3. Background paginated history download if not completed yet
      const histDone = await this.getMeta(userId, 'historicalComplete', false);
      if (!histDone && runBackgroundHistory) {
        this.updateSnapshot({ status: 'INITIAL_SYNCING' });
        await this.runHistoricalBootstrap(userId);
      }

      const nowIso = new Date().toISOString();
      await this.setMeta(userId, 'lastSyncedAt', nowIso);
      await this.refreshCounts(userId);

      const status =
        this.snapshot.conflictCount > 0
          ? 'CONFLICT'
          : this.snapshot.failedCount > 0
          ? 'FAILED'
          : this.snapshot.pendingCount > 0
          ? 'PENDING'
          : 'ONLINE_SYNCED';

      this.updateSnapshot({ status, lastSyncedAt: nowIso });
      this.notifyDataChanged();
      this.channel?.postMessage({ type: 'SYNC_UPDATED', userId });
    } catch (err) {
      const msg = err?.response?.data?.detail || err?.message || 'Synchronization failed';
      if (err?.name === 'QuotaExceededError') {
        this.updateSnapshot({ storageQuotaWarning: true, status: 'FAILED', lastError: 'Browser storage quota exceeded' });
        return;
      }
      if (err?.response?.status === 401) {
        this.updateSnapshot({ status: 'AUTH_REQUIRED', lastError: 'Session expired' });
        return;
      }
      await this.refreshCounts(userId);
      this.updateSnapshot({
        status: networkManager.getState() === 'OFFLINE' ? 'OFFLINE' : 'FAILED',
        lastError: msg,
      });
    }
  }

  async runPriorityBootstrap(userId) {
    const res = await apiClient.get('/api/v1/sync/bootstrap', {
      params: { phase: 'PRIORITY' },
    });
    const { serverSyncSeq, priorityData } = res.data;
    const pendingKeys = await MutationQueue.getPendingKeySet(userId);

    if (priorityData) {
      for (const [mod, records] of Object.entries(priorityData)) {
        const tableName = MODULE_TO_TABLE[mod];
        if (!tableName || !Array.isArray(records) || records.length === 0) continue;
        const safeRows = records
          .filter((r) => !pendingKeys.has(`${mod}:${r.id}`))
          .map((r) => ({ ...r, userId, _pendingSync: false }));
        if (safeRows.length > 0) {
          await db[tableName].bulkPut(safeRows);
        }
      }
    }

    await this.setMeta(userId, 'syncCursor', serverSyncSeq ?? 0);
    await this.setMeta(userId, 'priorityComplete', true);
    await this.syncLocalUserProfileSnapshot(userId);
  }

  async runHistoricalBootstrap(userId) {
    let modIdx = await this.getMeta(userId, 'histModuleIdx', 0);
    let afterId = await this.getMeta(userId, 'histAfterId', 0);

    while (modIdx < HISTORICAL_MODULES.length) {
      const mod = HISTORICAL_MODULES[modIdx];
      const res = await apiClient.get('/api/v1/sync/bootstrap', {
        params: { phase: 'HISTORICAL', module: mod, afterId, limit: 500 },
      });
      const { records, hasMore, nextAfterId } = res.data;
      const tableName = MODULE_TO_TABLE[mod];

      if (tableName && Array.isArray(records) && records.length > 0) {
        const pendingKeys = await MutationQueue.getPendingKeySet(userId);
        const safeRows = records
          .filter((r) => !pendingKeys.has(`${mod}:${r.id}`))
          .map((r) => ({ ...r, userId, _pendingSync: false }));
        if (safeRows.length > 0) {
          await db[tableName].bulkPut(safeRows);
        }
      }

      if (hasMore && nextAfterId > afterId) {
        afterId = nextAfterId;
        await this.setMeta(userId, 'histAfterId', afterId);
      } else {
        modIdx += 1;
        afterId = 0;
        await this.setMeta(userId, 'histModuleIdx', modIdx);
        await this.setMeta(userId, 'histAfterId', 0);
        const progress = {
          completedModules: modIdx,
          totalModules: HISTORICAL_MODULES.length,
          pct: Math.round((modIdx / HISTORICAL_MODULES.length) * 100),
        };
        await this.setMeta(userId, 'bootstrapProgress', progress);
        this.updateSnapshot({ bootstrapProgress: progress });
        this.notifyDataChanged();
      }
    }

    await this.setMeta(userId, 'historicalComplete', true);
    this.updateSnapshot({ historicalComplete: true });
  }

  async pushPendingMutations(userId) {
    while (true) {
      const pending = await MutationQueue.getPending(userId);
      if (pending.length === 0) break;

      const batch = pending.slice(0, 50);
      const res = await apiClient.post('/api/v1/sync/push', {
        clientId: getDeviceClientId(),
        operations: batch.map((item) => ({
          operationId: item.operationId,
          module: item.module,
          operationType: item.operationType,
          recordId: item.recordId,
          expectedVersion: item.expectedVersion,
          payload: item.payload,
        })),
      });

      const acks = res.data?.acknowledgements || [];
      let hadTemporaryBreak = false;

      for (let i = 0; i < batch.length; i++) {
        const queued = batch[i];
        const ack = acks[i];
        if (!ack) {
          hadTemporaryBreak = true;
          continue;
        }

        if (ack.status === 'APPLIED' || ack.status === 'DUPLICATE') {
          await this.reconcileAppliedAck(userId, queued, ack);
          await db.mutationQueue.delete(queued.seq);
        } else if (ack.status === 'CONFLICT') {
          await ConflictResolver.recordConflict({
            userId,
            module: queued.module,
            recordId: queued.recordId,
            operationType: queued.operationType,
            localPayload: queued.payload,
            serverRecord: ack.serverRecord,
            errorMessage: ack.errorMessage,
          });
          await db.mutationQueue.delete(queued.seq);
        } else if (ack.status === 'PERMANENT_ERROR') {
          await db.mutationQueue.update(queued.seq, {
            status: 'FAILED',
            lastError: ack.errorMessage || 'Rejected by server validation',
            retryCount: (queued.retryCount || 0) + 1,
          });
        }
      }

      if (hadTemporaryBreak || batch.length < 50) {
        break;
      }
    }
  }

  async reconcileAppliedAck(userId, queued, ack) {
    const tableName = MODULE_TO_TABLE[queued.module];
    const table = db[tableName];
    const tempId = queued.recordId;
    const serverId = ack.serverRecordId;

    if (queued.operationType === 'DELETE') {
      if (tempId != null) await table.delete([userId, tempId]);
      if (serverId != null && serverId !== tempId) await table.delete([userId, serverId]);
      return;
    }

    if (ack.serverRecord && serverId != null) {
      await table.put({ ...ack.serverRecord, userId, _pendingSync: false });
    }

    // Reconcile temporary negative local ID -> authoritative server ID across local tables & queued ops
    if (tempId != null && tempId < 0 && serverId != null && serverId !== tempId) {
      await table.delete([userId, tempId]);

      // Update local child tables
      const cascade = CHILD_CASCADE_RULES[queued.module];
      if (cascade) {
        const children = await db[cascade.table]
          .where('userId')
          .equals(userId)
          .and((c) => c[cascade.fk] === tempId)
          .toArray();
        for (const child of children) {
          await db[cascade.table].put({ ...child, [cascade.fk]: serverId });
        }
      }

      // Update any queued mutations referencing this tempId
      const remainingQueue = await db.mutationQueue.where('userId').equals(userId).toArray();
      for (const item of remainingQueue) {
        if (item.seq === queued.seq) continue;
        let changed = false;
        const nextPayload = { ...(item.payload || {}) };
        let nextRecordId = item.recordId;

        if (item.module === queued.module && item.recordId === tempId) {
          nextRecordId = serverId;
          changed = true;
        }
        for (const link of FOREIGN_KEY_LINKS) {
          if (link.parentModule === queued.module && item.module === link.childModule && nextPayload[link.fkField] === tempId) {
            nextPayload[link.fkField] = serverId;
            changed = true;
          }
        }
        if (changed) {
          await db.mutationQueue.update(item.seq, { recordId: nextRecordId, payload: nextPayload });
        }
      }
    }

    if (queued.module === 'USER_PREFERENCE') {
      await this.syncLocalUserProfileSnapshot(userId);
    }
  }

  async pullIncrementalChanges(userId) {
    let cursor = await this.getMeta(userId, 'syncCursor', 0);

    while (true) {
      const res = await apiClient.get('/api/v1/sync/pull', {
        params: { since: cursor, limit: 500 },
      });
      const { cursorResetRequired, changes, hasMore, serverSyncSeq } = res.data;

      if (cursorResetRequired) {
        // Safe reset preserving local mutationQueue!
        await this.setMeta(userId, 'priorityComplete', false);
        await this.setMeta(userId, 'historicalComplete', false);
        await this.setMeta(userId, 'histModuleIdx', 0);
        await this.setMeta(userId, 'histAfterId', 0);
        await this.runPriorityBootstrap(userId);
        return;
      }

      const pendingKeys = await MutationQueue.getPendingKeySet(userId);
      let maxAppliedSeq = cursor;

      if (Array.isArray(changes) && changes.length > 0) {
        for (const change of changes) {
          if (change.syncSeq > maxAppliedSeq) {
            maxAppliedSeq = change.syncSeq;
          }
          // Preserve unsynchronized local edits
          if (pendingKeys.has(`${change.module}:${change.recordId}`)) {
            continue;
          }
          const tableName = MODULE_TO_TABLE[change.module];
          if (!tableName) continue;
          const table = db[tableName];

          if (change.operationType === 'DELETE') {
            await table.delete([userId, change.recordId]);
            const cascade = CHILD_CASCADE_RULES[change.module];
            if (cascade) {
              await db[cascade.table]
                .where('userId')
                .equals(userId)
                .and((c) => c[cascade.fk] === change.recordId)
                .delete();
            }
          } else if (change.data) {
            await table.put({ ...change.data, userId, _pendingSync: false });
          }
        }
      }

      const nextCursor = hasMore ? maxAppliedSeq : Math.max(maxAppliedSeq, serverSyncSeq ?? maxAppliedSeq);
      await this.setMeta(userId, 'syncCursor', nextCursor);
      cursor = nextCursor;

      if (!hasMore) break;
    }

    await this.syncLocalUserProfileSnapshot(userId);
  }

  async syncLocalUserProfileSnapshot(userId) {
    const pref = await db.userPreferences.get([userId, userId]);
    if (!pref) return;
    const raw = localStorage.getItem('dinfolio_user');
    const existing = raw ? JSON.parse(raw) : {};
    localStorage.setItem(
      'dinfolio_user',
      JSON.stringify({
        ...existing,
        id: pref.id,
        email: pref.email,
        fullName: pref.fullName,
        monthlyBudget: pref.monthlyBudget,
        duesUnlocked: pref.duesUnlocked,
      })
    );
  }
}

export const syncEngine = new SyncEngine();
