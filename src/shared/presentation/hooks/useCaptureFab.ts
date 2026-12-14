import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** How far a list has to move before the button gives the amounts their room. */
const COMPACT_AFTER = 24;

type CompactState = {
  /** Which screen is in front, by its route. */
  active: string;
  /** Per screen, whether its list has moved under the button. */
  scrolled: Record<string, boolean>;
  setActive: (route: string) => void;
  setScrolled: (route: string, scrolled: boolean) => void;
};

/**
 * Whether the capture button is folded down to its microphone.
 *
 * It lives outside the button because the lists that scroll under it are other
 * screens: each says whether it has moved, and the button reads the one in
 * front. Kept per screen so that changing tabs shows the button the way that
 * tab left it, not the way the previous one did.
 */
export const useCaptureFabCompact = create<CompactState>()((set, get) => ({
  active: '/',
  scrolled: {},
  setActive: (route) => {
    if (get().active !== route) set({ active: route });
  },
  setScrolled: (route, scrolled) => {
    if ((get().scrolled[route] ?? false) !== scrolled) {
      set({ scrolled: { ...get().scrolled, [route]: scrolled } });
    }
  },
}));

/** True when the screen in front has scrolled: the button shows only its orb. */
export const selectFabCompact = (state: CompactState): boolean =>
  state.scrolled[state.active] ?? false;

/**
 * The `onScroll` a screen hands to the list that passes under the button.
 * `route` is the screen's own route; `null` when it is shown some other way
 * (pushed over the tabs), where there is no button to fold.
 */
export function useCaptureFabScroll(route: string | null) {
  const setScrolled = useCaptureFabCompact((state) => state.setScrolled);
  return useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (route === null) return;
      setScrolled(route, event.nativeEvent.contentOffset.y > COMPACT_AFTER);
    },
    [route, setScrolled],
  );
}

type TipState = {
  seen: boolean;
  /** False until the stored answer has been read, so the tip never flashes. */
  ready: boolean;
  markSeen: () => void;
};

/** The one-time note that says what the button does. Seen once, never again. */
export const useCaptureFabTip = create<TipState>()(
  persist(
    (set) => ({
      seen: false,
      ready: false,
      markSeen: () => set({ seen: true }),
    }),
    {
      name: 'deshka.capture-fab-tip',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ seen: state.seen }),
      onRehydrateStorage: () => () => {
        useCaptureFabTip.setState({ ready: true });
      },
    },
  ),
);
