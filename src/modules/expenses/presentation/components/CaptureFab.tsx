import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Icon, Text } from '@/shared/presentation/components';
import {
  selectFabCompact,
  useCaptureFabCompact,
} from '@/shared/presentation/hooks/useCaptureFab';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { HoldState } from '../hooks/useQuickCapture';

/** Long enough that a tap never records, short enough to feel immediate. */
const HOLD_MS = 220;
/** How far left the thumb travels before letting go means «cancel». */
const CANCEL_DX = 72;
/** The pill's height, and its width once the word is folded away. */
export const FAB_SIZE = 58;
const ORB = 44;
/** Room the word «Anotar» takes; folded to zero over a list or while held. */
const LABEL_WIDTH = 82;
/** 76px while held, as in the design — scaled so it grows from its centre. */
export const FAB_HELD_SIZE = 76;
const HELD_SCALE = FAB_HELD_SIZE / FAB_SIZE;
const FOLD = { duration: 180 };
const SPRING = { damping: 16, stiffness: 260, mass: 0.6 };

type Props = {
  bottom: number;
  hold: HoldState;
  onTap: () => void;
  onHoldStart: () => void;
  onCancelArmed: (armed: boolean) => void;
  onHoldEnd: (cancel: boolean) => void;
};

/**
 * «Anotar»: a microphone with its name on it.
 *
 * It says what it is for — a + did not say it listens. Over a list the word
 * folds away so the amounts on the right stay readable, and while held it folds
 * too: the capsule behind it (the hold overlay) carries the instructions.
 *
 * Tap it and the capture screen opens already listening. Hold it and you are
 * talking: let go to save, slide left to cancel — the gesture of a voice note,
 * so it needs no teaching. Registering an expense becomes one press.
 *
 * Built on the PanResponder rather than a gesture library because the app has no
 * gesture root, and a hold is two events and a timer.
 */
export function CaptureFab({
  bottom,
  hold,
  onTap,
  onHoldStart,
  onCancelArmed,
  onHoldEnd,
}: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();

  const scale = useSharedValue(1);
  const shiftX = useSharedValue(0);
  const compact = useCaptureFabCompact(selectFabCompact);
  const folded = compact || hold !== 'idle';
  const label = useSharedValue(folded ? 0 : 1);

  const handlers = useRef({ onTap, onHoldStart, onCancelArmed, onHoldEnd });
  handlers.current = { onTap, onHoldStart, onCancelArmed, onHoldEnd };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holding = useRef(false);
  const armed = useRef(false);

  const responder = useMemo(() => {
    const finish = (interrupted: boolean) => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
        scale.value = withSpring(1, SPRING);
        if (!interrupted) handlers.current.onTap();
        return;
      }
      if (holding.current) {
        holding.current = false;
        handlers.current.onHoldEnd(interrupted || armed.current);
      }
      shiftX.value = withSpring(0, SPRING);
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // While talking the thumb belongs to the +: a scroll underneath must not
      // steal it and drop the words.
      onPanResponderTerminationRequest: () => !holding.current,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        scale.value = withSpring(0.92, SPRING);
        timer.current = setTimeout(() => {
          timer.current = null;
          holding.current = true;
          armed.current = false;
          handlers.current.onHoldStart();
        }, HOLD_MS);
      },
      onPanResponderMove: (_, gesture) => {
        if (!holding.current) return;
        // The orb follows the thumb a little, the way a voice note's mic does.
        shiftX.value = Math.max(Math.min(gesture.dx, 0), -CANCEL_DX * 1.3) * 0.55;
        const next = gesture.dx < -CANCEL_DX;
        if (next !== armed.current) {
          armed.current = next;
          handlers.current.onCancelArmed(next);
        }
      },
      onPanResponderRelease: () => finish(false),
      onPanResponderTerminate: () => finish(true),
    });
  }, [scale, shiftX]);

  useEffect(() => {
    scale.value = withSpring(hold === 'idle' ? 1 : HELD_SCALE, SPRING);
    if (hold === 'idle') shiftX.value = withSpring(0, SPRING);
  }, [hold, scale, shiftX]);

  useEffect(() => {
    label.value = withTiming(folded ? 0 : 1, FOLD);
  }, [folded, label]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shiftX.value }, { scale: scale.value }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    width: label.value * LABEL_WIDTH,
    opacity: label.value,
  }));

  const cancel = hold === 'cancel';
  const held = hold !== 'idle';
  const edge = cancel ? theme.colors.accentCoral : theme.palette.acc;

  return (
    <Animated.View
      {...responder.panHandlers}
      accessibilityRole="button"
      accessibilityLabel={t('expenses.quick.fab')}
      accessibilityHint={t('expenses.quick.fabHint')}
      style={[
        {
          position: 'absolute',
          right: 14,
          bottom,
          height: FAB_SIZE,
          minWidth: FAB_SIZE,
          paddingHorizontal: (FAB_SIZE - ORB) / 2 - 1,
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: FAB_SIZE / 2,
          borderWidth: 1,
          borderColor: withAlpha(edge, held ? 0.5 : 0.34),
          backgroundColor: theme.colors.bgSheet,
          // A plain dark shadow: the button sits on the page, it does not glow.
          shadowColor: '#000',
          shadowOpacity: mode === 'dark' ? 0.5 : 0.16,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
          zIndex: 6,
        },
        orbStyle,
      ]}
    >
      <View
        style={{
          width: ORB,
          height: ORB,
          borderRadius: ORB / 2,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* A whole disc, lit from above. The glass orb fades to nothing at its
            top, which on this dark pill read as a circle with a bite out of it. */}
        <Svg width={ORB} height={ORB} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="fab-disc" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.palette.orb2} />
              <Stop offset="1" stopColor={theme.palette.orb3} />
            </LinearGradient>
          </Defs>
          <Circle cx={ORB / 2} cy={ORB / 2} r={ORB / 2} fill="url(#fab-disc)" />
        </Svg>
        <Icon name={cancel ? 'x' : 'microphone'} size={20} stroke={2} color="#FFFFFF" />
      </View>
      <Animated.View style={[{ overflow: 'hidden' }, labelStyle]}>
        <Text
          numberOfLines={1}
          style={{ width: LABEL_WIDTH, paddingLeft: 10, fontSize: 15, fontWeight: '500' }}
        >
          {t('expenses.quick.fabLabel')}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
