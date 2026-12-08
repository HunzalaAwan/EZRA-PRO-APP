import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { Bell, CreditCard, FileText, Inbox as InboxIcon, MessageCircle, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HeaderActions } from '@/components/HeaderActions';
import { NextDepartureCard } from '@/components/NextDepartureCard';
import { ActionRow, Card, ErrorState, Press, Screen, SectionHeader, Skeleton, Txt } from '@/components/ui';
import type { Alert, MoneySummary, SalesStats } from '@/data';
import { useAlerts, useInbox, useMoney, useStats, useToday } from '@/data/hooks';
import { departureHref } from '@/lib/links';
import { money, percentChange } from '@/lib/money';
import { ago, parseLocal } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/state/session';
import { radius, useTheme, type Tone } from '@/theme';

interface NeedsItem {
  key: string;
  icon: typeof Bell;
  tone: Tone;
  title: string;
  subtitle: string;
  action?: string;
  onPress: () => void;
}

export default function Today() {
  const router = useRouter();
  const { c } = useTheme();
  const session = useSession((s) => s.session);
  const clock = useNow();
  const day = useToday();
  const alerts = useAlerts();
  const waiting = useInbox('needs_reply');
  const week = useMoney();
  const stats = useStats();

  const departures = day.data?.departures ?? [];
  const bookings = (day.data?.bookings ?? []).filter((b) => b.status !== 'cancelled');
  const next = departures.find((d) => d.status === 'boarding' || d.status === 'scheduled') ?? departures.find((d) => d.status === 'out');

  const needs: NeedsItem[] = [];
  for (const a of (alerts.data?.items ?? []).filter((x) => !x.read && x.actionable && x.kind !== 'message' && x.kind !== 'weather')) {
    needs.push(alertItem(a, router));
  }
  const conversations = waiting.data?.items ?? [];
  if (conversations.length) {
    const oldest = conversations.reduce((o, cv) => (cv.lastMessageAt < o.lastMessageAt ? cv : o));
    needs.push({
      key: 'inbox',
      icon: MessageCircle,
      tone: 'neutral',
      title: conversations.length === 1 ? `${conversations[0].guestName} is waiting for a reply` : `${conversations.length} guests waiting for a reply`,
      subtitle: `Oldest ${ago(oldest.lastMessageAt, clock)} ago`,
      onPress: () => (conversations.length === 1 ? router.push(`/thread/${conversations[0].id}`) : router.navigate('/inbox')),
    });
  }

  const guests = bookings.reduce((s, b) => s + b.party, 0);
  const here = departures.reduce((s, d) => s + d.checkedIn, 0);

  return (
    <Screen
      onRefresh={() => Promise.all([day.refetch(), alerts.refetch(), waiting.refetch(), week.refetch(), stats.refetch()])}
      contentStyle={{ paddingTop: 8, gap: 24 }}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="overline" color="muted" numberOfLines={1}>
            {session?.workspace.name}
          </Txt>
          <Txt variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
            {format(clock, 'EEEE, MMM d')}
          </Txt>
        </View>
        <HeaderActions />
      </View>

      {day.isPending ? (
        <Skeleton height={232} r={radius.hero} />
      ) : day.isError ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : next ? (
        <NextDepartureCard
          d={next}
          clock={clock}
          onOpen={() => router.push(departureHref(next.id, next.startsAt))}
          onScan={() => router.push({ pathname: '/scan', params: { departureId: next.id } })}
        />
      ) : (
        <Card style={{ gap: 4 }}>
          <Txt variant="heading">{departures.length ? 'Every departure is back' : 'Nothing scheduled today'}</Txt>
          <Press
            onPress={() =>
              router.navigate({
                pathname: '/bookings',
                params: { view: 'schedule' },
              })
            }
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt variant="label" color="primaryInk">
              See the week
            </Txt>
          </Press>
        </Card>
      )}

      <View style={{ gap: 8 }}>
        <SectionHeader
          title="To do"
          count={needs.length}
          action={
            <Press onPress={() => router.push('/alerts')} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt variant="label" color="primaryInk">
                All alerts
              </Txt>
            </Press>
          }
        />
        {alerts.isPending || waiting.isPending ? (
          <Skeleton height={148} />
        ) : needs.length ? (
          <Card padded={false}>
            {needs.slice(0, 4).map((n, i, list) => (
              <ActionRow
                key={n.key}
                icon={n.icon}
                tone={n.tone}
                title={n.title}
                subtitle={n.subtitle}
                divider={i < list.length - 1}
                onPress={n.onPress}
                chevron={!n.action}
                trailing={
                  n.action ? (
                    <Txt variant="label" color="primaryInk">
                      {n.action}
                    </Txt>
                  ) : undefined
                }
              />
            ))}
          </Card>
        ) : (
          <Card>
            <Txt variant="body" color="text2">
              Nothing waiting on you
            </Txt>
          </Card>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeader title="Today" />
        <Card padded={false} style={styles.strip}>
          <Figure
            label="Bookings"
            value={stats.data ? `${stats.data.today.newBookings}${stats.data.today.more ? '+' : ''}` : '–'}
            onPress={() =>
              router.navigate({
                pathname: '/bookings',
                params: { view: 'latest' },
              })
            }
          />
          <View style={[styles.vrule, { backgroundColor: c.divider }]} />
          <Figure
            label="Sales"
            value={stats.data ? money(stats.data.today.sales) : '–'}
            onPress={() =>
              router.navigate({
                pathname: '/bookings',
                params: { view: 'latest' },
              })
            }
          />
          <View style={[styles.vrule, { backgroundColor: c.divider }]} />
          <Figure
            label="Checked in"
            value={`${here} of ${guests}`}
            onPress={() =>
              router.navigate({
                pathname: '/bookings',
                params: { view: 'schedule' },
              })
            }
          />
        </Card>
      </View>

      {week.data || stats.data ? (
        <Sales month={stats.data?.month ?? null} week={week.data ?? null} clock={clock} onOpen={() => router.push('/money')} />
      ) : (
        <Skeleton height={300} />
      )}

      <Card padded={false}>
        <ActionRow
          icon={FileText}
          title="New invoice"
          subtitle="Bill a guest for rentals, extras or a private trip"
          chevron
          onPress={() => router.push('/invoice/new')}
        />
      </Card>
    </Screen>
  );
}

function alertItem(a: Alert, router: ReturnType<typeof useRouter>): NeedsItem {
  const go = () => {
    if (a.bookingId) router.push(`/booking/${a.bookingId}`);
    else if (a.departureId) router.push(departureHref(a.departureId));
    else router.push('/alerts');
  };
  if (a.kind === 'payment_failed') {
    return {
      key: a.id,
      icon: CreditCard,
      tone: 'danger',
      title: a.title,
      subtitle: a.body,
      action: 'Resend',
      onPress: go,
    };
  }
  if (a.kind === 'request') {
    return {
      key: a.id,
      icon: InboxIcon,
      tone: 'neutral',
      title: a.title,
      subtitle: a.body,
      onPress: go,
    };
  }
  return {
    key: a.id,
    icon: TriangleAlert,
    tone: a.severity === 'danger' ? 'danger' : 'neutral',
    title: a.title,
    subtitle: a.body,
    onPress: go,
  };
}

function Figure({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={`${label}: ${value}`} style={styles.figure}>
      <Txt variant="caption" color="muted" numberOfLines={1}>
        {label}
      </Txt>
      <Txt variant="figure" style={{ fontSize: 20, lineHeight: 26 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
    </Press>
  );
}

const CHART_H = 104;

/**
 * The one chart on Today. Month to date on top, the last 7 days as bars with
 * only today in the accent, then the month's counts and what is still unpaid.
 */
function Sales({ month, week, clock, onOpen }: { month: NonNullable<SalesStats['month']> | null; week: MoneySummary | null; clock: Date; onOpen: () => void }) {
  const { c } = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const days = week?.days ?? [];
  const max = Math.max(1, ...days.map((d) => d.revenue));
  const shown = picked !== null ? days[picked] : null;
  const weekChange = week?.previousTotal ? percentChange(week.total, week.previousTotal) : null;
  const owed = week?.outstanding.reduce((s, b) => s + b.balanceDue, 0) ?? 0;
  const headline = month ? month.sales : (week?.total ?? 0);
  const change = month ? month.change : weekChange;

  return (
    <Card style={{ gap: 20 }}>
      <Press
        onPress={onOpen}
        accessibilityLabel={`${month ? `${format(clock, 'MMMM')} so far` : 'Last 7 days'}: ${money(headline)}. Open money`}
        style={{ gap: 4 }}>
        <Txt variant="overline" color="muted">
          {month ? `${format(clock, 'MMMM')} so far` : 'Last 7 days'}
        </Txt>
        <View style={styles.figureLine}>
          <Txt variant="figure" style={{ fontSize: 32, lineHeight: 38 }} tabular>
            {money(headline)}
          </Txt>
          {change !== null ? (
            <Txt variant="caption" color={change >= 0 ? 'successText' : 'dangerText'} tabular>
              {change >= 0 ? '+' : '−'}
              {Math.abs(Math.round(change))}% vs {month ? 'last month' : 'previous week'}
            </Txt>
          ) : null}
        </View>
      </Press>

      {days.length ? (
        <View style={{ gap: 8 }}>
          <View style={styles.row}>
            <Txt variant="caption" color="muted">
              {shown ? format(parseLocal(shown.date), 'EEEE, MMM d') : 'Last 7 days'}
            </Txt>
            <Txt variant="caption" color="text2" tabular>
              {shown ? `${money(shown.revenue)}, ${shown.bookings} booking${shown.bookings === 1 ? '' : 's'}` : money(week?.total ?? 0)}
            </Txt>
          </View>
          <View style={styles.chart}>
            {days.map((d, i) => {
              const h = Math.max(4, Math.round((d.revenue / max) * CHART_H));
              const lead = picked === null ? i === days.length - 1 : picked === i;
              return (
                <Press
                  key={d.date}
                  onPress={() => setPicked(picked === i ? null : i)}
                  accessibilityLabel={`${format(parseLocal(d.date), 'EEEE')}: ${money(d.revenue)}, ${d.bookings} bookings`}
                  style={styles.barSlot}>
                  <View
                    style={{
                      height: CHART_H,
                      justifyContent: 'flex-end',
                      width: '100%',
                      alignItems: 'center',
                    }}>
                    <View
                      style={{
                        width: '56%',
                        height: h,
                        borderTopLeftRadius: 4,
                        borderTopRightRadius: 4,
                        backgroundColor: lead ? c.primary : c.chartMuted,
                      }}
                    />
                  </View>
                  <Txt variant="small" color={lead ? 'text' : 'muted'} style={{ fontSize: 11 }}>
                    {format(parseLocal(d.date), 'EEEEE')}
                  </Txt>
                </Press>
              );
            })}
          </View>
        </View>
      ) : null}

      {month ? (
        <View style={[styles.split, { borderTopColor: c.divider }]}>
          <Count label="Bookings" value={String(month.bookings)} />
          <Count label="Cancelled" value={String(month.cancelled)} />
          <Count label="Average" value={money(Math.round(month.average / 100) * 100)} />
        </View>
      ) : null}

      {owed > 0 ? (
        <Press onPress={onOpen} style={[styles.owed, { borderTopColor: c.divider }]} accessibilityLabel={`${money(owed)} unpaid on today's trips`}>
          <Txt variant="body" color="text2" style={{ flex: 1 }}>
            Unpaid on today’s trips
          </Txt>
          <Txt variant="bodyStrong" color="dangerText" tabular>
            {money(owed)}
          </Txt>
        </Press>
      ) : null}
    </Card>
  );
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt variant="caption" color="muted">
        {label}
      </Txt>
      <Txt variant="bodyStrong" tabular numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero: { gap: 16, padding: 20, borderRadius: radius.hero },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  when: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row', gap: 8 },
  strip: { flexDirection: 'row', alignItems: 'stretch' },
  figure: { flex: 1, paddingVertical: 16, paddingHorizontal: 16, gap: 4 },
  vrule: { width: StyleSheet.hairlineWidth * 2, marginVertical: 16 },
  figureLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 12,
  },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  barSlot: { flex: 1, alignItems: 'center', gap: 8 },
  split: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    paddingTop: 16,
  },
  owed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    paddingTop: 16,
    marginTop: -4,
  },
});
