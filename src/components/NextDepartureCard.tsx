import { ScanLine } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { Departure } from '@/data';
import { countdown, timeLabel } from '@/lib/time';
import { radius } from '@/theme';

import { Press } from './ui/Press';
import { Txt } from './ui/Text';

const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const INK = '#4A12C4';
const SEAT_HERE = '#FFFFFF';
const SEAT_WAITING = 'rgba(255,255,255,0.42)';
const SEAT_WAIVER = '#FFC970';

/** True while the person has asked their phone to reduce motion. */
function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/**
 * Today's hero: the next boat out, on the brand violet. Its guests are seats
 * that pop in one after another and fill as people check in; a slow swell runs
 * along the bottom; the countdown dot pulses because it is live. All motion
 * stops when the phone asks for reduced motion.
 */
export function NextDepartureCard({ d, clock, onOpen, onScan }: { d: Departure; clock: Date; onOpen: () => void; onScan: () => void }) {
  const [width, setWidth] = useState(0);
  const still = useReducedMotion();
  const out = d.status === 'out';
  const live = out || d.status === 'boarding';

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.card}
      accessibilityLabel={`Next departure: ${d.activityName} at ${timeLabel(d.startsAt)}, ${d.checkedIn} of ${d.booked} checked in`}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6E2CF5" />
            <Stop offset="0.55" stopColor="#5418D6" />
            <Stop offset="1" stopColor="#3B0FA8" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#hero)" />
      </Svg>
      {width ? (
        <>
          <Swell width={width} period={160} height={44} opacity={0.07} duration={9000} still={still} />
          <Swell width={width} period={110} height={30} opacity={0.1} duration={6000} still={still} reverse />
        </>
      ) : null}

      <View style={styles.top}>
        <Txt variant="overline" color="rgba(255,255,255,0.78)">
          {out ? 'On the water' : 'Next departure'}
        </Txt>
        <View style={styles.when}>
          <LiveDot color={live ? '#4ADE80' : '#FFFFFF'} still={still} />
          <Txt variant="label" color="#FFFFFF" tabular>
            {out ? `Back ${timeLabel(d.endsAt)}` : countdown(d.startsAt, clock)}
          </Txt>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Txt variant="title2" color="#FFFFFF" style={{ fontSize: 24, lineHeight: 30 }} numberOfLines={1} accessibilityRole="header">
          {d.activityName}
        </Txt>
        <Txt variant="body" color="rgba(255,255,255,0.84)" tabular numberOfLines={1}>
          {[timeLabel(d.startsAt), d.meetingPoint, d.guideName].filter(Boolean).join(' · ')}
        </Txt>
      </View>

      <View style={{ gap: 8 }}>
        <Seats booked={d.booked} checkedIn={d.checkedIn} missingWaivers={d.missingWaivers} still={still} />
        <Txt variant="caption" color="rgba(255,255,255,0.84)" tabular>
          {d.checkedIn} of {d.booked} checked in
          {d.missingWaivers > 0 ? (
            <Txt variant="caption" color={SEAT_WAIVER}>
              {`, ${d.missingWaivers} waiver${d.missingWaivers === 1 ? '' : 's'} missing`}
            </Txt>
          ) : null}
        </Txt>
      </View>

      <View style={styles.actions}>
        <Press onPress={onOpen} haptic style={styles.primary} accessibilityLabel="Open manifest">
          <Txt variant="heading" color={INK} style={{ fontSize: 16 }}>
            Open manifest
          </Txt>
        </Press>
        <Press onPress={onScan} haptic style={styles.scan} accessibilityLabel="Scan a ticket">
          <ScanLine size={20} color="#FFFFFF" strokeWidth={1.75} />
          <Txt variant="label" color="#FFFFFF">
            Scan
          </Txt>
        </Press>
      </View>
    </View>
  );
}

/** One dot per guest. They pop in left to right; a newly checked-in guest pops again. */
function Seats({ booked, checkedIn, missingWaivers, still }: { booked: number; checkedIn: number; missingWaivers: number; still: boolean }) {
  const max = 24;
  const shown = Math.min(booked, max);
  const waiting = Math.max(0, booked - checkedIn);
  const amberFrom = shown - Math.min(missingWaivers, waiting, shown);
  return (
    <View style={styles.seats}>
      {Array.from({ length: shown }, (_, i) => {
        const here = i < checkedIn;
        const kind = here ? 'here' : i >= amberFrom ? 'waiver' : 'waiting';
        // Keyed by state, so a seat that changes (a guest checking in) animates in again.
        return <Seat key={`${i}-${kind}`} kind={kind} delay={i * 40} still={still} />;
      })}
      {booked > shown ? (
        <Txt variant="small" color="rgba(255,255,255,0.78)" tabular style={{ marginLeft: 4 }}>
          +{booked - shown}
        </Txt>
      ) : null}
    </View>
  );
}

function Seat({ kind, delay, still }: { kind: 'here' | 'waiting' | 'waiver'; delay: number; still: boolean }) {
  const [t] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) {
      t.setValue(1);
      return;
    }
    const a = Animated.timing(t, { toValue: 1, duration: 420, delay, easing: EASE, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [t, delay, still]);
  const scale = t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.2, 1.25, 1] });
  return (
    <Animated.View
      style={[
        styles.seat,
        kind === 'here' ? { backgroundColor: SEAT_HERE } : { borderWidth: 1.5, borderColor: kind === 'waiver' ? SEAT_WAIVER : SEAT_WAITING },
        { opacity: t, transform: [{ scale }] },
      ]}
    />
  );
}

/** A dot with a ring that keeps breathing out: the countdown is live. */
function LiveDot({ color, still }: { color: string; still: boolean }) {
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: 1800, easing: EASE, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [p, still]);
  return (
    <View style={styles.dotBox}>
      {still ? null : (
        <Animated.View
          style={[
            styles.dotRing,
            { backgroundColor: color, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] },
          ]}
        />
      )}
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>
  );
}

/** A soft swell drawn as a repeating wave, sliding one period at a time so the loop is seamless. */
function Swell({ width, period, height, opacity, duration, still, reverse }: { width: number; period: number; height: number; opacity: number; duration: number; still: boolean; reverse?: boolean }) {
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [x, duration, still]);

  const total = width + period;
  const mid = height * 0.45;
  const amp = height * 0.28;
  let d = `M0 ${mid}`;
  for (let at = 0; at < total; at += period) {
    d += ` Q${at + period / 4} ${mid - amp} ${at + period / 2} ${mid} T${at + period} ${mid}`;
  }
  d += ` L${total} ${height} L0 ${height} Z`;

  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: reverse ? [-period, 0] : [0, -period] });
  return (
    <Animated.View pointerEvents="none" style={[styles.swell, { height, width: total, transform: [{ translateX }] }]}>
      <Svg width={total} height={height}>
        <Path d={d} fill="#FFFFFF" fillOpacity={opacity} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.hero,
    overflow: 'hidden',
    padding: 20,
    paddingBottom: 24,
    gap: 16,
    backgroundColor: '#5418D6',
    shadowColor: '#3B0FA8',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill },
  dotBox: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotRing: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  seats: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  seat: { width: 12, height: 12, borderRadius: 6 },
  actions: { flexDirection: 'row', gap: 8 },
  primary: { flex: 1, height: 52, borderRadius: radius.button, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  scan: { height: 52, paddingHorizontal: 16, borderRadius: radius.button, backgroundColor: 'rgba(255,255,255,0.16)', flexDirection: 'row', alignItems: 'center', gap: 8 },
  swell: { position: 'absolute', left: 0, bottom: 0 },
});
