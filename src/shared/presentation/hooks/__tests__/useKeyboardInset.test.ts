/**
 * How far content has to rise to clear the keyboard. The numbers of the Android
 * cases are the ones measured on a real phone (360 × 800, gesture bar of 16.5):
 * its keyboard covered 291 from the bottom of the screen while the event said
 * 274.5, and a save button ended up half behind the keys.
 */
import { act, renderHook } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform } from 'react-native';

import { keyboardInset, useKeyboardInset } from '../useKeyboardInset';

const mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
}));

const SCREEN = 800;
const XIAOMI = {
  platform: 'android',
  height: 274.5,
  top: 509,
  screenHeight: SCREEN,
  safeBottom: 16.5,
};

describe('keyboardInset', () => {
  it('is the reported height on iOS, which already counts from the bottom edge', () => {
    expect(
      keyboardInset({
        platform: 'ios',
        height: 336,
        top: 508,
        screenHeight: 844,
        safeBottom: 34,
      }),
    ).toBe(336);
  });

  it('counts from the bottom of the screen on Android, the system bar included', () => {
    expect(keyboardInset(XIAOMI)).toBe(291);
  });

  it('covers a three-button bar the same way', () => {
    expect(
      keyboardInset({ ...XIAOMI, height: 260, top: SCREEN - 308, safeBottom: 48 }),
    ).toBe(308);
  });

  it('trusts the edge on an old Android that adds the notch to the height', () => {
    // Before Android 11 the height comes as `window − edge + notch`.
    expect(keyboardInset({ ...XIAOMI, height: 290, top: SCREEN - 276 })).toBe(276);
  });

  it('adds the bar back when the edge was not reported', () => {
    expect(keyboardInset({ ...XIAOMI, top: 0 })).toBe(291);
  });

  it('adds the bar back when the edge cannot be the keyboard (split screen)', () => {
    expect(keyboardInset({ ...XIAOMI, top: 200 })).toBe(291);
  });

  it('is nothing with no keyboard, or with one that floats over the app', () => {
    expect(keyboardInset({ ...XIAOMI, height: 0, top: SCREEN })).toBe(0);
    expect(keyboardInset({ ...XIAOMI, height: -16.5, top: SCREEN - 16.5 })).toBe(0);
  });
});

describe('useKeyboardInset', () => {
  type Listener = (event: {
    endCoordinates: { height: number; screenY: number };
  }) => void;
  let listeners: Record<string, Listener>;

  function mount(os: 'ios' | 'android', safeBottom: number, screenHeight: number) {
    jest.replaceProperty(Platform, 'OS', os);
    mockInsets.bottom = safeBottom;
    jest
      .spyOn(Dimensions, 'get')
      .mockReturnValue({ width: 360, height: screenHeight, scale: 2, fontScale: 1 });
    return renderHook(() => useKeyboardInset());
  }

  function show(os: 'ios' | 'android', height: number, screenY: number) {
    const event = os === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    act(() => listeners[event]?.({ endCoordinates: { height, screenY } }));
  }

  function hide(os: 'ios' | 'android') {
    const event = os === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    act(() => listeners[event]?.({ endCoordinates: { height: 0, screenY: 0 } }));
  }

  function layout(
    result: { current: ReturnType<typeof useKeyboardInset> },
    height: number,
  ) {
    act(() =>
      result.current.onLayout({
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
      } as Parameters<ReturnType<typeof useKeyboardInset>['onLayout']>[0]),
    );
  }

  beforeEach(() => {
    listeners = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      event: string,
      listener: Listener,
    ) => {
      listeners[event] = listener;
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lifts nothing while the keyboard is down', () => {
    const { result } = mount('android', 16.5, SCREEN);
    expect(result.current).toMatchObject({ raised: false, inset: 0, paddingBottom: 0 });
  });

  it('clears the whole keyboard on Android, not the height minus the bar twice', () => {
    const { result } = mount('android', 16.5, SCREEN);
    show('android', 274.5, 509);

    // What used to be applied was 274.5 − 16.5 = 258: 33 short of the keys.
    expect(result.current.inset).toBe(291);
    expect(result.current.raised).toBe(true);
    // Inside a safe area that stays put, that area already pays its share.
    expect(result.current.paddingBottom).toBe(274.5);
  });

  it('clears the whole keyboard on iOS', () => {
    const { result } = mount('ios', 34, 844);
    show('ios', 336, 508);

    expect(result.current.inset).toBe(336);
    expect(result.current.paddingBottom).toBe(302);
  });

  it('goes back down when the keyboard closes', () => {
    const { result } = mount('android', 16.5, SCREEN);
    show('android', 274.5, 509);
    hide('android');

    expect(result.current).toMatchObject({ raised: false, inset: 0, paddingBottom: 0 });
  });

  it('lifts nothing when the window resized itself for the keyboard', () => {
    const { result } = mount('android', 16.5, SCREEN);
    layout(result, 700);
    show('android', 274.5, 509);
    layout(result, 426);

    expect(result.current).toMatchObject({ raised: false, inset: 0, paddingBottom: 0 });
  });

  it('keeps lifting when the container only grew by its own padding', () => {
    const { result } = mount('android', 16.5, SCREEN);
    layout(result, 300);
    show('android', 274.5, 509);
    layout(result, 591);

    expect(result.current.inset).toBe(291);
  });

  it('still sees the resize when the window shrank before the keyboard was announced', () => {
    const { result } = mount('android', 16.5, SCREEN);
    layout(result, 700);
    layout(result, 426);
    show('android', 274.5, 509);

    expect(result.current).toMatchObject({ raised: false, inset: 0, paddingBottom: 0 });
  });

  it('lifts again on the next keyboard after a window that resized went back', () => {
    const { result } = mount('android', 16.5, SCREEN);
    layout(result, 700);
    show('android', 274.5, 509);
    layout(result, 426);
    hide('android');
    layout(result, 700);
    show('android', 274.5, 509);

    expect(result.current.inset).toBe(291);
  });
});
