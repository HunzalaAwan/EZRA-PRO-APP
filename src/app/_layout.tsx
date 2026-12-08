import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { Sora_500Medium, Sora_600SemiBold } from '@expo-google-fonts/sora';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AlertWatcher } from '@/components/AlertWatcher';
import { CallWatcher } from '@/components/CallWatcher';
import { NotificationRouter } from '@/components/NotificationRouter';
import { RingingOverlay } from '@/components/RingingOverlay';
import { ToastHost } from '@/components/ui';
import { queryClient } from '@/data/query';
import { useSession } from '@/state/session';
import { AppThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Sora_500Medium,
    Sora_600SemiBold,
  });
  const status = useSession((s) => s.status);

  useEffect(() => {
    void useSession.getState().boot();
  }, []);

  const ready = (fontsLoaded || Boolean(fontError)) && status !== 'booting';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider>
          <RootStack signedIn={status === 'signed_in'} />
          {status === 'signed_in' ? (
            <>
              <CallWatcher />
              <NotificationRouter />
              <AlertWatcher />
              <RingingOverlay />
            </>
          ) : null}
          <ToastHost />
        </AppThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootStack({ signedIn }: { signedIn: boolean }) {
  const { c, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="booking/[id]" />
          <Stack.Screen name="guest/[id]" />
          <Stack.Screen name="alerts" />
          <Stack.Screen name="notification-settings" />
          <Stack.Screen name="alert-type/[key]" />
          <Stack.Screen name="invoice/new" />
          <Stack.Screen name="compose" />
          <Stack.Screen name="thread/[id]" />
          <Stack.Screen name="departure/[id]" />
          <Stack.Screen name="money" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="call-log"
            options={{ presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.92], sheetCornerRadius: 30 }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
      </Stack>
    </>
  );
}
