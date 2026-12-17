import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  deviceRegistrar,
  notificationsRepository,
  pushGateway,
} from '@/core/di/container';

import type { ReminderSettings } from '../../domain';
import { useReminderAskStore } from '../stores/useReminderAskStore';

import { REMINDER_SETTINGS_KEY } from './useReminderSettings';

/**
 * The one moment the app offers reminders by itself: right after a payment was
 * written down, when the offer is about something the person just did.
 *
 * It is made once per phone, and never to someone who already told the system no.
 */
export function useReminderAsk<T>() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);

  /** Shows the offer about `item` if this is the moment for it. */
  const offer = useCallback(
    async (item: T) => {
      if (useReminderAskStore.getState().asked) return;
      if (pushGateway.platform === null) return;
      try {
        const permission = await pushGateway.getPermission();
        if (permission === 'denied') return;
        // Where the system grants it without asking (Android 12 and below) the
        // offer is the only question there is, unless reminders are already on.
        if (permission === 'granted') {
          const settings = await queryClient.fetchQuery<ReminderSettings>({
            queryKey: REMINDER_SETTINGS_KEY,
            queryFn: () => notificationsRepository.getSettings(),
          });
          if (settings.enabled) return;
        }
      } catch {
        return;
      }
      // Remembered as soon as it is shown: closing the app on it still counts.
      useReminderAskStore.getState().markAsked();
      setSubject(item);
    },
    [queryClient],
  );

  const dismiss = useCallback(() => setSubject(null), []);

  const accept = useCallback(async () => {
    setBusy(true);
    try {
      if ((await pushGateway.requestPermission()) === 'granted') {
        await deviceRegistrar.register(t('reminders.channel'));
        // Hour and default stay as the server has them; only the switch moves.
        const current = await queryClient.fetchQuery<ReminderSettings>({
          queryKey: REMINDER_SETTINGS_KEY,
          queryFn: () => notificationsRepository.getSettings(),
        });
        const saved = await notificationsRepository.saveSettings({
          ...current,
          enabled: true,
        });
        queryClient.setQueryData<ReminderSettings>(REMINDER_SETTINGS_KEY, saved);
      }
    } catch {
      // Nothing to undo: the switch in «Avisos de pagos» shows where things stand.
    } finally {
      setBusy(false);
      setSubject(null);
    }
  }, [queryClient, t]);

  return { subject, busy, offer, accept, dismiss };
}
