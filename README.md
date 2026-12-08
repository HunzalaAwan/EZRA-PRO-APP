# EZRA Pro Mobile

The companion app for EZRA Pro operators and crews: what needs you, today’s
departures, check-in, guest messages, alerts and money, on the phone.

It uses the **same FastAPI backend and Supabase accounts** as the web
dashboard. Nobody migrates; people sign in with the login they already have.

Design and plan: [EZRA Pro Mobile canvas](https://claude.ai/artifact/3cnRdM2kE7qAL8NQjS1Ro3)
(15 screens + the Blueprint page: stack, backend changes, roadmap).

## Run it

```bash
npm install
npx expo start          # press i / a, or scan the QR with Expo Go
```

With no `.env`, the app runs **demo mode**: a seeded watersports business
(Lanikai Ocean Co.) dated to today. Every action works in memory (check-in,
replies, mark paid) and nothing leaves the device.

To sign in for real, copy `.env.example` to `.env` and set the API URL and the
Supabase URL + anon key **of the same project the backend uses**. Then restart
with `npx expo start -c`.

Google sign-in also needs `ezrapro://auth/callback` added under Supabase →
Authentication → URL Configuration → Redirect URLs.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` |
| `npx expo export --platform android` | Bundle check without a device |

Camera scanning works in Expo Go. Remote push needs a development build
(`npx eas-cli@latest build --profile development`), not Expo Go.

## Layout

```
src/
├── app/                    Expo Router: every file is a screen and a deep link
│   ├── _layout.tsx         fonts, providers, auth guard (Stack.Protected)
│   ├── sign-in.tsx         Google · password · 6-digit email code
│   ├── (tabs)/             Today · Bookings · [Scan] · Guests · Inbox
│   │   ├── bookings.tsx    every booking, newest first (Latest) + the week (Schedule)
│   │   └── guests.tsx      the guest book: search, VIP / returning / new / lapsed
│   ├── guest/[id].tsx      contact, trips, spend, notes, invoices, upcoming + history
│   ├── alerts.tsx          the bell (top right of every tab)
│   ├── notification-settings.tsx  settings list: alerts, ringtone, vibration, ring length, quiet hours
│   ├── alert-type/[key].tsx  Push / Ring / Text / Email switches and ringtone for one kind of alert
│   ├── invoice/new.tsx     invoice like the web one: activity, guests, lines, discount, deposit, email/text
│   ├── compose.tsx         new email or text to a guest or any address
│   ├── booking/[id].tsx    guest, payment, waivers, call/message/check-in
│   ├── departure/[id].tsx  manifest with one-tap check-in
│   ├── thread/[id].tsx     conversation, suggested reply, quick replies
│   ├── scan.tsx            QR check-in, or "find a booking" (?mode=find)
│   ├── call-log.tsx        "How did it go?" sheet after a call
│   ├── money.tsx · settings.tsx
├── data/
│   ├── types.ts            domain model (money in cents, underscore statuses)
│   ├── repository.ts       the one interface every screen uses
│   ├── live.ts             FastAPI mapping (dollars → cents, 'checked-in' → 'checked_in')
│   ├── demo.ts             seeded in-memory business
│   ├── api.ts              Bearer token + X-Operator-Id, retry-once on reads
│   └── hooks.ts            TanStack Query reads and optimistic writes
├── state/                  session, preferences, pending call (zustand)
├── components/ui/          Txt, Button, Card, ActionRow, Pill, Segmented, Screen…
├── theme/                  IRIS colours (light + dark), type scale on the system font
└── lib/                    time (local dates, never UTC), money, push, tones, haptics
```

## Conventions (same as the web dashboard)

- **Money is in cents** above the API boundary. `live.ts` converts once; never
  multiply by 100 anywhere else.
- **Dates are the device’s local day.** The API gets `?day=YYYY-MM-DD`
  explicitly; server UTC “today” is never trusted.
- **Writes are never retried.** A read that fails fast is retried once.
- **Status colours always pair with a word or icon**, and text uses the
  `*Text` tokens, never `*Fill`.
- **Design direction** (from an unslop pass): a dockside tool, steady, exact and
  sunlit. Warm-grey surfaces, hairline borders, the brand violet as the only
  accent (primary action, selection, checked-in seats). The signature is the
  seat dots (`SeatDots`): one per guest, filled when checked in, amber ring
  when a waiver is missing. Spacing on a 4px grid; radius by size (tags 6,
  controls 10, buttons 12, cards 16, hero 20); weights 400 to 600.
- **Type is the system font** (SF Pro on iPhone, Roboto on Android), weights
  via `fonts.*` in `theme/tokens.ts`. No custom font files to load.
- **Copy is plain.** Short labels, verbs on buttons, sentence case, no
  marketing voice, at most one or two ` · ` separators in a metadata line.

## What the live mode uses today

| Screen | Endpoint |
| --- | --- |
| Session, workspaces | `GET /auth/me?workspaces=summary` |
| Today, Schedule, Manifest | `GET /manifest?day=` |
| Check-in / undo | `PATCH /bookings/{id}` `{status:'checked-in' \| 'confirmed'}` |
| Booking | `GET /bookings/{id}`, `POST …/mark-paid`, `…/mark-balance-paid`, `…/send-balance` |
| Scan / find | `GET /bookings?search=` |
| Alerts | `GET /feed`, `POST /feed/read` |
| Inbox | `GET /inbox/conversations`, `GET /inbox/conversations/{id}`, `POST …/messages`, `POST /inbox/conversations` |
| Money | `GET /bookings/day-stats`, `GET /connect/payouts` |
| Bookings (newest first) | `GET /bookings?paged=true&offset=&search=` (status filters apply per page) |
| Guests | `GET /customers?paged=true&segment=&search=`, `GET /customers/{id}` |
| Email alert switches | `GET /notifications`, `PUT /notifications/me` (`newBooking`, `inboxReply`, `manifest`) |
| Today: last 7 days | `GET /bookings/day-stats` (same as Money) |
| Invoice for an activity | `GET /activities`, `POST /custom-requests/invoice` (a booking with a deposit or full-amount pay link, emailed by the server) |
| Invoice not tied to an activity | `POST /invoices`, `GET /invoices/{id}`, `POST /invoices/{id}/send`; `GET /invoices` for a guest's list |
| Today: today and this month | `GET /bookings?paged=true` (booked today), `GET /analytics?preset=mtd` (sales, bookings, cancellation rate, average; reports access) |
| Inbox email | `POST /inbox/conversations/{id}/messages` (reply), `POST /inbox/compose` (new email) |

## Notifications: Push, Ring, SMS, Email

Each kind of alert (payments, guest messages, new bookings, cancellations,
on the day, daily summary) can go out on any mix of four channels, chosen per
person in **Settings → Notifications**:

- **Push**: lock-screen banner with action buttons.
- **Ring**: a full-screen alert with sound and vibration, like a call.
  **Settings → Notifications → Ring** picks:
  - the sound: Bell, Desk phone, Chime, Marimba or Alarm (`assets/sounds/`,
    synthesized for this app, no licensing);
  - the vibration: Pulse, Heartbeat, Rapid, Long or None;
  - how long it rings: once, 15 s, 30 s, 1 min, 2 min or until opened;
  - optionally a different sound for each kind of alert.

  In the app this is `RingingOverlay`. On Android each sound and vibration
  pair is its own notification channel, `ring-<sound>-<vibration>` (Android
  fixes a channel's sound once it is created), managed by `syncRingChannels()`
  in `lib/push.ts`. On iOS the sound rides on the notification and the alert is
  time-sensitive.
- **SMS / Email**: sent by the server. Email for new bookings, guest messages
  and the daily summary already syncs with the web dashboard's switches.

**Quiet hours** have a start and end time the person picks (half-hour
steps). Banners and texts are held during them; rings can be allowed through.

While the app is open, `AlertWatcher` rings or shows a banner for new feed
items according to these choices.

## Waiting on backend work (Blueprint)

These are built in the app and degrade honestly until the API ships them:

- **Ringing on a locked phone for longer than one tone:** a notification
  plays its sound once. To ring for the chosen length, the push worker re-sends
  the alert (same thread id) every ~15 s until it is opened or the time is up.
  It sends on `ringRoute(category)` (sound file + Android channel id).
- **Per-person channel choices on the server:** Push/Ring/SMS choices live on
  the phone today; the push worker needs them (Blueprint migration 075) to
  decide who gets rung, texted or emailed. SMS needs a texting provider (the
  backend already has a Twilio account for photo links).
- **Push delivery:** the app registers channels, categories and the Expo token
  (`src/lib/push.ts`, `src/components/NotificationRouter.tsx`). It needs
  `POST /api/mobile/devices` and the push worker hooked into `feed.record()`.
  Payload contract: `{ url, bookingId?, conversationId?, kind }` plus a
  `categoryIdentifier` of `payment_failed`, `message` or `check_in`.
- **Call history:** notes are kept on the phone until `POST /bookings/{id}/calls`
  (migration 078) exists.
- **Texting guests from the server:** the inbox and invoices send texts through the
  phone's Messages app (`lib/sms.ts`). A `POST /inbox/conversations/{id}/sms` on the
  existing Twilio account would let them go from the business number and show in the thread.
- **Suggested replies:** shown in demo; hidden live until an endpoint exists.
- **Weather and almost-full alerts, failed payments, payouts:** appear once the
  backend writes those feed rows.
