import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/lib/haptics';

export interface PressProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Light selection haptic on press. */
  haptic?: boolean;
  pressedOpacity?: number;
}

/** A Pressable that dims while held: the app's one tap-feedback behaviour. */
export function Press({ style, haptic, pressedOpacity = 0.6, onPress, ...rest }: PressProps) {
  return (
    <Pressable
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      {...rest}
      onPress={(e) => {
        if (haptic) haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && !rest.disabled ? { opacity: pressedOpacity } : null]}
    />
  );
}
