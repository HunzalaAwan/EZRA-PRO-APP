import type { GuestSegment } from '@/data';
import type { Tone } from '@/theme';

export const SEGMENT: Record<GuestSegment, { label: string; tone: Tone }> = {
  vip: { label: 'VIP', tone: 'warn' },
  returning: { label: 'Returning', tone: 'primary' },
  new: { label: 'New', tone: 'success' },
  lapsed: { label: 'Lapsed', tone: 'neutral' },
};
