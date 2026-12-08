import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, radius, toneColors, useTheme, type Tone } from '@/theme';

import { Txt } from './Text';

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: c.surface, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: radius.card },
        padded && { padding: 16 },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.divider, marginLeft: inset }} />;
}

export function Pill({ label, tone = 'neutral', solid, style }: { label: string; tone?: Tone; solid?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  const bg = solid ? (tone === 'primary' ? c.primary : tone === 'danger' ? c.dangerFill : c.inverse) : t.bg;
  const fg = solid ? (tone === 'primary' || tone === 'danger' ? '#FFFFFF' : c.onInverse) : t.fg;
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.tag, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }, style]}>
      <Txt variant="small" color={fg} style={{ ...fonts.medium, fontSize: 12, lineHeight: 18 }} tabular numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

export function CountBadge({ count, tone = 'danger' }: { count: number; tone?: 'danger' | 'dark' }) {
  const { c } = useTheme();
  if (count <= 0) return null;
  if (tone === 'dark') {
    return (
      <Txt variant="label" color="muted" tabular>
        {count > 99 ? '99+' : String(count)}
      </Txt>
    );
  }
  return (
    <View
      style={{
        minWidth: 20,
        height: 20,
        paddingHorizontal: 6,
        borderRadius: 10,
        backgroundColor: tone === 'danger' ? c.dangerFill : c.inverse,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Txt variant="small" color="#FFFFFF" style={{ ...fonts.semibold, fontSize: 12 }} tabular>
        {count > 99 ? '99+' : String(count)}
      </Txt>
    </View>
  );
}

export function IconTile({ icon: Icon, tone = 'neutral', size = 40 }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  const { c } = useTheme();
  const t = tone === 'danger' ? toneColors(c, 'danger') : { fg: c.text2, bg: c.sunken };
  return (
    <View style={{ width: size, height: size, borderRadius: radius.control, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={Math.round(size * 0.45)} color={t.fg} strokeWidth={1.75} />
    </View>
  );
}

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\s&]/gu, '').split(/\s+|&/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const { c } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.sunken, alignItems: 'center', justifyContent: 'center' }}>
      <Txt variant="label" color="text2" style={{ fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.5) }}>
        {initials(name)}
      </Txt>
    </View>
  );
}

export function ProgressBar({ value, height = 6, track, fill }: { value: number; height?: number; track?: string; fill?: string }) {
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: track ?? c.chartMuted, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: fill ?? c.text2 }} />
    </View>
  );
}

export function SectionHeader({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Txt variant="heading" accessibilityRole="header">
          {title}
        </Txt>
        {count ? <CountBadge count={count} tone="dark" /> : null}
      </View>
      {action}
    </View>
  );
}

export function GroupLabel({ children }: { children: string }) {
  return (
    <Txt variant="overline" color="muted" style={{ marginLeft: 4, marginTop: 4 }} accessibilityRole="header">
      {children}
    </Txt>
  );
}

/**
 * Seat dots, the app's signature: one dot per booked guest. Filled when they
 * have checked in, ringed amber when their waiver is missing, open otherwise.
 * Shows up to `max` dots and counts the rest.
 */
export function SeatDots({
  booked,
  checkedIn,
  missingWaivers = 0,
  max = 24,
  size = 10,
}: {
  booked: number;
  checkedIn: number;
  missingWaivers?: number;
  max?: number;
  size?: number;
}) {
  const { c } = useTheme();
  const shown = Math.min(booked, max);
  const waiting = Math.max(0, booked - checkedIn);
  // Unsigned waivers sit among the guests not yet here, at the end of the row.
  const amberFrom = shown - Math.min(missingWaivers, waiting, shown);
  return (
    <View
      accessibilityLabel={`${checkedIn} of ${booked} checked in${missingWaivers ? `, ${missingWaivers} waiver${missingWaivers === 1 ? '' : 's'} missing` : ''}`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      {Array.from({ length: shown }, (_, i) => {
        const here = i < checkedIn;
        const amber = !here && i >= amberFrom;
        return (
          <View
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: here ? c.primary : 'transparent',
              borderWidth: here ? 0 : 1.5,
              borderColor: amber ? c.warnFill : c.borderStrong,
            }}
          />
        );
      })}
      {booked > shown ? (
        <Txt variant="small" color="muted" tabular style={{ marginLeft: 2 }}>
          +{booked - shown}
        </Txt>
      ) : null}
    </View>
  );
}
