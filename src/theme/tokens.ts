/**
 * EZRA Pro mobile design tokens.
 *
 * Direction: a dockside tool for tour operators, steady, exact and sunlit.
 * Surfaces come from one warm-grey ramp (sun-bleached deck, clipboard paper);
 * the brand violet from the web dashboard is the only accent and is used
 * rarely: the primary action, the selection and checked-in seats. Text has
 * three roles (text, text2, muted). Borders are hairlines, the text colour at
 * 8%. Every status colour has a fill, a text and a soft background so text on
 * a tint passes 4.5:1. Never use a `*Fill` colour for text.
 */

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  sunken: string;
  border: string;
  divider: string;
  borderStrong: string;

  text: string;
  text2: string;
  muted: string;
  faint: string;

  primary: string;
  primaryInk: string;
  primarySoft: string;
  onPrimary: string;

  successFill: string;
  successText: string;
  successSoft: string;
  warnFill: string;
  warnText: string;
  warnSoft: string;
  dangerFill: string;
  dangerText: string;
  dangerSoft: string;
  infoText: string;
  infoSoft: string;

  inverse: string;
  onInverse: string;
  tabBar: string;
  overlay: string;
  /** Bars and marks in a chart that are not the one that matters. */
  chartMuted: string;
}

export const light: Palette = {
  bg: '#F6F5F2',
  surface: '#FFFFFF',
  sunken: '#EFEDE8',
  border: 'rgba(31,29,26,0.08)',
  divider: 'rgba(31,29,26,0.07)',
  borderStrong: 'rgba(31,29,26,0.16)',

  text: '#1F1D1A',
  text2: '#57534C',
  muted: '#736E66',
  faint: '#A29D94',

  primary: '#601CEF',
  primaryInk: '#5418D6',
  primarySoft: '#F1EDFD',
  onPrimary: '#FFFFFF',

  successFill: '#29AC60',
  successText: '#17804A',
  successSoft: '#E5F5EC',
  warnFill: '#D49A1C',
  warnText: '#6B4600',
  warnSoft: '#FDF3DC',
  dangerFill: '#D23A35',
  dangerText: '#B02A27',
  dangerSoft: '#FDECEB',
  infoText: '#2B5EA8',
  infoSoft: '#EAF1FB',

  inverse: '#1F1D1A',
  onInverse: '#FFFFFF',
  tabBar: '#FFFFFF',
  overlay: 'rgba(20,18,15,0.4)',
  chartMuted: '#E3E0D9',
};

export const dark: Palette = {
  bg: '#141415',
  surface: '#1B1B1D',
  sunken: '#242426',
  border: 'rgba(237,237,237,0.08)',
  divider: 'rgba(237,237,237,0.07)',
  borderStrong: 'rgba(237,237,237,0.16)',

  text: '#EDEDED',
  text2: '#B4B4B9',
  muted: '#8E8E94',
  faint: '#68686D',

  primary: '#6A2BF2',
  primaryInk: '#BBA6FF',
  primarySoft: '#251F36',
  onPrimary: '#FFFFFF',

  successFill: '#29AC60',
  successText: '#6FD69A',
  successSoft: '#143221',
  warnFill: '#D49A1C',
  warnText: '#F5C76A',
  warnSoft: '#3A2C0E',
  dangerFill: '#E5484D',
  dangerText: '#FF8A80',
  dangerSoft: '#3A1716',
  infoText: '#9CC0F5',
  infoSoft: '#172A45',

  inverse: '#EDEDED',
  onInverse: '#141415',
  tabBar: '#18181A',
  overlay: 'rgba(0,0,0,0.55)',
  chartMuted: '#303033',
};

export type Tone = 'neutral' | 'primary' | 'success' | 'warn' | 'danger' | 'info';

/** Foreground + background for a tinted chip or icon tile. */
export function toneColors(p: Palette, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'primary':
      return { fg: p.primaryInk, bg: p.primarySoft };
    case 'success':
      return { fg: p.successText, bg: p.successSoft };
    case 'warn':
      return { fg: p.warnText, bg: p.warnSoft };
    case 'danger':
      return { fg: p.dangerText, bg: p.dangerSoft };
    case 'info':
      return { fg: p.infoText, bg: p.infoSoft };
    default:
      return { fg: p.text2, bg: p.sunken };
  }
}

export const radius = {
  pill: 999,
  tag: 6,
  control: 10,
  button: 12,
  card: 16,
  hero: 20,
  sheet: 20,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  gutter: 20,
  section: 32,
} as const;

/**
 * Figtree for reading, Sora for titles and figures: the same pairing as the
 * web dashboard. Each weight is its own family (loaded in the root layout),
 * never `fontWeight`, because Android picks the wrong face when a custom
 * family is given a weight.
 */
export const fonts = {
  regular: { fontFamily: 'Figtree_400Regular' },
  medium: { fontFamily: 'Figtree_500Medium' },
  semibold: { fontFamily: 'Figtree_600SemiBold' },
  bold: { fontFamily: 'Figtree_700Bold' },
  display: { fontFamily: 'Sora_600SemiBold' },
  displayMedium: { fontFamily: 'Sora_500Medium' },
} as const;

/**
 * React Native Web paints the "on" switch knob teal unless told otherwise;
 * native uses `thumbColor`. Spread this onto every Switch.
 */
export const webSwitchThumb = { activeThumbColor: '#FFFFFF' } as object;
