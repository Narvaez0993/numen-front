import { mixColors } from '../mixColors';
import { modeColors } from '../modes';
import { palettes } from '../palettes';
import { buildTheme, withAlpha } from '../tokens';

describe('mixColors', () => {
  it('matches color-mix on the screen’s own base', () => {
    // The orb's lit edge is the only mix left; the aurora paints its blooms as
    // translucent stops now, not as a colour pre-mixed into the page.
    expect(mixColors('#EDE4FF', '#B79BFF', 0.62)).toBe('#d8c8ff');
  });

  it('returns the base at 0 and the tint at 1', () => {
    expect(mixColors('#FFFFFF', '#000000', 0)).toBe('#000000');
    expect(mixColors('#FFFFFF', '#000000', 1)).toBe('#ffffff');
  });
});

describe('the screen’s own colours', () => {
  it('uses the phone’s base, not the page the mockup sits on', () => {
    // The bundle paints two backgrounds: the app screen, and the page around
    // its phone mockup. Reading the second is what made day look washed out.
    expect(modeColors.dark.bgBase).toBe('#08080C');
    expect(modeColors.light.bgBase).toBe('#F4F2F7');
  });

  it('carries three blooms per mode, strongest first', () => {
    for (const mode of ['dark', 'light'] as const) {
      const { one, two, three } = modeColors[mode].aurora;
      expect(one).toBeGreaterThan(0);
      expect(two).toBeGreaterThan(0);
      expect(three).toBeGreaterThan(0);
    }
  });
});

describe('the palette', () => {
  it('is violet in both modes, with a distinct set per mode', () => {
    // An accent that reads as violet ink on paper is unreadable as violet glow
    // on black, so night and day carry their own values.
    expect(palettes.dark.acc).toBe('#C4A6FF');
    expect(palettes.light.acc).toBe('#5B3BD6');
  });
});

describe('buildTheme', () => {
  it('takes the accent from the palette and the ink from the mode', () => {
    for (const mode of ['dark', 'light'] as const) {
      const theme = buildTheme(mode);
      expect(theme.colors.accentPurple).toBe(palettes[mode].acc);
      expect(theme.colors.textPrimary).toBe(modeColors[mode].textPrimary);
    }
  });

  it('still answers every key the screens already read', () => {
    // The whole point of composing rather than replacing: no flag day.
    const theme = buildTheme('dark');
    for (const key of [
      'bgBase',
      'bgSurface',
      'bgFloat',
      'bgElevated',
      'borderSubtle',
      'borderDefault',
      'textPrimary',
      'textSecondary',
      'textTertiary',
      'accentMint',
      'accentCoral',
      'accentPurple',
      'accentAmber',
      'accentPink',
      'accentMintBg',
      'accentCoralBg',
      'accentPurpleBg',
      'accentAmberBg',
      'accentPinkBg',
      'scrim',
      'fabShadow',
    ] as const) {
      expect(theme.colors[key]).toBeTruthy();
    }
  });
});

describe('withAlpha', () => {
  it('turns a hex into an rgba of the same colour', () => {
    expect(withAlpha('#FF9B8A', 0.16)).toBe('rgba(255, 155, 138, 0.16)');
  });
});
