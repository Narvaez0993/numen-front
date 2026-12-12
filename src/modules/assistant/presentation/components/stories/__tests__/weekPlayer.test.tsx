/**
 * «Tu semana» on the Corte's own engine: the same player (its heading says which
 * one it is, and the week's six run on the week's clocks) and the same list view.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { weekV2 } from '../../../../infrastructure/__fixtures__/weekV2';
import type { AgentOutput } from '../../../../domain/types/AgentFeed';
import { STORY_SECONDS } from '../../../utils/storyEngine';
import { CorteFlatView } from '../../corte/CorteFlatView';
import { StoryPlayer } from '../StoryPlayer';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function wrap(children: React.ReactNode) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>{children}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

describe('the week in the player', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('heads «Tu semana. 30 nov – 6 dic» and plays its six stories', () => {
    const onIndexChange = jest.fn();
    wrap(
      <StoryPlayer
        corte={weekV2()}
        onClose={jest.fn()}
        onOpenList={jest.fn()}
        onIndexChange={onIndexChange}
      />,
    );

    expect(screen.getByText('Tu semana. 30 nov – 6 dic')).toBeTruthy();
    expect(screen.getByText('1/6')).toBeTruthy();
    expect(screen.getByText('Toca para avanzar · mantén para pausar')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(STORY_SECONDS.week_cover * 1000);
    });
    expect(screen.getByText('2/6')).toBeTruthy();
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  it('the play is the last story: it waits, and «Volver a ver» starts over', () => {
    const onClose = jest.fn();
    wrap(
      <StoryPlayer
        corte={weekV2()}
        initialIndex={5}
        onClose={onClose}
        onOpenList={jest.fn()}
      />,
    );

    act(() => {
      jest.advanceTimersByTime((STORY_SECONDS.week_play + 2) * 1000);
    });
    expect(screen.getByText('6/6')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Volver a ver'));
    expect(screen.getByText('1/6')).toBeTruthy();
  });
});

describe('the week as a list', () => {
  function showList(week: AgentOutput) {
    const onBack = jest.fn();
    wrap(<CorteFlatView corte={week} onBack={onBack} />);
    return onBack;
  }

  it('renders the six stories still, one under the other, under the week’s name', () => {
    const week = weekV2();
    showList(week);

    expect(screen.getByText('Tu semana · 30 nov – 6 dic')).toBeTruthy();
    for (const slide of week.slides) {
      expect(screen.getByTestId(`corte-list-${slide.type}`)).toBeTruthy();
    }
    // Still: the numbers are already counted.
    expect(screen.getByText('$728.000')).toBeTruthy();
    expect(screen.getByText('$68.000')).toBeTruthy();
  });

  it('goes back to the stories', () => {
    const onBack = showList(weekV2());
    fireEvent.press(screen.getByLabelText('Volver a las historias'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('a week without stories says so', () => {
    showList({ ...weekV2(), slides: [] });
    expect(screen.getByText('Esta semana no tiene historias.')).toBeTruthy();
  });
});
