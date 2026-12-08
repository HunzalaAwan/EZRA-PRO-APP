import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { House, MessageCircle, ScanLine, Ticket, Users, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBadges } from '@/data/hooks';
import { haptics } from '@/lib/haptics';
import { fonts, useTheme } from '@/theme';

import { Press } from './ui/Press';
import { Txt } from './ui/Text';

const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: 'Today', icon: House },
  bookings: { label: 'Bookings', icon: Ticket },
  guests: { label: 'Guests', icon: Users },
  inbox: { label: 'Inbox', icon: MessageCircle },
};

/**
 * Today · Bookings · [Scan] · Guests · Inbox. Alerts live behind the bell in
 * each tab's header.
 * Scan is an action, not a place: it opens the scanner over whatever tab you're on.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const badges = useBadges();
  const routes = state.routes.filter((r) => r.name in TABS);

  const item = (index: number) => {
    const route = routes[index];
    if (!route) return null;
    const spec = TABS[route.name];
    const focused = state.routes[state.index]?.key === route.key;
    const Icon = spec.icon;
    const count = route.name === 'inbox' ? badges.inbox : 0;
    const color = focused ? c.primaryInk : c.muted;
    return (
      <Press
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={count ? `${spec.label}, ${count} awaiting reply` : spec.label}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            haptics.tap();
            navigateToTab(route.key);
          }
        }}
        style={styles.item}>
        <View>
          <Icon size={24} color={color} strokeWidth={focused ? 2 : 1.75} />
          {count > 0 ? (
            <View style={[styles.badge, { backgroundColor: c.dangerFill, borderColor: c.surface }]}>
              <Txt variant="small" color="#FFFFFF" style={{ fontSize: 11, lineHeight: 14, ...fonts.semibold }} tabular>
                {count > 9 ? '9+' : String(count)}
              </Txt>
            </View>
          ) : null}
        </View>
        <Txt variant="small" color={color} style={{ fontSize: 11, ...(focused ? fonts.semibold : fonts.medium) }}>
          {spec.label}
        </Txt>
      </Press>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: c.surface, borderTopColor: c.border }]}>
      {item(0)}
      {item(1)}
      <View style={styles.item}>
        <Press
          accessibilityLabel="Scan tickets"
          haptic
          onPress={() => router.push('/scan')}
          style={[styles.scan, { backgroundColor: c.inverse }]}>
          <ScanLine size={24} color={c.onInverse} strokeWidth={1.75} />
        </Press>
      </View>
      {item(2)}
      {item(3)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 8, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
  badge: {
    position: 'absolute',
    top: -5,
    left: 14,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scan: {
    marginTop: -16,
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
});
