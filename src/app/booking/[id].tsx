import { format } from 'date-fns';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ChevronRight, ExternalLink, MessageCircle, Phone, TriangleAlert, Undo2, type LucideIcon } from 'lucide-react-native';
import { Alert as NativeAlert, StyleSheet, View } from 'react-native';

import { Avatar, Button, Card, Divider, ErrorState, NavBar, Pill, Press, Screen, Skeleton, toast, Txt } from '@/components/ui';
import type { Booking } from '@/data';
import { useBooking, useCheckIn, useMarkPaid, useOpenConversation, useSendPayLink } from '@/data/hooks';
import { env } from '@/lib/env';
import { departureHref } from '@/lib/links';
import { moneyExact } from '@/lib/money';
import { agoPhrase, parseLocal, timeLabel } from '@/lib/time';
import { useCalls } from '@/state/calls';
import { fonts, radius, useTheme, type Tone } from '@/theme';

const STATUS: Record<Booking['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Pending', tone: 'warn' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  checked_in: { label: 'Checked in', tone: 'primary' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  no_show: { label: 'No-show', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const router = useRouter();
  const booking = useBooking(id);
  const checkIn = useCheckIn();
  const markPaid = useMarkPaid();
  const payLink = useSendPayLink();
  const openConversation = useOpenConversation();
  const call = useCalls((s) => s.call);
  const b = booking.data;

  const nav = <NavBar title={b?.reference} />;

  if (booking.isPending) {
    return (
      <Screen header={nav}>
        <Skeleton height={80} />
        <Skeleton height={90} />
        <Skeleton height={180} />
      </Screen>
    );
  }
  if (!b) {
    return (
      <Screen header={nav}>
        <ErrorState error={booking.error} onRetry={() => void booking.refetch()} />
      </Screen>
    );
  }

  const here = b.status === 'checked_in' || b.status === 'completed';
  const unsigned = b.participants.filter((p) => !p.waiverSigned).length;
  const start = b.startsAt ? parseLocal(b.startsAt) : null;
  const status = STATUS[b.status];

  async function toggleCheckIn() {
    try {
      await checkIn.mutateAsync({ id: b!.id, here: !here });
      toast.success(here ? `Check-in undone for ${b!.guestName}` : `${b!.guestName} checked in`);
    } catch (e) {
      toast.error(e);
    }
  }

  async function message() {
    try {
      const conversationId = await openConversation.mutateAsync(b!.id);
      router.push(`/thread/${conversationId}`);
    } catch (e) {
      toast.error(e);
    }
  }

  function confirmMarkPaid() {
    NativeAlert.alert(
      `Mark ${moneyExact(b!.balanceDue)} as paid?`,
      'Record a cash, card reader or bank transfer payment. The guest won’t be charged.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark as paid',
          onPress: async () => {
            try {
              await markPaid.mutateAsync(b!.id);
              toast.success('Marked as paid');
            } catch (e) {
              toast.error(e);
            }
          },
        },
      ],
    );
  }

  async function sendLink() {
    try {
      const res = await payLink.mutateAsync(b!.id);
      toast.success(res.sent ? `Payment link sent to ${b!.guestEmail}` : 'Link not sent. Email isn’t set up.');
    } catch (e) {
      toast.error(e);
    }
  }

  const footer =
    b.balanceDue > 0 ? (
      <>
        <Button label="Mark as paid" variant="secondary" style={{ flex: 1 }} loading={markPaid.isPending} onPress={confirmMarkPaid} />
        <Button label="Send payment link" style={{ flex: 1.6 }} loading={payLink.isPending} onPress={sendLink} />
      </>
    ) : b.status === 'confirmed' ? (
      <Button label="Check in" icon={Check} style={{ flex: 1 }} loading={checkIn.isPending} onPress={toggleCheckIn} />
    ) : undefined;

  return (
    <Screen header={nav} footer={footer} onRefresh={() => booking.refetch()} contentStyle={{ gap: 16, paddingTop: 4 }}>
      <View style={{ gap: 12 }}>
        <Txt variant="title" accessibilityRole="header">
          {b.guestName}
        </Txt>
        <View style={styles.pills}>
          <Pill label={status.label} tone={status.tone} />
          {b.balanceDue > 0 ? <Pill label={`${moneyExact(b.balanceDue)} due`} tone="danger" /> : null}
          {b.createdAt ? <Pill label={b.channel ? `Booked ${agoPhrase(b.createdAt)} via ${b.channel}` : `Booked ${agoPhrase(b.createdAt)}`} /> : null}
        </View>
      </View>

      <Press
        onPress={() => b.customerId && router.push({ pathname: '/guest/[id]', params: { id: b.customerId } })}
        disabled={!b.customerId}
        accessibilityLabel={`Open guest profile for ${b.guestName}, ${b.customerTrips === 1 ? 'first trip' : `${b.customerTrips} trips`}`}>
        <Card style={styles.trip}>
          <Avatar name={b.guestName} size={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" style={{ fontSize: 15 }} numberOfLines={1}>
              {b.customerTrips === 1 ? 'First trip' : `${b.customerTrips} trips`}
            </Txt>
            <Txt variant="caption" color="muted" numberOfLines={1}>
              {[b.guestEmail, b.guestPhone].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          {b.customerId ? <ChevronRight size={18} color={c.faint} /> : null}
        </Card>
      </Press>

      <Press onPress={() => b.departureId && router.push(departureHref(b.departureId, b.startsAt))} disabled={!b.departureId}>
        <Card style={styles.trip}>
          <View style={[styles.dateTile, { backgroundColor: c.primarySoft }]}>
            <Txt variant="small" color="primaryInk" style={{ fontSize: 11, letterSpacing: 0.6 }}>
              {start ? format(start, 'MMM').toUpperCase() : 'OPEN'}
            </Txt>
            <Txt variant="figure" color="primaryInk" style={{ fontSize: 20, lineHeight: 24 }}>
              {start ? format(start, 'd') : '–'}
            </Txt>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="heading" style={{ fontSize: 16 }} numberOfLines={1}>
              {b.activityName}
            </Txt>
            <Txt variant="body" color="text2" tabular numberOfLines={1}>
              {start ? `${format(start, 'EEEE, MMMM d, yyyy')}` : 'Open date'}
            </Txt>
            <Txt variant="caption" color="muted" tabular style={{ fontSize: 14 }} numberOfLines={1}>
              {[start ? timeLabel(b.startsAt) : null, `${b.party} guest${b.party === 1 ? '' : 's'}`, b.guideName].filter(Boolean).join(' · ')}
            </Txt>
          </View>
        </Card>
      </Press>

      <View style={styles.actions} accessibilityRole="toolbar">
        <QuickAction icon={Phone} label="Call" onPress={() => call({ bookingId: b.id, guestName: b.guestName, phone: b.guestPhone })} />
        <QuickAction icon={MessageCircle} label="Message" onPress={message} />
        <QuickAction icon={here ? Undo2 : Check} label={here ? 'Undo check-in' : 'Check in'} onPress={toggleCheckIn} />
        <QuickAction icon={ExternalLink} label="View on web" onPress={() => WebBrowser.openBrowserAsync(`${env.webUrl}/dashboard/bookings/${b.id}`)} />
      </View>

      <Card style={{ gap: 12 }}>
        <Txt variant="label" accessibilityRole="header">
          Payment
        </Txt>
        <Line label="Total" value={moneyExact(b.total)} />
        <Line label={b.paymentStatus === 'deposit_paid' ? 'Deposit paid' : 'Paid'} value={moneyExact(b.amountPaid)} tone="successText" />
        <Divider />
        <Line label="Balance" value={moneyExact(b.balanceDue)} strong tone={b.balanceDue > 0 ? 'dangerText' : 'text'} />
        {b.declinedReason ? (
          <View style={styles.warn}>
            <TriangleAlert size={14} color={c.dangerText} strokeWidth={1.75} />
            <Txt variant="caption" color="muted" style={{ flex: 1 }}>
              {b.declinedReason}
            </Txt>
          </View>
        ) : null}
      </Card>

      {b.participants.length ? (
        <View style={{ gap: 8 }}>
          <Txt variant="label" style={{ marginLeft: 2 }} accessibilityRole="header">
            {b.participants.length - unsigned} of {b.participants.length} waivers signed
          </Txt>
          <Card padded={false} style={styles.grid}>
            {b.participants.map((p, i) => (
              <View
                key={p.id}
                accessibilityLabel={`${p.name}, waiver ${p.waiverSigned ? 'signed' : 'not signed'}`}
                style={[
                  styles.person,
                  { borderColor: c.divider, borderRightWidth: i % 2 === 0 ? 1 : 0, borderTopWidth: i > 1 ? 1 : 0 },
                ]}>
                <View
                  style={[
                    styles.waiverDot,
                    p.waiverSigned ? { backgroundColor: c.successFill } : { borderWidth: 2, borderColor: c.warnFill },
                  ]}
                />
                <Txt variant="bodyStrong" color={p.waiverSigned ? 'text' : 'warnText'} numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                  {p.name}
                  {p.waiverSigned ? '' : ' (no waiver)'}
                </Txt>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {b.note ? (
        <Card style={{ gap: 4 }}>
          <Txt variant="overline" color="muted">
            Note
          </Txt>
          <Txt variant="body">{b.note}</Txt>
        </Card>
      ) : null}
    </Screen>
  );
}

function QuickAction({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} haptic accessibilityLabel={label} style={styles.qa}>
      <View style={[styles.qaIcon, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Icon size={22} color={c.text} strokeWidth={1.75} />
      </View>
      <Txt variant="small" style={{ fontSize: 12 }}>
        {label}
      </Txt>
    </Press>
  );
}

function Line({ label, value, strong, tone = 'text' }: { label: string; value: string; strong?: boolean; tone?: 'text' | 'successText' | 'dangerText' }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Txt variant={strong ? 'label' : 'body'} color={strong ? 'text' : 'text2'} style={{ fontSize: strong ? 16 : 15 }}>
        {label}
      </Txt>
      <Txt variant={strong ? 'label' : 'bodyStrong'} color={tone} tabular style={{ fontSize: strong ? 16 : 15, ...(strong ? fonts.bold : fonts.semibold) }}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dateTile: { width: 52, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  qa: { flex: 1, alignItems: 'center', gap: 8 },
  qaIcon: { width: 56, height: 56, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth * 2, alignItems: 'center', justifyContent: 'center' },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: radius.button },
  person: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  waiverDot: { width: 9, height: 9, borderRadius: 5 },
});
