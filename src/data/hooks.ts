import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { localDate, now } from '@/lib/time';

import { repo } from './index';
import { keys } from './query';
import type { Booking, BookingFilter, CallLog, DayManifest, GuestSegment, ComposeDraft, InboxView, InvoiceDraft } from './types';

/* ------------------------------------------------------------------ reads */

export function useDay(date: string) {
  return useQuery({ queryKey: keys.day(date), queryFn: () => repo.day(date), refetchInterval: 60_000 });
}

export function useToday() {
  return useDay(localDate(now()));
}

export function useBooking(id: string) {
  return useQuery({ queryKey: keys.booking(id), queryFn: () => repo.booking(id), enabled: Boolean(id) });
}

export function useAlerts() {
  return useQuery({ queryKey: keys.alerts, queryFn: () => repo.alerts(), refetchInterval: 30_000 });
}

export function useInbox(view: InboxView) {
  return useQuery({ queryKey: keys.inbox(view), queryFn: () => repo.inbox(view), refetchInterval: 20_000 });
}

export function useThread(id: string) {
  return useQuery({ queryKey: keys.thread(id), queryFn: () => repo.thread(id), refetchInterval: 15_000 });
}

export function useSuggestion(id: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.suggestion(id),
    queryFn: () => repo.suggestReply(id),
    enabled,
    staleTime: Infinity,
  });
}

export function useMoney() {
  return useQuery({ queryKey: keys.money, queryFn: () => repo.money() });
}

export function useStats() {
  return useQuery({ queryKey: ['stats'], queryFn: () => repo.stats(), refetchInterval: 60_000 });
}

export function useActivities() {
  return useQuery({ queryKey: ['activities'], queryFn: () => repo.activities(), staleTime: 10 * 60_000 });
}

/** Every booking, newest first, a page at a time. */
export function useBookingList(search: string, filter: BookingFilter) {
  return useInfiniteQuery({
    queryKey: ['bookings', filter, search],
    queryFn: ({ pageParam }) => repo.bookings({ search, filter, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    refetchInterval: 45_000,
  });
}

export function useGuestList(search: string, segment: GuestSegment | 'all') {
  return useInfiniteQuery({
    queryKey: ['guests', segment, search],
    queryFn: ({ pageParam }) => repo.guests({ search, segment, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });
}

export function useGuest(id: string) {
  return useQuery({ queryKey: ['guest', id], queryFn: () => repo.guest(id), enabled: Boolean(id) });
}

/** Invoices for a guest. Quiet on failure: people without invoice access just don’t see the list. */
export function useGuestInvoices(email: string) {
  return useQuery({ queryKey: ['invoices', email.toLowerCase()], queryFn: () => repo.invoicesFor(email), enabled: Boolean(email), retry: false });
}

/** Tab-bar badges: unread alerts and guests waiting for a reply. */
export function useBadges() {
  const alerts = useAlerts();
  const inbox = useInbox('needs_reply');
  return {
    alerts: alerts.data?.unread ?? 0,
    inbox: inbox.data?.counts.needsReply ?? 0,
  };
}

/* ------------------------------------------------------------------ writes */

function patchBookingEverywhere(qc: ReturnType<typeof useQueryClient>, id: string, patch: Partial<Booking>) {
  qc.setQueryData<Booking>(keys.booking(id), (b) => (b ? { ...b, ...patch } : b));
  qc.setQueriesData<DayManifest>({ queryKey: ['day'] }, (day) => {
    if (!day || !day.bookings.some((b) => b.id === id)) return day;
    const bookings = day.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b));
    const departures = day.departures.map((d) => ({
      ...d,
      checkedIn: bookings
        .filter((b) => b.departureId === d.id && (b.status === 'checked_in' || b.status === 'completed'))
        .reduce((n, b) => n + b.party, 0),
    }));
    return { ...day, bookings, departures };
  });
}

/** Optimistic: the tick appears instantly, and rolls back if the server refuses. */
export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, here }: { id: string; here: boolean }) => repo.setCheckedIn(id, here),
    onMutate: async ({ id, here }) => {
      await qc.cancelQueries({ queryKey: ['day'] });
      const snapshot = qc.getQueriesData<DayManifest>({ queryKey: ['day'] });
      const booking = qc.getQueryData<Booking>(keys.booking(id));
      patchBookingEverywhere(qc, id, { status: here ? 'checked_in' : 'confirmed' });
      return { snapshot, booking };
    },
    onError: (_e, { id }, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      if (ctx?.booking) qc.setQueryData(keys.booking(id), ctx.booking);
    },
    onSettled: (_d, _e, { id }) => {
      void qc.invalidateQueries({ queryKey: ['day'] });
      void qc.invalidateQueries({ queryKey: keys.booking(id) });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useMarkPaid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.markPaid(id),
    onSuccess: (_d, id) => {
      void qc.invalidateQueries({ queryKey: keys.booking(id) });
      void qc.invalidateQueries({ queryKey: ['day'] });
      void qc.invalidateQueries({ queryKey: keys.money });
      void qc.invalidateQueries({ queryKey: keys.alerts });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['guest'] });
    },
  });
}

export function useCreateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draft, send }: { draft: InvoiceDraft; send: { email: boolean } }) => repo.createInvoice(draft, send),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useSendPayLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.sendPayLink(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.alerts }),
  });
}

export function useFindBooking() {
  return useMutation({ mutationFn: (code: string) => repo.findBooking(code) });
}

export function useMarkAlertsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[] | 'all') => repo.markAlertsRead(ids),
    onMutate: (ids) => {
      qc.setQueryData<{ items: { id: string; read: boolean }[]; unread: number }>(keys.alerts, (data) => {
        if (!data) return data;
        const items = data.items.map((a) => (ids === 'all' || ids.includes(a.id) ? { ...a, read: true } : a));
        return { ...data, items, unread: items.filter((a) => !a.read).length };
      });
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: keys.alerts }),
  });
}

export function useReply(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => repo.reply(conversationId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.thread(conversationId) });
      void qc.invalidateQueries({ queryKey: keys.inboxAll });
      void qc.invalidateQueries({ queryKey: keys.alerts });
    },
  });
}

/** A text to the guest. Resolves null when the phone’s Messages app has to send it. */
export function useSendText(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => repo.sendText(conversationId, body),
    onSuccess: (m) => {
      if (!m) return;
      void qc.invalidateQueries({ queryKey: keys.thread(conversationId) });
      void qc.invalidateQueries({ queryKey: keys.inboxAll });
    },
  });
}

export function useCompose() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (draft: ComposeDraft) => repo.compose(draft),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.inboxAll }),
  });
}

export function useOpenConversation() {
  return useMutation({ mutationFn: (bookingId: string) => repo.conversationFor(bookingId) });
}

export function useLogCall() {
  return useMutation({ mutationFn: (log: Omit<CallLog, 'id' | 'createdAt'>) => repo.logCall(log) });
}
