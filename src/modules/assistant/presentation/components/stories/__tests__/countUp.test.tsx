/**
 * A key number counts up from zero to itself, and lands with a tap on the phone.
 * Pinned with a fake clock: the count is the feature, so it is checked mid-way
 * and at the end.
 */
import { act, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { corteV2 } from '../../../../infrastructure/__fixtures__/corteV2';
import { CountUp } from '../motion';
import { StoryProvider } from '../StoryContext';

function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) {
    act(() => {
      jest.advanceTimersByTime(16);
    });
  }
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('CountUp', () => {
  it('starts from zero, climbs, and lands on the figure with a tick', () => {
    const haptic = jest.fn();
    render(
      <ThemeProvider>
        <StoryProvider
          value={{
            corte: corteV2(),
            layout: 'story',
            animate: true,
            haptic,
            block: jest.fn(),
            release: jest.fn(),
            next: jest.fn(),
          }}
        >
          <CountUp to={653_700} at={0.4} dur={1.4} haptic />
        </StoryProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText('$0')).toBeTruthy();
    advance(1_000);
    expect(screen.queryByText('$0')).toBeNull();
    expect(screen.queryByText('$653.700')).toBeNull();
    expect(haptic).not.toHaveBeenCalled();

    advance(1_200);
    expect(screen.getByText('$653.700')).toBeTruthy();
    expect(haptic).toHaveBeenCalledWith('tick');
  });
});
