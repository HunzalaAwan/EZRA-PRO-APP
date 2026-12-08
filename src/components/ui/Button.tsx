import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Press } from './Press';
import { Txt } from './Text';

type Variant = 'primary' | 'secondary' | 'dark' | 'soft' | 'danger';
type Size = 'lg' | 'md' | 'sm';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const HEIGHT: Record<Size, number> = { lg: 52, md: 44, sm: 36 };

export function Button({ label, onPress, variant = 'primary', size = 'lg', icon: Icon, loading, disabled, style, accessibilityLabel }: ButtonProps) {
  const { c } = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.primary, fg: c.onPrimary },
    secondary: { bg: c.surface, fg: c.text, border: c.borderStrong },
    dark: { bg: c.inverse, fg: c.onInverse },
    soft: { bg: c.sunken, fg: c.text },
    danger: { bg: c.dangerSoft, fg: c.dangerText },
  };
  const p = palette[variant];
  const off = disabled || loading;
  return (
    <Press
      onPress={onPress}
      disabled={off}
      haptic
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(loading) }}
      style={[
        styles.base,
        {
          height: HEIGHT[size],
          borderRadius: size === 'sm' ? radius.control : radius.button,
          backgroundColor: p.bg,
          borderWidth: p.border ? StyleSheet.hairlineWidth * 2 : 0,
          borderColor: p.border,
          opacity: disabled ? 0.5 : 1,
          paddingHorizontal: size === 'sm' ? 12 : 16,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.inner}>
          {Icon ? <Icon size={size === 'sm' ? 16 : 18} color={p.fg} strokeWidth={1.75} /> : null}
          <Txt variant="heading" style={{ fontSize: size === 'lg' ? 16 : size === 'md' ? 15 : 14, lineHeight: 20 }} color={p.fg} numberOfLines={1}>
            {label}
          </Txt>
        </View>
      )}
    </Press>
  );
}

export interface IconButtonProps {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  variant?: 'surface' | 'soft' | 'primary' | 'plain' | 'glass';
  size?: number;
  badge?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A round, icon-only button. Always 44pt or larger, always labelled. */
export function IconButton({ icon: Icon, label, onPress, variant = 'surface', size = 44, badge, style }: IconButtonProps) {
  const { c } = useTheme();
  const map = {
    surface: { bg: c.surface, fg: c.text, border: c.border },
    soft: { bg: c.sunken, fg: c.text, border: 'transparent' },
    primary: { bg: c.primary, fg: c.onPrimary, border: 'transparent' },
    plain: { bg: 'transparent', fg: c.text, border: 'transparent' },
    glass: { bg: 'rgba(255,255,255,0.16)', fg: '#FFFFFF', border: 'transparent' },
  }[variant];
  return (
    <Press
      onPress={onPress}
      haptic
      accessibilityLabel={label}
      hitSlop={8}
      style={[
        styles.icon,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: map.bg, borderColor: map.border },
        style,
      ]}>
      <Icon size={Math.round(size * 0.45)} color={map.fg} strokeWidth={1.75} />
      {badge ? <View style={[styles.dot, { backgroundColor: c.dangerFill, borderColor: map.bg === 'transparent' ? c.bg : map.bg }]} /> : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth * 2 },
  dot: { position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
