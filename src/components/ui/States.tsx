import type { LucideIcon } from 'lucide-react-native';
import { CloudOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, View, type DimensionValue } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Button } from './Button';
import { IconTile } from './primitives';
import { Txt } from './Text';

/** A soft pulsing block that stands in for content while it loads. */
export function Skeleton({ height = 64, width = '100%', r = radius.card }: { height?: number; width?: DimensionValue; r?: number }) {
  const { c } = useTheme();
  const [pulse] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View accessibilityLabel="Loading" style={{ height, width, borderRadius: r, backgroundColor: c.sunken, opacity: pulse }} />;
}

export function LoadingList({ rows = 3 }: { rows?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={72} />
      ))}
    </View>
  );
}

export function EmptyState({ icon, title, body }: { icon: LucideIcon; title: string; body?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 12 }}>
      <IconTile icon={icon} tone="primary" size={56} />
      <Txt variant="heading" align="center">
        {title}
      </Txt>
      {body ? (
        <Txt variant="body" color="muted" align="center">
          {body}
        </Txt>
      ) : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 12 }}>
      <IconTile icon={CloudOff} tone="danger" size={56} />
      <Txt variant="heading" align="center">
        Couldn’t load
      </Txt>
      <Txt variant="body" color="muted" align="center">
        {message}
      </Txt>
      {onRetry ? <Button label="Try again" variant="secondary" size="md" onPress={onRetry} /> : null}
    </View>
  );
}
