import * as Linking from 'expo-linking';
import { create } from 'zustand';

import { toast } from '@/components/ui/Toast';

export interface PendingCall {
  bookingId: string;
  guestName: string;
  phone: string;
  startedAt: number;
}

interface CallState {
  pending: PendingCall | null;
  /** Hand the number to the phone app and remember who we called. */
  call: (c: Omit<PendingCall, 'startedAt'>) => Promise<void>;
  clear: () => void;
}

export const useCalls = create<CallState>()((set) => ({
  pending: null,
  async call(c) {
    const digits = c.phone.replace(/[^\d+]/g, '');
    if (!digits) {
      toast.error('There’s no phone number on this booking.');
      return;
    }
    try {
      await Linking.openURL(`tel:${digits}`);
      set({ pending: { ...c, startedAt: Date.now() } });
    } catch {
      toast.error('This device can’t place calls.');
    }
  },
  clear: () => set({ pending: null }),
}));
