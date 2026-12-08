import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ScanLine, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, ErrorState, LoadingList, NavBar, ProgressBar, Press, Screen, Segmented, Txt } from '@/components/ui';
import type { Booking } from '@/data';
import { useCheckIn, useDay } from '@/data/hooks';
import { haptics } from '@/lib/haptics';
import { money } from '@/lib/money';
import { localDate, now, parseLocal, timeLabel } from '@/lib/time';
import { toast } from '@/components/ui/Toast';
import { useTheme, type Tone } from '@/theme';
import { toneColors } from '@/theme/tokens';

type Filter = 'all' | 'away' | 'here';

const isHere = (b: Booking) => b.status === 'checked_in' || b.status === 'completed';

export default function DepartureScreen() {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const { c } = useTheme();
  const router = useRouter();
  const day = useDay(date ?? localDate(now()));
  const checkIn = useCheckIn();
  const [filter, setFilter] = useState<Filter>('all');

  const d = day.data?.departures.find((x) => x.id === id);
  const parties = (day.data?.bookings ?? []).filter((b) => b.departureId === id && b.status !== 'cancelled');
  const shown = parties.filter((b) => filter === 'all' || (filter === 'here' ? isHere(b) : !isHere(b)));
  const awayParties = parties.filter((b) => !isHere(b)).length;

  async function toggle(b: Booking) {
    const here = !isHere(b);
    if (here) haptics.success();
    else haptics.tap();
    try {
      await checkIn.mutateAsync({ id: b.id, here });
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <Screen
      header={<NavBar />}
      onRefresh={() => day.refetch()}
      footer={<Button label="Scan tickets" icon={ScanLine} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/scan', params: { departureId: id } })} />}
      contentStyle={{ gap: 16, paddingTop: 0 }}>
      {day.isPending ? (
        <LoadingList rows={4} />
      ) : day.isError ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : !d ? (
        <EmptyState icon={Users} title="Departure not found" body="It may have been moved or cancelled" />
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Txt variant="title" style={{ fontSize: 25, lineHeight: 31 }} accessibilityRole="header">
              {d.activityName}
            </Txt>
            <Txt variant="body" color="muted" tabular>
              {[`${format(parseLocal(d.startsAt), 'EEE, MMM d, yyyy')}, ${timeLabel(d.startsAt)}`, d.meetingPoint, d.guideName].filter(Boolean).join(' · ')}
            </Txt>
          </View>

          <Card style={{ gap: 12 }}>
            <View style={styles.between}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Txt variant="display" style={{ fontSize: 30, lineHeight: 36 }} tabular>
                  {d.checkedIn}
                </Txt>
                <Txt variant="bodyStrong" color="muted" tabular>
                  of {d.booked} checked in
                </Txt>
              </View>
              <Txt variant="label" color="muted" tabular>
                {d.booked - d.checkedIn > 0 ? `${d.booked - d.checkedIn} remaining` : 'All checked in'}
              </Txt>
            </View>
            <ProgressBar value={d.booked ? d.checkedIn / d.booked : 0} height={8} fill={d.checkedIn === d.booked && d.booked ? c.successFill : undefined} />
            {d.missingWaivers > 0 ? (
              <Txt variant="caption" color="warnText">
                {d.missingWaivers} unsigned waiver{d.missingWaivers === 1 ? '' : 's'}
              </Txt>
            ) : null}
          </Card>

          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: parties.length },
              { value: 'away', label: 'Not here', count: awayParties },
              { value: 'here', label: 'Here' },
            ]}
          />

          {shown.length === 0 ? (
            <EmptyState
              icon={Users}
              title={filter === 'away' ? 'Everyone is checked in' : filter === 'here' ? 'No one checked in yet' : 'No bookings yet'}
            />
          ) : (
            <Card padded={false} style={{ overflow: 'hidden' }}>
              {shown.map((b, i) => (
                <PartyRow
                  key={b.id}
                  b={b}
                  last={i === shown.length - 1}
                  onToggle={() => void toggle(b)}
                  onOpen={() => router.push(`/booking/${b.id}`)}
                />
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

function PartyRow({ b, last, onToggle, onOpen }: { b: Booking; last: boolean; onToggle: () => void; onOpen: () => void }) {
  const { c } = useTheme();
  const here = isHere(b);
  const unsigned = b.participants.filter((p) => !p.waiverSigned).length;
  const notes: { label: string; tone: Tone }[] = [];
  if (b.balanceDue > 0) notes.push({ label: `${money(b.balanceDue)} due`, tone: 'danger' });
  if (unsigned) notes.push({ label: unsigned === 1 ? '1 waiver missing' : `${unsigned} waivers missing`, tone: 'warn' });
  if (b.note) notes.push({ label: b.note, tone: 'info' });

  return (
    <View style={[styles.party, !last && { borderBottomWidth: 1, borderBottomColor: c.divider }]}>
      <Press onPress={onOpen} style={{ flex: 1, gap: 4, minHeight: 44, justifyContent: 'center' }} accessibilityLabel={`Open booking for ${b.guestName}`}>
        <Txt variant="label" style={{ fontSize: 15 }} numberOfLines={1}>
          {b.guestName}{' '}
          <Txt variant="small" color="muted" tabular style={{ fontSize: 13 }}>
            × {b.party}
          </Txt>
        </Txt>
        {notes.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {notes.map((n) => {
              const t = toneColors(c, n.tone);
              return (
                <View key={n.label} style={{ backgroundColor: t.bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Txt variant="small" color={t.fg} numberOfLines={1}>
                    {n.label}
                  </Txt>
                </View>
              );
            })}
          </View>
        ) : null}
      </Press>
      <Press
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: here }}
        accessibilityLabel={here ? `Undo check-in for ${b.guestName}` : `Check in ${b.guestName}`}
        pressedOpacity={0.8}
        style={[
          styles.check,
          here ? { backgroundColor: c.successFill, borderColor: c.successFill } : { backgroundColor: c.surface, borderColor: c.borderStrong },
        ]}>
        {here ? <Check size={22} color="#FFFFFF" strokeWidth={2.8} /> : null}
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  party: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 16, paddingRight: 12 },
  check: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
