import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { deviceRegistrar, pushGateway } from '@/core/di/container';

/**
 * Everything the app does about notifications on its own, from the root layout.
 *
 * `userId` is who is signed in: with someone in, the phone is registered (only
 * if it already allows notifications — this never asks). `canNavigate` says the
 * app is past its gates, so a tapped reminder can open the screen it is about.
 */
export function usePushSetup(userId: string | null, canNavigate: boolean): void {
  const router = useRouter();
  const { t } = useTranslation();
  const channelName = t('reminders.channel');

  useEffect(() => {
    pushGateway.showWhileOpen();
  }, []);

  useEffect(() => {
    if (userId !== null) void deviceRegistrar.register(channelName);
  }, [userId, channelName]);

  useEffect(() => {
    if (!canNavigate) return;
    return pushGateway.onOpened((data) => {
      if (data.route === 'subscriptions') router.push('/subscriptions');
    });
  }, [canNavigate, router]);
}
