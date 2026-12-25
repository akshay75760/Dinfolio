import { useQuery } from '@tanstack/react-query';
import { useSyncStatus } from './useSyncStatus';

export function useOfflineQuery({ queryKey, queryFn, enabled = true, ...options }) {
  const { historicalComplete, effectiveStatus, pendingCount } = useSyncStatus();
  const query = useQuery({
    queryKey,
    queryFn,
    enabled,
    ...options,
  });

  return {
    ...query,
    isPartialHistory: !historicalComplete,
    isOfflineMode: effectiveStatus === 'OFFLINE' || effectiveStatus === 'CONNECTING',
    hasPendingSync: pendingCount > 0,
  };
}
