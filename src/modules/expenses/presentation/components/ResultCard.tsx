import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Pressable, View } from 'react-native';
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

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { CapBar } from '@/modules/budgets/presentation/components/CapBar';
import { toneColor } from '@/modules/budgets/presentation/components/capTone';
import type { CapTone } from '@/modules/budgets/presentation/utils/caps';

/** One cap an expense counted in, already worded: the card only draws it. */
export type ResultCap = {
  id: string;
  name: string;
  kindLabel: string;
  /** «$ 120.000» — what is left, negative once over. */
  left: string;
  used: number;
  pace: number;
  tone: CapTone;
  line: string;
};

export type ResultCardModel =
  | { phase: 'thinking'; phrase: string }
  | {
      phase: 'saved';
      title: string;
      amount: string;
      income: boolean;
      meta: string;
      /** The caps it counted in; empty or absent leaves the card as it was. */
      caps?: ResultCap[];
    }
  | { phase: 'incomplete'; title: string; meta: string }
  | { phase: 'failed'; title: string; meta: string; action: string }
  | { phase: 'hint'; title: string };

/** Long enough to read and reach «Deshacer»; short enough to stay out of the way. */
const LINGER_MS: Record<ResultCardModel['phase'], number | null> = {
  thinking: null,
  saved: 5000,
  incomplete: 9000,
  failed: 8000,
  hint: 2800,
};

type Props = {
  /** Changes with every capture, so a timer armed for one never closes the next. */
  id: number;
  model: ResultCardModel;
  bottom: number;
  onOpen: () => void;
  onUndo: () => void;
  onDismiss: () => void;
};

/**
 * What became of a capture, floating over the tabs.
 *
 * The capture never makes you wait on a screen: the words leave, this card says
 * «anotando…», and a beat later it says what was saved — with the one button
 * you might need, «Deshacer». A tap opens the list to correct it; a flick down
 * puts it away. It is a receipt, not a question.
 */
export function ResultCard({ id, model, bottom, onOpen, onUndo, onDismiss }: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const dragY = useSharedValue(0);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  const hasCaps = model.phase === 'saved' && (model.caps?.length ?? 0) > 0;
  useEffect(() => {
    const linger = hasCaps ? 8000 : LINGER_MS[model.phase];
    if (linger === null) return;
    const timer = setTimeout(() => dismissRef.current(), linger);
    return () => clearTimeout(timer);
  }, [id, model.phase, hasCaps]);

  const swipe = useMemo(
    () =>
      PanResponder.create({
        // Capture: the card's own Pressable holds the touch, and a flick down
        // has to win it from there.
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          dragY.value = Math.max(g.dy, 0);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 36 || g.vy > 0.6) {
            dismissRef.current();
            return;
          }
          dragY.value = withSpring(0);
        },
        onPanResponderTerminate: () => {
          dragY.value = withSpring(0);
        },
      }),
    [dragY],
  );

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }],
    opacity: 1 - Math.min(dragY.value / 120, 0.6),
  }));

  const border =
    model.phase === 'saved'
      ? withAlpha(theme.colors.accentMint, 0.3)
      : model.phase === 'failed'
        ? withAlpha(theme.colors.accentCoral, 0.32)
        : model.phase === 'incomplete'
          ? withAlpha(theme.colors.accentAmber, 0.34)
          : withAlpha(theme.palette.acc, 0.26);

  const tappable = model.phase !== 'thinking' && model.phase !== 'hint';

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
        style={[{ borderRadius: 24, backgroundColor: theme.colors.bgBase }, dragStyle]}
      >
        <Pressable
          accessibilityRole={tappable ? 'button' : undefined}
          accessibilityLiveRegion="polite"
          disabled={!tappable}
          onPress={onOpen}
          style={({ pressed }) => ({
            borderRadius: 24,
            backgroundColor: theme.colors.bgElevated,
            borderWidth: 1,
            borderColor: border,
            shadowColor: '#000',
            shadowOpacity: mode === 'dark' ? 0.55 : 0.12,
            shadowRadius: 22,
            shadowOffset: { width: 0, height: 14 },
            elevation: 10,
            transform: [{ scale: pressed ? 0.985 : 1 }],
          })}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 62,
              paddingVertical: 13,
              paddingLeft: 16,
              paddingRight: 6,
            }}
          >
            {model.phase === 'thinking' ? (
              <>
                <Breathing />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                    {t('expenses.quick.result.thinking')}
                  </Text>
                  <Text numberOfLines={1} style={{ fontSize: 15, marginTop: 2 }}>
                    «{model.phrase}»
                  </Text>
                </View>
                <View style={{ width: 10 }} />
              </>
            ) : model.phase === 'hint' ? (
              <>
                <Icon
                  name="microphone"
                  size={17}
                  stroke={1.9}
                  color={theme.palette.acc2}
                />
                <Text
                  color={theme.colors.textSecondary}
                  style={{ flex: 1, fontSize: 13.5, lineHeight: 19, paddingRight: 10 }}
                >
                  {model.title}
                </Text>
              </>
            ) : (
              <>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text
                      numberOfLines={model.phase === 'failed' ? 2 : 1}
                      style={{ flex: 1, fontSize: 15, fontWeight: '500' }}
                    >
                      {model.title}
                    </Text>
                    {model.phase === 'saved' ? (
                      <Text
                        tabular
                        color={
                          model.income
                            ? theme.colors.accentMint
                            : theme.colors.textPrimary
                        }
                        style={{ fontSize: 15, fontWeight: '500' }}
                      >
                        {model.amount}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    color={theme.colors.textSecondary}
                    style={{ fontSize: 12.5, marginTop: 3 }}
                  >
                    {model.meta}
                  </Text>
                </View>

                <View
                  style={{
                    width: 1,
                    alignSelf: 'stretch',
                    backgroundColor: theme.colors.borderSubtle,
                  }}
                />

                {model.phase === 'saved' ? (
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
                      style={{ fontSize: 13, fontWeight: '500' }}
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
                      color={
                        model.phase === 'failed'
                          ? theme.colors.accentCoral
                          : theme.colors.accentAmber
                      }
                      style={{ fontSize: 13, fontWeight: '500' }}
                    >
                      {model.phase === 'failed'
                        ? model.action
                        : t('expenses.quick.result.complete')}
                    </Text>
                    <Icon
                      name="chevron-right"
                      size={13}
                      stroke={2.2}
                      color={
                        model.phase === 'failed'
                          ? theme.colors.accentCoral
                          : theme.colors.accentAmber
                      }
                    />
                  </View>
                )}
              </>
            )}
          </View>
          {model.phase === 'saved' && model.caps && model.caps.length > 0 ? (
            <CapsBlock caps={model.caps} />
          ) : null}
        </Pressable>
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
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(theme.palette.acc, 0.16),
        },
        style,
      ]}
    >
      <Icon name="sparkles" size={16} stroke={1.9} color={theme.palette.acc2} />
    </Animated.View>
  );
}

/** «CONTÓ EN 2 TOPES»: what the expense just did to each cap it counted in. */
function CapsBlock({ caps }: { caps: ResultCap[] }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderSubtle,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 12,
        gap: 10,
      }}
    >
      <Text
        color={theme.colors.textTertiary}
        style={{ fontSize: 10.5, letterSpacing: 2 }}
      >
        {t('topes.result.title', { count: caps.length }).toUpperCase()}
      </Text>
      {caps.map((cap) => (
        <View key={cap.id} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontSize: 13.5, fontWeight: '500' }}
            >
              {cap.name}
              <Text color={theme.colors.textTertiary} style={{ fontSize: 12 }}>
                {` · ${cap.kindLabel}`}
              </Text>
            </Text>
            <Text
              tabular
              color={
                cap.tone === 'ok'
                  ? theme.colors.textSecondary
                  : toneColor(theme, cap.tone)
              }
              style={{ fontSize: 12.5 }}
            >
              {t('topes.result.left')} {cap.left}
            </Text>
          </View>
          <CapBar used={cap.used} pace={cap.pace} tone={cap.tone} height={4} />
          <Text
            tabular
            color={
              cap.tone === 'ok' ? theme.colors.textTertiary : toneColor(theme, cap.tone)
            }
            style={{ fontSize: 11.5 }}
          >
            {cap.line}
          </Text>
        </View>
      ))}
    </View>
  );
}
