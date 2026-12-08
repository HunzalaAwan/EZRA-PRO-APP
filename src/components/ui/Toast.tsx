import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

import { Txt } from './Text';

interface ToastState {
  message: string;
  kind: 'success' | 'error';
  id: number;
  show: (message: string, kind?: 'success' | 'error') => void;
}

export const useToast = create<ToastState>()((set) => ({
  message: '',
  kind: 'success',
  id: 0,
  show: (message, kind = 'success') => {
    if (kind === 'success') haptics.success();
    else haptics.error();
    AccessibilityInfo.announceForAccessibility(message);
    set((s) => ({ message, kind, id: s.id + 1 }));
  },
}));

export const toast = {
  success: (m: string) => useToast.getState().show(m, 'success'),
  error: (e: unknown) => useToast.getState().show(e instanceof Error ? e.message : String(e), 'error'),
};

/** One quiet confirmation at a time, above everything, near the top. */
export function ToastHost() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { message, kind, id } = useToast();
  const [y] = useState(() => new Animated.Value(-120));

  useEffect(() => {
    if (!id) return;
    y.setValue(-120);
    const anim = Animated.sequence([
      Animated.timing(y, { toValue: 0, duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(y, { toValue: -140, duration: 200, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [id, y]);

  if (!id) return null;
  const Icon = kind === 'success' ? CircleCheck : CircleAlert;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.toast, { top: insets.top + 8, backgroundColor: c.inverse, transform: [{ translateY: y }] }]}>
      <Icon size={20} color={kind === 'success' ? '#8FE0B0' : '#FF8A80'} strokeWidth={1.75} />
      <Txt variant="bodyStrong" color={c.onInverse} style={{ flex: 1 }} numberOfLines={2}>
        {message}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    zIndex: 1000,
  },
});
