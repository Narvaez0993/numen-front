import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { monthName } from '@/shared/presentation/utils/dates';

import type { AgentOutput, AgentPlay } from '../../../domain/types/AgentFeed';
import { createPressController } from '../../utils/pressGesture';
import { createStoryClock } from '../../utils/storyClock';
import { weekLabel } from '../../utils/weekStory';
import {
  auroraVariant,
  clampIndex,
  dragOffset,
  indexAfterClock,
  indexAfterTap,
  isCloseSwipe,
  storyDurationMs,
} from '../../utils/storyEngine';
import type { ShareCardKind } from './corte/ShareCards';
import type { ShareAction } from './corte/ShareStory';
import { playHaptic } from './haptics';
import { AuroraOrbit, Enter } from './motion';
import { RISE } from './motion/presets';
import { Story } from './Story';
import { type StoryContextValue, StoryProvider } from './StoryContext';
import { StoryProgress } from './StoryProgress';

type Props = {
  /** What plays — a Corte or a weekly review. */
  corte: AgentOutput;
  /** Where to open — the list view hands back the story it was opened from. */
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  onClose: () => void;
  onOpenList: () => void;
  playAction?: (play: AgentPlay) => ReactNode;
  onShare?: (card: ShareCardKind, action: ShareAction) => void;
};

/**
 * The stories engine — El Corte's ten and «Tu semana»'s six play on it alike;
 * only the heading over them says which one this is.
 *
 * - **Clock.** One `createStoryClock` per player keeps the time in JS and hands
 *   the bar to the UI thread (`withTiming` on a shared value), so the bar never
 *   costs a JS frame and pausing never reads back from the UI thread. A story can
 *   hold it (the quiz before its answer, a play in use); a finger resting on the
 *   screen holds it; a drag toward closing holds it.
 * - **Touch.** A tap on the left third goes back, anywhere else forward; holding
 *   pauses (the pure `pressGesture` controller decides which it was). Buttons
 *   inside a story are deeper Pressables, so they take their own touch and never
 *   move the story. A drag down — Gesture Handler, on the UI thread — closes.
 * - **Stage.** The aurora sits above the stories in the tree, so it keeps
 *   orbiting across them instead of restarting; each story mounts fresh (keyed),
 *   which replays its entrances, and fades over the previous one.
 * - The last story waits: its bar fills and nothing closes on its own.
 */
export function StoryPlayer({
  corte,
  initialIndex = 0,
  onIndexChange,
  onClose,
  onOpenList,
  playAction,
  onShare,
}: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const slides = corte.slides;
  const count = slides.length;
  const [index, setIndex] = useState(() => clampIndex(initialIndex, count));
  // Bumped to replay the SAME story (back on the first one).
  const [replay, setReplay] = useState(0);
  const indexRef = useRef(index);
  const countRef = useRef(count);
  countRef.current = count;

  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);

  const goToRef = useRef<(next: number) => void>(() => {});
  const [clock] = useState(() =>
    createStoryClock({
      now: () => Date.now(),
      animate: (from, remaining) => {
        progress.value = withSequence(
          withTiming(from, { duration: 0 }),
          withTiming(1, { duration: remaining, easing: Easing.linear }),
        );
      },
      freeze: (at) => {
        cancelAnimation(progress);
        progress.value = at;
      },
      onEnd: () => {
        const next = indexAfterClock(indexRef.current, countRef.current);
        if (next !== null) goToRef.current(next);
      },
    }),
  );

  const goTo = useCallback(
    (next: number) => {
      const target = clampIndex(next, count);
      const slide = slides[target];
      if (!slide) return;
      clock.start(storyDurationMs(slide.type));
      if (target === indexRef.current) {
        setReplay((n) => n + 1);
      } else {
        indexRef.current = target;
        setIndex(target);
      }
    },
    [clock, count, slides],
  );
  goToRef.current = goTo;

  // The first story starts with the player; nothing runs after it leaves.
  useEffect(() => {
    const first = slides[indexRef.current];
    if (first) clock.start(storyDurationMs(first.type), { keepStoryHold: true });
    return () => clock.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onIndexChange?.(index);
  }, [index, onIndexChange]);

  const controller = useMemo(
    () =>
      createPressController({
        onHoldStart: () => clock.hold('hold'),
        onHoldEnd: () => clock.release('hold'),
        onTap: (zone) => {
          const next = indexAfterTap(indexRef.current, zone, countRef.current);
          if (next !== null) goTo(next);
        },
      }),
    [clock, goTo],
  );
  useEffect(() => () => controller.dispose(), [controller]);

  const onDragStart = useCallback(() => {
    controller.cancel();
    clock.hold('drag');
  }, [controller, clock]);

  const onDragEnd = useCallback(
    (close: boolean) => {
      if (close) onClose();
      else clock.release('drag');
    },
    [clock, onClose],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        // Only a drag DOWN wakes it; sideways fails it, so taps stay taps.
        .activeOffsetY(14)
        .failOffsetX([-24, 24])
        .onStart(() => {
          runOnJS(onDragStart)();
        })
        .onUpdate((event) => {
          dragY.value = dragOffset(event.translationY);
        })
        .onEnd((event) => {
          const close = isCloseSwipe(event.translationY, event.velocityY);
          dragY.value = close
            ? withTiming(height, { duration: 220 })
            : withSpring(0, RISE);
          runOnJS(onDragEnd)(close);
        }),
    [dragY, height, onDragEnd, onDragStart],
  );

  const dragStyle = useAnimatedStyle(() => {
    const down = Math.max(0, dragY.value);
    return {
      borderRadius: Math.min(down / 4, 28),
      transform: [
        { translateY: dragY.value },
        { scale: 1 - Math.min(down / height, 1) * 0.08 },
      ],
    };
  });

  const context = useMemo<StoryContextValue>(
    () => ({
      corte,
      layout: 'story',
      animate: true,
      haptic: playHaptic,
      block: () => clock.hold('story'),
      release: (restart) => clock.release('story', { restart }),
      next: () => {
        const next = indexAfterTap(indexRef.current, 'next', countRef.current);
        if (next !== null) goTo(next);
      },
    }),
    [corte, clock, goTo],
  );

  const slide = slides[index];
  const last = index >= count - 1;
  // «El Corte. noviembre» or «Tu semana. 30 nov – 6 dic».
  const weekly = corte.kind === 'weekly_review';
  const heading = weekly ? t('assistant.weekly.title') : t('assistant.corte.title');
  const when = weekly
    ? weekLabel(corte.period, i18n.language)
    : monthName(`${corte.period}-01`, i18n.language);

  return (
    <StoryProvider value={context}>
      <View style={{ flex: 1, backgroundColor: theme.colors.bgBase }}>
        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              { flex: 1, overflow: 'hidden', backgroundColor: theme.colors.bgBase },
              dragStyle,
            ]}
          >
            <AuroraOrbit variant={auroraVariant(index)} />

            <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, gap: 10 }}>
              <StoryProgress count={count} index={index} progress={progress} />
              <View
                style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 4 }}
              >
                <Text
                  style={{ flex: 1, fontSize: 15 }}
                  color={theme.colors.textSecondary}
                >
                  <Text style={{ fontSize: 15, fontWeight: '600' }}>{heading}</Text>
                  <Text
                    color={theme.palette.acc}
                    style={{ fontSize: 15, fontWeight: '600' }}
                  >
                    .
                  </Text>
                  {` ${when}`}
                </Text>
                <ChromeButton
                  icon="list-details"
                  label={t('assistant.corte.chrome.list')}
                  onPress={onOpenList}
                />
                <ChromeButton
                  icon="x"
                  label={t('assistant.corte.chrome.close')}
                  onPress={onClose}
                />
              </View>
            </View>

            <Pressable
              accessible={false}
              style={{ flex: 1 }}
              onPressIn={(event) =>
                controller.pressIn(event.nativeEvent.pageX / width, {
                  x: event.nativeEvent.pageX,
                  y: event.nativeEvent.pageY,
                })
              }
              onPressOut={(event) =>
                controller.pressOut({
                  x: event.nativeEvent.pageX,
                  y: event.nativeEvent.pageY,
                })
              }
            >
              {slide ? (
                <Animated.View
                  key={`${slide.id}-${replay}`}
                  entering={reduced ? undefined : FadeIn.duration(360)}
                  exiting={reduced ? undefined : FadeOut.duration(220)}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                    paddingHorizontal: 24,
                    paddingTop: 14,
                    // The first story leaves room for the hint under it.
                    paddingBottom: index === 0 ? 52 : 8,
                  }}
                >
                  <Story slide={slide} playAction={playAction} onShare={onShare} />
                </Animated.View>
              ) : null}

              {index === 0 ? <Hint /> : null}
            </Pressable>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 24,
                paddingBottom: insets.bottom + 6,
              }}
            >
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 44,
                  justifyContent: 'center',
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  color={withAlpha(theme.colors.textPrimary, 0.45)}
                  style={{ fontSize: 14 }}
                >
                  {t('assistant.corte.exit')}
                </Text>
              </Pressable>
              <Text
                color={withAlpha(theme.colors.textPrimary, 0.45)}
                style={{ fontSize: 14, fontVariant: ['tabular-nums'] }}
              >
                {`${index + 1}/${count}`}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => goTo(last ? 0 : index + 1)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 4,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  color={theme.palette.acc}
                  style={{ fontSize: 14, fontWeight: '500' }}
                >
                  {last ? t('assistant.corte.chrome.replay') : t('assistant.corte.next')}
                </Text>
                <Icon
                  name="chevron-right"
                  size={14}
                  stroke={2.2}
                  color={theme.palette.acc}
                />
              </Pressable>
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </StoryProvider>
  );
}

/** The chrome's round buttons: 36 to the eye, 44 to the finger. */
function ChromeButton({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
        }}
      >
        <Icon name={icon} size={17} stroke={1.9} color={theme.colors.textPrimary} />
      </View>
    </Pressable>
  );
}

/** «Toca para avanzar · mantén para pausar», once, on the first story. */
function Hint() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 14,
        alignItems: 'center',
      }}
    >
      <Enter kind="fade" at={1.6} dur={0.6}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            paddingVertical: 7,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.07),
          }}
        >
          <Icon name="hand-finger" size={15} stroke={1.7} color={theme.palette.acc} />
          <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
            {t('assistant.corte.playerHint')}
          </Text>
        </View>
      </Enter>
    </View>
  );
}
