import { useSyncExternalStore } from 'react';

/** Minimal observable value. Game code writes, React reads. */
export class Store<T> {
  private readonly subs = new Set<() => void>();
  constructor(private value: T) {}
  get = (): T => this.value;
  set(v: T): void { if (v === this.value) return; this.value = v; for (const f of this.subs) f(); }
  patch(p: Partial<T>): void { this.set({ ...this.value, ...p }); }
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => this.subs.delete(f); };
}
export const useStore = <T,>(s: Store<T>): T => useSyncExternalStore(s.subscribe, s.get);
