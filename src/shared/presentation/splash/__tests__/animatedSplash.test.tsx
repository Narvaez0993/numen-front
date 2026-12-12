/**
 * The launch animation's promises to the app: the native splash goes only once this
 * one has drawn, it always plays whole, it never keeps a ready app waiting longer
 * than that, and it stays up while the app is still starting.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import * as Reanimated from 'react-native-reanimated';

import { AnimatedSplash } from '../AnimatedSplash';
import { SPLASH_ARRIVED_MS, SPLASH_EXIT_MS, SPLASH_HOLD_MS } from '../timeline';
import { useBootStore } from '../useBootStore';

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return {
    ...actual,
    __esModule: true,
    default: actual.default,
    useReducedMotion: jest.fn(() => false),
  };
});

const PLAY = SPLASH_ARRIVED_MS + SPLASH_HOLD_MS;
const LEAVE = 120 + SPLASH_EXIT_MS + 40;

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

function firstImageLoaded() {
  fireEvent(screen.getByTestId('splash-astronaut'), 'load');
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(SplashScreen.hideAsync).mockClear();
  jest.mocked(Reanimated.useReducedMotion).mockReturnValue(false);
  useBootStore.setState({ fontsLoaded: false, appReady: false, splashDone: false });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the launch animation', () => {
  it('hides the native splash only once it has drawn, and only once', () => {
    render(<AnimatedSplash />);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();

    const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } };
    fireEvent(screen.getByTestId('splash'), 'layout', layout);
    fireEvent(screen.getByTestId('splash'), 'layout', layout);

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });

  it('plays whole even when the app was ready first, then leaves', () => {
    render(<AnimatedSplash />);
    act(() => useBootStore.getState().markAppReady());
    firstImageLoaded();

    advance(PLAY - 1);
    expect(screen.queryByTestId('splash')).not.toBeNull();
    expect(useBootStore.getState().splashDone).toBe(false);

    advance(1);
    advance(120);
    advance(SPLASH_EXIT_MS + 40);
    expect(screen.queryByTestId('splash')).toBeNull();
    expect(useBootStore.getState().splashDone).toBe(true);
  });

  it('stays up, astronaut floating, while the app is still starting', () => {
    render(<AnimatedSplash />);
    firstImageLoaded();

    advance(PLAY);
    advance(8000);
    expect(screen.queryByTestId('splash')).not.toBeNull();

    act(() => useBootStore.getState().markAppReady());
    advance(120);
    advance(SPLASH_EXIT_MS + 40);
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('plays anyway if the first image never reports in', () => {
    render(<AnimatedSplash />);
    act(() => useBootStore.getState().markAppReady());

    advance(450);
    advance(PLAY);
    advance(120);
    advance(SPLASH_EXIT_MS + 40);
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('with reduce motion on, shows the finished picture and leaves without playing', () => {
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(true);
    render(<AnimatedSplash />);
    act(() => useBootStore.getState().markAppReady());
    firstImageLoaded();

    advance(SPLASH_HOLD_MS);
    advance(120);
    advance(SPLASH_EXIT_MS + 40);
    expect(screen.queryByTestId('splash')).toBeNull();
    expect(PLAY + LEAVE).toBeGreaterThan(SPLASH_HOLD_MS + LEAVE);
  });

  it('writes the name only once the app typeface is in', () => {
    render(<AnimatedSplash />);
    expect(screen.queryByText('Deshka')).toBeNull();

    act(() => useBootStore.getState().markFontsLoaded());
    expect(screen.getByText('Deshka')).toBeTruthy();
  });
});
