import type { Href } from 'expo-router';

/** A departure lives inside its day's manifest, so links carry the date. */
export function departureHref(id: string, startsAt?: string): Href {
  const date = startsAt?.slice(0, 10) ?? id.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  return (date ? `/departure/${id}?date=${date}` : `/departure/${id}`) as Href;
}
