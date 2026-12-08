import { StyleSheet, View } from 'react-native';

import type { Booking } from '@/data';
import { money } from '@/lib/money';
import { ago, agoPhrase, now, parseAny, whenLabel } from '@/lib/time';
import { useTheme } from '@/theme';

import { Press } from './ui/Press';
import { Avatar } from './ui/primitives';
import { Txt } from './ui/Text';

export function paymentLine(b: Booking): { label: string; color: 'successText' | 'dangerText' | 'muted' | 'primaryInk' } {
  if (b.status === 'cancelled') return { label: 'Cancelled', color: 'muted' };
  if (b.status === 'refunded') return { label: 'Refunded', color: 'muted' };
  if (b.status === 'no_show') return { label: 'No-show', color: 'dangerText' };
  if (b.balanceDue > 0) return { label: `${money(b.balanceDue)} due`, color: 'dangerText' };
  if (b.status === 'checked_in') return { label: 'Checked in', color: 'primaryInk' };
  return { label: 'Paid', color: 'successText' };
}

/**
 * One booking in a list. `mode="guest"` leads with the trip instead of the
 * guest, for a guest's own history.
 */
export function BookingRow({ b, onPress, clock, mode = 'list' }: { b: Booking; onPress: () => void; clock?: Date; mode?: 'list' | 'guest' }) {
  const { c } = useTheme();
  const base = clock ?? now();
  const isNew = base.getTime() - parseAny(b.createdAt).getTime() < 2 * 60 * 60_000;
  const pay = paymentLine(b);
  const cancelled = b.status === 'cancelled' || b.status === 'refunded';
  const title = mode === 'guest' ? b.activityName : b.guestName;
  const detail =
    mode === 'guest'
      ? `${whenLabel(b.startsAt)} · ${b.party} guest${b.party === 1 ? '' : 's'} · ${b.reference}`
      : `${b.activityName} · ${whenLabel(b.startsAt)} · ${b.party} guest${b.party === 1 ? '' : 's'}`;

  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${title}. ${detail}. ${pay.label}. Booked ${agoPhrase(b.createdAt, base)}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      {mode === 'list' ? <Avatar name={b.guestName} size={40} /> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={styles.line}>
          <Txt variant="bodyStrong" color={cancelled ? 'muted' : 'text'} style={{ flexShrink: 1 }} numberOfLines={1}>
            {title}
          </Txt>
          <View style={{ flex: 1 }} />
          {isNew && mode === 'list' && !cancelled ? <View accessibilityLabel="New" style={[styles.newDot, { backgroundColor: c.primary }]} /> : null}
          <Txt variant="small" color={isNew && mode === 'list' && !cancelled ? 'text' : 'muted'} tabular>
            {mode === 'guest' ? money(b.total) : ago(b.createdAt, base)}
          </Txt>
        </View>
        <Txt variant="caption" color="text2" numberOfLines={1} tabular>
          {detail}
        </Txt>
        <Txt variant="small" color={pay.color} numberOfLines={1}>
          {pay.label}
          {mode === 'list' ? (
            <Txt variant="small" color="muted">
              {`  ·  ${money(b.total)}  ·  ${b.channel}`}
            </Txt>
          ) : null}
        </Txt>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth * 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  newDot: { width: 6, height: 6, borderRadius: 3 },
});
