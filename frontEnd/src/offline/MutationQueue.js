import { db, MODULE_TO_TABLE, CHILD_CASCADE_RULES, generateOperationId } from './db';

const CLIENT_ID_KEY = 'dinfolio_device_client_id';

export function getDeviceClientId() {
  let cid = localStorage.getItem(CLIENT_ID_KEY);
  if (!cid) {
    cid = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, cid);
  }
  return cid;
}

export const MutationQueue = {
  async enqueueAndApply({
    userId,
    module,
    operationType,
    recordId,
    expectedVersion = null,
    payload = {},
    localApply,
  }) {
    const tableName = MODULE_TO_TABLE[module];
    const tableNames = [tableName, 'mutationQueue'];
    const cascade = CHILD_CASCADE_RULES[module];
    if (cascade) {
      tableNames.push(cascade.table);
    }

    // Collect local writes first so Web Crypto sealing happens BEFORE opening the IDB transaction
    const collectedPuts = [];
    const collectedDeletes = [];
    if (localApply) {
      await localApply({
        put(rec) {
          collectedPuts.push(rec);
        },
        delete(key) {
          collectedDeletes.push(key);
        },
      });
    }

    const sealedPuts = await Promise.all(
      collectedPuts.map((rec) => db.seal(tableName, rec))
    );

    const applyLocalOps = async (rawDb) => {
      const rawTable = rawDb[tableName];
      for (const rec of sealedPuts) {
        await rawTable.put(rec);
      }
      for (const key of collectedDeletes) {
        await rawTable.delete(key);
      }
      if (operationType === 'DELETE' && cascade && recordId != null) {
        await rawDb[cascade.table]
          .where('userId')
          .equals(userId)
          .and((row) => row[cascade.fk] === recordId)
          .delete();
      }
    };

    // Deduplicate against pending local CREATE for temporary negative recordId
    let pendingCreate = null;
    if (recordId != null && recordId < 0) {
      pendingCreate = await db.mutationQueue
        .where('userId')
        .equals(userId)
        .and(
          (item) =>
            item.module === module &&
            item.recordId === recordId &&
            item.operationType === 'CREATE' &&
            item.status === 'PENDING'
        )
        .first();
    }

    if (pendingCreate) {
      if (operationType === 'DELETE') {
        return db.runPresealedTransaction(tableNames, async (rawDb) => {
          await applyLocalOps(rawDb);
          await rawDb.mutationQueue.delete(pendingCreate.seq);
          return { coalesced: true };
        });
      }
      if (operationType === 'UPDATE' && !payload?.action) {
        const mergedPending = await db.seal('mutationQueue', {
          ...pendingCreate,
          payload: { ...(pendingCreate.payload || {}), ...payload },
          createdAt: new Date().toISOString(),
        });
        return db.runPresealedTransaction(tableNames, async (rawDb) => {
          await applyLocalOps(rawDb);
          await rawDb.mutationQueue.put(mergedPending);
          return { coalesced: true };
        });
      }
    }

    const operationId = generateOperationId();
    const sealedQueueEntry = await db.seal('mutationQueue', {
      operationId,
      userId,
      clientId: getDeviceClientId(),
      module,
      operationType,
      recordId,
      expectedVersion,
      payload,
      status: 'PENDING', // PENDING | FAILED | CONFLICT
      retryCount: 0,
      lastError: null,
      createdAt: new Date().toISOString(),
    });

    return db.runPresealedTransaction(tableNames, async (rawDb) => {
      await applyLocalOps(rawDb);
      await rawDb.mutationQueue.add(sealedQueueEntry);
      return { operationId };
    });
  },

  async getPending(userId) {
    return db.mutationQueue
      .where('userId')
      .equals(userId)
      .and((item) => item.status === 'PENDING')
      .sortBy('seq');
  },

  async getFailed(userId) {
    return db.mutationQueue
      .where('userId')
      .equals(userId)
      .and((item) => item.status === 'FAILED')
      .sortBy('seq');
  },

  async getPendingCount(userId) {
    if (!userId) return 0;
    return db.mutationQueue
      .where('userId')
      .equals(userId)
      .and((item) => item.status === 'PENDING' || item.status === 'FAILED')
      .count();
  },

  async getPendingKeySet(userId) {
    const items = await db.mutationQueue.where('userId').equals(userId).toArray();
    const set = new Set();
    for (const item of items) {
      if (item.recordId != null) {
        set.add(`${item.module}:${item.recordId}`);
      }
    }
    return set;
  },

  async retryFailed(userId, seq = null) {
    const items = await db.mutationQueue
      .where('userId')
      .equals(userId)
      .and((i) => i.status === 'FAILED' && (seq === null || i.seq === seq))
      .toArray();
    for (const item of items) {
      await db.mutationQueue.update(item.seq, { status: 'PENDING', lastError: null });
    }
  },

  async discardOperation(userId, seq) {
    const item = await db.mutationQueue.get(seq);
    if (item && item.userId === userId) {
      await db.mutationQueue.delete(seq);
    }
  },
};
