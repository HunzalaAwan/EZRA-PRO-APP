/**
 * Live repository: the EZRA Pro FastAPI backend.
 *
 * Only endpoints that exist today are used. Where the mobile API from the
 * Blueprint hasn't shipped yet (call logs, suggested replies), the app says so
 * instead of pretending. Shapes follow the web app's `src/lib/api/wire.ts`.
 */
import { kv } from '@/lib/storage';
import { toCents } from '@/lib/money';
import { addDays, localDate, localDateTime, now, parseLocal } from '@/lib/time';

import { api, ApiError } from './api';
import { bookingRef, departureStatus, matchesFilter, type Repository } from './repository';
import type {
  ActivityOption,
  Alert,
  AlertKind,
  Booking,
  BookingStatus,
  CallLog,
  Conversation,
  DayManifest,
  Departure,
  Guest,
  GuestDetail,
  InboxPage,
  Invoice,
  Message,
  MoneySummary,
  Page,
  PaymentStatus,
  SalesStats,
  Role,
  Session,
  Severity,
  Thread,
} from './types';

/* ------------------------------------------------------------- wire shapes */

interface WireInvoice {
  id: string; label: string; status: string;
  customerName: string; customerEmail: string;
  items: { name: string; qty: number; price: number }[];
  subtotal: number; tax: number; total: number; amountDue?: number;
  notes: string; issueDate: string | null; dueDate: string | null; createdAt: string; payUrl?: string;
}

function mapInvoice(w: WireInvoice): Invoice {
  return {
    id: w.id,
    label: w.label,
    status: w.status === 'paid' || w.status === 'sent' ? w.status : 'draft',
    customerName: w.customerName,
    customerEmail: w.customerEmail,
    items: (w.items ?? []).map((i) => ({ name: i.name, qty: i.qty, price: toCents(i.price) })),
    subtotal: toCents(w.subtotal),
    discount: toCents((w as { discount?: number }).discount ?? 0),
    tax: toCents(w.tax),
    // What the guest is asked to pay, card fee included when the business passes it on.
    total: toCents(w.amountDue ?? w.total),
    notes: w.notes ?? '',
    issueDate: w.issueDate,
    dueDate: w.dueDate,
    createdAt: w.createdAt,
    payUrl: w.payUrl ?? '',
    dueNow: toCents(w.amountDue ?? w.total),
  };
}

interface WireActivity { id: string; slug?: string; name: string; basePrice?: number; pricePer?: string; active?: boolean; status?: string }
interface WireKpi { key: string; value: number; deltaPercent: number | null }

interface WireOperator { id: string; slug: string; name: string }
interface WireMe {
  user: { id: string; name: string; email: string; role: string; access?: string[] };
  operator: WireOperator | null;
  workspaces: WireOperator[];
  needsSetup?: boolean;
  needsWorkspace?: boolean;
}
interface WireParticipant { id: string; firstName: string; lastName: string; age: number | null; waiverSigned: boolean }
interface WireBooking {
  id: string; sessionId: string; activityId: string; guestName: string; guestEmail: string; party: number;
  amount: number; status: string; activityName: string; guideName: string; guideNote?: string;
  date?: string | null; startTime?: string | null; paymentStatus: string; guestTotal: number;
  amountPaid: number; balanceDue: number; reference: string; customerId: string;
  participants?: WireParticipant[]; details?: Record<string, unknown>;
  createdAt?: string; createdAtIso?: string | null; channel?: string; source?: string;
}
interface WireGuest {
  id: string; name: string; firstName: string; lastName: string; email: string; phone: string; country: string;
  tags: string[]; marketingOptIn: boolean; notes: string; totalBookings: number; lifetimeValue: number;
  lastBookingAt: string | null; firstBookingAt: string | null; upcomingBookings: number; cancellations: number;
  segment: string;
}
interface WireSession {
  id: string; activityId: string; date: string; startTime: string; endTime: string; endTimeResolved?: string;
  capacity: number; booked: number; status: string; assignedGuideIds?: string[];
  weather?: { windKts: number } | null; waitlistCount?: number; durationMinutes?: number;
}
interface WireActivity { id: string; name: string; bookingMode: string; arrivalNote?: string }
interface WireCustomer { id: string; phone?: string; totalBookings?: number }
interface WireMember { id?: string; userId?: string; user_id?: string; name?: string }
interface WireManifest {
  sessions: WireSession[]; bookings: WireBooking[]; customers: WireCustomer[];
  activities: WireActivity[]; team: WireMember[];
}
interface WireNotification {
  id: string; kind: string; severity: string; title: string; body: string; href: string;
  amount: number | null; bookingId: string; sessionId: string; createdAt: string | null; read: boolean;
}
interface WireConversation {
  id: string; bookingId: string | null; guestName: string; guestEmail: string; guestPhone: string;
  status: 'open' | 'closed'; needsReply: boolean; unread: number; lastMessageAt: string; preview: string;
  lastDirection: 'in' | 'out' | null; activityName: string; bookingReference: string; whenLabel: string;
}
interface WireMessage {
  id: string; direction: 'in' | 'out'; kind: string; subject: string; body: string;
  sentByName: string | null; status: string; createdAt: string;
}
interface WireInboxList {
  ready: boolean; items: WireConversation[];
  counts: { open: number; all: number; closed: number; unread: number };
}

/* ------------------------------------------------------------------ mapping */

const STATUS: Record<string, BookingStatus> = {
  pending: 'pending', confirmed: 'confirmed', 'checked-in': 'checked_in', completed: 'completed',
  cancelled: 'cancelled', 'no-show': 'no_show', refunded: 'refunded',
};
const PAYMENT: Record<string, PaymentStatus> = {
  unpaid: 'unpaid', deposit: 'deposit_paid', deposit_paid: 'deposit_paid', 'deposit-paid': 'deposit_paid',
  paid: 'paid', partially_refunded: 'partially_refunded', refunded: 'refunded', failed: 'failed',
};
const hhmm = (t?: string | null) => (t ?? '').slice(0, 5);

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function mapBooking(w: WireBooking, phone = '', trips = 1): Booking {
  const details = w.details ?? {};
  const total = toCents(w.guestTotal || w.amount);
  const autoBalance = (details.autoBalance ?? {}) as Record<string, unknown>;
  return {
    id: w.id,
    reference: w.reference || w.id.slice(0, 8).toUpperCase(),
    guestName: w.guestName,
    guestEmail: w.guestEmail,
    guestPhone: phone || str(details.phone) || str(details.guestPhone),
    activityName: w.activityName,
    departureId: w.sessionId,
    startsAt: w.date ? `${w.date}T${hhmm(w.startTime) || '00:00'}` : '',
    party: w.party,
    status: STATUS[w.status] ?? 'confirmed',
    paymentStatus: PAYMENT[w.paymentStatus] ?? 'unpaid',
    total,
    amountPaid: toCents(w.amountPaid),
    balanceDue: toCents(w.balanceDue),
    participants: (w.participants ?? []).map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`.trim() || 'Guest',
      age: p.age,
      waiverSigned: p.waiverSigned,
    })),
    guideName: w.guideName ?? '',
    note: w.guideNote ?? '',
    declinedReason: str(autoBalance.error) || str(autoBalance.reason),
    customerTrips: trips,
    createdAt: w.createdAtIso || w.createdAt || '',
    customerId: w.customerId ?? '',
    channel: CHANNEL[w.channel || w.source || ''] ?? 'Website',
  };
}

const CHANNEL: Record<string, string> = {
  direct: 'Website', website: 'Website', website_widget: 'Website', online: 'Website', widget: 'Website',
  phone: 'Phone', walk_in: 'Walk-in', 'walk-in': 'Walk-in', walkin: 'Walk-in', staff: 'Staff', desk: 'Staff',
  ota: 'Partner', reseller: 'Partner', concierge: 'Concierge', google: 'Google',
};

const SEGMENTS = new Set(['new', 'returning', 'vip', 'lapsed']);

function mapGuest(g: WireGuest): Guest {
  return {
    id: g.id,
    name: g.name || `${g.firstName} ${g.lastName}`.trim() || g.email,
    email: g.email ?? '',
    phone: g.phone ?? '',
    country: g.country ?? '',
    segment: (SEGMENTS.has(g.segment) ? g.segment : 'new') as Guest['segment'],
    trips: g.totalBookings ?? 0,
    upcoming: g.upcomingBookings ?? 0,
    cancellations: g.cancellations ?? 0,
    lifetimeValue: toCents(g.lifetimeValue),
    lastTripAt: g.lastBookingAt ?? '',
    firstTripAt: g.firstBookingAt ?? '',
    tags: g.tags ?? [],
    notes: g.notes ?? '',
    marketingOptIn: Boolean(g.marketingOptIn),
  };
}

function mapManifest(date: string, m: WireManifest): DayManifest {
  const activities = new Map(m.activities.map((a) => [a.id, a]));
  const customers = new Map(m.customers.map((c) => [c.id, c]));
  const team = new Map(
    m.team.map((t) => [String(t.userId ?? t.user_id ?? t.id ?? ''), t.name ?? '']),
  );
  const bookings = m.bookings.map((b) => {
    const c = customers.get(b.customerId);
    return mapBooking(b, c?.phone ?? '', c?.totalBookings ?? 1);
  });
  const clock = now();
  const departures: Departure[] = m.sessions.map((s) => {
    const activity = activities.get(s.activityId);
    const startsAt = `${s.date}T${hhmm(s.startTime)}`;
    const endTime = hhmm(s.endTimeResolved || s.endTime);
    const start = parseLocal(startsAt);
    const end = endTime ? parseLocal(`${s.date}T${endTime}`) : new Date(start.getTime() + (s.durationMinutes ?? 120) * 60_000);
    const mine = bookings.filter((b) => b.departureId === s.id && b.status !== 'cancelled');
    const base = s.status === 'cancelled' ? 'cancelled' : s.status === 'weather_hold' || s.status === 'weather-hold' ? 'weather_hold' : 'scheduled';
    return {
      id: s.id,
      activityName: activity?.name ?? mine[0]?.activityName ?? 'Departure',
      startsAt,
      endsAt: localDateTime(end),
      capacity: s.capacity,
      unlimited: s.capacity === 0 && activity?.bookingMode === 'open',
      booked: s.booked ?? mine.reduce((n, b) => n + b.party, 0),
      checkedIn: mine.filter((b) => b.status === 'checked_in' || b.status === 'completed').reduce((n, b) => n + b.party, 0),
      guideName: (s.assignedGuideIds ?? []).map((id) => team.get(id)).filter(Boolean).join(', ') || mine[0]?.guideName || '',
      meetingPoint: activity?.arrivalNote ?? '',
      status: departureStatus(start, end, clock, base),
      waitlistCount: s.waitlistCount ?? 0,
      windKts: s.weather?.windKts ?? null,
      missingWaivers: mine.reduce((n, b) => n + b.participants.filter((p) => !p.waiverSigned).length, 0),
    };
  });
  return { date, departures, bookings };
}

function kindOf(n: WireNotification): AlertKind {
  if (n.href.includes('/inbox')) return 'message';
  if (n.href.includes('/waitlist')) return 'waitlist';
  if (n.href.includes('/requests')) return 'request';
  if (n.kind === 'payment' && n.severity === 'danger') return 'payment_failed';
  const known: AlertKind[] = ['booking', 'cancellation', 'payment', 'review', 'system', 'capacity'];
  return known.includes(n.kind as AlertKind) ? (n.kind as AlertKind) : 'system';
}

function mapAlert(n: WireNotification): Alert {
  const kind = kindOf(n);
  const severity = (['info', 'success', 'warning', 'danger'].includes(n.severity) ? n.severity : 'info') as Severity;
  const conversation = n.href.match(/[?&]c=([\w-]+)/);
  return {
    id: n.id,
    kind,
    severity,
    title: n.title,
    body: n.body,
    createdAt: n.createdAt ?? '',
    read: n.read,
    amount: n.amount === null ? null : toCents(n.amount),
    bookingId: n.bookingId ?? '',
    departureId: n.sessionId ?? '',
    conversationId: conversation?.[1] ?? '',
    actionable: kind === 'message' || kind === 'request' || severity === 'danger',
  };
}

function mapConversation(c: WireConversation): Conversation {
  return {
    id: c.id,
    bookingId: c.bookingId ?? '',
    guestName: c.guestName || c.guestEmail,
    guestEmail: c.guestEmail,
    guestPhone: c.guestPhone ?? '',
    preview: c.lastDirection === 'out' ? `You: ${c.preview}` : c.preview,
    lastMessageAt: c.lastMessageAt,
    lastDirection: c.lastDirection,
    needsReply: c.needsReply,
    unread: c.unread,
    status: c.status,
    activityName: c.activityName,
    whenLabel: c.whenLabel,
    bookingReference: c.bookingReference,
  };
}

const AUTOMATIC = new Set(['confirmation', 'reminder', 'follow_up', 'booking_update', 'system', 'notification', 'reschedule', 'cancellation', 'payment', 'invoice', 'waiver', 'abandoned_cart', 'waitlist', 'photos', 'gift_card']);

function mapMessage(m: WireMessage): Message {
  return {
    id: m.id,
    direction: m.direction,
    body: m.body,
    createdAt: m.createdAt,
    sentByName: m.sentByName ?? '',
    status: m.status,
    automatic: m.direction === 'out' && AUTOMATIC.has(m.kind),
    subject: m.subject,
  };
}

/* --------------------------------------------------------------- repository */

const CALLS_KEY = 'ezra.calls.pending';

export const liveRepository: Repository = {
  mode: 'live',

  async session(): Promise<Session> {
    const me = await api<WireMe>('/auth/me?workspaces=summary');
    if (!me.operator || me.needsSetup || me.needsWorkspace) {
      throw new Error('Finish setting up your business on the EZRA Pro website, then sign in here.');
    }
    const ws = (o: WireOperator) => ({ id: o.id, name: o.name, slug: o.slug });
    return {
      user: {
        id: me.user.id,
        name: me.user.name || me.user.email,
        email: me.user.email,
        role: (me.user.role as Role) || 'staff',
        access: me.user.access ?? [],
      },
      workspace: ws(me.operator),
      workspaces: (me.workspaces ?? []).map(ws),
    };
  },

  async day(date) {
    return mapManifest(date, await api<WireManifest>(`/manifest?day=${date}`));
  },

  async booking(id) {
    return mapBooking(await api<WireBooking>(`/bookings/${id}`));
  },

  async setCheckedIn(bookingId, here) {
    await api(`/bookings/${bookingId}`, { method: 'PATCH', body: { status: here ? 'checked-in' : 'confirmed' } });
  },

  async markPaid(bookingId) {
    const b = await api<WireBooking>(`/bookings/${bookingId}`);
    const partly = toCents(b.amountPaid) > 0 && toCents(b.balanceDue) > 0;
    await api(`/bookings/${bookingId}/${partly ? 'mark-balance-paid' : 'mark-paid'}`, { method: 'POST' });
  },

  async sendPayLink(bookingId) {
    const res = await api<{ sent?: boolean; url?: string }>(`/bookings/${bookingId}/send-balance`, { method: 'POST', body: {} });
    return { sent: Boolean(res?.sent), url: res?.url ?? '' };
  },

  async findBooking(code) {
    const trimmed = code.trim();
    const id = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
    if (id) {
      try {
        return mapBooking(await api<WireBooking>(`/bookings/${id}`));
      } catch {
        // fall through to a search
      }
    }
    const search = bookingRef(trimmed) ?? trimmed;
    const res = await api<WireBooking[] | { items: WireBooking[] }>(`/bookings?limit=5&search=${encodeURIComponent(search)}`);
    const rows = Array.isArray(res) ? res : res.items ?? [];
    const exact = rows.find((b) => b.reference === search) ?? rows[0];
    return exact ? mapBooking(exact) : null;
  },

  async alerts() {
    const feed = await api<{ ready: boolean; items: WireNotification[]; unread: number }>('/feed?limit=80');
    return { items: (feed.items ?? []).map(mapAlert), unread: feed.unread ?? 0 };
  },

  async markAlertsRead(ids) {
    await api('/feed/read', { method: 'POST', body: ids === 'all' ? { all: true } : { ids } });
  },

  async inbox(view): Promise<InboxPage> {
    const apiView = view === 'closed' ? 'closed' : 'open';
    const list = await api<WireInboxList>(`/inbox/conversations?view=${apiView}&category=guest&limit=50`);
    const items = (list.items ?? []).map(mapConversation);
    const needsReply = items.filter((c) => c.needsReply && c.status === 'open');
    return {
      items: view === 'needs_reply' ? needsReply : items,
      counts: {
        needsReply: needsReply.length,
        open: list.counts?.open ?? items.length,
        closed: list.counts?.closed ?? 0,
        unread: list.counts?.unread ?? 0,
      },
    };
  },

  async thread(id): Promise<Thread> {
    const t = await api<{ conversation: WireConversation; messages: WireMessage[] }>(`/inbox/conversations/${id}`);
    return { conversation: mapConversation(t.conversation), messages: t.messages.map(mapMessage) };
  },

  async reply(conversationId, body) {
    const res = await api<{ message: WireMessage }>(`/inbox/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: { body },
    });
    return mapMessage(res.message);
  },

  async conversationFor(bookingId) {
    const res = await api<{ conversation?: WireConversation; id?: string }>('/inbox/conversations', {
      method: 'POST',
      body: { bookingId },
    });
    const id = res.conversation?.id ?? res.id;
    if (!id) throw new Error('Couldn’t open a conversation for this booking.');
    return id;
  },

  async suggestReply() {
    // Needs the mobile API's suggestion endpoint (Blueprint, v1.0 backend work).
    return null;
  },

  async money(): Promise<MoneySummary> {
    const today = localDate(now());
    const from = addDays(today, -13);
    const [stats, payouts] = await Promise.all([
      api<{ days: { date: string; bookings: number; revenue: number }[] }>(
        `/bookings/day-stats?from=${from}&to=${today}&now=${encodeURIComponent(localDateTime(now()))}`,
      ).catch(() => ({ days: [] })),
      api<{ connected: boolean; payouts: { id: string; amount: number; status: string; arrivalDate: string | null; destination: string }[] }>(
        '/connect/payouts',
      ).catch(() => ({ connected: false, payouts: [] })),
    ]);
    const byDate = new Map(stats.days.map((d) => [d.date, d]));
    const series = (start: number) =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(today, start + i);
        const d = byDate.get(date);
        return { date, revenue: toCents(d?.revenue ?? 0), bookings: d?.bookings ?? 0 };
      });
    const days = series(-6);
    const previous = series(-13);
    const upcoming = payouts.payouts.find((p) => p.status === 'in_transit' || p.status === 'pending');
    // Balances still to collect on today's trips, from the manifest.
    const manifest = await liveRepository.day(today).catch(() => null);
    const outstanding = (manifest?.bookings ?? [])
      .filter((b) => b.balanceDue > 0 && b.status !== 'cancelled')
      .sort((a, b) => b.balanceDue - a.balanceDue);
    return {
      days,
      total: days.reduce((s, d) => s + d.revenue, 0),
      previousTotal: stats.days.length ? previous.reduce((s, d) => s + d.revenue, 0) : null,
      nextPayout: upcoming
        ? { id: upcoming.id, amount: toCents(upcoming.amount), status: upcoming.status, arrivalDate: upcoming.arrivalDate ?? '', destination: upcoming.destination }
        : null,
      outstanding,
    };
  },

  async logCall(log) {
    // No booking_calls endpoint yet (Blueprint migration 078). Keep the note on
    // this phone so nothing typed is lost; it syncs once the endpoint ships.
    const pending = JSON.parse(kv.get(CALLS_KEY) ?? '[]') as CallLog[];
    pending.push({ ...log, id: `local-${Date.now()}`, createdAt: localDateTime(now()) });
    kv.set(CALLS_KEY, JSON.stringify(pending));
  },

  async bookings({ search, filter, offset }): Promise<Page<Booking>> {
    // The API orders by created_at desc and searches reference, name and email.
    // Status filters apply to the page that came back.
    const q = encodeURIComponent(search.trim());
    const res = await api<{ bookings: WireBooking[]; nextOffset: number | null }>(
      `/bookings?paged=true&limit=40&offset=${offset}&search=${q}`,
    );
    const today = localDate(now());
    return {
      items: res.bookings.map((b) => mapBooking(b)).filter((b) => matchesFilter(b, filter, today)),
      nextOffset: res.nextOffset ?? null,
    };
  },

  async guests({ search, segment, offset }): Promise<Page<Guest>> {
    const q = encodeURIComponent(search.trim());
    const seg = segment === 'all' ? '' : segment;
    const res = await api<{ ready?: boolean; customers: WireGuest[]; nextOffset?: number | null; total?: number }>(
      `/customers?paged=true&limit=40&offset=${offset}&search=${q}&segment=${seg}&sort=lastBooking&dir=desc`,
    );
    if (res.ready === false) throw new Error('The guest book isn’t switched on for this workspace yet.');
    return { items: res.customers.map(mapGuest), nextOffset: res.nextOffset ?? null, total: res.total };
  },

  async guest(id): Promise<GuestDetail> {
    const res = await api<{ customer: WireGuest; bookings: WireBooking[] }>(`/customers/${id}`);
    const guest = mapGuest(res.customer);
    return {
      guest,
      bookings: res.bookings.map((b) => mapBooking(b, guest.phone, guest.trips)),
    };
  },

  async emailAlerts() {
    const res = await api<{ me?: { newBooking?: boolean; manifest?: boolean } }>('/notifications').catch(() => null);
    if (!res?.me) return null;
    return { newBooking: res.me.newBooking ?? true, manifest: res.me.manifest ?? true };
  },

  async saveEmailAlerts(patch) {
    await api('/notifications/me', { method: 'PUT', body: patch });
  },

  async sendText() {
    // No texting API on the server yet: the phone's Messages app sends it.
    return null;
  },

  async compose(draft) {
    if (draft.channel === 'sms') return { conversationId: null };
    const res = await api<{ conversation?: WireConversation }>('/inbox/compose', {
      method: 'POST',
      body: { to: [draft.to.trim()], subject: draft.subject, body: draft.body },
    });
    return { conversationId: res.conversation?.id ?? null };
  },

  async stats(): Promise<SalesStats> {
    const today = localDate(now());
    const [mtd, recent] = await Promise.all([
      // Reports access only; crew get today's figures without the month.
      api<{ kpis: WireKpi[] }>('/analytics?preset=mtd').catch(() => null),
      liveRepository.bookings({ search: '', filter: 'all', offset: 0 }),
    ]);
    const madeToday = recent.items.filter((b) => b.createdAt.slice(0, 10) === today);
    const kept = madeToday.filter((b) => b.status !== 'cancelled' && b.status !== 'refunded');
    const kpi = (key: string) => mtd?.kpis.find((k) => k.key === key);
    const bookings = kpi('bookings')?.value ?? 0;
    const rate = kpi('cancellationRate')?.value ?? 0;
    return {
      today: {
        sales: kept.reduce((s, b) => s + b.total, 0),
        newBookings: kept.length,
        // The page is newest first: if all of it is from today, there are more.
        more: madeToday.length === recent.items.length && recent.nextOffset !== null,
      },
      month: mtd
        ? {
            sales: toCents(kpi('revenue')?.value ?? 0),
            bookings,
            cancelled: rate > 0 && rate < 100 ? Math.round((bookings * rate) / (100 - rate)) : 0,
            average: toCents(kpi('aov')?.value ?? 0),
            change: kpi('revenue')?.deltaPercent ?? null,
          }
        : null,
    };
  },

  async activities(): Promise<ActivityOption[]> {
    const res = await api<WireActivity[] | { activities: WireActivity[] }>('/activities');
    const rows = Array.isArray(res) ? res : (res.activities ?? []);
    return rows
      .filter((a) => a.active !== false && a.status !== 'archived')
      .map((a) => ({
        slug: a.slug || a.id,
        name: a.name,
        price: toCents(a.basePrice ?? 0),
        perGroup: a.pricePer === 'group',
      }));
  },

  async invoicesFor(email) {
    const key = email.trim().toLowerCase();
    if (!key) return [];
    const rows = await api<WireInvoice[]>('/invoices');
    return rows.filter((r) => r.customerEmail.trim().toLowerCase() === key).map(mapInvoice);
  },

  async createInvoice(draft, send) {
    const today = localDate(now());
    const subtotal = draft.items.reduce((s, l) => s + l.qty * l.price, 0);
    const dueDate = addDays(today, draft.dueDays);
    if (draft.activity) {
      // The web dashboard's invoice: a booking on the activity with a payment
      // link for the deposit or the full amount. The server emails the link
      // when there is an email address.
      const total = Math.max(0, subtotal - draft.discount);
      const email = send.email ? draft.customerEmail.trim() : '';
      const res = await api<{ bookingId: string; payUrl: string; number: string }>('/custom-requests/invoice', {
        method: 'POST',
        body: {
          name: draft.customerName,
          email,
          phone: draft.customerPhone,
          activitySlug: draft.activity,
          startsAt: draft.date ? `${draft.date}T09:00:00` : '',
          party: draft.party,
          lines: [
            ...draft.items.map((l) => ({ label: l.name, qty: l.qty, unit: l.price })),
            ...(draft.discount > 0 ? [{ label: 'Discount', qty: 1, unit: -draft.discount }] : []),
          ],
          quote: { amount: total, depositPercent: draft.depositPercent, note: draft.notes, validUntil: `${dueDate}T23:59:00` },
        },
      });
      const invoice: Invoice = {
        id: res.bookingId,
        label: res.number,
        status: email ? 'sent' : 'draft',
        customerName: draft.customerName,
        customerEmail: draft.customerEmail,
        items: draft.items,
        subtotal,
        discount: draft.discount,
        tax: 0,
        total,
        notes: draft.notes,
        issueDate: today,
        dueDate,
        createdAt: localDateTime(now()),
        payUrl: res.payUrl,
        dueNow: Math.round((total * draft.depositPercent) / 100),
      };
      return { invoice, sent: Boolean(email) };
    }
    const created = await api<WireInvoice>('/invoices', {
      method: 'POST',
      body: {
        customerName: draft.customerName,
        customerEmail: draft.customerEmail,
        customerPhone: draft.customerPhone,
        // The API takes dollars and recomputes every total, tax included.
        items: draft.items.map((l) => ({ name: l.name, qty: l.qty, price: l.price / 100 })),
        notes: draft.notes,
        discount: draft.discount / 100,
        dueDate,
        status: 'draft',
      },
    });
    // Read it back for the pay link, which only the single-invoice read carries.
    const invoice = mapInvoice(await api<WireInvoice>(`/invoices/${created.id}`).catch(() => created));
    if (!send.email) return { invoice, sent: false };
    if (!draft.customerEmail) return { invoice, sent: false, reason: 'This guest has no email address, so the invoice was saved as a draft.' };
    try {
      const sent = await api<WireInvoice>(`/invoices/${created.id}/send`, { method: 'POST', body: { to: draft.customerEmail, message: draft.notes } });
      return { invoice: { ...invoice, status: mapInvoice(sent).status }, sent: true };
    } catch (e) {
      const reason = e instanceof ApiError && e.status === 503
        ? 'Saved as a draft: email isn’t set up for your business yet. Send it from the web dashboard.'
        : `Saved as a draft, but the email didn’t go out: ${e instanceof Error ? e.message : 'try again from the web dashboard'}`;
      return { invoice, sent: false, reason };
    }
  },
};
