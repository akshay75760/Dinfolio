import { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';

export function useHealthWakeup() {
  const [status, setStatus] = useState('checking'); // 'checking' | 'ready' | 'waking'

  useEffect(() => {
    let isMounted = true;
    const timeout = setTimeout(() => {
      if (isMounted && status === 'checking') {
        setStatus('waking');
      }
    }, 1500);

    apiClient.get('/api/v1/health')
      .then(() => {
        if (isMounted) setStatus('ready');
      })
      .catch(() => {
        if (isMounted) setStatus('waking');
      })
      .finally(() => {
        clearTimeout(timeout);
      });

    return () => {
      isMounted = false;
      clearTimeout(timeout);
    };
  }, []);

  return { status, isWaking: status === 'waking' };
}
