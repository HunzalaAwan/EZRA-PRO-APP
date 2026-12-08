import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useRouter } from 'expo-router';
import { BellRing } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, StyleSheet, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ringLengthLabel, ringSound, RING_SOUNDS, vibration } from '@/lib/tones';
import { CATEGORIES, usePreferences } from '@/state/preferences';
import { useRinger } from '@/state/ringer';
import { useTheme } from '@/theme';

import { Button } from './ui/Button';
import { Txt } from './ui/Text';

/**
 * The full-screen ring, for alerts set to "Ring". Plays the chosen sound and
 * vibration for the chosen length (Settings → Notifications → Ring), then goes
 * quiet and waits to be opened or dismissed, like a missed call.
 */
export function RingingOverlay() {
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const current = useRinger((s) => s.current);
  const stop = useRinger((s) => s.stop);
  const ring = usePreferences((s) => s.ring);
  const player = useAudioPlayer(RING_SOUNDS[0].source);
  const status = useAudioPlayerStatus(player);
  const [swing] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  // The id of the alert that rang out its time, so the next one starts fresh.
  const [timedOut, setTimedOut] = useState<string | null>(null);

  const sound = ringSound(current?.sound ?? (current?.category ? ring.perCategory[current.category] : undefined) ?? ring.sound);
  const pattern = vibration(ring.vibration).pattern;
  const seconds = ring.seconds;
  const quiet = Boolean(current && timedOut === current.id);

  useEffect(() => {
    // Ring even when the phone's silent switch is on: that is the point of a ring.
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!current) return;
    AccessibilityInfo.announceForAccessibility(`Alert: ${current.title}`);
    player.replace(sound.source);
    void player.seekTo(0);
    player.play();
    if (pattern.length) Vibration.vibrate(pattern, seconds !== 0);

    const id = current.id;
    const timer = seconds > 0 ? setTimeout(() => setTimedOut(id), seconds * 1000) : undefined;
    const shake = Animated.loop(
      Animated.sequence([
        Animated.timing(swing, { toValue: 1, duration: 90, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(swing, { toValue: -1, duration: 180, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(swing, { toValue: 0, duration: 90, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(700),
      ]),
    );
    const rings = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
    );
    shake.start();
    rings.start();
    return () => {
      if (timer) clearTimeout(timer);
      Vibration.cancel();
      shake.stop();
      rings.stop();
      swing.setValue(0);
      pulse.setValue(0);
      player.pause();
    };
  }, [current, player, sound.source, pattern, seconds, swing, pulse]);

  // Time's up: stop the sound and the buzz, keep the screen.
  useEffect(() => {
    if (!quiet) return;
    player.pause();
    Vibration.cancel();
  }, [quiet, player]);

  // Ring again each time the sound finishes, until the time is up.
  useEffect(() => {
    if (current && !quiet && seconds !== 0 && status.didJustFinish) {
      void player.seekTo(0);
      player.play();
    }
  }, [current, quiet, seconds, status.didJustFinish, player]);

  if (!current) return null;

  const accent = current.tone === 'danger' ? c.dangerFill : current.tone === 'warn' ? c.warnFill : c.primary;
  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] });
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });
  const kind = CATEGORIES.find((k) => k.key === current.category)?.label ?? 'Alert';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={stop} statusBarTranslucent>
      <View style={[styles.backdrop, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
        <View style={styles.center}>
          <View style={styles.bellWrap}>
            {quiet ? null : <Animated.View style={[styles.ring, { borderColor: accent, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />}
            <Animated.View style={[styles.bell, { backgroundColor: accent, transform: [{ rotate: quiet ? '0deg' : rotate }] }]}>
              <BellRing size={46} color="#FFFFFF" strokeWidth={1.75} />
            </Animated.View>
          </View>
          <Txt variant="overline" color="rgba(255,255,255,0.72)">
            {quiet ? `Rang for ${ringLengthLabel(seconds).toLowerCase()}` : kind}
          </Txt>
          <Txt variant="display" color="#FFFFFF" align="center" style={{ fontSize: 30, lineHeight: 36 }}>
            {current.title}
          </Txt>
          <Txt variant="body" color="rgba(255,255,255,0.86)" align="center" style={{ fontSize: 17, lineHeight: 24 }}>
            {current.body}
          </Txt>
        </View>
        <View style={{ gap: 12 }}>
          {current.href ? (
            <Button
              label="Open"
              onPress={() => {
                const href = current.href!;
                stop();
                router.push(href);
              }}
            />
          ) : null}
          <Button label="Dismiss" variant="secondary" onPress={stop} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0E0A19', paddingHorizontal: 24, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  bellWrap: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  ring: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 3 },
  bell: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
});
