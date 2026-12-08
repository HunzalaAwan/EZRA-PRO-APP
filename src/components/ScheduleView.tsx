import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { CalendarX2 } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import type { Departure } from '@/data';
import { useDay } from '@/data/hooks';
import { departureHref } from '@/lib/links';
import { addDays, localDate, now, parseLocal, shortTime } from '@/lib/time';
import { radius, useTheme } from '@/theme';

import { Pill, ProgressBar } from './ui/primitives';
import { Press } from './ui/Press';
import { EmptyState, ErrorState, LoadingList } from './ui/States';
import { Txt } from './ui/Text';

/** The week ahead by departure: a day strip, then each departure's fill. */
export function ScheduleView() {
  const { c } = useTheme();
  const router = useRouter();
  const today = localDate(now());
  const [date, setDate] = useState(today);
  const day = useDay(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const departures = day.data?.departures ?? [];
  const guests = departures.reduce((s, d) => s + d.booked, 0);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={day.isRefetching} onRefresh={() => void day.refetch()} tintColor={c.primary} />}>
      <View style={styles.week} accessibilityRole="tablist">
        {week.map((d) => {
          const on = d === date;
          const parsed = parseLocal(d);
          return (
            <Press
              key={d}
              haptic
              onPress={() => setDate(d)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={format(parsed, 'EEEE, MMMM d, yyyy')}
              style={[styles.day, on && { backgroundColor: c.inverse }]}>
              <Txt variant="small" color={on ? 'onInverse' : 'muted'} style={{ fontSize: 11 }}>
                {d === today ? 'Today' : format(parsed, 'EEE')}
              </Txt>
              <Txt variant="heading" color={on ? 'onInverse' : 'text'} tabular style={{ fontSize: 17 }}>
                {format(parsed, 'd')}
              </Txt>
            </Press>
          );
        })}
      </View>
      <Txt variant="caption" color="muted" tabular style={{ paddingHorizontal: 20, paddingVertical: 10, fontSize: 14 }}>
        {day.data
          ? `${format(parseLocal(date), 'EEEE, MMMM d')} · ${departures.length} departure${departures.length === 1 ? '' : 's'}, ${guests} guest${guests === 1 ? '' : 's'}`
          : ' '}
      </Txt>
      <View style={{ gap: 12, paddingHorizontal: 16 }}>
        {day.isPending ? (
          <LoadingList rows={4} />
        ) : day.isError ? (
          <ErrorState error={day.error} onRetry={() => void day.refetch()} />
        ) : departures.length === 0 ? (
          <EmptyState icon={CalendarX2} title="No departures" />
        ) : (
          departures.map((d) => <DepartureRow key={d.id} d={d} onPress={() => router.push(departureHref(d.id, d.startsAt))} />)
        )}
      </View>
    </ScrollView>
  );
}

function DepartureRow({ d, onPress }: { d: Departure; onPress: () => void }) {
  const { c } = useTheme();
  const done = d.status === 'done' || d.status === 'cancelled';
  const live = d.status === 'boarding' || d.status === 'out';
  const fill = d.unlimited ? 0 : d.capacity ? d.booked / d.capacity : 0;

  const border = live ? { borderColor: c.primary, borderWidth: 1.5 } : { borderColor: c.border, borderWidth: StyleSheet.hairlineWidth * 2 };
  const seats = d.unlimited ? `${d.booked} booked` : `${d.booked} of ${d.capacity} seats`;
  const detail =
    d.status === 'done'
      ? `${d.booked} guests · ${d.checkedIn === d.booked ? 'all checked in' : `${d.checkedIn} checked in`}`
      : [seats, live ? `${d.checkedIn} checked in` : '', d.guideName].filter(Boolean).join(' · ');

  return (
    <View style={styles.row}>
      <Txt variant="small" color={live ? 'primaryInk' : 'muted'} tabular style={styles.time}>
        {shortTime(d.startsAt)}
      </Txt>
      <Press
        onPress={onPress}
        accessibilityLabel={`${d.activityName}, ${detail}`}
        style={[styles.card, { backgroundColor: done ? c.sunken : c.surface }, done ? null : border]}>
        <View style={styles.cardTop}>
          <Txt variant="bodyStrong" color={done ? 'text2' : 'text'} style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
            {d.activityName}
          </Txt>
          {d.status === 'boarding' ? <Pill label="Boarding" tone="primary" /> : null}
          {d.status === 'out' ? <Pill label="On the water" tone="primary" /> : null}
          {d.status === 'done' ? <Pill label="Done" /> : null}
          {d.status === 'cancelled' ? <Pill label="Cancelled" tone="danger" /> : null}
          {d.status === 'weather_hold' ? <Pill label="Weather hold" tone="warn" /> : null}
          {!live && !done && d.waitlistCount > 0 ? <Pill label={`${d.waitlistCount} on waitlist`} /> : null}
        </View>
        {!done && !d.unlimited ? <ProgressBar value={fill} height={4} fill={live ? c.primary : c.muted} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt variant="caption" color="text2" tabular numberOfLines={1} style={{ flex: 1 }}>
            {detail}
          </Txt>
        </View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', paddingHorizontal: 16, gap: 4, paddingTop: 4 },
  day: { flex: 1, height: 60, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  time: { width: 40, paddingTop: 16, textAlign: 'right' },
  card: { flex: 1, padding: 16, borderRadius: radius.card, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
