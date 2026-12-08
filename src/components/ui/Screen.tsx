import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';

import { IconButton } from './Button';
import { Txt } from './Text';

export interface ScreenProps {
  children: ReactNode;
  /** Pull-to-refresh handler. */
  onRefresh?: () => Promise<unknown>;
  header?: ReactNode;
  footer?: ReactNode;
  /** Top safe-area padding; off when a native or custom header already covers it. */
  topInset?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scroll?: boolean;
}

/** The standard screen: paper ground, safe areas, pull to refresh, 20pt gutters. */
export function Screen({ children, onRefresh, header, footer, topInset = true, contentStyle, scroll = true }: ScreenProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;

  return (
    <View style={[styles.fill, { backgroundColor: c.bg, paddingTop: topInset ? insets.top : 0 }]}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.content, { paddingBottom: footer ? 24 : 40 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.primary} colors={[c.primary]} /> : undefined}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>{children}</View>
      )}
      {footer ? <Footer>{footer}</Footer> : null}
    </View>
  );
}

/** Pinned bottom actions, above the home indicator. */
export function Footer({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4, backgroundColor: c.bg, borderTopColor: c.border }]}>
      {children}
    </View>
  );
}

/** Large left-aligned title for tab roots. */
export function TitleBar({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.titleBar}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="title" accessibilityRole="header" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="caption" color="muted" style={{ fontSize: 14 }} tabular>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

/** Back button + optional centered label + trailing actions, for pushed screens. */
export function NavBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const router = useRouter();
  return (
    <View style={styles.navBar}>
      <IconButton
        icon={ChevronLeft}
        label="Back"
        variant="plain"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      />
      <View style={{ flex: 1, alignItems: 'center' }}>
        {title ? (
          <Txt variant="label" color="text2" numberOfLines={1}>
            {title}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.right, { minWidth: 44, justifyContent: 'flex-end' }]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.gutter, gap: 20 },
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, flexDirection: 'row', gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  titleBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 12, gap: 12 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, gap: 4 },
});
