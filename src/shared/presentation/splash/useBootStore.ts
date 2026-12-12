import { create } from 'zustand';

type State = {
  /** The app's typeface is in: text may be drawn. */
  fontsLoaded: boolean;
  /** Fonts are loaded and the session has been read: the first screen is known. */
  appReady: boolean;
  /** The launch animation has left the screen. */
  splashDone: boolean;
};

type Actions = {
  markFontsLoaded: () => void;
  markAppReady: () => void;
  markSplashDone: () => void;
};

/**
 * What the launch animation and the app tell each other while the app starts.
 * Nothing here is saved: every cold start begins from scratch.
 */
export const useBootStore = create<State & Actions>()((set) => ({
  fontsLoaded: false,
  appReady: false,
  splashDone: false,
  markFontsLoaded: () => set({ fontsLoaded: true }),
  markAppReady: () => set({ appReady: true }),
  markSplashDone: () => set({ splashDone: true }),
}));
