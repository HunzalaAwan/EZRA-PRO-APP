import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { AlertKind, Channel } from '@/data/types';
import { jsonStorage } from '@/lib/storage';
import type { RingSound, VibrationStyle } from '@/lib/tones';

export type ThemePreference = 'system' | 'light' | 'dark';

/** What an alert is about. Each one can go out on several channels at once. */
export type AlertCategory = 'payments' | 'messages' | 'bookings' | 'changes' | 'operations' | 'digest';

export const CATEGORIES: { key: AlertCategory; label: string; hint: string }[] = [
  { key: 'payments', label: 'Payments', hint: 'Declined cards, refunds and payouts' },
  { key: 'messages', label: 'Guest messages', hint: 'Replies and questions from guests' },
  { key: 'bookings', label: 'New bookings', hint: 'Each new booking' },
  { key: 'changes', label: 'Cancellations and changes', hint: 'Cancellations, date changes and the waitlist' },
  { key: 'operations', label: 'On the day', hint: 'Trips filling up and unsigned waivers' },
  { key: 'digest', label: 'Daily summary', hint: 'Today’s trips and guests, each morning' },
];

/** Which category an alert belongs to, for deciding how loud it is. */
export function categoryOf(kind: AlertKind): AlertCategory {
  switch (kind) {
    case 'payment':
    case 'payment_failed':
      return 'payments';
    case 'message':
    case 'review':
    case 'request':
      return 'messages';
    case 'booking':
      return 'bookings';
    case 'cancellation':
    case 'waitlist':
      return 'changes';
    default:
      return 'operations';
  }
}

export interface Preferences {
  theme: ThemePreference;
  channels: Record<AlertCategory, Channel[]>;
  contact: { sms: string; email: string };
  quietHours: { enabled: boolean; from: string; to: string; ringThrough: boolean };
  ring: RingSettings;
  setTheme: (theme: ThemePreference) => void;
  toggleChannel: (category: AlertCategory, channel: Channel) => void;
  setContact: (patch: Partial<Preferences['contact']>) => void;
  setQuietHours: (patch: Partial<Preferences['quietHours']>) => void;
  setRing: (patch: Partial<RingSettings>) => void;
  /** A different sound for one kind of alert; null goes back to the default. */
  setCategorySound: (category: AlertCategory, sound: RingSound | null) => void;
}

export interface RingSettings {
  sound: RingSound;
  vibration: VibrationStyle;
  /** 0 rings once, -1 until opened, otherwise seconds. */
  seconds: number;
  perCategory: Partial<Record<AlertCategory, RingSound>>;
}

export const DEFAULT_RING: RingSettings = { sound: 'bell', vibration: 'pulse', seconds: 30, perCategory: {} };

export const DEFAULT_CHANNELS: Record<AlertCategory, Channel[]> = {
  payments: ['push', 'ring', 'email'],
  messages: ['push'],
  bookings: ['push', 'email'],
  changes: ['push', 'email'],
  operations: ['push', 'ring', 'sms'],
  digest: ['email'],
};

export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      theme: 'system',
      channels: DEFAULT_CHANNELS,
      contact: { sms: '', email: '' },
      quietHours: { enabled: false, from: '22:00', to: '07:00', ringThrough: true },
      ring: DEFAULT_RING,
      setTheme: (theme) => set({ theme }),
      toggleChannel: (category, channel) =>
        set((s) => {
          const current = s.channels[category];
          const next = current.includes(channel) ? current.filter((c) => c !== channel) : [...current, channel];
          return { channels: { ...s.channels, [category]: next } };
        }),
      setContact: (patch) => set((s) => ({ contact: { ...s.contact, ...patch } })),
      setQuietHours: (patch) => set((s) => ({ quietHours: { ...s.quietHours, ...patch } })),
      setRing: (patch) => set((s) => ({ ring: { ...s.ring, ...patch } })),
      setCategorySound: (category, sound) =>
        set((s) => {
          const perCategory = { ...s.ring.perCategory };
          if (sound) perCategory[category] = sound;
          else delete perCategory[category];
          return { ring: { ...s.ring, perCategory } };
        }),
    }),
    {
      name: 'ezra.preferences',
      storage: jsonStorage,
      version: 3,
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<Preferences> & { ringRepeat?: boolean };
        // v1 stored one level per category: start from the defaults.
        if (version < 2) return { theme: old.theme ?? 'system' } as Preferences;
        // v2 had a single "keep ringing" switch.
        const { ringRepeat, ...rest } = old;
        return { ...rest, ring: { ...DEFAULT_RING, seconds: ringRepeat === false ? 0 : -1 } } as Preferences;
      },
    },
  ),
);
