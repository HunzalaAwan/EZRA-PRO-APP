/**
 * Demo repository: a believable watersports business, seeded relative to today.
 *
 * Every action works (check-in, replies, mark paid), in memory, so the app can
 * be explored end to end without an account. Nothing leaves the device.
 */
import { format } from 'date-fns';

import { addDays, localDate, localDateTime, now, parseLocal } from '@/lib/time';

import { bookingRef, departureStatus, matchesFilter, type Repository } from './repository';
import type {
  ActivityOption,
  Alert,
  Booking,
  CallLog,
  ComposeDraft,
  Conversation,
  DayManifest,
  Departure,
  Guest,
  InboxPage,
  Invoice,
  Message,
  MoneySummary,
  Page,
  Participant,
  SalesStats,
  Session,
  Thread,
} from './types';

const wait = (ms = 220) => new Promise((r) => setTimeout(r, ms));
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const PAGE = 25;

/* ------------------------------------------------------------------ catalogue */

interface Template {
  key: string;
  name: string;
  start: string;
  minutes: number;
  capacity: number;
  guide: string;
  point: string;
  price: number;
}

const TEMPLATES: Template[] = [
  { key: 'sunrise', name: 'Sunrise Paddle', start: '07:30', minutes: 75, capacity: 8, guide: 'Noa', point: 'Kailua Beach', price: 65 },
  { key: 'reef', name: 'Reef Snorkel Safari', start: '09:30', minutes: 150, capacity: 16, guide: 'Capt. Leo', point: 'Pier 4', price: 120 },
  { key: 'kayak', name: 'Kayak the Bay', start: '11:00', minutes: 150, capacity: 8, guide: 'Makana', point: 'Pier 2', price: 85 },
  { key: 'catamaran', name: 'Sunset Catamaran', start: '14:00', minutes: 150, capacity: 14, guide: 'Capt. Leo', point: 'Pier 4', price: 120 },
  { key: 'sup', name: 'Twilight SUP', start: '17:30', minutes: 90, capacity: 10, guide: 'Noa', point: 'Kailua Beach', price: 70 },
];

const today = localDate(now());
const seededAt = now();
/** The weekday name of a day relative to today, so seeded text matches the seeded dates. */
const weekday = (offset: number) => format(parseLocal(addDays(today, offset)), 'EEEE');
const minutesAgo = (m: number) => localDateTime(new Date(seededAt.getTime() - m * 60_000));
const HOUR = 60;
const DAY = 24 * 60;

interface DepartureRow {
  id: string;
  date: string;
  template: Template;
  waitlistCount: number;
  windKts: number | null;
}

const departures: DepartureRow[] = [];
for (let offset = -30; offset <= 13; offset++) {
  const date = addDays(today, offset);
  for (const t of TEMPLATES) {
    departures.push({
      id: `dep-${date}-${t.key}`,
      date,
      template: t,
      waitlistCount: offset === 0 && t.key === 'kayak' ? 1 : 0,
      windKts: null,
    });
  }
}
const depId = (offsetDays: number, key: string) => `dep-${addDays(today, offsetDays)}-${key}`;

/* ------------------------------------------------------------------- bookings */

const COMPANIONS = ['Mia', 'Leo', 'Ava', 'Kai', 'Noah', 'Isla', 'Eli', 'Zoe', 'Sam', 'Lily'];

let seq = 0;
const refAlphabet = 'ABCDEFGHJKMNPQRTUVWXYZ2346789';
function nextRef(): string {
  seq += 1;
  let n = seq * 7919 + 104729;
  let s = '';
  for (let i = 0; i < 5; i++) {
    s += refAlphabet[n % refAlphabet.length];
    n = Math.floor(n / refAlphabet.length);
  }
  return `EZR-${s}`;
}

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '');

interface BookingSeed {
  id?: string;
  ref?: string;
  dep: string;
  guest: string;
  party: number;
  customer?: string;
  phone?: string;
  email?: string;
  people?: string[];
  unsigned?: number;
  status?: Booking['status'];
  total?: number;
  paid?: number;
  note?: string;
  declined?: string;
  /** Minutes before the seed time that it was booked. */
  booked: number;
  channel?: string;
}

const bookings: Booking[] = [];

function addBooking(seed: BookingSeed): Booking {
  const row = departures.find((d) => d.id === seed.dep);
  if (!row) throw new Error(`Unknown departure ${seed.dep}`);
  const t = row.template;
  const total = (seed.total ?? seed.party * t.price) * 100;
  const paid = (seed.paid ?? (seed.total ?? seed.party * t.price)) * 100;
  const first = seed.guest.split(/[ &]/)[0];
  const people = seed.people ?? [first, ...COMPANIONS.slice(0, Math.max(0, seed.party - 1))];
  const email = seed.email ?? `${slug(seed.guest)}@example.com`;
  let h = 0;
  for (const ch of email) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const participants: Participant[] = people.slice(0, seed.party).map((name, i) => ({
    id: `${seed.id ?? `b${bookings.length}`}-p${i}`,
    name,
    age: null,
    waiverSigned: i < seed.party - (seed.unsigned ?? 0),
  }));
  const cancelled = seed.status === 'cancelled' || seed.status === 'refunded';
  const booking: Booking = {
    id: seed.id ?? `bk-${bookings.length + 1}`,
    reference: seed.ref ?? nextRef(),
    guestName: seed.guest,
    guestEmail: email,
    guestPhone: seed.phone ?? `+1 (808) 555-${String(1000 + (h % 9000)).slice(-4)}`,
    activityName: t.name,
    departureId: row.id,
    startsAt: `${row.date}T${t.start}`,
    party: seed.party,
    status: seed.status ?? 'confirmed',
    paymentStatus: cancelled ? 'refunded' : paid >= total ? 'paid' : paid > 0 ? 'deposit_paid' : 'unpaid',
    total,
    amountPaid: cancelled ? 0 : paid,
    balanceDue: cancelled ? 0 : Math.max(0, total - paid),
    participants,
    guideName: t.guide,
    note: seed.note ?? '',
    declinedReason: seed.declined ?? '',
    customerTrips: 1,
    createdAt: minutesAgo(seed.booked),
    customerId: seed.customer ?? `cu-${slug(email)}`,
    channel: seed.channel ?? 'Website',
  };
  bookings.push(booking);
  return booking;
}

// Today, as drawn in the designs.
const T0 = 0;
addBooking({ dep: depId(T0, 'sunrise'), guest: 'Kai Pono', party: 4, status: 'checked_in', booked: 5 * DAY });
addBooking({ dep: depId(T0, 'sunrise'), guest: 'Mele Akana', party: 2, status: 'checked_in', booked: DAY + 2 * HOUR });
addBooking({ dep: depId(T0, 'sunrise'), guest: 'Jonah Reyes', party: 2, status: 'checked_in', booked: 12 * HOUR, channel: 'Phone' });

addBooking({ id: 'bk-ana', ref: 'EZR-8KQ2M', customer: 'cu-ana', dep: depId(T0, 'reef'), guest: 'Ana Lima', party: 3, people: ['Ana', 'Pedro', 'Sofia'], unsigned: 1, phone: '+1 (808) 555-0117', email: 'ana.lima@example.com', note: 'Sofia is 9', booked: 2 * DAY + 5 * HOUR });
addBooking({ dep: depId(T0, 'reef'), guest: 'Ben & Clara Ortiz', party: 2, people: ['Ben', 'Clara'], status: 'checked_in', booked: 6 * DAY });
addBooking({ dep: depId(T0, 'reef'), guest: 'Nakamura family', party: 4, people: ['Haru', 'Emi', 'Sora', 'Yuki'], status: 'checked_in', note: 'Two kids under 10', booked: 9 * DAY });
addBooking({ id: 'bk-diego', dep: depId(T0, 'reef'), guest: 'Diego Ruiz', party: 1, paid: 75, booked: DAY + 3 * HOUR, channel: 'Phone' });
addBooking({ dep: depId(T0, 'reef'), guest: 'Hannah Cole', party: 2, people: ['Hannah', 'Owen'], status: 'checked_in', booked: 3 * DAY });
addBooking({ dep: depId(T0, 'reef'), guest: 'Omar Haddad', party: 1, status: 'checked_in', booked: 4 * HOUR });
addBooking({ dep: depId(T0, 'reef'), guest: 'Grace Kim', party: 1, unsigned: 1, booked: 2 * HOUR + 20 });

addBooking({ id: 'bk-tom', dep: depId(T0, 'kayak'), guest: 'Tom Becker', party: 2, booked: 3 * DAY });
addBooking({ dep: depId(T0, 'kayak'), guest: 'Priya & Sam', party: 2, people: ['Priya', 'Sam'], booked: 2 * DAY });
addBooking({ dep: depId(T0, 'kayak'), guest: 'Lucas Martin', party: 2, booked: 31 });

addBooking({ dep: depId(T0, 'catamaran'), guest: 'Hale family', party: 6, people: ['Keoni', 'Lani', 'Malia', 'Ikaika', 'Nalu', 'Pua'], booked: 11 * DAY, channel: 'Phone' });
addBooking({ dep: depId(T0, 'catamaran'), guest: 'Chen & Wu', party: 4, people: ['Wei', 'Lin', 'Jun', 'Mei'], booked: 4 * DAY });
addBooking({ dep: depId(T0, 'catamaran'), guest: 'Rosa Diaz', party: 2, booked: HOUR + 50, channel: 'Walk-in' });

addBooking({ dep: depId(T0, 'sup'), guest: 'Emma Brooks', party: 2, booked: 52 });
addBooking({ dep: depId(T0, 'sup'), guest: 'Noah Kim', party: 2, booked: 3 * HOUR });
addBooking({ dep: depId(T0, 'sup'), guest: 'Ava Patel', party: 2, booked: 5 * HOUR });

// The guests the rest of the story is about.
addBooking({ id: 'bk-kenji', ref: 'EZR-4TZ7P', customer: 'cu-kenji', dep: depId(5, 'kayak'), guest: 'Kenji Watanabe', party: 4, people: ['Kenji', 'Yui', 'Ren', 'Aiko'], unsigned: 1, total: 680, paid: 340, declined: 'Visa ending in 4242 declined today at 8:41 AM', phone: '+1 (808) 555-0164', email: 'kenji.w@example.com', booked: 6 * DAY });
addBooking({ id: 'bk-sofia', ref: 'EZR-6MWQ3', customer: 'cu-sofia', dep: depId(4, 'catamaran'), guest: 'Sofia Marchetti', party: 4, phone: '+1 (808) 555-0128', email: 'sofia.m@example.com', booked: 14 });
addBooking({ id: 'bk-marcus', ref: 'EZR-9PL3D', customer: 'cu-marcus', dep: depId(4, 'catamaran'), guest: 'Marcus Reid', party: 2, people: ['Marcus', 'Theo'], phone: '+1 (808) 555-0142', email: 'marcus.reid@example.com', booked: 2 * DAY, channel: 'Phone' });
addBooking({ id: 'bk-lena', customer: 'cu-lena', dep: depId(-1, 'reef'), guest: 'Lena Fischer', party: 2, status: 'completed', email: 'lena@example.com', booked: 9 * DAY });
addBooking({ id: 'bk-priya', customer: 'cu-priya', dep: depId(2, 'reef'), guest: 'Priya Nair', party: 1, status: 'cancelled', email: 'priya.nair@example.com', booked: 4 * DAY });

// Their history, so trips and lifetime value add up.
addBooking({ customer: 'cu-kenji', dep: depId(-20, 'kayak'), guest: 'Kenji Watanabe', party: 2, people: ['Kenji', 'Yui'], status: 'completed', phone: '+1 (808) 555-0164', email: 'kenji.w@example.com', booked: 26 * DAY });
addBooking({ customer: 'cu-kenji', dep: depId(-9, 'reef'), guest: 'Kenji Watanabe', party: 3, people: ['Kenji', 'Yui', 'Ren'], status: 'completed', phone: '+1 (808) 555-0164', email: 'kenji.w@example.com', booked: 15 * DAY });
addBooking({ customer: 'cu-ana', dep: depId(-14, 'sunrise'), guest: 'Ana Lima', party: 2, people: ['Ana', 'Pedro'], status: 'completed', phone: '+1 (808) 555-0117', email: 'ana.lima@example.com', booked: 18 * DAY });
addBooking({ customer: 'cu-marcus', dep: depId(-25, 'catamaran'), guest: 'Marcus Reid', party: 2, people: ['Marcus', 'Theo'], status: 'completed', phone: '+1 (808) 555-0142', email: 'marcus.reid@example.com', booked: 30 * DAY, channel: 'Phone' });

// Fill every other departure to a plausible level, deterministically.
const FIRST = ['Olivia', 'Mateo', 'Chloe', 'Ethan', 'Aisha', 'Liam', 'Yara', 'Felix', 'Nina', 'Jack', 'Maya', 'Leo', 'Sara', 'Ben', 'Iris', 'Hugo'];
const LAST = ['Grant', 'Silva', 'Martin', 'Wright', 'Khan', 'O’Brien', 'Haddad', 'Wagner', 'Rossi', 'Turner', 'Singh', 'Dubois', 'Lind', 'Carter', 'Novak', 'Costa'];
const CHANNELS = ['Website', 'Website', 'Website', 'Website', 'Phone', 'Walk-in', 'Staff', 'Google'];
let rng = 7;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return rng / 2147483647;
};
const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];

for (const row of departures) {
  if (row.date === today) continue;
  const offset = Math.round((parseLocal(row.date).getTime() - parseLocal(today).getTime()) / 86_400_000);
  const past = offset < 0;
  const already = bookings.filter((b) => b.departureId === row.id).reduce((s, b) => s + b.party, 0);
  const share = past ? 0.15 + rand() * 0.45 : 0.35 + rand() * 0.6;
  const target = Math.max(already, Math.round(row.template.capacity * share));
  let filled = already;
  while (filled < target) {
    const party = Math.min(target - filled, 1 + Math.floor(rand() * 4));
    const booked = past ? (-offset + 1 + rand() * 10) * DAY : 3 * HOUR + rand() * 21 * DAY;
    addBooking({
      dep: row.id,
      guest: `${pick(FIRST)} ${pick(LAST)}`,
      party,
      status: past ? (rand() < 0.04 ? 'no_show' : 'completed') : 'confirmed',
      booked: Math.round(booked),
      channel: pick(CHANNELS),
    });
    filled += party;
  }
}

/* --------------------------------------------------------------------- guests */

const GUEST_META: Record<string, { tags: string[]; notes: string; country: string }> = {
  'cu-kenji': { tags: ['Local', 'Kayak regular'], notes: 'Prefers morning trips. Allergic to shellfish.', country: 'United States' },
  'cu-ana': { tags: ['Family'], notes: 'Daughter Sofia (9) uses a prescription mask.', country: 'Brazil' },
  'cu-marcus': { tags: ['Photographer'], notes: 'Brings camera gear; seat him on the bow.', country: 'Australia' },
  'cu-sofia': { tags: ['Anniversary'], notes: `Celebrating an anniversary on ${weekday(4)}.`, country: 'Italy' },
};
const COUNTRIES = ['United States', 'Canada', 'Japan', 'Australia', 'Germany', 'United Kingdom', 'United States', 'United States'];

const live = (b: Booking) => b.status !== 'cancelled' && b.status !== 'refunded';

function buildGuests(): Guest[] {
  const groups = new Map<string, Booking[]>();
  for (const b of bookings) {
    const list = groups.get(b.customerId);
    if (list) list.push(b);
    else groups.set(b.customerId, [b]);
  }
  const guests: { guest: Guest; latest: string }[] = [];
  for (const [id, list] of groups) {
    const byCreated = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latest = byCreated[0];
    const kept = list.filter(live);
    const pastTrips = kept.filter((b) => b.startsAt.slice(0, 10) < today).map((b) => b.startsAt).sort();
    const starts = kept.map((b) => b.startsAt).sort();
    const value = kept.reduce((s, b) => s + b.amountPaid, 0);
    const upcoming = kept.filter((b) => b.startsAt.slice(0, 10) >= today).length;
    const lastTrip = pastTrips[pastTrips.length - 1] ?? '';
    const segment: Guest['segment'] =
      value >= 100_000 || kept.length >= 4
        ? 'vip'
        : kept.length >= 2
          ? 'returning'
          : !upcoming && lastTrip && lastTrip < addDays(today, -60)
            ? 'lapsed'
            : 'new';
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const meta = GUEST_META[id];
    guests.push({
      latest: latest.createdAt,
      guest: {
        id,
        name: latest.guestName,
        email: latest.guestEmail,
        phone: latest.guestPhone,
        country: meta?.country ?? COUNTRIES[h % COUNTRIES.length],
        segment,
        trips: kept.length,
        upcoming,
        cancellations: list.length - kept.length,
        lifetimeValue: value,
        lastTripAt: lastTrip,
        firstTripAt: starts[0] ?? '',
        tags: meta?.tags ?? [],
        notes: meta?.notes ?? '',
        marketingOptIn: h % 3 !== 0,
      },
    });
  }
  return guests.sort((a, b) => b.latest.localeCompare(a.latest)).map((g) => g.guest);
}

function syncTrips() {
  const counts = new Map<string, number>();
  for (const b of bookings) if (live(b)) counts.set(b.customerId, (counts.get(b.customerId) ?? 0) + 1);
  for (const b of bookings) b.customerTrips = counts.get(b.customerId) ?? 1;
}
syncTrips();

function paginate<T>(list: T[], offset: number): Page<T> {
  const items = list.slice(offset, offset + PAGE);
  return { items, nextOffset: offset + PAGE < list.length ? offset + PAGE : null, total: list.length };
}

/* ------------------------------------------------------------- inbox & alerts */

const conversations: Conversation[] = [
  { id: 'cv-ana', bookingId: 'bk-ana', guestName: 'Ana Lima', guestEmail: 'ana.lima@example.com', guestPhone: '+1 (808) 555-0117', preview: 'Can we bring our own snorkel masks? My daughter has a prescription one.', lastMessageAt: minutesAgo(6), lastDirection: 'in', needsReply: true, unread: 1, status: 'open', activityName: 'Reef Snorkel Safari', whenLabel: '', bookingReference: 'EZR-8KQ2M' },
  { id: 'cv-marcus', bookingId: 'bk-marcus', guestName: 'Marcus Reid', guestEmail: 'marcus.reid@example.com', guestPhone: '+1 (808) 555-0142', preview: `Is there parking near Pier 4 on ${weekday(4)}?`, lastMessageAt: minutesAgo(38), lastDirection: 'in', needsReply: true, unread: 1, status: 'open', activityName: 'Sunset Catamaran', whenLabel: '', bookingReference: 'EZR-9PL3D' },
  { id: 'cv-sofia', bookingId: 'bk-sofia', guestName: 'Sofia Marchetti', guestEmail: 'sofia.m@example.com', guestPhone: '+1 (808) 555-0128', preview: 'You: Yes, bring a light jacket. It gets cool on the way back.', lastMessageAt: minutesAgo(64), lastDirection: 'out', needsReply: false, unread: 0, status: 'open', activityName: 'Sunset Catamaran', whenLabel: '', bookingReference: 'EZR-6MWQ3' },
  { id: 'cv-kenji', bookingId: 'bk-kenji', guestName: 'Kenji Watanabe', guestEmail: 'kenji.w@example.com', guestPhone: '+1 (808) 555-0164', preview: 'I changed cards, will update it tonight.', lastMessageAt: minutesAgo(190), lastDirection: 'in', needsReply: false, unread: 0, status: 'open', activityName: 'Kayak the Bay', whenLabel: '', bookingReference: 'EZR-4TZ7P' },
  { id: 'cv-lena', bookingId: 'bk-lena', guestName: 'Lena Fischer', guestEmail: 'lena@example.com', guestPhone: '+1 (808) 555-0131', preview: 'Thank you for the most amazing day on the water!', lastMessageAt: minutesAgo(60 * 20), lastDirection: 'in', needsReply: false, unread: 0, status: 'closed', activityName: 'Reef Snorkel Safari', whenLabel: '', bookingReference: 'EZR-2HXV8' },
];

const messages: Record<string, Message[]> = {
  'cv-ana': [
    { id: 'm1', direction: 'out', body: 'Your Reef Snorkel Safari for 3 is confirmed.', createdAt: minutesAgo(60 * 40), sentByName: '', status: 'opened', automatic: true, subject: 'Your booking is confirmed' },
    { id: 'm2', direction: 'out', body: 'Hi Ana, see you tomorrow. Meet us at Pier 4 at 9:10, and please bring reef-safe sunscreen only.', createdAt: minutesAgo(60 * 16), sentByName: 'Maya', status: 'delivered', automatic: false, subject: '' },
    { id: 'm3', direction: 'in', body: 'Hi! Can we bring our own snorkel masks? My daughter has a prescription one. Also, is there shade on the boat?', createdAt: minutesAgo(6), sentByName: '', status: 'received', automatic: false, subject: '' },
  ],
  'cv-marcus': [
    { id: 'm4', direction: 'out', body: 'Your Sunset Catamaran for 2 is confirmed.', createdAt: minutesAgo(60 * 30), sentByName: '', status: 'opened', automatic: true, subject: 'Your booking is confirmed' },
    { id: 'm5', direction: 'in', body: `Is there parking near Pier 4 on ${weekday(4)}?`, createdAt: minutesAgo(38), sentByName: '', status: 'received', automatic: false, subject: '' },
  ],
  'cv-sofia': [
    { id: 'm6', direction: 'in', body: 'Should we bring anything warm for the way back?', createdAt: minutesAgo(80), sentByName: '', status: 'received', automatic: false, subject: '' },
    { id: 'm7', direction: 'out', body: 'Yes, bring a light jacket. It gets cool on the way back.', createdAt: minutesAgo(64), sentByName: 'Maya', status: 'delivered', automatic: false, subject: '' },
  ],
  'cv-kenji': [
    { id: 'm8', direction: 'out', body: 'Your balance payment didn’t go through. You can pay with a different card using the link in this email.', createdAt: minutesAgo(200), sentByName: '', status: 'opened', automatic: true, subject: 'Payment failed' },
    { id: 'm9', direction: 'in', body: 'I changed cards, will update it tonight.', createdAt: minutesAgo(190), sentByName: '', status: 'received', automatic: false, subject: '' },
  ],
  'cv-lena': [
    { id: 'm10', direction: 'in', body: 'Thank you for the most amazing day on the water! The turtles were the highlight.', createdAt: minutesAgo(60 * 20), sentByName: '', status: 'received', automatic: false, subject: '' },
  ],
};

const SUGGESTIONS: Record<string, string> = {
  'cv-ana': 'Hi Ana, yes, bring her prescription mask. We also keep spares on board. The boat has a shaded deck. See you at 9:10.',
  'cv-marcus': 'Hi Marcus, there’s free parking at the Kapahulu lot, a 5-minute walk from Pier 4. Please arrive by 1:40 so we can board on time.',
  'cv-kenji': `Thanks Kenji. You can add the new card from the link in our email. We’re holding your spots for ${weekday(5)}.`,
};

const alerts: Alert[] = [
  { id: 'al-1', kind: 'payment_failed', severity: 'danger', title: 'Card declined for Kenji Watanabe', body: `$340 balance, Kayak the Bay on ${weekday(5)}`, createdAt: minutesAgo(2), read: false, amount: 34000, bookingId: 'bk-kenji', departureId: '', conversationId: '', actionable: true },
  { id: 'al-2', kind: 'message', severity: 'info', title: 'New message from Ana Lima', body: 'Can we bring our own snorkel masks? My daughter has a prescription one.', createdAt: minutesAgo(6), read: false, amount: null, bookingId: 'bk-ana', departureId: '', conversationId: 'cv-ana', actionable: true },
  { id: 'al-3', kind: 'booking', severity: 'success', title: 'New booking from Sofia Marchetti', body: 'Sunset Catamaran, 4 guests, $480', createdAt: minutesAgo(14), read: false, amount: 48000, bookingId: 'bk-sofia', departureId: '', conversationId: '', actionable: false },
  { id: 'al-5', kind: 'capacity', severity: 'warning', title: '2 seats left on Sunset Catamaran', body: 'Today at 2:00 PM', createdAt: minutesAgo(70), read: true, amount: null, bookingId: '', departureId: depId(T0, 'catamaran'), conversationId: '', actionable: false },
  { id: 'al-6', kind: 'waitlist', severity: 'info', title: 'Waitlist spot offered to Tom Becker', body: 'Kayak the Bay, today at 11:00 AM', createdAt: minutesAgo(80), read: true, amount: null, bookingId: 'bk-tom', departureId: depId(T0, 'kayak'), conversationId: '', actionable: false },
  { id: 'al-7', kind: 'cancellation', severity: 'info', title: 'Priya Nair cancelled', body: `Reef Snorkel Safari on ${weekday(2)}, $120 refunded`, createdAt: minutesAgo(180), read: true, amount: 12000, bookingId: 'bk-priya', departureId: '', conversationId: '', actionable: false },
  { id: 'al-8', kind: 'payment', severity: 'success', title: 'Payout of $6,210.40 sent', body: 'To Chase account ending in 4821', createdAt: minutesAgo(60 * 22), read: true, amount: 621040, bookingId: '', departureId: '', conversationId: '', actionable: false },
];

const calls: CallLog[] = [];

/* ------------------------------------------------------------------ invoices */

const invoices: Invoice[] = [];
let invoiceNumber = 11;
const cents = (n: number) => Math.round(n);

function addInvoice(
  i: Omit<Invoice, 'id' | 'label' | 'subtotal' | 'tax' | 'total' | 'payUrl' | 'dueNow' | 'discount'> & { discount?: number; depositPercent?: number; taxed?: boolean },
): Invoice {
  invoiceNumber += 1;
  const subtotal = i.items.reduce((s, l) => s + l.qty * l.price, 0);
  const discount = i.discount ?? 0;
  // Free-form invoices add Hawaii GET; activity invoices are priced like bookings.
  const tax = i.taxed === false ? 0 : cents((subtotal - discount) * 0.04712);
  const total = subtotal - discount + tax;
  const { depositPercent = 100, taxed: _taxed, ...rest } = i;
  const invoice: Invoice = {
    ...rest,
    id: `inv-${invoiceNumber}`,
    label: `INV-${String(invoiceNumber).padStart(4, '0')}`,
    subtotal,
    discount,
    tax,
    total,
    dueNow: Math.round((total * depositPercent) / 100),
    payUrl: i.status === 'paid' ? '' : `https://app.ezrapro.com/pay/invoice/inv-${invoiceNumber}`,
  };
  invoices.unshift(invoice);
  return invoice;
}

addInvoice({
  customerName: 'Kenji Watanabe',
  customerEmail: 'kenji.w@example.com',
  items: [
    { name: 'GoPro footage, reef snorkel', qty: 1, price: 4500 },
    { name: 'Reef-safe sunscreen', qty: 2, price: 1400 },
  ],
  notes: 'Thanks again for coming out with us.',
  status: 'paid',
  issueDate: addDays(today, -9),
  dueDate: addDays(today, -2),
  createdAt: `${addDays(today, -9)}T16:20:00`,
});

/* ----------------------------------------------------------------- repository */

function departureView(row: DepartureRow): Departure {
  const t = row.template;
  const start = parseLocal(`${row.date}T${t.start}`);
  const end = new Date(start.getTime() + t.minutes * 60_000);
  const mine = bookings.filter((b) => b.departureId === row.id && live(b));
  return {
    id: row.id,
    activityName: t.name,
    startsAt: `${row.date}T${t.start}`,
    endsAt: localDateTime(end),
    capacity: t.capacity,
    unlimited: false,
    booked: mine.reduce((s, b) => s + b.party, 0),
    checkedIn: mine.filter((b) => b.status === 'checked_in' || b.status === 'completed').reduce((s, b) => s + b.party, 0),
    guideName: t.guide,
    meetingPoint: t.point,
    status: departureStatus(start, end, now()),
    waitlistCount: row.waitlistCount,
    windKts: row.windKts,
    missingWaivers: mine.reduce((s, b) => s + b.participants.filter((p) => !p.waiverSigned).length, 0),
  };
}

function findBookingRow(id: string): Booking {
  const b = bookings.find((x) => x.id === id);
  if (!b) throw new Error('That booking no longer exists.');
  return b;
}

function counts() {
  return {
    needsReply: conversations.filter((c) => c.status === 'open' && c.needsReply).length,
    open: conversations.filter((c) => c.status === 'open').length,
    closed: conversations.filter((c) => c.status === 'closed').length,
    unread: conversations.reduce((s, c) => s + (c.unread > 0 ? 1 : 0), 0),
  };
}

export const demoRepository: Repository = {
  mode: 'demo',

  async session(): Promise<Session> {
    await wait(300);
    const workspace = { id: 'ws-lanikai', name: 'Lanikai Ocean Co.', slug: 'lanikai' };
    return {
      user: { id: 'u-maya', name: 'Maya Kahale', email: 'maya@lanikaiocean.co', role: 'owner', access: [] },
      workspace,
      workspaces: [workspace, { id: 'ws-north', name: 'Lanikai North Shore', slug: 'lanikai-north' }],
    };
  },

  async day(date: string): Promise<DayManifest> {
    await wait();
    const rows = departures.filter((d) => d.date === date);
    const ids = new Set(rows.map((r) => r.id));
    return clone({
      date,
      departures: rows.map(departureView),
      bookings: bookings.filter((b) => ids.has(b.departureId)),
    });
  },

  async booking(id) {
    await wait(160);
    return clone(findBookingRow(id));
  },

  async setCheckedIn(bookingId, here) {
    await wait(140);
    findBookingRow(bookingId).status = here ? 'checked_in' : 'confirmed';
  },

  async markPaid(bookingId) {
    await wait(300);
    const b = findBookingRow(bookingId);
    b.amountPaid = b.total;
    b.balanceDue = 0;
    b.paymentStatus = 'paid';
    b.declinedReason = '';
    for (const a of alerts) if (a.bookingId === bookingId && a.kind === 'payment_failed') a.read = true;
  },

  async sendPayLink(bookingId) {
    await wait(400);
    findBookingRow(bookingId);
    for (const a of alerts) if (a.bookingId === bookingId && a.kind === 'payment_failed') a.read = true;
    return { sent: true, url: `https://ezrapro.com/pay/balance/${bookingId}` };
  },

  async findBooking(code) {
    await wait(260);
    const ref = bookingRef(code);
    const needle = code.trim().toLowerCase();
    const recent = [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const hit =
      (ref && bookings.find((b) => b.reference === ref)) ||
      bookings.find((b) => needle && (b.id === needle || code.includes(b.id))) ||
      recent.find((b) => needle.length > 2 && b.guestName.toLowerCase().includes(needle));
    return hit ? clone(hit) : null;
  },

  async alerts() {
    await wait();
    const items = [...alerts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return clone({ items, unread: items.filter((a) => !a.read).length });
  },

  async markAlertsRead(ids) {
    await wait(120);
    for (const a of alerts) if (ids === 'all' || ids.includes(a.id)) a.read = true;
  },

  async inbox(view): Promise<InboxPage> {
    await wait();
    const items = conversations
      .filter((c) => (view === 'closed' ? c.status === 'closed' : c.status === 'open' && (view === 'open' || c.needsReply)))
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    return clone({ items, counts: counts() });
  },

  async thread(id): Promise<Thread> {
    await wait(200);
    const conversation = conversations.find((c) => c.id === id);
    if (!conversation) throw new Error('This conversation was removed.');
    conversation.unread = 0;
    for (const a of alerts) if (a.conversationId === id) a.read = true;
    return clone({ conversation, messages: messages[id] ?? [] });
  },

  async reply(conversationId, body) {
    await wait(450);
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) throw new Error('This conversation was removed.');
    const message: Message = {
      id: `m-${Date.now()}`,
      direction: 'out',
      body,
      createdAt: localDateTime(now()),
      sentByName: 'Maya',
      status: 'sent',
      automatic: false,
      subject: '',
    };
    (messages[conversationId] ??= []).push(message);
    Object.assign(conversation, {
      needsReply: false,
      unread: 0,
      lastDirection: 'out',
      lastMessageAt: message.createdAt,
      preview: `You: ${body}`,
    });
    return clone(message);
  },

  async sendText(conversationId, body) {
    await wait(450);
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) throw new Error('This conversation was removed.');
    const message: Message = {
      id: `m-${Date.now()}`,
      direction: 'out',
      body,
      createdAt: localDateTime(now()),
      sentByName: 'Maya',
      status: 'delivered',
      automatic: false,
      subject: '',
      channel: 'sms',
    };
    (messages[conversationId] ??= []).push(message);
    Object.assign(conversation, { needsReply: false, unread: 0, preview: body, lastMessageAt: message.createdAt, lastDirection: 'out' });
    return clone(message);
  },

  async compose(draft: ComposeDraft) {
    await wait(450);
    const to = draft.to.trim().toLowerCase();
    const digits = to.replace(/\D/g, '');
    const match = (c: Conversation) =>
      draft.channel === 'email' ? c.guestEmail.toLowerCase() === to : digits.length >= 7 && c.guestPhone.replace(/\D/g, '').endsWith(digits.slice(-7));
    let conversation = conversations.find(match);
    if (!conversation) {
      const b = bookings.find((x) => (draft.channel === 'email' ? x.guestEmail.toLowerCase() === to : digits.length >= 7 && x.guestPhone.replace(/\D/g, '').endsWith(digits.slice(-7))));
      conversation = {
        id: `cv-new-${Date.now()}`,
        bookingId: b?.id ?? '',
        guestName: draft.name || b?.guestName || draft.to,
        guestEmail: draft.channel === 'email' ? draft.to.trim() : (b?.guestEmail ?? ''),
        guestPhone: draft.channel === 'sms' ? draft.to.trim() : (b?.guestPhone ?? ''),
        preview: '',
        lastMessageAt: localDateTime(now()),
        lastDirection: null,
        needsReply: false,
        unread: 0,
        status: 'open',
        activityName: b?.activityName ?? '',
        whenLabel: '',
        bookingReference: b?.reference ?? '',
      };
      conversations.unshift(conversation);
    }
    const message: Message = {
      id: `m-${Date.now()}`,
      direction: 'out',
      body: draft.body,
      createdAt: localDateTime(now()),
      sentByName: 'Maya',
      status: draft.channel === 'sms' ? 'delivered' : 'sent',
      automatic: false,
      subject: draft.channel === 'email' ? draft.subject : '',
      channel: draft.channel,
    };
    (messages[conversation.id] ??= []).push(message);
    Object.assign(conversation, { preview: draft.body, lastMessageAt: message.createdAt, lastDirection: 'out', needsReply: false });
    return { conversationId: conversation.id };
  },

  async conversationFor(bookingId) {
    await wait(150);
    const existing = conversations.find((c) => c.bookingId === bookingId);
    if (existing) return existing.id;
    const b = findBookingRow(bookingId);
    const id = `cv-${bookingId}`;
    conversations.push({
      id,
      bookingId,
      guestName: b.guestName,
      guestEmail: b.guestEmail,
      guestPhone: b.guestPhone,
      preview: '',
      lastMessageAt: localDateTime(now()),
      lastDirection: null,
      needsReply: false,
      unread: 0,
      status: 'open',
      activityName: b.activityName,
      whenLabel: '',
      bookingReference: b.reference,
    });
    messages[id] = [];
    return id;
  },

  async suggestReply(conversationId) {
    await wait(700);
    return SUGGESTIONS[conversationId] ?? 'Thanks for your message. I’ll check and get back to you soon.';
  },

  async money(): Promise<MoneySummary> {
    await wait();
    const figures = [2100, 2800, 1900, 3400, 4100, 3600, 3920];
    const days = figures.map((dollars, i) => ({
      date: addDays(today, i - 6),
      revenue: dollars * 100,
      bookings: Math.round(dollars / 160),
    }));
    return clone({
      days,
      total: days.reduce((s, d) => s + d.revenue, 0),
      previousTotal: 2_002_000,
      nextPayout: { id: 'po_1', amount: 621040, status: 'in_transit', arrivalDate: addDays(today, 2), destination: 'Chase ····4821' },
      outstanding: bookings
        .filter((b) => b.balanceDue > 0 && live(b))
        .sort((a, b) => b.balanceDue - a.balanceDue),
    });
  },

  async stats(): Promise<SalesStats> {
    await wait();
    const booked = (b: Booking) => b.createdAt.slice(0, 10);
    const sold = (list: Booking[]) => list.filter(live).reduce((s, b) => s + b.total, 0);
    const madeToday = bookings.filter((b) => booked(b) === today);
    const monthStart = `${today.slice(0, 8)}01`;
    const thisMonth = bookings.filter((b) => booked(b) >= monthStart && booked(b) <= today);
    // The same days of last month, for the comparison.
    const d = parseLocal(`${today}T12:00`);
    const prevStart = localDate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    const prevEnd = localDate(new Date(d.getFullYear(), d.getMonth() - 1, d.getDate()));
    const lastMonth = bookings.filter((b) => booked(b) >= prevStart && booked(b) <= prevEnd);
    const kept = thisMonth.filter(live);
    const sales = sold(thisMonth);
    const before = sold(lastMonth);
    return {
      today: { sales: sold(madeToday), newBookings: madeToday.filter(live).length, more: false },
      month: {
        sales,
        bookings: kept.length,
        cancelled: thisMonth.length - kept.length,
        average: kept.length ? Math.round(sales / kept.length) : 0,
        change: before ? Math.round(((sales - before) / before) * 100) : null,
      },
    };
  },

  async activities(): Promise<ActivityOption[]> {
    await wait(120);
    return TEMPLATES.map((t) => ({ slug: t.key, name: t.name, price: t.price * 100, perGroup: false }));
  },

  async logCall(log) {
    await wait(250);
    calls.push({ ...log, id: `call-${calls.length + 1}`, createdAt: localDateTime(now()) });
  },

  async bookings({ search, filter, offset }) {
    await wait();
    const q = search.trim().toLowerCase();
    const list = bookings
      .filter((b) => matchesFilter(b, filter, today))
      .filter((b) => !q || [b.guestName, b.guestEmail, b.reference, b.activityName].some((f) => f.toLowerCase().includes(q)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return clone(paginate(list, offset));
  },

  async guests({ search, segment, offset }) {
    await wait();
    const q = search.trim().toLowerCase();
    const list = buildGuests()
      .filter((g) => segment === 'all' || g.segment === segment)
      .filter((g) => !q || [g.name, g.email, g.phone].some((f) => f.toLowerCase().includes(q)));
    return clone(paginate(list, offset));
  },

  async guest(id) {
    await wait();
    const guest = buildGuests().find((g) => g.id === id);
    if (!guest) throw new Error('This guest was removed.');
    const theirs = bookings.filter((b) => b.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return clone({ guest, bookings: theirs });
  },

  async emailAlerts() {
    return null;
  },

  async saveEmailAlerts() {
    await wait(150);
  },

  async invoicesFor(email) {
    await wait();
    const key = email.trim().toLowerCase();
    return clone(invoices.filter((i) => key && i.customerEmail.toLowerCase() === key));
  },

  async createInvoice(draft, send) {
    await wait(500);
    const invoice = addInvoice({
      customerName: draft.customerName,
      customerEmail: draft.customerEmail,
      items: draft.items,
      notes: draft.notes,
      discount: draft.discount,
      depositPercent: draft.depositPercent,
      taxed: !draft.activity,
      status: send.email && draft.customerEmail ? 'sent' : 'draft',
      issueDate: today,
      dueDate: addDays(today, draft.dueDays),
      createdAt: localDateTime(now()),
    });
    if (send.email && !draft.customerEmail) return clone({ invoice, sent: false, reason: 'This guest has no email address, so the invoice was saved as a draft.' });
    return clone({ invoice, sent: send.email });
  },
};
