import { differenceInCalendarDays, format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ticket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookingRow } from '@/components/BookingRow';
import { HeaderActions } from '@/components/HeaderActions';
import { ScheduleView } from '@/components/ScheduleView';
import { Chips, EmptyState, ErrorState, GroupLabel, LoadingList, SearchField, Segmented, TitleBar } from '@/components/ui';
import type { Booking, BookingFilter } from '@/data';
import { useBookingList } from '@/data/hooks';
import { now, parseAny } from '@/lib/time';
import { useDebounced } from '@/lib/useDebounced';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

type View_ = 'latest' | 'schedule';
type Row = { kind: 'header'; key: string; label: string } | { kind: 'booking'; key: string; booking: Booking };

function bookedLabel(createdAt: string, base: Date): string {
  const d = parseAny(createdAt);
  const diff = differenceInCalendarDays(base, d);
  if (diff <= 0) return 'Booked today';
  if (diff === 1) return 'Booked yesterday';
  if (diff < 7) return `Booked ${format(d, 'EEEE')}`;
  return `Booked ${format(d, 'MMMM d, yyyy')}`;
}

export default function Bookings() {
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ view?: string }>();
  const view: View_ = params.view === 'schedule' ? 'schedule' : 'latest';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <TitleBar title="Bookings" right={<HeaderActions />} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <Segmented<View_>
          value={view}
          onChange={(v) => router.setParams({ view: v })}
          options={[
            { value: 'latest', label: 'Latest' },
            { value: 'schedule', label: 'Schedule' },
          ]}
        />
      </View>
      {view === 'latest' ? <BookingFeed /> : <ScheduleView />}
    </View>
  );
}

function BookingFeed() {
  const { c } = useTheme();
  const router = useRouter();
  const clock = useNow();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<BookingFilter>('all');
  const search = useDebounced(query);
  const list = useBookingList(search, filter);

  const rows = useMemo(() => {
    const out: Row[] = [];
    let last = '';
    const base = now();
    for (const page of list.data?.pages ?? []) {
      for (const b of page.items) {
        const label = bookedLabel(b.createdAt, base);
        if (label !== last) {
          out.push({ kind: 'header', key: `h-${label}`, label });
          last = label;
        }
        out.push({ kind: 'booking', key: b.id, booking: b });
      }
    }
    return out;
  }, [list.data]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20, gap: 12, paddingBottom: 6 }}>
        <SearchField value={query} onChange={setQuery} placeholder="Name, email or reference" label="Search bookings" />
      </View>
      <View style={{ paddingBottom: 6 }}>
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'unpaid', label: 'Unpaid' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
      </View>
      {list.isPending ? (
        <View style={{ padding: 20 }}>
          <LoadingList rows={5} />
        </View>
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 8 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} tintColor={c.primary} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          ListEmptyComponent={
            <EmptyState
              icon={Ticket}
              title={
                query
                  ? 'No matching bookings'
                  : filter === 'upcoming'
                    ? 'No upcoming bookings'
                    : filter === 'unpaid'
                      ? 'No unpaid bookings'
                      : filter === 'cancelled'
                        ? 'No cancelled bookings'
                        : 'No bookings yet'
              }
            />
          }
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={c.primary} style={{ marginVertical: 16 }} /> : undefined}
          renderItem={({ item }) =>
            item.kind === 'header' ? (
              <View style={{ paddingTop: 8 }}>
                <GroupLabel>{item.label}</GroupLabel>
              </View>
            ) : (
              <BookingRow b={item.booking} clock={clock} onPress={() => router.push(`/booking/${item.booking.id}`)} />
            )
          }
        />
      )}
    </View>
  );
}
