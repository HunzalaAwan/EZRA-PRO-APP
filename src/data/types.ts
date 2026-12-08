/**
 * The app's domain model.
 *
 * Same conventions as the web dashboard (`src/lib/api/wire.ts` there):
 * money is in minor units (cents) and statuses use underscores. The live
 * repository converts the API's dollars and hyphenated statuses once, at the
 * boundary, and nowhere else.
 */

export type Cents = number;

export type Role = 'owner' | 'admin' | 'manager' | 'staff' | 'guide' | 'viewer';
export type AccessArea = 'operations' | 'catalog' | 'customers' | 'finance' | 'settings';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
}

export interface Session {
  user: { id: string; name: string; email: string; role: Role; access: string[] };
  workspace: Workspace;
  workspaces: Workspace[];
}

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'refunded';

export type PaymentStatus = 'unpaid' | 'deposit_paid' | 'paid' | 'partially_refunded' | 'refunded' | 'failed';

export interface Participant {
  id: string;
  name: string;
  age: number | null;
  waiverSigned: boolean;
}

export interface Booking {
  id: string;
  reference: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  activityName: string;
  departureId: string;
  /** Local date-time, `YYYY-MM-DDTHH:mm`. Empty for an open-dated booking. */
  startsAt: string;
  party: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  total: Cents;
  amountPaid: Cents;
  balanceDue: Cents;
  participants: Participant[];
  guideName: string;
  /** Staff-only note shown on the manifest (allergies, kids, special requests). */
  note: string;
  /** Set when an automatic charge was declined; the reason as the processor gave it. */
  declinedReason: string;
  customerTrips: number;
  /** When the booking was made, for "latest first" lists. */
  createdAt: string;
  customerId: string;
  /** Where it came from: Website, Walk-in, Phone, Staff… */
  channel: string;
}

export type BookingFilter = 'all' | 'upcoming' | 'unpaid' | 'cancelled';

export type GuestSegment = 'new' | 'returning' | 'vip' | 'lapsed';

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  segment: GuestSegment;
  trips: number;
  upcoming: number;
  cancellations: number;
  lifetimeValue: Cents;
  lastTripAt: string;
  firstTripAt: string;
  tags: string[];
  notes: string;
  marketingOptIn: boolean;
}

export interface GuestDetail {
  guest: Guest;
  /** Newest first. */
  bookings: Booking[];
}

export interface Page<T> {
  items: T[];
  nextOffset: number | null;
  total?: number;
}

/** How an alert reaches someone. Several can be on for one kind of alert. */
export type Channel = 'push' | 'ring' | 'sms' | 'email';

export type DepartureStatus = 'scheduled' | 'boarding' | 'out' | 'done' | 'weather_hold' | 'cancelled';

export interface Departure {
  id: string;
  activityName: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  /** Open-dated activity: capacity 0 means no limit, not sold out. */
  unlimited: boolean;
  booked: number;
  checkedIn: number;
  guideName: string;
  meetingPoint: string;
  status: DepartureStatus;
  waitlistCount: number;
  windKts: number | null;
  missingWaivers: number;
}

export interface DayManifest {
  date: string;
  departures: Departure[];
  bookings: Booking[];
}

export type AlertKind =
  | 'booking'
  | 'cancellation'
  | 'payment'
  | 'payment_failed'
  | 'message'
  | 'review'
  | 'system'
  | 'capacity'
  | 'waitlist'
  | 'weather'
  | 'request';

export type Severity = 'info' | 'success' | 'warning' | 'danger';

export interface Alert {
  id: string;
  kind: AlertKind;
  severity: Severity;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  amount: Cents | null;
  bookingId: string;
  departureId: string;
  conversationId: string;
  /** True when someone has to act on it, as opposed to a heads-up. */
  actionable: boolean;
}

export interface Conversation {
  id: string;
  bookingId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  preview: string;
  lastMessageAt: string;
  lastDirection: 'in' | 'out' | null;
  needsReply: boolean;
  unread: number;
  status: 'open' | 'closed';
  activityName: string;
  whenLabel: string;
  bookingReference: string;
}

export interface Message {
  id: string;
  direction: 'in' | 'out';
  body: string;
  createdAt: string;
  sentByName: string;
  status: string;
  /** Automatic emails (confirmation, reminder) render as a quiet system line. */
  automatic: boolean;
  subject: string;
  /** How it went out. Email when absent. */
  channel?: 'email' | 'sms';
}

export interface Thread {
  conversation: Conversation;
  messages: Message[];
}

export type InboxView = 'needs_reply' | 'open' | 'closed';

export interface InboxPage {
  items: Conversation[];
  counts: { needsReply: number; open: number; closed: number; unread: number };
}

export interface DayTakings {
  date: string;
  revenue: Cents;
  bookings: number;
}

export interface Payout {
  id: string;
  amount: Cents;
  status: string;
  arrivalDate: string;
  destination: string;
}

export interface MoneySummary {
  days: DayTakings[];
  total: Cents;
  previousTotal: Cents | null;
  nextPayout: Payout | null;
  outstanding: Booking[];
}

export type CallOutcome = 'answered' | 'changed' | 'follow_up' | 'new_booking' | 'no_answer';

export interface CallLog {
  id: string;
  bookingId: string;
  guestName: string;
  phone: string;
  outcome: CallOutcome;
  note: string;
  emailRecap: boolean;
  createdAt: string;
}

/** One line on a custom invoice. `price` is per unit, in cents. */
export interface InvoiceLine {
  name: string;
  qty: number;
  price: Cents;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export interface Invoice {
  id: string;
  /** INV-0007 */
  label: string;
  status: InvoiceStatus;
  customerName: string;
  customerEmail: string;
  items: InvoiceLine[];
  subtotal: Cents;
  tax: Cents;
  total: Cents;
  notes: string;
  issueDate: string | null;
  dueDate: string | null;
  createdAt: string;
  /** The guest's pay page, when the business can take cards. */
  payUrl: string;
  discount: Cents;
  /** What the link asks for now: the total, or the deposit. */
  dueNow: Cents;
}

export interface InvoiceDraft {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  /** The activity it is for (its slug), or null for anything else. */
  activity: string | null;
  /** YYYY-MM-DD of the trip, when it is for an activity. */
  date: string | null;
  party: number;
  items: InvoiceLine[];
  /** Taken off the total. */
  discount: Cents;
  /** 100 asks for the full amount now; less asks for that deposit. */
  depositPercent: number;
  /** Due this many days from today. */
  dueDays: number;
  notes: string;
}

/** An activity to bill for, with the price that fills the first line. */
export interface ActivityOption {
  slug: string;
  name: string;
  price: Cents;
  perGroup: boolean;
}

/** Headline figures for Today. */
export interface SalesStats {
  today: {
    /** Value of bookings made today (not trips today). */
    sales: Cents;
    newBookings: number;
    /** True when there are more new bookings than were counted. */
    more: boolean;
  };
  /** Month to date. Null when this person can't see reports. */
  month: {
    sales: Cents;
    bookings: number;
    cancelled: number;
    average: Cents;
    /** % against the same days last month. */
    change: number | null;
  } | null;
}

/** A new message from the inbox, not a reply. */
export interface ComposeDraft {
  channel: 'email' | 'sms';
  /** Email address or phone number. */
  to: string;
  name: string;
  subject: string;
  body: string;
}
