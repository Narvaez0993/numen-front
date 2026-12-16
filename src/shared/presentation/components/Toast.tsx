import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme';

import { Text } from './Text';

type Props = {
  visible: boolean;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss?: () => void;
  durationMs?: number;
  /** `error` paints the mark coral and draws a «!» in place of the check. */
  tone?: 'ok' | 'error';
};

/** Tags a message as a failure, for screens that keep their message as plain text. */
const FAILED = '\u0001';
export function failed(message: string): string {
  return message.startsWith(FAILED) ? message : FAILED + message;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

const HEIGHT = 56;
const SIDE = 12;
/** How far it sits above the screen before it drops in. */
const AWAY = -130;
const DROP = { damping: 14, stiffness: 190, mass: 0.9 };
const STRETCH = { damping: 17, stiffness: 170, mass: 0.9 };
/** The check is this long; the «!» is shorter and simply finishes early. */
const CHECK_LENGTH = 18;

/**
 * What the app says right after doing something: «Rappi · $38.900 anotado».
 *
 * It arrives the way a wallet confirms a payment: a small circle drops from the
 * top, the check draws itself, and the circle stretches into the message. It
 * sits at the top so it never covers «Anotar» or the tab bar, and a finger can
 * push it away to either side, or back up, without waiting for it to leave.
 */
export function Toast({
  visible,
  message,
  undoLabel,
  onUndo,
  onDismiss,
  durationMs = 4000,
  tone = 'ok',
}: Props) {
  const { theme, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const reduced = useReducedMotion();
  const full = screen - SIDE * 2;

  // It stays on screen while it leaves, after the screen already said «gone».
  const [mounted, setMounted] = useState(visible);
  const said = (text: string) => ({
    message: text.startsWith(FAILED) ? text.slice(1) : text,
    undoLabel,
    tone: text.startsWith(FAILED) ? ('error' as const) : tone,
  });
  const [shown, setShown] = useState(() => said(message));

  const y = useSharedValue(AWAY);
  const x = useSharedValue(0);
  const width = useSharedValue(HEIGHT);
  const fade = useSharedValue(0);
  const words = useSharedValue(0);
  const mark = useSharedValue(0.3);
  const draw = useSharedValue(0);
  const ring = useSharedValue(0);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  const stopTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const startTimer = useCallback(() => {
    stopTimer();
    if (!dismiss.current) return;
    timer.current = setTimeout(() => dismiss.current?.(), durationMs);
  }, [durationMs, stopTimer]);
  const leaveNow = useCallback(() => {
    stopTimer();
    setMounted(false);
    dismiss.current?.();
  }, [stopTimer]);
  const unmount = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (visible) {
      const next = said(message);
      setShown(next);
      setMounted(true);
      x.value = 0;
      fade.value = 1;
      if (reduced) {
        y.value = 0;
        width.value = full;
        mark.value = 1;
        draw.value = 1;
        words.value = withTiming(1, { duration: 160 });
      } else {
        y.value = AWAY;
        width.value = HEIGHT;
        words.value = 0;
        mark.value = 0.3;
        draw.value = 0;
        ring.value = 0;
        y.value = withSpring(0, DROP);
        mark.value = withDelay(140, withSpring(1, { damping: 9, stiffness: 220 }));
        draw.value = withDelay(
          260,
          withTiming(1, { duration: 300, easing: Easing.inOut(Easing.cubic) }),
        );
        ring.value = withDelay(300, withTiming(1, { duration: 620 }));
        width.value = withDelay(560, withSpring(full, STRETCH));
        words.value = withDelay(760, withTiming(1, { duration: 220 }));
      }
      void Haptics.notificationAsync(
        next.tone === 'error'
          ? Haptics.NotificationFeedbackType.Error
          : Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      startTimer();
      return stopTimer;
    }
    stopTimer();
    if (reduced) {
      fade.value = withTiming(0, { duration: 160 }, (done) => {
        if (done) runOnJS(unmount)();
      });
      return undefined;
    }
    // The way it came, backwards: the words go, it folds into the circle, it rises.
    words.value = withTiming(0, { duration: 120 });
    width.value = withDelay(80, withTiming(HEIGHT, { duration: 240 }));
    y.value = withDelay(
      300,
      withSequence(
        withTiming(7, { duration: 110 }),
        withTiming(AWAY, { duration: 220, easing: Easing.in(Easing.cubic) }, (done) => {
          if (done) runOnJS(unmount)();
        }),
      ),
    );
    return undefined;
    // The message is read when it appears; a later change of text does not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .activeOffsetY([-12, 400])
    .onBegin(() => {
      runOnJS(stopTimer)();
    })
    .onUpdate((event) => {
      x.value = event.translationX;
      // Up follows the finger; down barely gives, so it never looks detachable that way.
      y.value = event.translationY < 0 ? event.translationY : event.translationY * 0.12;
    })
    .onEnd((event) => {
      const sideways =
        Math.abs(event.translationX) > 90 || Math.abs(event.velocityX) > 700;
      const upwards = event.translationY < -28 || event.velocityY < -600;
      if (sideways) {
        const to = (event.translationX < 0 ? -1 : 1) * (screen + 40);
        fade.value = withTiming(0, { duration: 180 });
        x.value = withTiming(to, { duration: 200 }, (done) => {
          if (done) runOnJS(leaveNow)();
        });
      } else if (upwards) {
        y.value = withTiming(AWAY, { duration: 180 }, (done) => {
          if (done) runOnJS(leaveNow)();
        });
      } else {
        x.value = withSpring(0, STRETCH);
        y.value = withSpring(0, STRETCH);
        runOnJS(startTimer)();
      }
    });

  const pillStyle = useAnimatedStyle(() => ({
    width: width.value,
    opacity: fade.value * (1 - Math.min(Math.abs(x.value) / (screen * 0.9), 0.7)),
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: words.value,
    transform: [{ translateX: (1 - words.value) * -10 }],
  }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: mark.value }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : 0.7 * (1 - ring.value),
    transform: [{ scale: 1 + ring.value * 1.6 }],
  }));
  const drawProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LENGTH * (1 - draw.value),
  }));

  if (!mounted) return null;

  const color = shown.tone === 'error' ? theme.colors.accentCoral : theme.palette.acc;
  const dark = mode === 'dark';

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + 6,
        left: SIDE,
        right: SIDE,
        height: HEIGHT,
        alignItems: 'center',
        zIndex: 90,
      }}
    >
      <GestureDetector gesture={pan}>
        <Animated.View
          testID="toast"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[
            {
              height: HEIGHT,
              borderRadius: HEIGHT / 2,
              paddingLeft: 16,
              paddingRight: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              overflow: 'hidden',
              backgroundColor: dark ? '#1F1C2C' : theme.colors.bgElevated,
              borderWidth: 1,
              borderColor: dark ? 'rgba(255,255,255,0.14)' : theme.colors.borderDefault,
              shadowColor: '#000',
              shadowOpacity: 0.4,
              shadowOffset: { width: 0, height: 12 },
              shadowRadius: 24,
              elevation: 14,
            },
            pillStyle,
          ]}
        >
          <View style={{ width: 24, height: 24 }}>
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: color,
                },
                ringStyle,
              ]}
            />
            <Animated.View
              style={[
                {
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: color,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                markStyle,
              ]}
            >
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <AnimatedPath
                  d={shown.tone === 'error' ? 'M12 6.5v7M12 17.2v.3' : 'M6 12.5l4 4 8-9'}
                  stroke="#120F1E"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={CHECK_LENGTH}
                  animatedProps={drawProps}
                />
              </Svg>
            </Animated.View>
          </View>

          <Animated.View
            style={[{ flex: 1, flexDirection: 'row', alignItems: 'center' }, wordsStyle]}
          >
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
              {shown.message}
            </Text>
            {shown.undoLabel && onUndo ? (
              <Pressable
                accessibilityRole="button"
                onPress={onUndo}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={({ pressed }) => ({
                  minHeight: 44,
                  paddingLeft: 12,
                  paddingRight: 6,
                  justifyContent: 'center',
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  color={theme.palette.acc3}
                  style={{ fontSize: 14.5, fontWeight: '500' }}
                >
                  {shown.undoLabel}
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
