import type { TextStyle } from 'react-native';

import { fonts } from './tokens';

/**
 * The type scale: Sora for titles and figures, Figtree for everything you read.
 *
 * Hierarchy comes from size and colour more than weight. Slight negative
 * tracking only on the large Sora sizes; small text keeps 0. `overline` is the
 * small grey label above a group: sentence case, never uppercase.
 */
export const typeScale = {
  display: { ...fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  title: { ...fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  title2: { ...fonts.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  figure: { ...fonts.display, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  heading: { ...fonts.bold, fontSize: 17, lineHeight: 22 },
  bodyStrong: { ...fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { ...fonts.regular, fontSize: 15, lineHeight: 21 },
  label: { ...fonts.semibold, fontSize: 14, lineHeight: 20 },
  caption: { ...fonts.medium, fontSize: 13, lineHeight: 18 },
  small: { ...fonts.semibold, fontSize: 12, lineHeight: 16 },
  overline: { ...fonts.semibold, fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof typeScale;
