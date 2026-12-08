import type { Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { Alert } from '@/data';
import { useAlerts } from '@/data/hooks';
import { departureHref } from '@/lib/links';
import { now } from '@/lib/time';
import { categoryOf, usePreferences } from '@/state/preferences';
import { inQuietHours, useRinger } from '@/state/ringer';

import { toast } from './ui/Toast';

export function alertHref(a: Pick<Alert, 'conversationId' | 'bookingId' | 'departureId'>): Href | undefined {
  if (a.conversationId) return `/thread/${a.conversationId}`;
  if (a.bookingId) return `/booking/${a.bookingId}`;
  if (a.departureId) return departureHref(a.departureId);
  return undefined;
}

/**
 * Watches the alert feed while the app is open. A new alert whose kind is set
 * to "Ring" rings the bell; one set to "Push" shows a banner. Alerts already
 * in the feed when the app opened never ring.
 */
export function AlertWatcher() {
  const alerts = useAlerts();
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const items = alerts.data?.items;
    if (!items) return;
    if (!seen.current) {
      seen.current = new Set(items.map((a) => a.id));
      return;
    }
    const fresh = items.filter((a) => !seen.current!.has(a.id) && !a.read);
    for (const a of items) seen.current.add(a.id);
    if (!fresh.length) return;

    const prefs = usePreferences.getState();
    const quiet = prefs.quietHours.enabled && inQuietHours(prefs.quietHours.from, prefs.quietHours.to, now());
    const ringing = fresh.find((a) => prefs.channels[categoryOf(a.kind)].includes('ring'));
    if (ringing && (!quiet || prefs.quietHours.ringThrough)) {
      useRinger.getState().ring({
        id: ringing.id,
        title: ringing.title,
        body: ringing.body,
        href: alertHref(ringing),
        tone: ringing.severity === 'danger' ? 'danger' : ringing.severity === 'warning' ? 'warn' : 'primary',
        category: categoryOf(ringing.kind),
      });
      return;
    }
    const banner = fresh.find((a) => prefs.channels[categoryOf(a.kind)].includes('push'));
    if (banner && !quiet) toast.success(banner.title);
  }, [alerts.data]);

  return null;
}
