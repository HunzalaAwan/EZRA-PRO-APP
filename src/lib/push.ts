/**
 * Push notification setup.
 *
 * This asks for permission, creates the Android channels the Blueprint's three
 * alert levels map to, and gets this device's Expo push token. Sending the
 * token to the server waits for `POST /api/mobile/devices` (Blueprint migration
 * 074); until then it is kept on the device.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { usePreferences, type AlertCategory } from '@/state/preferences';

import { kv } from './storage';
import { ringChannelId, ringSound, vibration, type RingSound } from './tones';

const TOKEN_KEY = 'ezra.push.token';

export type PushStatus = 'granted' | 'denied' | 'undetermined';

export async function pushStatus(): Promise<PushStatus> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
}

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('urgent', {
    name: 'Payments and check-in problems',
    importance: AndroidImportance.HIGH,
    lightColor: '#601CEF',
  });
  await Notifications.setNotificationChannelAsync('standard', {
    name: 'Guest messages and bookings',
    importance: AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync('digest', {
    name: 'Daily summary',
    importance: AndroidImportance.LOW,
  });
  await syncRingChannels();
}

/**
 * One Android channel per ring sound in use, with the chosen vibration.
 * Android fixes a channel’s sound once it exists, so changing the sound
 * means a new channel; old ones are removed so system settings stay tidy.
 */
export async function syncRingChannels() {
  if (Platform.OS !== 'android') return;
  const { ring } = usePreferences.getState();
  const sounds = new Set<RingSound>([ring.sound, ...Object.values(ring.perCategory)]);
  const pattern = vibration(ring.vibration).pattern;
  const wanted = new Set<string>();
  for (const key of sounds) {
    const id = ringChannelId(key, ring.vibration);
    wanted.add(id);
    await Notifications.setNotificationChannelAsync(id, {
      name: `Ringing alerts (${ringSound(key).label})`,
      description: 'Alerts you set to ring',
      importance: AndroidImportance.MAX,
      sound: ringSound(key).file,
      enableVibrate: pattern.length > 0,
      vibrationPattern: pattern.length ? pattern : undefined,
      bypassDnd: true,
      lightColor: '#601CEF',
    });
  }
  const existing = await Notifications.getNotificationChannelsAsync().catch(() => []);
  for (const ch of existing) {
    if ((ch.id === 'ring' || ch.id.startsWith('ring-')) && !wanted.has(ch.id)) {
      await Notifications.deleteNotificationChannelAsync(ch.id).catch(() => undefined);
    }
  }
}

/** The sound and Android channel a ringing alert of this kind uses. */
export function ringRoute(category: AlertCategory | undefined) {
  const { ring } = usePreferences.getState();
  const key = (category && ring.perCategory[category]) || ring.sound;
  return { sound: ringSound(key).file, channelId: ringChannelId(key, ring.vibration) };
}

/** Show a real notification on this phone now: a test of how alerts will look. */
export async function sendTestNotification(kind: 'push' | 'ring', delaySeconds = 0): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureChannels();
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: kind === 'ring' ? 'Card declined for Kenji Watanabe' : 'New booking from Sofia Marchetti',
      body: kind === 'ring' ? '$340 balance for Kayak the Bay' : 'Sunset Catamaran, 4 guests, $480',
      sound: kind === 'ring' ? ringRoute('payments').sound : 'default',
      categoryIdentifier: kind === 'ring' ? 'payment_failed' : undefined,
      interruptionLevel: kind === 'ring' ? 'timeSensitive' : 'active',
      data: { url: kind === 'ring' ? '/booking/bk-kenji' : '/booking/bk-sofia', bookingId: kind === 'ring' ? 'bk-kenji' : 'bk-sofia', test: true },
    },
    trigger: delaySeconds
      ? {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: delaySeconds,
          channelId: kind === 'ring' ? ringRoute('payments').channelId : 'standard',
        }
      : Platform.OS === 'android'
        ? { channelId: kind === 'ring' ? ringRoute('payments').channelId : 'standard' }
        : null,
  });
  return true;
}

/** Ask for permission and fetch the token. Returns the token, or null with a reason. */
export async function enablePush(): Promise<{ token: string | null; reason?: string }> {
  await ensureChannels();
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== 'granted') return { token: null, reason: 'Notifications are turned off for EZRA Pro in your phone’s settings.' };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { token: null, reason: 'Alerts are allowed. Remote delivery starts once the app is linked to its EAS project.' };
  }
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    kv.set(TOKEN_KEY, data);
    return { token: data };
  } catch {
    return { token: null, reason: 'Alerts are allowed. Remote delivery needs a development or store build (not Expo Go).' };
  }
}

export function storedPushToken(): string | null {
  return kv.get(TOKEN_KEY);
}
