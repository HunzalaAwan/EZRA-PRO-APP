import { differenceInCalendarDays } from 'date-fns';
import { useRouter } from 'expo-router';
import {
  BellOff,
  CalendarX2,
  CloudSun,
  CreditCard,
  Hourglass,
  Inbox as InboxIcon,
  MessageCircle,
  Settings2,
  Star,
  Ticket,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionRow, Button, Card, Chips, EmptyState, ErrorState, GroupLabel, IconButton, LoadingList, NavBar, Screen, TitleBar, toast } from '@/components/ui';
import type { Alert, AlertKind } from '@/data';
import { useAlerts, useMarkAlertsRead, useSendPayLink } from '@/data/hooks';
import { departureHref } from '@/lib/links';
import { ago, now, parseAny } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import type { Tone } from '@/theme';

type Filter = 'all' | 'action' | 'bookings' | 'money' | 'guests';

const KIND: Record<AlertKind, { icon: LucideIcon; tone: Tone }> = {
  booking: { icon: Ticket, tone: 'success' },
  cancellation: { icon: CalendarX2, tone: 'neutral' },
  payment: { icon: CreditCard, tone: 'success' },
  payment_failed: { icon: CreditCard, tone: 'danger' },
  message: { icon: MessageCircle, tone: 'primary' },
  review: { icon: Star, tone: 'warn' },
  system: { icon: Wrench, tone: 'neutral' },
  capacity: { icon: Users, tone: 'warn' },
  waitlist: { icon: Hourglass, tone: 'info' },
  weather: { icon: CloudSun, tone: 'warn' },
  request: { icon: InboxIcon, tone: 'info' },
};

const IN: Record<Exclude<Filter, 'all' | 'action'>, AlertKind[]> = {
  bookings: ['booking', 'cancellation', 'capacity', 'waitlist', 'request', 'weather'],
  money: ['payment', 'payment_failed'],
  guests: ['message', 'review', 'request'],
};

function group(a: Alert, base: Date): string {
  const diff = differenceInCalendarDays(base, parseAny(a.createdAt));
  if (diff <= 0) return base.getTime() - parseAny(a.createdAt).getTime() < 30 * 60_000 ? 'New' : 'Earlier today';
  if (diff === 1) return 'Yesterday';
  return 'Earlier';
}

export default function Alerts() {
  const router = useRouter();
  const clock = useNow();
  const alerts = useAlerts();
  const markRead = useMarkAlertsRead();
  const payLink = useSendPayLink();
  const [filter, setFilter] = useState<Filter>('all');

  const items = alerts.data?.items ?? [];
  const needs = items.filter((a) => a.actionable && !a.read);
  const shown = items.filter((a) => {
    if (filter === 'all') return true;
    if (filter === 'action') return a.actionable && !a.read;
    return IN[filter].includes(a.kind);
  });

  const groups: { label: string; items: Alert[] }[] = [];
  for (const a of shown) {
    const label = group(a, now());
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(a);
    else groups.push({ label, items: [a] });
  }

  function open(a: Alert) {
    if (!a.read) markRead.mutate([a.id]);
    if (a.conversationId) router.push(`/thread/${a.conversationId}`);
    else if (a.bookingId) router.push(`/booking/${a.bookingId}`);
    else if (a.departureId) router.push(departureHref(a.departureId));
    else if (a.kind === 'message') router.navigate('/inbox');
  }

  async function sendLink(a: Alert) {
    try {
      const res = await payLink.mutateAsync(a.bookingId);
      markRead.mutate([a.id]);
      toast.success(res.sent ? 'Payment link sent' : 'Link not sent. Email isn’t set up.');
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <Screen
      header={
        <>
          <NavBar right={<IconButton icon={Settings2} label="Notification settings" onPress={() => router.push('/notification-settings')} />} />
          <TitleBar
            title="Alerts"
            right={
              <Button
                label="Mark all as read"
                variant="secondary"
                size="sm"
                disabled={!alerts.data?.unread}
                onPress={() => markRead.mutate('all')}
              />
            }
          />
          <View style={{ paddingBottom: 8 }}>
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'action', label: 'Needs action', count: needs.length },
                { value: 'bookings', label: 'Bookings' },
                { value: 'money', label: 'Payments' },
                { value: 'guests', label: 'Guests' },
              ]}
            />
          </View>
        </>
      }
      onRefresh={() => alerts.refetch()}
      contentStyle={{ paddingHorizontal: 16, gap: 12, paddingTop: 8 }}>
      {alerts.isPending ? (
        <LoadingList rows={5} />
      ) : alerts.isError ? (
        <ErrorState error={alerts.error} onRetry={() => void alerts.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState icon={BellOff} title="No alerts" />
      ) : (
        groups.map((g) => (
          <View key={g.label} style={{ gap: 8 }}>
            <GroupLabel>{g.label}</GroupLabel>
            <Card padded={false}>
              {g.items.map((a, i) => {
                const k = KIND[a.kind];
                return (
                  <ActionRow
                    key={a.id}
                    icon={k.icon}
                    tone={k.tone}
                    title={a.title}
                    subtitle={a.body}
                    meta={ago(a.createdAt, clock)}
                    unread={!a.read}
                    divider={i < g.items.length - 1}
                    onPress={() => open(a)}>
                    {a.kind === 'payment_failed' && !a.read && a.bookingId ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <Button label="Send link" size="sm" loading={payLink.isPending} onPress={() => void sendLink(a)} />
                        <Button label="Open booking" size="sm" variant="secondary" onPress={() => open(a)} />
                      </View>
                    ) : null}
                    {a.kind === 'message' && !a.read && a.conversationId ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <Button label="Reply" size="sm" variant="secondary" onPress={() => open(a)} />
                      </View>
                    ) : null}
                  </ActionRow>
                );
              })}
            </Card>
          </View>
        ))
      )}
    </Screen>
  );
}
