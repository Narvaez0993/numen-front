import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { toneColor } from '@/modules/budgets/presentation/components/capTone';
import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { ResultAlert } from '../utils/resultAlert';

export type ResultCardModel =
  | { phase: 'thinking'; phrase: string }
  | {
      phase: 'saved';
      title: string;
      amount: string;
      income: boolean;
      /** A cap that needs attention after this save; none leaves it one line. */
      alert?: ResultAlert | null;
      /** «Va a diciembre»: an income that counts in the next month says so on a
       *  second line, and a tap there takes it back to its own. */
      nextMonth?: string | null;
    }
  | { phase: 'incomplete'; title: string; meta: string }
  | { phase: 'failed'; title: string; meta: string; action: string }
  /** Made without signal: kept on the phone. `detail` is what was said or typed. */
  | { phase: 'queued'; title: string; detail: string; meta: string }
  | { phase: 'hint'; title: string };

/** Long enough to reach «Deshacer»; short enough to stay out of the way. */
const LINGER_MS: Record<ResultCardModel['phase'], number | null> = {
  thinking: null,
  saved: 4000,
  incomplete: 9000,
  failed: 8000,
  queued: 5000,
  hint: 2800,
};

/** How far a sideways drag has to go before letting go throws the pill away. */
const THROW_DISTANCE = 90;

type Props = {
  /** Changes with every capture, so a timer armed for one never closes the next. */
  id: number;
  model: ResultCardModel;
  bottom: number;
  onOpen: () => void;
  onUndo: () => void;
  /** The «Va a diciembre» line tapped. */
  onUnmark?: () => void;
  onDismiss: () => void;
};

/**
 * What became of a capture: a pill over the tabs, just above the +.
 *
 * The capture never makes you wait on a screen: the words leave, this pill says
 * «anotando…», and a beat later it says what was saved — with the one button you
 * might need, «Deshacer». It is a receipt, not a report: a cap only gets a word
 * when it went over or is running fast. A tap opens the list to correct it; a
 * drag to either side (or a flick down) throws it away without waiting.
 */
export function ResultCard({
  id,
  model,
  bottom,
  onOpen,
  onUndo,
  onUnmark,
  onDismiss,
}: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const press = useSharedValue(1);
  const tappable =
    model.phase !== 'thinking' && model.phase !== 'hint' && model.phase !== 'queued';
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const openableRef = useRef(tappable);
  openableRef.current = tappable;

  useEffect(() => {
    const linger = LINGER_MS[model.phase];
    if (linger === null) return;
    const timer = setTimeout(() => dismissRef.current(), linger);
    return () => clearTimeout(timer);
  }, [id, model.phase]);

  const swipe = useMemo(() => {
    const dismiss = () => dismissRef.current();
    const back = () => {
      dragX.value = withSpring(0);
      dragY.value = withSpring(0);
    };
    // The pill holds the touch from the start and decides when it lets go: barely
    // moved is a tap, sideways or down throws it away. Distances come from the
    // touch itself, not from the move events: a quick flick may send only a few.
    let startX = 0;
    let startY = 0;
    let axis: 'x' | 'y' | null = null;
    const follow = (dx: number, dy: number) => {
      if (axis === null && Math.hypot(dx, dy) > 8) {
        axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      }
      if (axis === 'x') dragX.value = dx;
      else if (axis === 'y') dragY.value = Math.max(dy, 0);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // «Deshacer» keeps its own taps; a drag that starts on it still moves the pill.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 8 || g.dy > 8,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e, g) => {
        startX = e.nativeEvent.pageX - g.dx;
        startY = e.nativeEvent.pageY - g.dy;
        axis = null;
        press.value = withTiming(0.985, { duration: 90 });
      },
      onPanResponderMove: (e) => {
        follow(e.nativeEvent.pageX - startX, e.nativeEvent.pageY - startY);
      },
      onPanResponderRelease: (e, g) => {
        press.value = withTiming(1, { duration: 120 });
        const dx = e.nativeEvent.pageX - startX;
        const dy = e.nativeEvent.pageY - startY;
        follow(dx, dy);
        if (axis === null) {
          if (openableRef.current) openRef.current();
          return;
        }
        if (axis === 'x') {
          if (Math.abs(dx) > THROW_DISTANCE || Math.abs(g.vx) > 0.5) {
            const side = (Math.abs(dx) > 8 ? dx : g.vx) >= 0 ? 1 : -1;
            dragX.value = withTiming(side * width, {
              duration: 180,
              easing: Easing.out(Easing.quad),
            });
            setTimeout(dismiss, 170);
            return;
          }
          back();
          return;
        }
        if (dy > 36 || g.vy > 0.6) {
          dismiss();
          return;
        }
        back();
      },
      onPanResponderTerminate: () => {
        press.value = withTiming(1, { duration: 120 });
        back();
      },
    });
  }, [dragX, dragY, press, width]);

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }, { translateY: dragY.value }],
    opacity:
      1 -
      Math.min(Math.abs(dragX.value) / (width * 0.7), 0.85) -
      Math.min(dragY.value / 120, 0.6),
  }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  const alert = model.phase === 'saved' ? (model.alert ?? null) : null;
  const nextMonth = model.phase === 'saved' ? (model.nextMonth ?? null) : null;
  const alertColor = alert ? toneColor(theme, alert.tone) : null;
  const border =
    model.phase === 'saved'
      ? alertColor
        ? withAlpha(alertColor, 0.34)
        : nextMonth !== null
          ? withAlpha(theme.palette.acc, 0.34)
          : withAlpha(theme.colors.accentMint, 0.28)
      : model.phase === 'failed'
        ? withAlpha(theme.colors.accentCoral, 0.32)
        : model.phase === 'incomplete'
          ? withAlpha(theme.colors.accentAmber, 0.34)
          : withAlpha(theme.palette.acc, 0.26);

  const nudge =
    model.phase === 'failed'
      ? theme.colors.accentCoral
      : model.phase === 'incomplete'
        ? theme.colors.accentAmber
        : null;

  return (
    <Animated.View
      entering={FadeInDown.duration(240).easing(Easing.out(Easing.cubic))}
      exiting={FadeOutDown.duration(180)}
      style={{ position: 'absolute', left: 16, right: 16, bottom, zIndex: 4 }}
    >
      <Animated.View
        {...swipe.panHandlers}
        // The app's surfaces are translucent; this one floats over the Home list,
        // so it sits on the page colour and the list never shows through.
        style={[{ borderRadius: 29, backgroundColor: theme.colors.bgBase }, dragStyle]}
      >
        <Animated.View
          accessible
          accessibilityRole={tappable ? 'button' : undefined}
          accessibilityLiveRegion="polite"
          onAccessibilityTap={tappable ? onOpen : undefined}
          onAccessibilityEscape={() => dismissRef.current()}
          style={[
            {
              minHeight: 52,
              borderRadius: 29,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 8,
              paddingLeft: 14,
              paddingRight: 6,
              backgroundColor: theme.colors.bgElevated,
              borderWidth: 1,
              borderColor: border,
              shadowColor: '#000',
              shadowOpacity: mode === 'dark' ? 0.55 : 0.12,
              shadowRadius: 22,
              shadowOffset: { width: 0, height: 14 },
              elevation: 10,
            },
            pressStyle,
          ]}
        >
          {model.phase === 'thinking' ? (
            <>
              <Breathing />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                  {t('expenses.quick.result.thinking')}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 14.5, marginTop: 1 }}>
                  «{model.phrase}»
                </Text>
              </View>
              <View style={{ width: 8 }} />
            </>
          ) : model.phase === 'hint' ? (
            <>
              <Icon name="microphone" size={17} stroke={1.9} color={theme.palette.acc2} />
              <Text
                color={theme.colors.textSecondary}
                style={{ flex: 1, fontSize: 13.5, lineHeight: 19, paddingRight: 8 }}
              >
                {model.title}
              </Text>
            </>
          ) : (
            <>
              {model.phase === 'saved' ? (
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: withAlpha(theme.colors.accentMint, 0.16),
                  }}
                >
                  <Icon
                    name="check"
                    size={12}
                    stroke={3}
                    color={theme.colors.accentMint}
                  />
                </View>
              ) : (
                <View style={{ width: 22, height: 22, alignItems: 'center' }}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      marginTop: 7,
                      borderRadius: 4,
                      backgroundColor: nudge ?? theme.colors.textTertiary,
                    }}
                  />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                  <Text
                    numberOfLines={model.phase === 'failed' ? 2 : 1}
                    style={{
                      flexShrink: model.phase === 'queued' ? 0 : 1,
                      fontSize: 14.5,
                      fontWeight: '500',
                    }}
                  >
                    {model.title}
                  </Text>
                  {model.phase === 'queued' ? (
                    <Text
                      numberOfLines={1}
                      color={theme.colors.textSecondary}
                      style={{ flexShrink: 1, fontSize: 13 }}
                    >
                      {model.detail}
                    </Text>
                  ) : null}
                  {model.phase === 'saved' && model.amount ? (
                    <Text
                      tabular
                      color={
                        model.income ? theme.colors.accentMint : theme.colors.textPrimary
                      }
                      style={{ fontSize: 14.5, fontWeight: '500' }}
                    >
                      {model.amount}
                    </Text>
                  ) : null}
                </View>
                {model.phase === 'saved' ? (
                  alert && alertColor ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: alertColor,
                        }}
                      />
                      <Text
                        numberOfLines={1}
                        color={alertColor}
                        style={{ flexShrink: 1, fontSize: 12.5 }}
                      >
                        {t(`topes.result.${alert.tone}`, { name: alert.name })}
                        {alert.more > 0
                          ? ` · ${t('topes.result.more', { count: alert.more })}`
                          : ''}
                      </Text>
                    </View>
                  ) : nextMonth !== null ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={onUnmark}
                      hitSlop={{ top: 6, bottom: 6 }}
                      style={({ pressed }) => ({
                        alignSelf: 'flex-start',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <Icon
                        name="calendar"
                        size={12}
                        stroke={2.2}
                        color={theme.palette.acc2}
                      />
                      <Text
                        numberOfLines={1}
                        color={theme.palette.acc2}
                        style={{ flexShrink: 1, fontSize: 12.5 }}
                      >
                        {nextMonth}
                      </Text>
                      <Icon
                        name="chevron-down"
                        size={10}
                        stroke={2.6}
                        color={theme.palette.acc2}
                      />
                    </Pressable>
                  ) : null
                ) : (
                  <Text
                    numberOfLines={1}
                    color={theme.colors.textSecondary}
                    style={{ fontSize: 12.5 }}
                  >
                    {model.meta}
                  </Text>
                )}
              </View>

              <View
                style={{
                  width: 1,
                  height: 26,
                  backgroundColor: theme.colors.borderSubtle,
                }}
              />

              {model.phase === 'saved' || model.phase === 'queued' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={onUndo}
                  hitSlop={6}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    justifyContent: 'center',
                    paddingHorizontal: 10,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    color={theme.palette.acc2}
                    style={{ fontSize: 13.5, fontWeight: '500' }}
                  >
                    {t('movements.actions.undo')}
                  </Text>
                </Pressable>
              ) : (
                <View
                  style={{
                    minHeight: 44,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                  }}
                >
                  <Text
                    color={nudge ?? theme.colors.textSecondary}
                    style={{ fontSize: 13.5, fontWeight: '500' }}
                  >
                    {model.phase === 'failed'
                      ? model.action
                      : t('expenses.quick.result.complete')}
                  </Text>
                  <Icon
                    name="chevron-right"
                    size={13}
                    stroke={2.2}
                    color={nudge ?? theme.colors.textSecondary}
                  />
                </View>
              )}
            </>
          )}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** The app's idle motion, for the seconds the agent is reading. */
function Breathing() {
  const { theme } = useTheme();
  const pulse = useSharedValue(0.6);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.6, { duration: 650, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.9 + pulse.value * 0.1 }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: 30,
          height: 30,
          borderRadius: 15,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(theme.palette.acc, 0.16),
        },
        style,
      ]}
    >
      <Icon name="sparkles" size={15} stroke={1.9} color={theme.palette.acc2} />
    </Animated.View>
  );
}
