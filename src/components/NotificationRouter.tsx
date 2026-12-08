import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { repo } from '@/data';
import { queryClient } from '@/data/query';
import type { AlertKind } from '@/data/types';
import { categoryOf } from '@/state/preferences';
import { useRinger } from '@/state/ringer';

/*
 * Push payload contract (for the backend push worker, Blueprint §Backend):
 *   { url: '/booking/<id>', bookingId?, conversationId?, kind, ring? }
 * `ring: true` (for kinds the person set to Ring) also needs the sound file
 * and, on Android, the channel id the person’s ring settings pick:
 * `ringRoute(category)` in lib/push.ts (for example `classic.wav` on
 * `ring-classic-pulse`). Add `categoryIdentifier` set to one of the
 * categories below, so the lock screen offers the fix as a button.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

async function registerCategories() {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync('payment_failed', [
    { identifier: 'pay_link', buttonTitle: 'Send pay link', options: { opensAppToForeground: false } },
    { identifier: 'open', buttonTitle: 'Open booking', options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('message', [
    {
      identifier: 'reply',
      buttonTitle: 'Reply',
      textInput: { submitButtonTitle: 'Send', placeholder: 'Reply to guest…' },
      options: { opensAppToForeground: false },
    },
  ]);
  await Notifications.setNotificationCategoryAsync('check_in', [
    { identifier: 'open', buttonTitle: 'Open manifest', options: { opensAppToForeground: true } },
  ]);
}

/** Routes notification taps and runs lock-screen actions. Mounted once, signed in. */
export function NotificationRouter() {
  const router = useRouter();

  useEffect(() => {
    void registerCategories().catch(() => undefined);

    const sub = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;
      const action = response.actionIdentifier;
      try {
        if (action === 'pay_link' && typeof data.bookingId === 'string') {
          await repo.sendPayLink(data.bookingId);
          return;
        }
        if (action === 'reply' && typeof data.conversationId === 'string' && response.userText?.trim()) {
          await repo.reply(data.conversationId, response.userText.trim());
          void queryClient.invalidateQueries({ queryKey: ['inbox'] });
          return;
        }
      } catch {
        // Fall through and open the app so the person can finish it by hand.
      }
      if (typeof data.url === 'string' && data.url.startsWith('/')) router.push(data.url as Href);
    });
    // A push flagged `ring` that arrives while the app is open rings the bell.
    const received = Notifications.addNotificationReceivedListener((n) => {
      const data = (n.request.content.data ?? {}) as Record<string, unknown>;
      if (!data.ring) return;
      useRinger.getState().ring({
        id: n.request.identifier,
        title: n.request.content.title ?? 'Alert',
        body: n.request.content.body ?? '',
        href: typeof data.url === 'string' && data.url.startsWith('/') ? (data.url as Href) : undefined,
        tone: 'danger',
        category: typeof data.kind === 'string' ? categoryOf(data.kind as AlertKind) : undefined,
      });
    });

    return () => {
      sub.remove();
      received.remove();
    };
  }, [router]);

  return null;
}
