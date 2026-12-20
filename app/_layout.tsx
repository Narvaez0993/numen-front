import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setOnSessionExpired } from '@/core/di/container';
import { useAuthStore, useTimezoneSync } from '@/modules/auth/presentation';
import { usePushSetup } from '@/modules/notifications/presentation/hooks/usePushSetup';
import { useOnboardingStore } from '@/modules/onboarding/presentation/stores/useOnboardingStore';
import { ThemedStatusBar } from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { AppProviders } from '@/shared/presentation/providers';
import { AnimatedSplash, useBootStore } from '@/shared/presentation/splash';
import { useTheme } from '@/shared/presentation/theme';

/**
 * Single gate for both session and onboarding state. Waits for both stores to
 * rehydrate, then routes to the right group. A failed token refresh clears the
 * session (via the registered handler) and this gate sends the user to login.
 */
function RootGate() {
  const segments = useSegments();
  const router = useRouter();
  const { theme } = useTheme();

  const authHydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);
  const clearSession = useAuthStore((s) => s.clear);
  const syncCurrency = useCurrencyStore((s) => s.syncFromServer);
  const onbHydrated = useOnboardingStore((s) => s.hydrated);
  const introSeen = useOnboardingStore((s) => s.introSeen);
  const profileDone = useOnboardingStore((s) => s.profileDone);

  const ready = authHydrated && onbHydrated;
  const markAppReady = useBootStore((s) => s.markAppReady);

  // Tells the launch animation it may leave: this gate only mounts once the fonts
  // are in, so "ready" here means the first screen can be drawn.
  useEffect(() => {
    if (ready) markAppReady();
  }, [ready, markAppReady]);

  // Payment reminders: registers this phone once someone is signed in, and a
  // tapped reminder opens its screen once the app is past the gates below.
  usePushSetup(session?.userId ?? null, ready && session !== null && profileDone);

  // The server keeps the person's time zone for «today» and for the hour of a
  // reminder: tell it, silently, when the phone is somewhere else.
  useTimezoneSync();

  useEffect(() => {
    setOnSessionExpired(() => clearSession());
    return () => setOnSessionExpired(() => {});
  }, [clearSession]);

  // One place where the server's currency wins over the locally detected one:
  // covers login, verification and rehydration, so every amount is formatted in
  // the unit the backend stored it in.
  useEffect(() => {
    if (session?.currency) syncCurrency(session.currency);
  }, [session?.currency, syncCurrency]);

  useEffect(() => {
    if (!ready) return;
    const group = segments[0];
    const inAuth = group === '(auth)';
    const inSetup = group === '(onboarding)'; // post-session setup #2

    if (!session) {
      // No session → only the auth group is valid. First-time users see the
      // welcome hook; anyone who has been past it lands on login.
      if (!inAuth) {
        router.replace(introSeen ? '/(auth)/login' : '/(auth)/signup');
      }
    } else if (!profileDone) {
      // Session issued but setup not finished (fresh registration) → setup flow.
      if (!inSetup) router.replace('/(onboarding)');
    } else if (inAuth || inSetup) {
      // Session + setup done → the app.
      router.replace('/(tabs)');
    }
  }, [ready, session, introSeen, profileDone, segments, router]);

  if (ready) return null;

  // Solid cover during the AsyncStorage rehydration window. Prevents the
  // default /(tabs) route from flashing before the gate decides where to send
  // the user.
  return (
    <View
      pointerEvents="auto"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: theme.colors.bgBase, zIndex: 9999 },
      ]}
    />
  );
}

/**
 * Feeds the app theme into React Navigation so freshly-mounted screens and
 * stack cards paint with the app background instead of the default white
 * (kills the first-visit white flash between views).
 */
function RootNavigator() {
  const { theme, mode } = useTheme();
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: theme.colors.bgBase,
      card: theme.colors.bgBase,
      border: theme.colors.borderSubtle,
      primary: theme.colors.accentMint,
      text: theme.colors.textPrimary,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <ThemedStatusBar />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bgBase },
        }}
      >
        {/* Declared HERE, statically: options set inside the screen at render
            time land after the transition starts, and re-opening the route
            then animates from the previous dismissal's state — a half-opacity
            screen that re-attaches. The navigator must know this is a fade
            modal BEFORE it mounts the route. */}
        <Stack.Screen
          name="corte/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
        <Stack.Screen
          name="detected"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
        <Stack.Screen
          name="weekly/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
      </Stack>
      <RootGate />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  // The cache is per user: signing out or switching accounts empties it.
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const sessionReady = useAuthStore((s) => s.hydrated);
  // Gesture Handler's root: the Corte's swipe-down-to-close needs it.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProviders sessionKey={userId} sessionReady={sessionReady}>
          <RootNavigator />
        </AppProviders>
        <AnimatedSplash />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
