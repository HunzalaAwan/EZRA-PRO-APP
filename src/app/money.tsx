import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ActionRow, Avatar, Card, ErrorState, NavBar, Screen, Skeleton, Txt } from '@/components/ui';
import { useMoney } from '@/data/hooks';
import { money, percentChange } from '@/lib/money';
import { localDate, now, parseLocal, whenLabel } from '@/lib/time';
import { radius, useTheme } from '@/theme';

export default function Money() {
  const { c } = useTheme();
  const router = useRouter();
  const data = useMoney();
  const today = localDate(now());
  const m = data.data;
  const max = Math.max(1, ...(m?.days.map((d) => d.revenue) ?? [1]));
  const change = m ? percentChange(m.total, m.previousTotal) : null;

  return (
    <Screen header={<NavBar title="Money" />} onRefresh={() => data.refetch()} contentStyle={{ gap: 16, paddingTop: 4 }}>
      {data.isPending ? (
        <>
          <Skeleton height={240} />
          <Skeleton height={80} />
        </>
      ) : !m ? (
        <ErrorState error={data.error} onRetry={() => void data.refetch()} />
      ) : (
        <>
          <Card style={{ gap: 16, padding: 20 }}>
            <View style={{ gap: 4 }}>
              <Txt variant="small" color="muted" style={{ fontSize: 13 }}>
                Booked in the last 7 days
              </Txt>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <Txt variant="display" tabular>
                  {money(m.total)}
                </Txt>
                {change !== null ? (
                  <Txt variant="label" color={change >= 0 ? 'successText' : 'dangerText'} tabular>
                    {change >= 0 ? '+' : ''}
                    {change}% vs previous week
                  </Txt>
                ) : null}
              </View>
            </View>
            <View
              style={styles.chart}
              accessibilityRole="image"
              accessibilityLabel={`Booked by day, ${m.days.map((d) => `${format(parseLocal(d.date), 'EEEE')} ${money(d.revenue)}`).join(', ')}`}>
              {m.days.map((d) => {
                const isToday = d.date === today;
                return (
                  <View key={d.date} style={styles.barCol}>
                    <View
                      style={{
                        width: '100%',
                        height: Math.max(4, Math.round((d.revenue / max) * 100)),
                        borderTopLeftRadius: 4,
                        borderTopRightRadius: 4,
                        backgroundColor: isToday ? c.primary : c.chartMuted,
                      }}
                    />
                    <Txt variant="small" color={isToday ? 'text' : 'muted'} style={{ fontSize: 11 }}>
                      {isToday ? 'Today' : format(parseLocal(d.date), 'EEE')}
                    </Txt>
                  </View>
                );
              })}
            </View>
          </Card>

          <View style={[styles.payout, { backgroundColor: c.inverse }]}>
            {m.nextPayout ? (
              <>
                <View style={{ gap: 4, flex: 1 }}>
                  <Txt variant="caption" color={c.onInverse} style={{ opacity: 0.78 }}>
                    Next payout, {format(parseLocal(m.nextPayout.arrivalDate || today), 'EEE, MMM d')}
                  </Txt>
                  <Txt variant="title2" color={c.onInverse} tabular>
                    {money(Math.round(m.nextPayout.amount / 100) * 100)}
                  </Txt>
                </View>
                <Txt variant="caption" color={c.onInverse} style={{ opacity: 0.78 }} tabular>
                  {m.nextPayout.destination}
                </Txt>
              </>
            ) : (
              <>
                <Wallet size={22} color={c.onInverse} />
                <Txt variant="bodyStrong" color={c.onInverse} style={{ flex: 1 }}>
                  No upcoming payouts
                </Txt>
              </>
            )}
          </View>

          <View style={{ gap: 12 }}>
            <Txt variant="heading" accessibilityRole="header">
              Unpaid balances
            </Txt>
            {m.outstanding.length ? (
              <Card padded={false}>
                {m.outstanding.map((b, i) => (
                  <ActionRow
                    key={b.id}
                    leading={<Avatar name={b.guestName} size={40} />}
                    title={b.guestName}
                    subtitle={`${b.declinedReason ? 'Card declined · ' : ''}${b.activityName}, ${whenLabel(b.startsAt)}`}
                    trailing={
                      <Txt variant="label" tabular style={{ fontSize: 15 }}>
                        {money(b.balanceDue)}
                      </Txt>
                    }
                    divider={i < m.outstanding.length - 1}
                    onPress={() => router.push(`/booking/${b.id}`)}
                  />
                ))}
              </Card>
            ) : (
              <Card>
                <Txt variant="bodyStrong" color="successText">
                  No unpaid balances
                </Txt>
              </Card>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 124 },
  barCol: { flex: 1, alignItems: 'center', gap: 8, justifyContent: 'flex-end' },
  payout: { borderRadius: radius.card, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
