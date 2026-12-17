import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationsRepository } from '@/core/di/container';

import type { ReminderSettings } from '../../domain';

export const REMINDER_SETTINGS_KEY = ['notifications', 'settings'] as const;

export function useReminderSettings() {
  return useQuery<ReminderSettings>({
    queryKey: REMINDER_SETTINGS_KEY,
    queryFn: () => notificationsRepository.getSettings(),
  });
}

/** Saved on the server first; the screen then shows what the server answered. */
export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation<ReminderSettings, Error, ReminderSettings>({
    mutationFn: (settings) => notificationsRepository.saveSettings(settings),
    onSuccess: (settings) =>
      queryClient.setQueryData<ReminderSettings>(REMINDER_SETTINGS_KEY, settings),
  });
}
