import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { usePreferences } from '@/state/preferences';

import { dark, light, type ColorScheme, type Palette } from './tokens';

export * from './tokens';
export * from './type';

interface ThemeValue {
  scheme: ColorScheme;
  c: Palette;
}

const ThemeContext = createContext<ThemeValue>({ scheme: 'light', c: light });

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const pref = usePreferences((s) => s.theme);
  const scheme: ColorScheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  const value = useMemo(() => ({ scheme, c: scheme === 'dark' ? dark : light }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The active palette and scheme. */
export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
