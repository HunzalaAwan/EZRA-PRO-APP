import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

import { Txt } from './ui/Text';

/** The EZRA Pro mark: a sun cresting the horizon over two swells. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel="EZRA Pro">
      <Rect width={40} height={40} rx={12.5} fill="#601CEF" />
      <Path d="M13 21a7 7 0 0 1 14 0" fill="none" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" />
      <Path d="M8.5 21h23" fill="none" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" />
      <Path d="M10 26c2.2-1.6 4.3-1.6 6.5 0s4.3 1.6 6.5 0 4.3-1.6 6.5 0" fill="none" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" />
      <Path d="M14 30.5c2-1.3 4-1.3 6 0s4 1.3 6 0" fill="none" stroke="#FFFFFF" strokeWidth={1.75} strokeLinecap="round" opacity={0.7} />
    </Svg>
  );
}

export function Logo({ size = 44 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <LogoMark size={size} />
      <Txt variant="title2" style={{ fontSize: size * 0.52, lineHeight: size * 0.7 }}>
        EZRA <Txt variant="title2" color={c.primaryInk} style={{ fontSize: size * 0.52, lineHeight: size * 0.7 }}>Pro</Txt>
      </Txt>
    </View>
  );
}
