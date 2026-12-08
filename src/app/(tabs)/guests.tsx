import { useRouter } from 'expo-router';
import { ChevronRight, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SEGMENT } from '@/components/guests';
import { HeaderActions } from '@/components/HeaderActions';
import { Avatar, Chips, EmptyState, ErrorState, LoadingList, Pill, Press, SearchField, TitleBar, Txt } from '@/components/ui';
import type { Guest, GuestSegment } from '@/data';
import { useGuestList } from '@/data/hooks';
import { money } from '@/lib/money';
import { dayLabel } from '@/lib/time';
import { useDebounced } from '@/lib/useDebounced';
import { useTheme } from '@/theme';

export default function Guests() {
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<GuestSegment | 'all'>('all');
  const search = useDebounced(query);
  const list = useGuestList(search, segment);
  const guests = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <TitleBar title="Guests" subtitle={total !== undefined ? `${total} guest${total === 1 ? '' : 's'}` : undefined} right={<HeaderActions />} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
        <SearchField value={query} onChange={setQuery} placeholder="Name, email or phone" label="Search guests" />
      </View>
      <View style={{ paddingBottom: 6 }}>
        <Chips
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'all', label: 'All' },
            { value: 'vip', label: 'VIP' },
            { value: 'returning', label: 'Returning' },
            { value: 'new', label: 'New' },
            { value: 'lapsed', label: 'Lapsed' },
          ]}
        />
      </View>
      {list.isPending ? (
        <View style={{ padding: 20 }}>
          <LoadingList rows={6} />
        </View>
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={guests}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 8 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} tintColor={c.primary} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          ListEmptyComponent={<EmptyState icon={Users} title={query ? 'No matching guests' : 'No guests yet'} />}
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={c.primary} style={{ marginVertical: 16 }} /> : undefined}
          renderItem={({ item }) => <GuestRow g={item} onPress={() => router.push({ pathname: '/guest/[id]', params: { id: item.id } })} />}
        />
      )}
    </View>
  );
}

function GuestRow({ g, onPress }: { g: Guest; onPress: () => void }) {
  const { c } = useTheme();
  const seg = SEGMENT[g.segment];
  const when = g.lastTripAt ? dayLabel(g.lastTripAt) : '';
  const relative = ['Today', 'Yesterday', 'Tomorrow'].includes(when) ? when.toLowerCase() : when;
  const last = g.upcoming > 0 ? `${g.upcoming} upcoming trip${g.upcoming === 1 ? '' : 's'}` : when ? `Last trip ${relative}` : 'No trips yet';
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${g.name}, ${seg.label}. ${g.trips} trips, ${money(g.lifetimeValue)} spent. ${last}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Avatar name={g.name} size={46} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt variant="label" style={{ fontSize: 15, flexShrink: 1 }} numberOfLines={1}>
            {g.name}
          </Txt>
          <Pill label={seg.label} tone={g.segment === 'vip' ? 'warn' : 'neutral'} />
        </View>
        <Txt variant="caption" color="text2" tabular style={{ fontSize: 14 }} numberOfLines={1}>
          {g.trips} trip{g.trips === 1 ? '' : 's'} · {money(g.lifetimeValue)} spent
        </Txt>
        <Txt variant="small" color="muted" numberOfLines={1}>
          {last}
        </Txt>
      </View>
      <ChevronRight size={18} color={c.faint} />
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth * 2 },
});
