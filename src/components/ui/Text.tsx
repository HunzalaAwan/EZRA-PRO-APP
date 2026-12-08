import { Text, type TextProps, type TextStyle } from 'react-native';

import { typeScale, useTheme, type Palette, type TypeVariant } from '@/theme';

type ColorKey = 'text' | 'text2' | 'muted' | 'faint' | 'primaryInk' | 'onPrimary' | 'successText' | 'warnText' | 'dangerText' | 'infoText' | 'onInverse';

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  color?: ColorKey | (string & {});
  tabular?: boolean;
  align?: TextStyle['textAlign'];
}

export function Txt({ variant = 'body', color = 'text', tabular, align, style, ...rest }: TxtProps) {
  const { c } = useTheme();
  const resolved = color in c ? c[color as keyof Palette] : color;
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        typeScale[variant],
        { color: resolved },
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
