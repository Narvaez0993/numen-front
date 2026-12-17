import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type ReminderAskState = {
  /** The app already offered reminders on this phone: it does not offer twice. */
  asked: boolean;
  markAsked: () => void;
};

/**
 * Kept on the phone on purpose: it is about this device's permission prompt,
 * not about the account. The preferences themselves live on the server.
 */
export const useReminderAskStore = create<ReminderAskState>()(
  persist(
    (set) => ({
      asked: false,
      markAsked: () => set({ asked: true }),
    }),
    {
      name: 'deshka.reminders',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
