import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCalls } from '@/state/calls';

/**
 * After a call started from the app, the person comes back here: ask how it
 * went while it's fresh, and save the note to the booking. Calls shorter than
 * a few seconds (dialled by mistake, no answer) don't prompt.
 */
export function CallWatcher() {
  const router = useRouter();
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const pending = useCalls.getState().pending;
      if (!pending) return;
      const seconds = Math.round((Date.now() - pending.startedAt) / 1000);
      useCalls.getState().clear();
      if (seconds < 4) return;
      router.push({
        pathname: '/call-log',
        params: { bookingId: pending.bookingId, name: pending.guestName, phone: pending.phone, seconds: String(seconds) },
      });
    });
    return () => sub.remove();
  }, [router]);
  return null;
}
