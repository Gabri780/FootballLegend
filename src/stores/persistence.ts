import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

// Separate MMKV instance from the durable career save (football-legend-save).
// INFRA-01 gap-closure: this instance now holds ONLY the in-funnel `playerDraft`
// (a pre-commit, non-career pointer — see careerStore `partialize`). The committed
// career is persisted EXCLUSIVELY through the validated/checksummed SaveEnvelope
// (MmkvSaveStore + careerSaveWriter), so this is no longer a second silent copy of
// the durable career save.
// react-native-mmkv v4 (Nitro): created via createMMKV({id}), not `new MMKV`.
const mmkv = createMMKV({ id: 'football-legend-zustand' });

// Raw, synchronous MMKV-backed StateStorage. The debounce wrapper below
// decorates this for the persisted careerStore (D-13).
const rawStorage: StateStorage = {
  setItem: (name, value) => {
    mmkv.set(name, value);
  },
  getItem: (name) => mmkv.getString(name) ?? null,
  removeItem: (name) => {
    mmkv.remove(name);
  },
};

// D-13 — trailing debounce (~1s) so a burst of setState calls during a tick
// coalesces into one MMKV write, avoiding the UI hitch on low-end Android.
// `flush()` runs all pending writes immediately — called from commitDraft /
// advanceMatchday and from AppState background (01-01b).
const DEBOUNCE_MS = 1000;

interface DebouncedStorage extends StateStorage {
  flush(): void;
}

function createDebouncedStorage(base: StateStorage, delay: number): DebouncedStorage {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const pending = new Map<string, string>();

  const writeNow = (name: string): void => {
    const value = pending.get(name);
    if (value !== undefined) {
      base.setItem(name, value);
      pending.delete(name);
    }
    const t = timers.get(name);
    if (t) {
      clearTimeout(t);
      timers.delete(name);
    }
  };

  return {
    setItem: (name, value) => {
      pending.set(name, value);
      const existing = timers.get(name);
      if (existing) clearTimeout(existing);
      timers.set(
        name,
        setTimeout(() => writeNow(name), delay),
      );
    },
    getItem: (name) => {
      // Serve the freshest pending value if a write is in flight.
      const p = pending.get(name);
      return p !== undefined ? p : base.getItem(name);
    },
    removeItem: (name) => {
      const t = timers.get(name);
      if (t) {
        clearTimeout(t);
        timers.delete(name);
      }
      pending.delete(name);
      base.removeItem(name);
    },
    flush: () => {
      for (const name of Array.from(pending.keys())) writeNow(name);
    },
  };
}

export const mmkvZustandStorage: DebouncedStorage = createDebouncedStorage(rawStorage, DEBOUNCE_MS);
