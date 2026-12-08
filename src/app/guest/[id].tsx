import { format } from 'date-fns';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText, Mail, MessageCircle, MessageSquareText, Phone, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { BookingRow } from '@/components/BookingRow';
import { SEGMENT } from '@/components/guests';
import { Avatar, Card, Divider, ErrorState, GroupLabel, NavBar, Pill, Press, Screen, Skeleton, toast, Txt } from '@/components/ui';
import type { InvoiceStatus } from '@/data';
import { useGuest, useGuestInvoices, useOpenConversation } from '@/data/hooks';
import { money, moneyExact } from '@/lib/money';
import { localDate, now, parseAny } from '@/lib/time';
import { useCalls } from '@/state/calls';
import { useTheme, type Tone } from '@/theme';

const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
};

export default function GuestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const detail = useGuest(id);
  const openConversation = useOpenConversation();
  const call = useCalls((s) => s.call);
  const g = detail.data?.guest;
  const invoices = useGuestInvoices(g?.email ?? '');
  const bookings = detail.data?.bookings ?? [];
  const today = localDate(now());
  const live = (s: string) => s !== 'cancelled' && s !== 'refunded';
  const upcoming = bookings
    .filter((b) => live(b.status) && b.startsAt.slice(0, 10) >= today)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const history = bookings.filter((b) => !upcoming.includes(b));
  const latest = upcoming[0] ?? bookings[0];

  if (detail.isPending) {
    return (
      <Screen header={<NavBar />}>
        <Skeleton height={90} />
        <Skeleton height={80} />
        <Skeleton height={200} />
      </Screen>
    );
  }
  if (!g) {
    return (
      <Screen header={<NavBar />}>
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </Screen>
    );
  }

  const seg = SEGMENT[g.segment];
  const digits = g.phone.replace(/[^\d+]/g, '');

  async function message() {
    if (!latest) return toast.error(`${g!.name} has no booking to message about yet.`);
    try {
      const conversationId = await openConversation.mutateAsync(latest.id);
      router.push(`/thread/${conversationId}`);
    } catch (e) {
      toast.error(e);
    }
  }

  async function open(url: string, what: string) {
    try {
      await Linking.openURL(url);
    } catch {
      toast.error(`This device can’t ${what}.`);
    }
  }

  return (
    <Screen header={<NavBar title="Guest" />} onRefresh={() => detail.refetch()} contentStyle={{ gap: 16, paddingTop: 4 }}>
      <View style={styles.head}>
        <Avatar name={g.name} size={68} />
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="title2" accessibilityRole="header" numberOfLines={2}>
            {g.name}
          </Txt>
          <View style={styles.pills}>
            <Pill label={seg.label} tone={g.segment === 'vip' ? 'warn' : 'neutral'} />
            {g.firstTripAt ? <Pill label={`Since ${format(parseAny(g.firstTripAt), 'MMM yyyy')}`} /> : null}
            {g.country ? <Pill label={g.country} /> : null}
          </View>
        </View>
      </View>

      <View style={styles.actions} accessibilityRole="toolbar">
        <Action icon={Phone} label="Call" disabled={!digits} onPress={() => call({ bookingId: latest?.id ?? '', guestName: g.name, phone: g.phone })} />
        <Action icon={MessageCircle} label="Message" disabled={!latest} onPress={message} />
        <Action icon={MessageSquareText} label="Text" disabled={!digits} onPress={() => open(`sms:${digits}`, 'send texts')} />
        <Action icon={Mail} label="Email" disabled={!g.email} onPress={() => open(`mailto:${g.email}`, 'send email')} />
        <Action icon={FileText} label="Invoice" onPress={() => router.push({ pathname: '/invoice/new', params: { guestId: g.id } })} />
      </View>

      <Card padded={false} style={styles.stats}>
        <Stat label="Trips" value={String(g.trips)} />
        <View style={[styles.vrule, { backgroundColor: c.divider }]} />
        <Stat label="Spent" value={money(g.lifetimeValue)} />
        <View style={[styles.vrule, { backgroundColor: c.divider }]} />
        <Stat label={g.cancellations ? 'Cancelled' : 'Upcoming'} value={String(g.cancellations || g.upcoming)} />
      </Card>

      <Card padded={false}>
        <ContactRow label="Email" value={g.email || 'Not given'} />
        <Divider inset={16} />
        <ContactRow label="Phone" value={g.phone || 'Not given'} />
        <Divider inset={16} />
        <ContactRow label="Marketing" value={g.marketingOptIn ? 'Subscribed' : 'Not subscribed'} />
      </Card>

      {g.notes || g.tags.length ? (
        <Card style={{ gap: 12 }}>
          <Txt variant="overline" color="muted">
            Team notes
          </Txt>
          {g.notes ? <Txt variant="body">{g.notes}</Txt> : null}
          {g.tags.length ? (
            <View style={styles.pills}>
              {g.tags.map((t) => (
                <Pill key={t} label={t} />
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      {upcoming.length ? (
        <View style={{ gap: 8 }}>
          <GroupLabel>Upcoming</GroupLabel>
          {upcoming.map((b) => (
            <BookingRow key={b.id} b={b} mode="guest" onPress={() => router.push(`/booking/${b.id}`)} />
          ))}
        </View>
      ) : null}

      {invoices.data?.length ? (
        <View style={{ gap: 8 }}>
          <GroupLabel>Invoices</GroupLabel>
          <Card padded={false}>
            {invoices.data.map((inv, i) => (
              <View key={inv.id} style={[styles.invoice, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {inv.items[0]?.name ?? inv.label}
                    {inv.items.length > 1 ? ` and ${inv.items.length - 1} more` : ''}
                  </Txt>
                  <Txt variant="caption" color="muted">
                    {inv.label}
                    {inv.issueDate ? `, ${format(parseAny(inv.issueDate), 'MMM d')}` : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt variant="bodyStrong" tabular>
                    {moneyExact(inv.total)}
                  </Txt>
                  <Pill label={INVOICE_STATUS[inv.status].label} tone={INVOICE_STATUS[inv.status].tone} style={{ paddingVertical: 1, alignSelf: 'flex-end' }} />
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <GroupLabel>{`Past trips (${history.length})`}</GroupLabel>
        {history.length ? (
          history.map((b) => <BookingRow key={b.id} b={b} mode="guest" onPress={() => router.push(`/booking/${b.id}`)} />)
        ) : (
          <Txt variant="body" color="muted" style={{ marginLeft: 4 }}>
            No past trips yet
          </Txt>
        )}
      </View>
    </Screen>
  );
}

function ContactRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.contact}>
      <Txt variant="caption" color="muted" style={{ width: 84 }}>
        {label}
      </Txt>
      <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1} selectable>
        {value}
      </Txt>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessibilityLabel={`${label}: ${value}`}>
      <Txt variant="caption" color="muted">
        {label}
      </Txt>
      <Txt variant="figure" style={{ fontSize: 20, lineHeight: 26 }} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}

function Action({ icon: Icon, label, onPress, disabled }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} disabled={disabled} haptic accessibilityLabel={label} style={[styles.action, disabled && { opacity: 0.4 }]}>
      <View style={[styles.actionIcon, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Icon size={22} color={c.text} strokeWidth={1.75} />
      </View>
      <Txt variant="small" style={{ fontSize: 12 }}>
        {label}
      </Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { flex: 1, alignItems: 'center', gap: 8 },
  actionIcon: { width: 56, height: 56, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth * 2, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', alignItems: 'stretch' },
  vrule: { width: StyleSheet.hairlineWidth * 2, marginVertical: 16 },
  stat: { flex: 1, padding: 16, gap: 4 },
  contact: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  invoice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
});
