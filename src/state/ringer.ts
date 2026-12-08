import type { Href } from 'expo-router';
import { create } from 'zustand';

import type { RingSound } from '@/lib/tones';

import type { AlertCategory } from './preferences';

export interface RingingAlert {
  id: string;
  title: string;
  body: string;
  /** Where "Open" goes. */
  href?: Href;
  tone: 'danger' | 'warn' | 'primary';
  /** Picks the sound when that kind of alert has its own. */
  category?: AlertCategory;
  /** Overrides everything: for previews. */
  sound?: RingSound;
}

interface RingerState {
  current: RingingAlert | null;
  /** Ring now, replacing anything already ringing. */
  ring: (alert: RingingAlert) => void;
  stop: () => void;
}

export const useRinger = create<RingerState>()((set) => ({
  current: null,
  ring: (alert) => set({ current: alert }),
  stop: () => set({ current: null }),
}));

/** True when `now` falls inside quiet hours that may wrap past midnight. */
export function inQuietHours(from: string, to: string, at: Date): boolean {
  const mins = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const t = at.getHours() * 60 + at.getMinutes();
  const a = mins(from);
  const b = mins(to);
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

/** "21:30" → "9:30 PM". */
export function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const hour = (h || 0) % 12 || 12;
  return `${hour}:${String(m || 0).padStart(2, '0')} ${(h || 0) < 12 ? 'AM' : 'PM'}`;
}
