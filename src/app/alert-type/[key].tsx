import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { PickerSheet } from '@/components/PickerSheet';
import { SettingsGroup, SettingsRow, SettingsSwitch } from '@/components/SettingsList';
import { NavBar, Screen, toast } from '@/components/ui';
import { repo } from '@/data';
import type { Channel } from '@/data/types';
import { syncRingChannels } from '@/lib/push';
import { RING_SOUNDS, ringSound, type RingSound } from '@/lib/tones';
import { EMAIL_SWITCH, setChannel } from '@/state/channels';
import { CATEGORIES, usePreferences, type AlertCategory } from '@/state/preferences';
import { useSession } from '@/state/session';

const ROWS: { channel: Channel; label: string; detail: string }[] = [
  { channel: 'push', label: 'Push notification', detail: 'A banner on your lock screen' },
  { channel: 'ring', label: 'Ring', detail: 'Full screen with sound until you answer' },
  { channel: 'sms', label: 'Text message', detail: 'Works without data' },
  { channel: 'email', label: 'Email', detail: '' },
];

/** How one kind of alert reaches this person. */
export default function AlertType() {
  const { key } = useLocalSearchParams<{ key: AlertCategory }>();
  const category = CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0];
  const on = usePreferences((s) => s.channels[category.key]);
  const ring = usePreferences((s) => s.ring);
  const sms = usePreferences((s) => s.contact.sms);
  const setCategorySound = usePreferences((s) => s.setCategorySound);
  const account = useSession((s) => s.session?.user.email ?? '');
  const [picking, setPicking] = useState(false);
  const preview = useAudioPlayer(RING_SOUNDS[0].source);
  const own = ring.perCategory[category.key];

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);

  async function toggle(channel: Channel, value: boolean) {
    const error = await setChannel(category.key, channel, value);
    if (error) toast.error(error);
  }

  const detail = (row: (typeof ROWS)[number]) => {
    if (row.channel === 'sms') return sms ? `To ${sms}` : 'Add your mobile number in Notifications';
    if (row.channel === 'email') return account ? `To ${account}` : '';
    return row.detail;
  };

  return (
    <Screen header={<NavBar title={category.label} />} contentStyle={{ gap: 24, paddingTop: 8 }}>
      <SettingsGroup
        footer={
          repo.mode === 'live' && EMAIL_SWITCH[category.key]
            ? `${category.hint}. Email for this is the same setting as on the web dashboard.`
            : `${category.hint}.`
        }>
        {ROWS.map((row) => (
          <SettingsSwitch
            key={row.channel}
            label={row.label}
            detail={detail(row) || undefined}
            value={on.includes(row.channel)}
            onChange={(v) => void toggle(row.channel, v)}
          />
        ))}
      </SettingsGroup>

      {on.includes('ring') ? (
        <SettingsGroup title="Ringing">
          <SettingsRow label="Ringtone" value={own ? ringSound(own).label : `Default (${ringSound(ring.sound).label})`} onPress={() => setPicking(true)} />
        </SettingsGroup>
      ) : null}

      <PickerSheet<RingSound | 'default'>
        visible={picking}
        title="Ringtone"
        options={[{ key: 'default', label: `Default (${ringSound(ring.sound).label})` }, ...RING_SOUNDS.map((s) => ({ key: s.key, label: s.label }))]}
        selected={own ?? 'default'}
        onSelect={(k) => {
          setCategorySound(category.key, k === 'default' ? null : k);
          void syncRingChannels().catch(() => undefined);
          preview.replace(ringSound(k === 'default' ? ring.sound : k).source);
          void preview.seekTo(0);
          preview.play();
        }}
        onClose={() => setPicking(false)}
      />
    </Screen>
  );
}
