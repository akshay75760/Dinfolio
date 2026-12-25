import { useSyncContext } from '../context/SyncContext';

export function useSyncStatus() {
  const ctx = useSyncContext();
  if (!ctx) {
    return {
      effectiveStatus: 'IDLE',
      pendingCount: 0,
      conflictCount: 0,
      failedCount: 0,
      historicalComplete: true,
      lastSyncedAt: null,
      failedOps: [],
      conflicts: [],
      triggerSync: async () => {},
      retryFailedOperation: async () => {},
      discardFailedOperation: async () => {},
      resolveConflict: async () => {},
    };
  }
  return ctx;
}
