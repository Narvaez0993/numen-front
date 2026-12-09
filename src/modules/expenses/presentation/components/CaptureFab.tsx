import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/shared/presentation/components';
import { Orb } from '@/shared/presentation/components/Orb';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { HoldState } from '../hooks/useQuickCapture';

/** Long enough that a tap never records, short enough to feel immediate. */
const HOLD_MS = 220;
/** How far left the thumb travels before letting go means «cancel». */
const CANCEL_DX = 72;
const SIZE = 60;
/** 76px while held, as in the design — scaled so it grows from its centre. */
const HELD_SCALE = 76 / SIZE;
const SPRING = { damping: 16, stiffness: 260, mass: 0.6 };

type Props = {
  bottom: number;
  hold: HoldState;
  /** 0..1 input volume — the rings breathe with the voice. */
  level: number;
  onTap: () => void;
  onHoldStart: () => void;
  onCancelArmed: (armed: boolean) => void;
  onHoldEnd: (cancel: boolean) => void;
};

/**
 * The +, which is also the microphone.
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
  level,
  onTap,
  onHoldStart,
  onCancelArmed,
  onHoldEnd,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const scale = useSharedValue(1);
  const shiftX = useSharedValue(0);
  const ring = useSharedValue(0);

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
    ring.value = withTiming(hold === 'idle' ? 0 : 1 + level * 0.35, { duration: 120 });
  }, [hold, level, ring]);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shiftX.value }, { scale: scale.value }],
  }));
  const innerRing = useAnimatedStyle(() => ({
    opacity: Math.min(ring.value, 1),
    transform: [{ scale: 0.9 + ring.value * 0.1 }],
  }));
  const outerRing = useAnimatedStyle(() => ({
    opacity: Math.min(ring.value, 1),
    transform: [{ scale: 0.84 + ring.value * 0.16 }],
  }));

  const cancel = hold === 'cancel';
  const ringColor = cancel ? theme.colors.accentCoral : theme.palette.acc;

  return (
    <Animated.View
      {...responder.panHandlers}
      accessibilityRole="button"
      accessibilityLabel={t('expenses.quick.fab')}
      accessibilityHint={t('expenses.quick.fabHint')}
      style={[
        {
          position: 'absolute',
          right: 12,
          bottom,
          width: SIZE,
          height: SIZE,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 6,
        },
        orbStyle,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: SIZE + 52 / HELD_SCALE,
            height: SIZE + 52 / HELD_SCALE,
            borderRadius: SIZE,
            backgroundColor: withAlpha(ringColor, 0.07),
          },
          outerRing,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: SIZE + 24 / HELD_SCALE,
            height: SIZE + 24 / HELD_SCALE,
            borderRadius: SIZE,
            backgroundColor: withAlpha(ringColor, 0.16),
          },
          innerRing,
        ]}
      />
      <View
        style={{
          borderRadius: SIZE / 2,
          shadowColor: theme.palette.acc,
          shadowOpacity: hold === 'idle' ? 0 : 0.55,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        }}
      >
        <Orb size={SIZE}>
          <Icon
            name={cancel ? 'x' : hold === 'idle' ? 'plus' : 'microphone'}
            size={hold === 'idle' ? 24 : 22}
            stroke={2}
            color="#FFFFFF"
          />
        </Orb>
      </View>
    </Animated.View>
  );
}
