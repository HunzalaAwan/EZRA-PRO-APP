import { useRouter } from 'expo-router';
import { Inbox as InboxIcon, Search, SquarePen } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderActions } from '@/components/HeaderActions';
import { Avatar, EmptyState, ErrorState, IconButton, LoadingList, Press, Segmented, TitleBar, Txt } from '@/components/ui';
import type { Conversation, InboxView } from '@/data';
import { useInbox } from '@/data/hooks';
import { ago } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { fonts, radius, useTheme } from '@/theme';

export default function Inbox() {
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useNow();
  const [view, setView] = useState<InboxView>('needs_reply');
  const [query, setQuery] = useState('');
  const inbox = useInbox(view);
  const counts = inbox.data?.counts;

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = inbox.data?.items ?? [];
    if (!q) return all;
    return all.filter((cv) =>
      [cv.guestName, cv.guestEmail, cv.bookingReference, cv.activityName, cv.preview].some((f) => f.toLowerCase().includes(q)),
    );
  }, [inbox.data, query]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <TitleBar
        title="Inbox"
        right={
          <>
            <IconButton
              icon={SquarePen}
              label="New message"
              variant="plain"
              onPress={() => router.push('/compose')}
            />
            <HeaderActions />
          </>
        }
      />
      <View style={{ paddingHorizontal: 20, gap: 12, paddingBottom: 8 }}>
        <View style={[styles.search, { backgroundColor: c.sunken }]}>
          <Search size={18} color={c.muted} strokeWidth={1.75} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search messages"
            placeholderTextColor={c.muted}
            accessibilityLabel="Search messages"
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={[styles.searchInput, { color: c.text }]}
          />
        </View>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'needs_reply', label: 'Needs reply', count: counts?.needsReply },
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
      </View>

      {inbox.isPending ? (
        <View style={{ padding: 20 }}>
          <LoadingList rows={4} />
        </View>
      ) : inbox.isError ? (
        <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(cv) => cv.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4, gap: 8 }}
          refreshControl={<RefreshControl refreshing={inbox.isRefetching} onRefresh={() => void inbox.refetch()} tintColor={c.primary} />}
          ListEmptyComponent={
            <EmptyState
              icon={InboxIcon}
              title={
                query
                  ? 'No matching conversations'
                  : view === 'needs_reply'
                    ? 'No messages need a reply'
                    : view === 'open'
                      ? 'No open conversations'
                      : 'No closed conversations'
              }
            />
          }
          renderItem={({ item }) => <ConversationRow cv={item} clock={clock} onPress={() => router.push(`/thread/${item.id}`)} />}
        />
      )}
    </View>
  );
}

function ConversationRow({ cv, clock, onPress }: { cv: Conversation; clock: Date; onPress: () => void }) {
  const { c } = useTheme();
  const hot = cv.needsReply || cv.unread > 0;
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${cv.guestName}${cv.needsReply ? ', needs reply' : ''}${cv.activityName ? `, ${cv.activityName}` : ''}. ${cv.preview}`}
      style={[
        styles.row,
        hot ? { backgroundColor: c.surface, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth * 2 } : { borderBottomColor: c.border, borderBottomWidth: 1, borderRadius: 0 },
      ]}>
      <Avatar name={cv.guestName} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={styles.line}>
          <Txt variant={hot ? 'heading' : 'bodyStrong'} style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
            {cv.guestName}
          </Txt>
          <Txt variant="small" color={hot ? 'text' : 'muted'} tabular>
            {ago(cv.lastMessageAt, clock)}
          </Txt>
        </View>
        <Txt variant={hot ? 'bodyStrong' : 'body'} color={hot ? 'text' : 'muted'} numberOfLines={1} style={{ fontSize: 14 }}>
          {cv.preview || 'No messages yet'}
        </Txt>
        <View style={styles.line}>
          {cv.activityName ? (
            <View style={[styles.chip, { backgroundColor: c.sunken }]}>
              <Txt variant="small" color="text2" numberOfLines={1}>
                {cv.activityName}
              </Txt>
            </View>
          ) : null}
          {cv.needsReply ? (
            <Txt variant="small" color="warnText">
              Needs reply
            </Txt>
          ) : null}
        </View>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 10, paddingHorizontal: 12 },
  searchInput: { flex: 1, ...fonts.regular, fontSize: 15, height: 46 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16, paddingHorizontal: 16, borderRadius: radius.card },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 1 },
});
