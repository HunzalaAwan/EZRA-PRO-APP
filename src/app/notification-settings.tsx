import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, TextInput, Vibration } from 'react-native';

import { PickerSheet } from '@/components/PickerSheet';
import { SettingsGroup, SettingsRow, SettingsSwitch } from '@/components/SettingsList';
import { NavBar, Screen, toast, Txt } from '@/components/ui';
import { repo } from '@/data';
import type { Channel } from '@/data/types';
import { enablePush, pushStatus, sendTestNotification, syncRingChannels, type PushStatus } from '@/lib/push';
import { RING_LENGTHS, RING_SOUNDS, ringLengthLabel, ringSound, VIBRATIONS, vibration, type RingSound, type VibrationStyle } from '@/lib/tones';
import { channelSummary } from '@/state/channels';
import { CATEGORIES, usePreferences, type AlertCategory } from '@/state/preferences';
import { clockLabel, useRinger } from '@/state/ringer';
import { useSession } from '@/state/session';
import { fonts, useTheme } from '@/theme';

/** Every half hour of the day, for the quiet hours pickers. */
const TIMES = Array.from({ length: 48 }, (_, i) => {
  const key = `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
  return { key, label: clockLabel(key) };
});

type Sheet = 'sound' | 'vibration' | 'length' | 'from' | 'to' | null;

export default function NotificationSettings() {
  const { c } = useTheme();
  const router = useRouter();
  const prefs = usePreferences();
  const account = useSession((s) => s.session?.user.email ?? '');
  const [push, setPush] = useState<PushStatus | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const preview = useAudioPlayer(RING_SOUNDS[0].source);

  useEffect(() => {
    pushStatus().then(setPush).catch(() => setPush('undetermined'));
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    return () => Vibration.cancel();
  }, []);

  // Live: the web dashboard's email switches are the source of truth for email.
  useEffect(() => {
    void repo.emailAlerts().then((server) => {
      if (!server) return;
      usePreferences.setState((s) => {
        const set = (cat: AlertCategory, on: boolean) => {
          const has = s.channels[cat].includes('email');
          if (on === has) return s.channels[cat];
          return on ? [...s.channels[cat], 'email' as Channel] : s.channels[cat].filter((x) => x !== 'email');
        };
        return { channels: { ...s.channels, bookings: set('bookings', server.newBooking), digest: set('digest', server.manifest) } };
      });
    });
  }, []);

  // Android fixes a channel's sound and vibration, so re-create them on change.
  useEffect(() => {
    void syncRingChannels().catch(() => undefined);
  }, [prefs.ring.sound, prefs.ring.vibration, prefs.ring.perCategory]);

  const email = prefs.contact.email || account;
  const smsWanted = CATEGORIES.some((cat) => prefs.channels[cat.key].includes('sms'));

  async function turnOnPush() {
    if (push === 'denied') return void Linking.openSettings();
    const res = await enablePush();
    setPush(await pushStatus());
    if (!res.token && res.reason) toast.error(res.reason);
  }

  async function testPush() {
    const ok = await sendTestNotification('push').catch(() => false);
    if (!ok) toast.error(push === 'granted' ? 'Notifications aren’t supported on this device.' : 'Turn on push notifications first.');
  }

  async function testLockScreen() {
    const ok = await sendTestNotification('ring', 10).catch(() => false);
    if (ok) toast.success('Lock your phone now. It will ring in 10 seconds.');
    else toast.error('Turn on push notifications first.');
  }

  function testRing() {
    useRinger.getState().ring({
      id: `test-${Date.now()}`,
      title: 'Card declined for Kenji Watanabe',
      body: '$340 balance for Kayak the Bay',
      href: repo.mode === 'demo' ? '/booking/bk-kenji' : undefined,
      tone: 'danger',
      category: 'payments',
    });
  }

  function play(key: RingSound) {
    preview.replace(ringSound(key).source);
    void preview.seekTo(0);
    preview.play();
  }

  return (
    <Screen header={<NavBar title="Notifications" />} contentStyle={{ gap: 24, paddingTop: 8 }}>
      <SettingsGroup
        footer={push === 'denied' ? 'Notifications are turned off for EZRA Pro in your phone’s settings.' : undefined}>
        <SettingsRow
          label="Push notifications"
          value={push === 'granted' ? 'On' : undefined}
          right={
            push === 'granted' || push === null ? undefined : (
              <Txt variant="body" color="primaryInk" style={{ fontSize: 16 }}>
                {push === 'denied' ? 'Open settings' : 'Turn on'}
              </Txt>
            )
          }
          onPress={push === 'granted' ? undefined : () => void turnOnPush()}
          chevron={false}
        />
        <SettingsRow label="Send a test notification" action onPress={() => void testPush()} />
      </SettingsGroup>

      <SettingsGroup title="Alerts" footer="Choose how each kind of alert reaches you.">
        {CATEGORIES.map((cat) => (
          <SettingsRow
            key={cat.key}
            label={cat.label}
            value={channelSummary(prefs.channels[cat.key])}
            onPress={() => router.push({ pathname: '/alert-type/[key]', params: { key: cat.key } })}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup title="Ringing" footer="For alerts set to Ring: a full-screen alert with sound, like a phone call.">
        <SettingsRow label="Ringtone" value={ringSound(prefs.ring.sound).label} onPress={() => setSheet('sound')} />
        <SettingsRow label="Vibration" value={vibration(prefs.ring.vibration).label} onPress={() => setSheet('vibration')} />
        <SettingsRow label="Ring for" value={ringLengthLabel(prefs.ring.seconds)} onPress={() => setSheet('length')} />
        <SettingsRow label="Test ring" action onPress={testRing} />
        <SettingsRow label="Test with phone locked" action onPress={() => void testLockScreen()} />
      </SettingsGroup>

      <SettingsGroup
        title="Contact"
        footer={smsWanted && !prefs.contact.sms ? 'Add a mobile number to get alerts by text.' : undefined}>
        <SettingsRow
          label="Mobile"
          right={
            <TextInput
              value={prefs.contact.sms}
              onChangeText={(sms) => prefs.setContact({ sms })}
              placeholder="Add number"
              placeholderTextColor={smsWanted ? c.warnText : c.faint}
              keyboardType="phone-pad"
              autoComplete="tel"
              accessibilityLabel="Mobile number for text alerts"
              style={[styles.inline, { color: c.text }]}
            />
          }
        />
        <SettingsRow label="Email" value={email || 'Not set'} />
      </SettingsGroup>

      <SettingsGroup
        title="Quiet hours"
        footer={
          prefs.quietHours.enabled
            ? `Banners and texts are held from ${clockLabel(prefs.quietHours.from)} to ${clockLabel(prefs.quietHours.to)}.${prefs.quietHours.ringThrough ? ' Rings still come through.' : ''}`
            : 'Hold banners and texts overnight.'
        }>
        <SettingsSwitch label="Quiet hours" value={prefs.quietHours.enabled} onChange={(enabled) => prefs.setQuietHours({ enabled })} />
        {prefs.quietHours.enabled ? <SettingsRow label="From" value={clockLabel(prefs.quietHours.from)} onPress={() => setSheet('from')} /> : null}
        {prefs.quietHours.enabled ? <SettingsRow label="To" value={clockLabel(prefs.quietHours.to)} onPress={() => setSheet('to')} /> : null}
        {prefs.quietHours.enabled ? (
          <SettingsSwitch label="Allow rings" value={prefs.quietHours.ringThrough} onChange={(ringThrough) => prefs.setQuietHours({ ringThrough })} />
        ) : null}
      </SettingsGroup>

      {repo.mode === 'live' ? (
        <Txt variant="caption" color="muted" style={{ marginHorizontal: 16, marginTop: -8 }}>
          Email settings are shared with the web dashboard. Until mobile alerts are enabled for your business, push, ring and text alerts
          only arrive while the app is open.
        </Txt>
      ) : null}

      <PickerSheet<RingSound>
        visible={sheet === 'sound'}
        title="Ringtone"
        options={RING_SOUNDS.map((s) => ({ key: s.key, label: s.label }))}
        selected={prefs.ring.sound}
        onSelect={(key) => {
          prefs.setRing({ sound: key });
          play(key);
        }}
        onClose={() => setSheet(null)}
      />
      <PickerSheet<VibrationStyle>
        visible={sheet === 'vibration'}
        title="Vibration"
        options={VIBRATIONS.map((v) => ({ key: v.key, label: v.label }))}
        selected={prefs.ring.vibration}
        onSelect={(key) => {
          prefs.setRing({ vibration: key });
          Vibration.cancel();
          const pattern = vibration(key).pattern;
          if (pattern.length) Vibration.vibrate(pattern);
        }}
        onClose={() => setSheet(null)}
      />
      <PickerSheet<string>
        visible={sheet === 'length'}
        title="Ring for"
        options={RING_LENGTHS.map((l) => ({ key: String(l.seconds), label: l.label }))}
        selected={String(prefs.ring.seconds)}
        onSelect={(key) => {
          prefs.setRing({ seconds: Number(key) });
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <PickerSheet
        visible={sheet === 'from' || sheet === 'to'}
        title={sheet === 'from' ? 'Quiet from' : 'Quiet until'}
        options={TIMES}
        selected={sheet === 'from' ? prefs.quietHours.from : sheet === 'to' ? prefs.quietHours.to : null}
        onSelect={(key) => {
          if (sheet === 'from' || sheet === 'to') prefs.setQuietHours({ [sheet]: key });
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flex: 1, minWidth: 120, textAlign: 'right', fontSize: 16, paddingVertical: 4, ...fonts.regular },
});
