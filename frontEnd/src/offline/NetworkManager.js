import apiClient from '../api/apiClient';

class NetworkManager {
  constructor() {
    this.listeners = new Set();
    this.state = typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'CHECKING';
    this.inFlightPromise = null;
    this.retryTimer = null;
    this.backoffMs = 2000;
    this.initialized = false;
  }

  init() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    window.addEventListener('online', () => {
      this.backoffMs = 2000;
      this.checkBackend(true);
    });
    window.addEventListener('offline', () => {
      this.clearRetry();
      this.setState('OFFLINE');
    });

    this.checkBackend(false);
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  setState(nextState) {
    if (this.state !== nextState) {
      this.state = nextState;
      this.listeners.forEach((fn) => fn(this.state));
    }
  }

  getState() {
    return this.state;
  }

  isBackendReachable() {
    return this.state === 'ONLINE';
  }

  clearRetry() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  async checkBackend(force = false) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setState('OFFLINE');
      return false;
    }
    if (this.inFlightPromise && !force) {
      return this.inFlightPromise;
    }

    if (this.state === 'OFFLINE') {
      this.setState('CONNECTING');
    }

    this.inFlightPromise = apiClient
      .get('/api/v1/health', { timeout: 15000 })
      .then(() => {
        this.backoffMs = 2000;
        this.clearRetry();
        this.setState('ONLINE');
        return true;
      })
      .catch(() => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          this.setState('OFFLINE');
        } else {
          this.setState('CONNECTING');
          this.scheduleReconnect();
        }
        return false;
      })
      .finally(() => {
        this.inFlightPromise = null;
      });

    return this.inFlightPromise;
  }

  scheduleReconnect() {
    if (this.retryTimer) return;
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, 30000);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.checkBackend(true);
    }, delay);
  }
}

export const networkManager = new NetworkManager();
