/**
 * Persistent key-value storage.
 *
 * `expo-sqlite/localStorage/install` gives React Native a synchronous
 * `localStorage` backed by SQLite. The Expo Supabase guide uses it for the
 * auth session, and the app's own small stores (preferences, call notes) use
 * it too, so there is one storage engine instead of three.
 */
import 'expo-sqlite/localStorage/install';

import { createJSONStorage } from 'zustand/middleware';

export const jsonStorage = createJSONStorage(() => globalThis.localStorage);

export const kv = {
  get(key: string): string | null {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      globalThis.localStorage.setItem(key, value);
    } catch {
      // Storage full or unavailable: the app keeps working without it.
    }
  },
  remove(key: string) {
    try {
      globalThis.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};
