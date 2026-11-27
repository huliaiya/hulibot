const MAX_TIMEOUT_MS = 2_147_483_647;

class Store {
  private store = new Map<string, any>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();

  set<T> (key: string, value: T, ttl?: number): void {
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
    this.store.set(key, value);
    if (ttl && ttl > 0) {
      this.scheduleExpiry(key, Date.now() + ttl * 1000);
    }
  }

  private scheduleExpiry (key: string, expireAt: number): void {
    const remaining = expireAt - Date.now();
    if (remaining <= 0) {
      this.store.delete(key);
      this.timers.delete(key);
      return;
    }
    const timer = setTimeout(
      () => this.scheduleExpiry(key, expireAt),
      Math.min(remaining, MAX_TIMEOUT_MS)
    );
    timer.unref?.();
    this.timers.set(key, timer);
  }

  get<T> (key: string): T | null {
    return this.store.get(key) ?? null;
  }

  exists (...keys: string[]): number {
    return keys.filter(key => this.store.has(key)).length;
  }
}

const store = new Store();

export default store;
