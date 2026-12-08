import type {
  Alert,
  ActivityOption,
  Booking,
  BookingFilter,
  CallLog,
  ComposeDraft,
  DayManifest,
  DepartureStatus,
  Guest,
  GuestDetail,
  GuestSegment,
  InboxPage,
  InboxView,
  Invoice,
  InvoiceDraft,
  Message,
  MoneySummary,
  Page,
  SalesStats,
  Session,
  Thread,
} from './types';

/**
 * Everything a screen can ask for. Two implementations: `demo` (seeded,
 * in memory) and `live` (the FastAPI backend). Screens never know which.
 */
export interface Repository {
  readonly mode: 'demo' | 'live';

  session(): Promise<Session>;

  day(date: string): Promise<DayManifest>;
  booking(id: string): Promise<Booking>;
  setCheckedIn(bookingId: string, here: boolean): Promise<void>;
  markPaid(bookingId: string): Promise<void>;
  sendPayLink(bookingId: string): Promise<{ sent: boolean; url: string }>;
  /** A scanned QR or a typed code: a booking reference, a pay link, or a booking id. */
  findBooking(code: string): Promise<Booking | null>;

  alerts(): Promise<{ items: Alert[]; unread: number }>;
  markAlertsRead(ids: string[] | 'all'): Promise<void>;

  inbox(view: InboxView): Promise<InboxPage>;
  thread(id: string): Promise<Thread>;
  reply(conversationId: string, body: string): Promise<Message>;
  /**
   * A text to the guest. Returns the message when the server sent it, or null
   * when the phone's own Messages app has to send it (no texting API yet).
   */
  sendText(conversationId: string, body: string): Promise<Message | null>;
  /** A new email or text to anyone. Null conversation: hand the text to the phone. */
  compose(draft: ComposeDraft): Promise<{ conversationId: string | null }>;
  /** The conversation for a booking, opened if there isn't one yet. */
  conversationFor(bookingId: string): Promise<string>;
  /** A drafted reply to the guest's last message, or null when unavailable. */
  suggestReply(conversationId: string): Promise<string | null>;

  money(): Promise<MoneySummary>;
  stats(): Promise<SalesStats>;
  activities(): Promise<ActivityOption[]>;

  logCall(log: Omit<CallLog, 'id' | 'createdAt'>): Promise<void>;

  /** Every booking, newest first. */
  bookings(q: { search: string; filter: BookingFilter; offset: number }): Promise<Page<Booking>>;
  /** The guest book, most recently active first. */
  guests(q: { search: string; segment: GuestSegment | 'all'; offset: number }): Promise<Page<Guest>>;
  guest(id: string): Promise<GuestDetail>;

  /** This person's email alert switches, where the server stores them. */
  emailAlerts(): Promise<{ newBooking: boolean; manifest: boolean } | null>;
  saveEmailAlerts(patch: { newBooking?: boolean; inboxReply?: boolean; manifest?: boolean }): Promise<void>;

  /** Custom invoices sent to this email address, newest first. */
  invoicesFor(email: string): Promise<Invoice[]>;
  /**
   * Create an invoice and, with `send.email`, email the guest a payment link.
   * For an activity it is a booking with a pay link (deposit or full amount),
   * like the web dashboard's invoices; otherwise a free-form invoice with a PDF.
   * `sent` is false with a reason when it was saved but the email didn't go out.
   */
  createInvoice(draft: InvoiceDraft, send: { email: boolean }): Promise<{ invoice: Invoice; sent: boolean; reason?: string }>;
}

/** Client-side filter, shared by both repositories. */
export function matchesFilter(b: Booking, filter: BookingFilter, today: string): boolean {
  switch (filter) {
    case 'upcoming':
      return b.status !== 'cancelled' && b.status !== 'refunded' && (!b.startsAt || b.startsAt.slice(0, 10) >= today);
    case 'unpaid':
      return b.balanceDue > 0 && b.status !== 'cancelled' && b.status !== 'refunded';
    case 'cancelled':
      return b.status === 'cancelled' || b.status === 'refunded';
    default:
      return true;
  }
}

/** Where a departure is in its day, from the clock. */
export function departureStatus(
  startsAt: Date,
  endsAt: Date,
  now: Date,
  base: 'scheduled' | 'cancelled' | 'weather_hold' = 'scheduled',
): DepartureStatus {
  if (base !== 'scheduled') return base;
  const t = now.getTime();
  if (t >= endsAt.getTime()) return 'done';
  if (t >= startsAt.getTime()) return 'out';
  if (startsAt.getTime() - t <= 45 * 60_000) return 'boarding';
  return 'scheduled';
}

export function bookingRef(code: string): string | null {
  const match = code.toUpperCase().match(/\b[A-Z]{2,4}-[A-Z0-9]{4,8}\b/);
  return match ? match[0] : null;
}
