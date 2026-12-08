import { repo } from '@/data';
import type { Channel } from '@/data/types';
import { enablePush, pushStatus } from '@/lib/push';

import { usePreferences, type AlertCategory } from './preferences';

/** Which web-dashboard email switch a kind of alert maps to (PUT /api/notifications/me). */
export const EMAIL_SWITCH: Partial<Record<AlertCategory, 'newBooking' | 'inboxReply' | 'manifest'>> = {
  bookings: 'newBooking',
  messages: 'inboxReply',
  digest: 'manifest',
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  push: 'Push',
  ring: 'Ring',
  sms: 'Text',
  email: 'Email',
};

/** "Push, Ring and Email", or "Off". */
export function channelSummary(on: Channel[]): string {
  const order: Channel[] = ['push', 'ring', 'sms', 'email'];
  const names = order.filter((c) => on.includes(c)).map((c) => CHANNEL_LABEL[c]);
  if (!names.length) return 'Off';
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Turn one way of being told on or off for a kind of alert. Asks for push
 * permission when push is turned on, and keeps email in step with the web
 * dashboard. Returns an error message, or null.
 */
export async function setChannel(category: AlertCategory, channel: Channel, on: boolean): Promise<string | null> {
  const prefs = usePreferences.getState();
  if (prefs.channels[category].includes(channel) !== on) prefs.toggleChannel(category, channel);
  if (channel === 'push' && on && (await pushStatus().catch(() => 'undetermined')) !== 'granted') {
    const res = await enablePush().catch(() => ({ token: null, reason: 'Notifications aren’t supported on this device.' }));
    if (!res.token && res.reason) return res.reason;
  }
  const sw = EMAIL_SWITCH[category];
  if (channel === 'email' && sw) {
    try {
      await repo.saveEmailAlerts({ [sw]: on });
    } catch (e) {
      usePreferences.getState().toggleChannel(category, channel);
      return e instanceof Error ? e.message : 'Couldn’t save. Try again.';
    }
  }
  return null;
}
