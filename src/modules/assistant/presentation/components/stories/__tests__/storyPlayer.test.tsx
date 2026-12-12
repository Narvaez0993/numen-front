/**
 * The player as a whole: it starts where it is told (coming back from the list
 * lands on the same story), the clock moves it on, the last story waits, and the
 * chrome closes or flips to the list. The touch rules themselves are pinned in
 * `pressGesture` and `storyEngine`; the clock's in `storyClock`.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { corteV2 } from '../../../../infrastructure/__fixtures__/corteV2';
import { STORY_SECONDS } from '../../../utils/storyEngine';
import { StoryPlayer } from '../StoryPlayer';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(props: { initialIndex?: number } = {}) {
  const handlers = {
    onClose: jest.fn(),
    onOpenList: jest.fn(),
    onIndexChange: jest.fn(),
  };
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <StoryPlayer corte={corteV2()} {...handlers} {...props} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return handlers;
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('StoryPlayer', () => {
  it('opens on the first story, with the count and the hint', () => {
    show();
    expect(screen.getByText('1/10')).toBeTruthy();
    expect(screen.getByText('Toca para avanzar · mantén para pausar')).toBeTruthy();
  });

  it('moves on by itself when the story runs out', () => {
    const { onIndexChange } = show();
    advance(STORY_SECONDS.month_line * 1000);
    expect(screen.getByText('2/10')).toBeTruthy();
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('«Siguiente» moves on, and reports where it is', () => {
    const { onIndexChange } = show();
    fireEvent.press(screen.getByText('Siguiente'));
    expect(screen.getByText('2/10')).toBeTruthy();
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('opens where it is told — the list hands back the story it came from', () => {
    show({ initialIndex: 6 });
    expect(screen.getByText('7/10')).toBeTruthy();
    expect(screen.getByText('Lo que se cobra solo')).toBeTruthy();
  });

  it('the quiz holds the clock until it is answered', () => {
    show({ initialIndex: 4 });
    expect(screen.getByText('5/10')).toBeTruthy();
    advance(30_000);
    expect(screen.getByText('5/10')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Creo que el sábado'));
    advance(STORY_SECONDS.weekdays * 1000);
    expect(screen.getByText('6/10')).toBeTruthy();
  });

  it('the last story waits; «Volver a ver» starts over', () => {
    const { onClose } = show({ initialIndex: 9 });
    advance(60_000);
    expect(screen.getByText('10/10')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Volver a ver'));
    expect(screen.getByText('1/10')).toBeTruthy();
  });

  it('the chrome closes and flips to the list', () => {
    const { onClose, onOpenList } = show();
    fireEvent.press(screen.getByLabelText('Ver como lista'));
    fireEvent.press(screen.getByLabelText('Cerrar'));
    fireEvent.press(screen.getByText('Salir'));
    expect(onOpenList).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
