import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Avatar, Button, Card, Divider, NavBar, Press, Screen, Segmented, toast, Txt } from '@/components/ui';
import { repo, type Guest } from '@/data';
import { useCompose, useGuestList } from '@/data/hooks';
import { openTextMessage } from '@/lib/sms';
import { useDebounced } from '@/lib/useDebounced';
import { fonts, useTheme } from '@/theme';

type Channel = 'email' | 'sms';

/** A new email or text to anyone: a guest from the guest book, or any address or number. */
export default function Compose() {
  const params = useLocalSearchParams<{ channel?: Channel }>();
  const { c } = useTheme();
  const router = useRouter();
  const compose = useCompose();
  const [channel, setChannel] = useState<Channel>(params.channel === 'sms' ? 'sms' : 'email');
  const [to, setTo] = useState('');
  const [picked, setPicked] = useState<Guest | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const query = useDebounced(to, 250);
  const guests = useGuestList(picked ? '' : query, 'all');
  const matches = picked || query.trim().length < 2 ? [] : (guests.data?.pages.flatMap((p) => p.items) ?? []).slice(0, 5);

  const address = channel === 'email' ? to.trim() : to.replace(/[^\d+]/g, '');
  const valid = channel === 'email' ? /^\S+@\S+\.\S+$/.test(address) : address.replace(/\D/g, '').length >= 8;
  const ready = valid && body.trim().length > 0 && (channel === 'sms' || subject.trim().length > 0);

  function pick(g: Guest) {
    setPicked(g);
    setTo(channel === 'email' ? g.email : g.phone);
  }

  function switchChannel(next: Channel) {
    setChannel(next);
    if (picked) setTo(next === 'email' ? picked.email : picked.phone);
  }

  async function send() {
    try {
      const res = await compose.mutateAsync({ channel, to: address, name: picked?.name ?? '', subject: subject.trim(), body: body.trim() });
      if (res.conversationId) {
        toast.success(channel === 'email' ? 'Email sent' : 'Text sent');
        router.replace(`/thread/${res.conversationId}`);
        return;
      }
      // No texting API yet: the phone's Messages app sends it.
      const ok = await openTextMessage(address, body.trim());
      if (!ok) return toast.error('This device can’t send texts.');
      router.back();
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <Screen
      header={<NavBar title="New message" />}
      footer={<Button label={channel === 'email' ? 'Send email' : 'Send text'} style={{ flex: 1 }} disabled={!ready} loading={compose.isPending} onPress={() => void send()} />}
      contentStyle={{ gap: 16, paddingTop: 4 }}>
      <Segmented<Channel>
        options={[
          { value: 'email', label: 'Email' },
          { value: 'sms', label: 'Text' },
        ]}
        value={channel}
        onChange={switchChannel}
      />

      <Card padded={false}>
        <View style={styles.row}>
          <Txt variant="body" color="text2" style={styles.label}>
            To
          </Txt>
          <TextInput
            value={to}
            onChangeText={(t) => {
              setTo(t);
              if (picked) setPicked(null);
            }}
            placeholder={channel === 'email' ? 'Name or email address' : 'Name or mobile number'}
            placeholderTextColor={c.faint}
            keyboardType={channel === 'email' ? 'email-address' : 'default'}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="To"
            style={[styles.input, { color: c.text }]}
          />
        </View>
        {picked ? (
          <Txt variant="caption" color="muted" style={{ paddingHorizontal: 16, marginTop: -8, paddingBottom: 10 }}>
            {picked.name}
          </Txt>
        ) : null}
        {channel === 'email' ? (
          <>
            <Divider inset={16} />
            <View style={styles.row}>
              <Txt variant="body" color="text2" style={styles.label}>
                Subject
              </Txt>
              <TextInput value={subject} onChangeText={setSubject} placeholder="Subject" placeholderTextColor={c.faint} accessibilityLabel="Subject" style={[styles.input, { color: c.text }]} />
            </View>
          </>
        ) : null}
        <Divider inset={16} />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Message"
          placeholderTextColor={c.faint}
          multiline
          accessibilityLabel="Message"
          style={[styles.body, { color: c.text }]}
        />
      </Card>

      {matches.length ? (
        <Card padded={false}>
          {matches.map((g, i) => {
            const detail = channel === 'email' ? g.email : g.phone;
            return (
              <Press
                key={g.id}
                onPress={() => pick(g)}
                disabled={!detail}
                accessibilityLabel={`${g.name}, ${detail || (channel === 'email' ? 'no email' : 'no mobile number')}`}
                style={[styles.match, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider }, !detail && { opacity: 0.45 }]}>
                <Avatar name={g.name} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {g.name}
                  </Txt>
                  <Txt variant="caption" color="muted" numberOfLines={1}>
                    {detail || (channel === 'email' ? 'No email' : 'No mobile number')}
                  </Txt>
                </View>
              </Press>
            );
          })}
        </Card>
      ) : null}

      {channel === 'sms' && repo.mode === 'live' ? (
        <Txt variant="caption" color="muted" style={{ marginHorizontal: 4 }}>
          Texts are sent from your phone’s Messages app
        </Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  label: { width: 64, fontSize: 16 },
  input: { flex: 1, minWidth: 0, height: 52, fontSize: 16, ...fonts.regular },
  body: { minHeight: 180, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, lineHeight: 22, textAlignVertical: 'top', ...fonts.regular },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
});
