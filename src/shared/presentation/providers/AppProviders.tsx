import {
  Geist_300Light,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  useFonts,
} from '@expo-google-fonts/geist';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../../infrastructure/i18n';
import { isOnline, subscribe } from '../../infrastructure/network/connectivity';
import { startConnectivityProbe } from '../../infrastructure/network/connectivityProbe';
import { restoreCache, startCachePersistence } from '../query/persistedCache';
import { useResetOnSessionChange } from '../query/useResetOnSessionChange';
import { useBootStore } from '../splash/useBootStore';
import { ThemeProvider } from '../theme';

type Props = {
  children: ReactNode;
  /** Who is signed in (null when nobody is). The cache is emptied when it changes. */
  sessionKey?: string | null;
  /** The saved session has been read from the phone: `sessionKey` can be trusted. */
  sessionReady: boolean;
};

/** The launch never waits longer than this for the saved cache to come back. */
const RESTORE_BUDGET_MS = 1_500;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Resolves when `work` does, or after `ms`, whichever comes first. */
function raceWithTimeout(work: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    work.then(done, done);
  });
}

export function AppProviders({ children, sessionKey = null, sessionReady }: Props) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            // A week: data of a screen the person left is still there to be saved
            // on the phone, and to open with when there is no signal.
            gcTime: WEEK_MS,
          },
          // Mutations keep failing fast without signal, as they always have; paused,
          // they would hang the form and the capture instead of falling back to the
          // outbox.
          mutations: { networkMode: 'always' },
        },
      }),
  );
  useResetOnSessionChange(queryClient, sessionKey);

  // Queries follow what the requests saw: the first one that fails without signal
  // pauses on its retry (instead of ending in error) and resumes by itself.
  useEffect(() => {
    onlineManager.setOnline(isOnline());
    const stopForwarding = subscribe(() => onlineManager.setOnline(isOnline()));
    const stopProbe = startConnectivityProbe();
    return () => {
      stopForwarding();
      stopProbe();
    };
  }, []);

  // The saved cache goes back in before anything renders, so the first frame is the
  // last data the person saw and not a skeleton. The launch never hangs on it.
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (!sessionReady || restored) return;
    const userId = sessionKeyRef.current;
    if (userId === null) {
      setRestored(true);
      return;
    }
    let alive = true;
    void raceWithTimeout(restoreCache(queryClient, userId), RESTORE_BUDGET_MS).then(
      () => {
        if (alive) setRestored(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [sessionReady, restored, queryClient]);

  // Only once restored: a save before it could replace the saved copy with an
  // empty cache.
  useEffect(() => {
    if (!restored) return;
    return startCachePersistence(queryClient, () => sessionKeyRef.current);
  }, [restored, queryClient]);

  // The four weights the design writes in: 300 for the big sentences, 400 for
  // text, 500 for figures and emphasis, 600 for buttons. A weight that is not
  // loaded does not fall back to a nearby one — it renders as 400.
  const [fontsLoaded] = useFonts({
    Geist_300Light,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
  });

  // Nothing shows through while the fonts load: the launch animation (AnimatedSplash,
  // mounted beside this tree) is already covering the screen, and waits for this to
  // write the name.
  const markFontsLoaded = useBootStore((s) => s.markFontsLoaded);
  useEffect(() => {
    if (fontsLoaded) markFontsLoaded();
  }, [fontsLoaded, markFontsLoaded]);

  if (!fontsLoaded || !restored) {
    return null;
  }

  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>{children}</ThemeProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
