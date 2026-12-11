/**
 * With «Reducir movimiento» on, the stories arrive finished: every number at its
 * value, every title whole, the aurora still. Pinned in the player's own layout
 * and with animation requested — the phone's setting is what turns it off.
 */
import { render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { corteV2 } from '../../../../infrastructure/__fixtures__/corteV2';
import type { Slide } from '../../../../domain/types/AgentFeed';
import { CorteStory } from '../corte/CorteStory';
import { AuroraOrbit } from '../motion';
import { StoryProvider } from '../StoryContext';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return {
    ...actual,
    __esModule: true,
    default: actual.default,
    useReducedMotion: () => true,
  };
});

const NBSP = '\u00A0';

function show(type: Slide['type']) {
  const corte = corteV2();
  const slide = corte.slides.find((s) => s.type === type)!;
  render(
    <ThemeProvider>
      <StoryProvider
        value={{
          corte,
          layout: 'story',
          animate: true,
          haptic: jest.fn(),
          block: jest.fn(),
          release: jest.fn(),
          next: jest.fn(),
        }}
      >
        <AuroraOrbit variant={0} />
        <CorteStory slide={slide} />
      </StoryProvider>
    </ThemeProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

describe('with reduce motion on', () => {
  it('a counting number shows its final value at once', () => {
    show('income_vs_spend');
    expect(screen.getByText('$797.750')).toBeTruthy();
  });

  it('the month turns into the year without counting', () => {
    show('fixed_charges');
    expect(screen.getByText('Al año')).toBeTruthy();
    expect(screen.getByText('$4.951.200')).toBeTruthy();
  });

  it('a title is one sentence, not words arriving one by one', () => {
    show('categories');
    expect(
      screen.getByText(
        `Lo que más se movió: Suscripciones, 36${NBSP}% por encima de lo normal.`,
      ),
    ).toBeTruthy();
  });

  it('the headline with numbers inside is whole too', () => {
    show('small_purchases');
    expect(screen.getByText('37 compras pequeñas sumaron $208.500.')).toBeTruthy();
  });
});
