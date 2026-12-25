import React, { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { syncEngine } from '../offline/SyncEngine';
import { networkManager } from '../offline/NetworkManager';
import { MutationQueue } from '../offline/MutationQueue';
import { ConflictResolver } from '../offline/ConflictResolver';

const SyncContext = createContext(null);

function readCurrentUser() {
  try {
    const raw = localStorage.getItem('dinfolio_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function SyncProvider({ children }) {
  const queryClient = useQueryClient();
  const [syncState, setSyncState] = useState(syncEngine.snapshot);
  const [networkState, setNetworkState] = useState(networkManager.getState());
  const [failedOps, setFailedOps] = useState([]);
  const [conflicts, setConflicts] = useState([]);

  const refreshDetails = async (userId) => {
    if (!userId) {
      setFailedOps([]);
      setConflicts([]);
      return;
    }
    const [failed, unresolved] = await Promise.all([
      MutationQueue.getFailed(userId),
      ConflictResolver.getUnresolved(userId),
    ]);
    setFailedOps(failed);
    setConflicts(unresolved);
  };

  useEffect(() => {
    networkManager.init();
    const unsubSync = syncEngine.subscribe((snap) => {
      setSyncState(snap);
      const u = readCurrentUser();
      if (u?.id) refreshDetails(u.id);
    });
    const unsubNet = networkManager.subscribe((net) => {
      setNetworkState(net);
      const u = readCurrentUser();
      if (net === 'ONLINE' && u?.id) {
        syncEngine.syncNow(u.id, { runBackgroundHistory: true });
      } else if (net === 'OFFLINE' && u?.id) {
        syncEngine.refreshCounts(u.id);
      }
    });
    const unsubData = syncEngine.onDataChanged(() => {
      queryClient.invalidateQueries();
    });

    const user = readCurrentUser();
    if (user?.id) {
      syncEngine.initializeForUser(user.id);
    }

    return () => {
      unsubSync();
      unsubNet();
      unsubData();
    };
  }, [queryClient]);

  const triggerSync = async () => {
    const user = readCurrentUser();
    if (!user?.id) return;
    await networkManager.checkBackend(true);
    await syncEngine.syncNow(user.id, { runBackgroundHistory: true });
  };

  const retryFailedOperation = async (seq = null) => {
    const user = readCurrentUser();
    if (!user?.id) return;
    await MutationQueue.retryFailed(user.id, seq);
    await triggerSync();
  };

  const discardFailedOperation = async (seq) => {
    const user = readCurrentUser();
    if (!user?.id) return;
    await MutationQueue.discardOperation(user.id, seq);
    await syncEngine.refreshCounts(user.id);
    await refreshDetails(user.id);
    queryClient.invalidateQueries();
  };

  const resolveConflict = async (conflictId, resolution) => {
    const user = readCurrentUser();
    if (!user?.id) return;
    if (resolution === 'KEEP_MINE') {
      await ConflictResolver.resolveKeepMine(user.id, conflictId);
    } else {
      await ConflictResolver.resolveUseServer(user.id, conflictId);
    }
    await syncEngine.refreshCounts(user.id);
    await refreshDetails(user.id);
    queryClient.invalidateQueries();
    if (resolution === 'KEEP_MINE') {
      await syncEngine.syncNow(user.id, { runBackgroundHistory: false });
    }
  };

  const effectiveStatus =
    syncState.status === 'AUTH_REQUIRED'
      ? 'AUTH_REQUIRED'
      : networkState === 'OFFLINE'
      ? 'OFFLINE'
      : networkState === 'CONNECTING' && syncState.status !== 'INITIAL_SYNCING'
      ? 'CONNECTING'
      : syncState.status;

  return (
    <SyncContext.Provider
      value={{
        ...syncState,
        networkState,
        effectiveStatus,
        failedOps,
        conflicts,
        triggerSync,
        retryFailedOperation,
        discardFailedOperation,
        resolveConflict,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSyncContext() {
  return useContext(SyncContext);
}
