import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowUp, ChevronLeft, ChevronRight, Phone, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, ErrorState, IconButton, LoadingList, Press, toast, Txt } from '@/components/ui';
import type { Booking, Message } from '@/data';
import { useBooking, useReply, useSendText, useSuggestion, useThread } from '@/data/hooks';
import { openTextMessage } from '@/lib/sms';
import { money } from '@/lib/money';
import { ago, dayLabel, timeLabel, whenLabel } from '@/lib/time';
import { useCalls } from '@/state/calls';
import { useSession } from '@/state/session';
import { fonts, radius, useTheme } from '@/theme';

function quickReplies(b: Booking | undefined, guest: string) {
  const first = guest.split(' ')[0];
  return [
    { label: 'Meeting point', text: `Hi ${first}, please meet us at the check-in desk 20 minutes before ${b ? timeLabel(b.startsAt) : 'departure'}.` },
    { label: 'What to bring', text: `Hi ${first}, please bring swimwear, a towel, reef-safe sunscreen and a water bottle. We provide all the gear.` },
    { label: 'Weather update', text: `Hi ${first}, the forecast looks good and your trip is going ahead as planned.` },
    { label: 'Running late', text: `No problem, ${first}. Send us your ETA and we’ll hold your spot if we can.` },
  ];
}

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.session?.user.name.split(' ')[0] ?? 'You');
  const thread = useThread(id);
  const conversation = thread.data?.conversation;
  const booking = useBooking(conversation?.bookingId ?? '');
  const reply = useReply(id);
  const text = useSendText(id);
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const call = useCalls((s) => s.call);
  const [draft, setDraft] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  const messages = thread.data?.messages ?? [];
  const lastInbound = messages.length > 0 && messages[messages.length - 1].direction === 'in';
  const suggestion = useSuggestion(id, lastInbound && !dismissed);

  useEffect(() => {
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(t);
  }, [messages.length]);

  const phone = conversation?.guestPhone || booking.data?.guestPhone || '';
  const first = conversation?.guestName.split(' ')[0] ?? 'guest';
  const sending = reply.isPending || text.isPending;

  async function send(value: string) {
    const body = value.trim();
    if (!body) return;
    try {
      if (channel === 'sms') {
        const sent = await text.mutateAsync(body);
        if (!sent) {
          // No texting API on the server yet: hand it to the Messages app.
          const ok = await openTextMessage(phone, body);
          if (!ok) return toast.error('This device can’t send texts.');
        } else {
          toast.success(`Text sent to ${first}`);
        }
      } else {
        await reply.mutateAsync(body);
        toast.success(`Email sent to ${first}`);
      }
      setDraft('');
      setDismissed(true);
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 4, backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <IconButton icon={ChevronLeft} label="Back to inbox" variant="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace('/inbox'))} />
        <Avatar name={conversation?.guestName ?? ' '} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="heading" style={{ fontSize: 16 }} numberOfLines={1}>
            {conversation?.guestName ?? ' '}
          </Txt>
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {conversation?.guestEmail ?? ''}
          </Txt>
        </View>
        {phone ? (
          <IconButton
            icon={Phone}
            label={`Call ${conversation?.guestName ?? 'guest'}`}
            variant="soft"
            onPress={() => call({ bookingId: conversation?.bookingId ?? '', guestName: conversation?.guestName ?? '', phone })}
          />
        ) : null}
      </View>

      {booking.data ? (
        <Press onPress={() => router.push(`/booking/${booking.data.id}`)} style={[styles.context, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" numberOfLines={1}>
              {booking.data.activityName} · {whenLabel(booking.data.startsAt)}
            </Txt>
            <Txt variant="caption" color="muted" tabular numberOfLines={1}>
              {booking.data.reference} · {booking.data.party} guest{booking.data.party === 1 ? '' : 's'} ·{' '}
              <Txt variant="caption" color={booking.data.balanceDue > 0 ? 'dangerText' : 'successText'}>
                {booking.data.balanceDue > 0 ? `${money(booking.data.balanceDue)} due` : 'Paid'}
              </Txt>
            </Txt>
          </View>
          <ChevronRight size={18} color={c.faint} />
        </Press>
      ) : null}

      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={styles.messages} keyboardDismissMode="interactive">
        {thread.isPending ? (
          <LoadingList rows={3} />
        ) : thread.isError ? (
          <ErrorState error={thread.error} onRetry={() => void thread.refetch()} />
        ) : (
          messages.map((m) => <Bubble key={m.id} m={m} me={me} />)
        )}

        {lastInbound && !dismissed && suggestion.data !== null ? (
          <View style={[styles.suggestion, { backgroundColor: c.surface, borderColor: c.primarySoft }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sparkles size={14} color={c.primaryInk} strokeWidth={1.75} />
              <Txt variant="overline" color="primaryInk">
                Suggested reply
              </Txt>
            </View>
            {suggestion.isPending ? (
              <Txt variant="body" color="muted">
                Writing a suggestion…
              </Txt>
            ) : (
              <>
                <Txt variant="body" style={{ lineHeight: 21 }}>
                  {suggestion.data}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="Send" size="sm" loading={reply.isPending} onPress={() => send(suggestion.data ?? '')} />
                  <Button label="Edit" size="sm" variant="secondary" onPress={() => { setDraft(suggestion.data ?? ''); setDismissed(true); }} />
                </View>
              </>
            )}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, 10) }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }} keyboardShouldPersistTaps="always">
          <View style={[styles.channels, { backgroundColor: c.sunken }]} accessibilityRole="tablist">
            {(['email', 'sms'] as const).map((ch) => {
              const on = channel === ch;
              const off = ch === 'sms' && !phone;
              return (
                <Press
                  key={ch}
                  haptic
                  disabled={off}
                  onPress={() => setChannel(ch)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on, disabled: off }}
                  accessibilityLabel={ch === 'sms' ? (off ? 'Text, no mobile number' : 'Send as text') : 'Send as email'}
                  style={[styles.channel, on && { backgroundColor: c.surface }, off && { opacity: 0.4 }]}>
                  <Txt variant="small" color={on ? 'text' : 'muted'} style={{ fontSize: 13 }}>
                    {ch === 'sms' ? 'Text' : 'Email'}
                  </Txt>
                </Press>
              );
            })}
          </View>
          {quickReplies(booking.data, conversation?.guestName ?? 'there').map((q) => (
            <Press key={q.label} haptic onPress={() => setDraft(q.text)} style={[styles.quick, { backgroundColor: c.bg, borderColor: c.border }]}>
              <Txt variant="small" style={{ fontSize: 13 }}>
                {q.label}
              </Txt>
            </Press>
          ))}
        </ScrollView>
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={channel === 'sms' ? `Text ${first}` : `Email ${first}`}
            placeholderTextColor={c.muted}
            accessibilityLabel={channel === 'sms' ? 'Text message' : 'Email reply'}
            multiline
            style={[styles.input, { backgroundColor: c.sunken, color: c.text }]}
          />
          <IconButton
            icon={ArrowUp}
            label="Send"
            variant="primary"
            size={46}
            onPress={() => void send(draft)}
            style={{ opacity: draft.trim() && !sending ? 1 : 0.4 }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ m, me }: { m: Message; me: string }) {
  const { c } = useTheme();
  if (m.automatic) {
    return (
      <View style={[styles.system, { backgroundColor: c.sunken }]}>
        <Txt variant="small" color="muted" numberOfLines={1}>
          {m.subject || 'Automatic email'} · {ago(m.createdAt)}
          {m.status === 'opened' ? ' · Opened' : ''}
        </Txt>
      </View>
    );
  }
  const mine = m.direction === 'out';
  return (
    <View
      style={[
        styles.bubble,
        mine
          ? { alignSelf: 'flex-end', backgroundColor: c.primary, borderBottomRightRadius: 6 }
          : { alignSelf: 'flex-start', backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderBottomLeftRadius: 6 },
      ]}>
      <Txt variant="body" color={mine ? '#FFFFFF' : 'text'} style={{ lineHeight: 21 }} selectable>
        {m.body}
      </Txt>
      <Txt variant="small" color={mine ? 'rgba(255,255,255,0.82)' : 'muted'} style={{ fontSize: 11, marginTop: 6, ...fonts.medium }}>
        {m.channel === 'sms' ? 'Text · ' : ''}
        {mine ? `${m.sentByName || me} · ` : ''}
        {dayLabel(m.createdAt) === 'Today' ? timeLabel(m.createdAt) : whenLabel(m.createdAt)}
        {mine && m.status ? ` · ${m.status[0].toUpperCase()}${m.status.slice(1)}` : ''}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  context: { marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  messages: { padding: 16, gap: 12 },
  system: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, maxWidth: '90%' },
  bubble: { maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  suggestion: { padding: 16, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', gap: 12, marginTop: 4 },
  composer: { paddingTop: 10, paddingHorizontal: 12, gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  channels: { flexDirection: 'row', borderRadius: 17, padding: 2, height: 34 },
  channel: { paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' },
  quick: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, justifyContent: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderRadius: radius.button,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 13,
    ...fonts.regular,
    fontSize: 15,
  },
});
