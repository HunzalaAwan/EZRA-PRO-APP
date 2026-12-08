import type { AudioSource } from 'expo-audio';

/**
 * Ring sounds, vibration patterns and ring lengths.
 *
 * Every sound is bundled twice: as a JS asset for the in-app ring, and as a
 * native notification sound (the expo-notifications plugin in app.json) for
 * the lock screen. Keep both lists in step when adding one.
 */

export type RingSound = 'bell' | 'chime' | 'classic' | 'alarm' | 'marimba';

export const RING_SOUNDS: { key: RingSound; label: string; file: string; source: AudioSource }[] = [
  { key: 'bell', label: 'Bell', file: 'ring.wav', source: require('../../assets/sounds/ring.wav') },
  { key: 'classic', label: 'Desk phone', file: 'classic.wav', source: require('../../assets/sounds/classic.wav') },
  { key: 'chime', label: 'Chime', file: 'chime.wav', source: require('../../assets/sounds/chime.wav') },
  { key: 'marimba', label: 'Marimba', file: 'marimba.wav', source: require('../../assets/sounds/marimba.wav') },
  { key: 'alarm', label: 'Alarm', file: 'alarm.wav', source: require('../../assets/sounds/alarm.wav') },
];

export function ringSound(key: RingSound | undefined) {
  return RING_SOUNDS.find((s) => s.key === key) ?? RING_SOUNDS[0];
}

export type VibrationStyle = 'pulse' | 'heartbeat' | 'rapid' | 'long' | 'off';

/** Patterns are [wait, buzz, wait, buzz, …] in ms, one cycle each. */
export const VIBRATIONS: { key: VibrationStyle; label: string; pattern: number[] }[] = [
  { key: 'pulse', label: 'Pulse', pattern: [0, 500, 500] },
  { key: 'heartbeat', label: 'Heartbeat', pattern: [0, 140, 110, 140, 900] },
  { key: 'rapid', label: 'Rapid', pattern: [0, 180, 90, 180, 90, 180, 700] },
  { key: 'long', label: 'Long', pattern: [0, 1200, 800] },
  { key: 'off', label: 'None', pattern: [] },
];

export function vibration(key: VibrationStyle | undefined) {
  return VIBRATIONS.find((v) => v.key === key) ?? VIBRATIONS[0];
}

/** How long a ring lasts, in seconds. 0 rings once; -1 rings until opened. */
export const RING_LENGTHS: { seconds: number; label: string }[] = [
  { seconds: 0, label: 'Once' },
  { seconds: 15, label: '15 seconds' },
  { seconds: 30, label: '30 seconds' },
  { seconds: 60, label: '1 minute' },
  { seconds: 120, label: '2 minutes' },
  { seconds: -1, label: 'Until I open it' },
];

export function ringLengthLabel(seconds: number): string {
  return RING_LENGTHS.find((l) => l.seconds === seconds)?.label ?? `${seconds} seconds`;
}

/**
 * The Android notification channel for a sound and vibration. Android fixes a
 * channel's sound and vibration when it is created, so each combination gets
 * its own channel. The push worker sends ringing alerts on this id.
 */
export function ringChannelId(sound: RingSound, vibe: VibrationStyle): string {
  return `ring-${sound}-${vibe}`;
}
