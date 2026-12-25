import { db, MODULE_TO_TABLE } from './db';
import { getDeviceClientId } from './MutationQueue';

export const ConflictResolver = {
  async recordConflict({ userId, module, recordId, operationType, localPayload, serverRecord, errorMessage }) {
    return db.syncConflicts.add({
      userId,
      module,
      recordId,
      operationType,
      localPayload,
      serverRecord,
      errorMessage,
      resolved: false,
      createdAt: new Date().toISOString(),
    });
  },

  async getUnresolved(userId) {
    if (!userId) return [];
    return db.syncConflicts
      .where('userId')
      .equals(userId)
      .and((c) => !c.resolved)
      .toArray();
  },

  async resolveUseServer(userId, conflictId) {
    const conflict = await db.syncConflicts.get(conflictId);
    if (!conflict || conflict.userId !== userId) return;

    const tableName = MODULE_TO_TABLE[conflict.module];
    const sealedServer = conflict.serverRecord
      ? await db.seal(tableName, { ...conflict.serverRecord, userId, _pendingSync: false })
      : null;
    const sealedResolvedConflict = await db.seal('syncConflicts', {
      ...conflict,
      resolved: true,
    });

    await db.runPresealedTransaction([tableName, 'syncConflicts'], async (rawDb) => {
      if (sealedServer) {
        await rawDb[tableName].put(sealedServer);
      } else if (conflict.recordId != null) {
        await rawDb[tableName].delete([userId, conflict.recordId]);
      }
      await rawDb.syncConflicts.put(sealedResolvedConflict);
    });
  },

  async resolveKeepMine(userId, conflictId) {
    const conflict = await db.syncConflicts.get(conflictId);
    if (!conflict || conflict.userId !== userId) return;

    const serverVersion = conflict.serverRecord?.version ?? null;
    const sealedQueueEntry = await db.seal('mutationQueue', {
      operationId: `resolve-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId,
      clientId: getDeviceClientId(),
      module: conflict.module,
      operationType: conflict.serverRecord ? 'UPDATE' : 'CREATE',
      recordId: conflict.serverRecord ? conflict.recordId : -Date.now(),
      expectedVersion: serverVersion,
      payload: conflict.localPayload,
      status: 'PENDING',
      retryCount: 0,
      lastError: null,
      createdAt: new Date().toISOString(),
    });
    const sealedResolvedConflict = await db.seal('syncConflicts', {
      ...conflict,
      resolved: true,
    });

    await db.runPresealedTransaction(['mutationQueue', 'syncConflicts'], async (rawDb) => {
      await rawDb.mutationQueue.add(sealedQueueEntry);
      await rawDb.syncConflicts.put(sealedResolvedConflict);
    });
  },
};
