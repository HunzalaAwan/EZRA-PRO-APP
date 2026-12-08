import { differenceInCalendarDays, format, isValid } from 'date-fns';

import { env } from './env';

/*
 * The clock. In demo mode the day always starts at 8:48 AM, so the seeded
 * schedule reads the same whenever someone opens the app, and time still
 * moves forward from there. Live mode uses the device clock.
 */
const bootedAt = Date.now();
const demoStart = (() => {
  const d = new Date();
  d.setHours(8, 48, 0, 0);
  return d.getTime();
})();

export function now(): Date {
  return env.demo ? new Date(demoStart + (Date.now() - bootedAt)) : new Date();
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` in the device's time zone (never UTC). */
export function localDate(d: Date = now()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `YYYY-MM-DDTHH:mm` in the device's time zone. */
export function localDateTime(d: Date): string {
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function addDays(date: string, days: number): string {
  const d = parseLocal(date);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** Parse `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm[:ss]` as local time. */
export function parseLocal(value: string): Date {
  const [datePart, timePart = '00:00'] = value.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
}

export function parseAny(value: string): Date {
  if (!value) return new Date(NaN);
  // Server timestamps carry a zone; manifest times are local wall-clock.
  return /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? new Date(value) : parseLocal(value);
}

export function timeLabel(value: string): string {
  const d = parseAny(value);
  return isValid(d) ? format(d, 'h:mm a') : '';
}

/** "9:30" without the meridiem, for dense timelines. */
export function shortTime(value: string): string {
  const d = parseAny(value);
  return isValid(d) ? format(d, 'h:mm') : '';
}

export function dayLabel(value: string, base: Date = now()): string {
  const d = parseAny(value);
  if (!isValid(d)) return '';
  const diff = differenceInCalendarDays(d, base);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  // Always the month too, and the year when it isn’t this one: "Fri, Dec 11".
  return format(d, d.getFullYear() === base.getFullYear() ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
}

/** "Today 9:30 AM", "Sat, Dec 12, 11:00 AM". */
export function whenLabel(value: string): string {
  if (!value) return 'Open date';
  const day = dayLabel(value);
  return `${day}${day.includes(',') ? ',' : ''} ${timeLabel(value)}`.trim();
}

/** "now", "6m", "3h", "Yesterday", "Mon". */
export function ago(value: string, base: Date = now()): string {
  const d = parseAny(value);
  if (!isValid(d)) return '';
  const mins = Math.max(0, Math.round((base.getTime() - d.getTime()) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const days = differenceInCalendarDays(base, d);
  if (days === 0) return `${Math.floor(mins / 60)}h`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return format(d, 'EEE');
  return format(d, 'MMM d');
}

/** "just now", "14m ago", "3h ago", "yesterday", "on Tue", "on 2 Nov". */
export function agoPhrase(value: string, base: Date = now()): string {
  const a = ago(value, base);
  if (!a) return '';
  if (a === 'now') return 'just now';
  if (/^\d+[mh]$/.test(a)) return `${a} ago`;
  if (a === 'Yesterday') return 'yesterday';
  return `on ${a}`;
}

export function minutesUntil(value: string, base: Date = now()): number {
  return Math.round((parseAny(value).getTime() - base.getTime()) / 60_000);
}

/** "in 42 min", "in 2 h 5 min", "now". */
export function countdown(value: string, base: Date = now()): string {
  const m = minutesUntil(value, base);
  if (m <= 0) return 'now';
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `in ${h} h ${rest} min` : `in ${h} h`;
}

export function greeting(d: Date = now()): string {
  const h = d.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function headerDate(d: Date = now()): string {
  return format(d, 'EEE, MMM d');
}
