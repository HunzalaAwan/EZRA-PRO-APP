import { ScrollView, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Press } from './Press';
import { CountBadge } from './primitives';
import { Txt } from './Text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Equal-width segments on a sunken track. For 2–3 mutually exclusive views. */
export function Segmented<T extends string>({ options, value, onChange }: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.track, { backgroundColor: c.sunken }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press
            key={o.value}
            haptic
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.surface, shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }]}>
            <Txt variant="label" color={on ? 'text' : 'text2'} numberOfLines={1} tabular>
              {o.count !== undefined ? `${o.label} · ${o.count}` : o.label}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}

/** Scrollable filter chips. The selected chip is solid ink. */
export function Chips<T extends string>({ options, value, onChange }: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press
            key={o.value}
            haptic
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.chip,
              { backgroundColor: on ? c.inverse : c.surface, borderColor: on ? c.inverse : c.border },
            ]}>
            <Txt variant="label" color={on ? 'onInverse' : 'text'}>
              {o.label}
            </Txt>
            {o.count ? <CountBadge count={o.count} /> : null}
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 2, borderRadius: radius.control, gap: 2 },
  segment: { flex: 1, height: 36, borderRadius: radius.control - 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth * 2, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
