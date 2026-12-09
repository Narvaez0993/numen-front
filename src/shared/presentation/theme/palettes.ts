/**
 * The accent, in both modes.
 *
 * Values come verbatim from the design bundle (`Deshka App.dc.html` for night,
 * `Deshka App Dia.dc.html` for day). Do NOT diverge without updating the bundle.
 *
 * Deshka wears one colour: violet, the same as the logo and the splash. The app
 * used to let the user pick among five palettes; every new screen then had to be
 * designed and checked five times over, so it was closed to one.
 *
 * The theme still has **two axes**. Mode (night/day) owns the surfaces and the
 * ink; this file owns the accent, the orb and the aurora. They are not one hex
 * looked up twice: an accent that reads well as violet ink on paper is unreadable
 * as violet glow on black, so the palette carries a distinct set per mode.
 *
 * The design is otherwise **monochrome**: a screen is ink, one accent, and the two
 * semantic colours for money in and money out. There is no per-category rainbow,
 * which is why nothing here is keyed by category.
 */
import type { ThemeMode } from './modes';

export type PaletteColors = {
  /** The accent: links, active states, the figure a screen leads with. */
  acc: string;
  /** One step softer — secondary accents and icon strokes. */
  acc2: string;
  /** Softest — hairlines and accent text on accent backgrounds. */
  acc3: string;

  /** The orb's gradient, light core to dark rim. */
  orb1: string;
  orb2: string;
  orb3: string;
  /** What reads on top of the orb. */
  orbInk: string;

  /** The aurora behind the page: three tints bled into the background. */
  au1: string;
  au2: string;
  au3: string;
};

const night: PaletteColors = {
  acc: '#C4A6FF',
  acc2: '#D8C7FF',
  acc3: '#E4D7FF',
  orb1: '#EDE4FF',
  orb2: '#B79BFF',
  orb3: '#6C4BFF',
  orbInk: '#FFFFFF',
  au1: '#7C5CFF',
  au2: '#C45CFF',
  au3: '#2E7BFF',
};

const day: PaletteColors = {
  acc: '#5B3BD6',
  acc2: '#7C5CFF',
  acc3: '#4B2FBF',
  orb1: '#EDE4FF',
  orb2: '#A98BFF',
  orb3: '#5B3BD6',
  orbInk: '#FFFFFF',
  au1: '#9678FF',
  au2: '#FFAAD2',
  au3: '#8CBEFF',
};

export const palettes: Record<ThemeMode, PaletteColors> = {
  dark: night,
  light: day,
};

export function paletteFor(mode: ThemeMode): PaletteColors {
  return palettes[mode];
}
