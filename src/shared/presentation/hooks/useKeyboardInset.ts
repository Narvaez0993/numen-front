import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** A window that lost this much height did so because of the keyboard, not
 *  because of a rotation or a font-scale reflow. */
const RESIZE_EPSILON = 40;

/** No system bar is taller than this. A keyboard edge that disagrees with the
 *  reported height by more is a bad reading (split screen, a floating keyboard). */
const MAX_SYSTEM_BAR = 120;

export type KeyboardReading = {
  platform: string;
  /** `endCoordinates.height` of the keyboard event. */
  height: number;
  /** `endCoordinates.screenY`: where the keyboard's top edge is on the screen. */
  top: number;
  screenHeight: number;
  /** The bottom safe-area inset (home indicator, navigation or gesture bar). */
  safeBottom: number;
};

/**
 * How much of the screen the keyboard covers, counted from the bottom edge — which
 * is also the bottom edge of every `Modal` here, since they all run edge to edge.
 *
 * iOS reports exactly that. Android does not: React Native takes the system bar out
 * of the height it sends (`ime − systemBars`), while the window runs under that bar.
 * Content lifted by the reported height alone stays behind the keyboard by one bar.
 *
 * So on Android the keyboard's top edge is used instead. It is a measurement, and
 * everything below it is covered whatever the bars are doing. When that edge is not
 * believable, the bar is added back from the safe area.
 */
export function keyboardInset({
  platform,
  height,
  top,
  screenHeight,
  safeBottom,
}: KeyboardReading): number {
  if (height <= 0) return 0;
  if (platform !== 'android') return height;
  const measured = screenHeight - top;
  if (top > 0 && measured > 0 && Math.abs(measured - height) <= MAX_SYSTEM_BAR) {
    return measured;
  }
  return height + safeBottom;
}

/**
 * How far to lift content so the keyboard does not cover it — inside a `Modal`,
 * where none of the usual answers work.
 *
 * Three things fail here, and they fail quietly:
 *
 * - `KeyboardAvoidingView` has no `behavior` on Android, because the platform is
 *   supposed to handle it via `windowSoftInputMode="adjustResize"`.
 * - That flag is set, and it does work — **for the activity's window**. A `Modal`
 *   is a separate window, and a `statusBarTranslucent` one is full-screen, which
 *   is precisely the case where Android skips `adjustResize`.
 * - `useAnimatedKeyboard` reads window insets off the activity's decor view, so
 *   inside that separate window it reports zero and nothing moves at all.
 *
 * `Keyboard`'s events do fire in both windows, so the height is knowable. What is
 * NOT knowable ahead of time is whether this particular window resized itself —
 * it depends on the modal's flags, the Android version and the OEM. Guessing
 * either way is wrong somewhere: assume it resized and the keyboard covers the
 * input; assume it did not and the content leaps a keyboard's height too far.
 *
 * So this measures instead of assuming. It remembers how tall the window is
 * with no keyboard, and compares. If the window shrank, the platform already
 * moved everything and the padding is zero; if it did not, the padding is the
 * keyboard. Right in both worlds, and it stays right on a device that behaves
 * like neither.
 *
 * `onLayout` therefore belongs on a view that fills the WINDOW — the root of a
 * `Modal`, or of a screen — and never on a panel sized by its content. A panel
 * gets shorter for reasons of its own (a pad swapped for the keyboard, a row that
 * went away), that used to read as «the window resized», and the sheet dropped
 * behind the keys. `SheetShell` and `BottomSheet` do this for every sheet.
 *
 * The two reports — «the keyboard is up» and «the view was laid out» — arrive in
 * either order, so the rest height is the tallest seen with no keyboard rather
 * than the latest: a window that shrank a moment before the keyboard was announced
 * must not be taken for the new normal.
 */
export function useKeyboardInset() {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState<{ height: number; top: number } | null>(null);
  const [resized, setResized] = useState(false);

  const keyboardRef = useRef(0);
  /** How tall the window is with no keyboard up: the tallest it has been. */
  const restHeight = useRef(0);
  /** How tall it was the last time it was laid out. */
  const lastHeight = useRef(0);

  const shrank = () =>
    restHeight.current > 0 && lastHeight.current < restHeight.current - RESIZE_EPSILON;

  useEffect(() => {
    // iOS announces the keyboard before it animates, which lets the lift ride
    // along with it. Android only says so afterwards.
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (event) => {
      keyboardRef.current = event.endCoordinates.height;
      setKeyboard({
        height: event.endCoordinates.height,
        top: event.endCoordinates.screenY,
      });
      setResized(shrank());
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      keyboardRef.current = 0;
      setKeyboard(null);
      setResized(false);
    });
    // A rotation or a split screen is a new window: what «rest» was no longer holds.
    const turned = Dimensions.addEventListener('change', () => {
      restHeight.current = 0;
    });
    return () => {
      show.remove();
      hide.remove();
      turned.remove();
    };
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    lastHeight.current = height;
    if (keyboardRef.current === 0) {
      restHeight.current = Math.max(restHeight.current, height);
      setResized(false);
      return;
    }
    setResized(shrank());
  }, []);

  const inset =
    keyboard === null || resized
      ? 0
      : keyboardInset({
          platform: Platform.OS,
          height: keyboard.height,
          top: keyboard.top,
          screenHeight: Dimensions.get('screen').height,
          safeBottom: insets.bottom,
        });

  return {
    onLayout,
    /** A keyboard is up AND this window did not resize itself for it — so the
     *  caller is the one holding the content clear of it. */
    raised: inset > 0,
    /** Everything the keyboard covers, from the bottom of the screen. For a
     *  container that reaches that edge and pads it by hand, and for `SheetShell`,
     *  which takes it as `keyboardInset`. */
    inset,
    /** The same, for content that sits INSIDE a bottom safe area which stays where
     *  it is (the lists of a full-height sheet): that area is under the keyboard
     *  while it is open, and paying for both would leave a gap above it. */
    paddingBottom: Math.max(inset - insets.bottom, 0),
  };
}
