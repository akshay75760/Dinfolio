import { useState, useEffect } from 'react';
import { networkManager } from '../offline/NetworkManager';

export function useHealthWakeup() {
  const [netState, setNetState] = useState(() => networkManager.getState());

  useEffect(() => {
    networkManager.init();
    return networkManager.subscribe((next) => setNetState(next));
  }, []);

  const mappedStatus =
    netState === 'ONLINE' ? 'ready' : netState === 'OFFLINE' ? 'offline' : 'waking';

  return {
    status: mappedStatus,
    isWaking: netState === 'CONNECTING' || netState === 'CHECKING',
    isOffline: netState === 'OFFLINE',
  };
}
