import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 10 * 60_000,
      retry: (count, error) => {
        const status = (error as { status?: number })?.status;
        if (status && status >= 400 && status < 500) return false;
        return count < 2;
      },
    },
    mutations: { retry: false },
  },
});

/* Refetch when the app comes back to the foreground, as a browser does on tab focus. */
AppState.addEventListener('change', (state) => {
  if (Platform.OS !== 'web') focusManager.setFocused(state === 'active');
});

onlineManager.setOnline(true);

export const keys = {
  day: (date: string) => ['day', date] as const,
  booking: (id: string) => ['booking', id] as const,
  alerts: ['alerts'] as const,
  inbox: (view: string) => ['inbox', view] as const,
  inboxAll: ['inbox'] as const,
  thread: (id: string) => ['thread', id] as const,
  suggestion: (id: string) => ['suggestion', id] as const,
  money: ['money'] as const,
};
