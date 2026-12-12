import {
  Geist_300Light,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  useFonts,
} from '@expo-google-fonts/geist';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode, useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../../infrastructure/i18n';
import { useResetOnSessionChange } from '../query/useResetOnSessionChange';
import { useBootStore } from '../splash/useBootStore';
import { ThemeProvider } from '../theme';

type Props = {
  children: ReactNode;
  /** Who is signed in (null when nobody is). The cache is emptied when it changes. */
  sessionKey?: string | null;
};

export function AppProviders({ children, sessionKey = null }: Props) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );
  useResetOnSessionChange(queryClient, sessionKey);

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

  if (!fontsLoaded) {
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
