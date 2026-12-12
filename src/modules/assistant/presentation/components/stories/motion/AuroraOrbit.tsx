import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/shared/presentation/theme';

/** The boards draw on a 390 × 844 phone; positions scale from there. */
const BOARD_W = 390;
const BOARD_H = 844;
/** Every blob is drawn this big and scaled down, so a size change is a transform. */
const BLOB = 560;

type Place = { cx: number; cy: number; r: number; size: number; alpha: number };

/**
 * The three blobs and where each stands in the five arrangements the boards use
 * (`aurora(variant)` in the generator). A blob a variant does not have keeps its
 * last place and fades out, so moving between stories is a drift, not a cut.
 */
const SLOTS: {
  tone: 'violet' | 'magenta' | 'blue';
  seconds: number;
  reverse: boolean;
  places: (Place | null)[];
}[] = [
  {
    tone: 'violet',
    seconds: 24,
    reverse: false,
    places: [
      { cx: 120, cy: 300, r: 170, size: 560, alpha: 0.55 },
      { cx: 320, cy: 120, r: 140, size: 520, alpha: 0.42 },
      { cx: 60, cy: 760, r: 150, size: 560, alpha: 0.38 },
      { cx: 20, cy: 120, r: 130, size: 520, alpha: 0.36 },
      { cx: 90, cy: 800, r: 140, size: 520, alpha: 0.34 },
    ],
  },
  {
    tone: 'magenta',
    seconds: 30,
    reverse: true,
    places: [
      { cx: 300, cy: 120, r: 120, size: 420, alpha: 0.32 },
      null,
      { cx: 380, cy: 200, r: 110, size: 380, alpha: 0.2 },
      { cx: 340, cy: 680, r: 140, size: 480, alpha: 0.24 },
      null,
    ],
  },
  {
    tone: 'blue',
    seconds: 28,
    reverse: false,
    places: [
      { cx: 260, cy: 760, r: 150, size: 480, alpha: 0.3 },
      { cx: 40, cy: 620, r: 120, size: 420, alpha: 0.22 },
      null,
      null,
      { cx: 380, cy: 40, r: 140, size: 460, alpha: 0.24 },
    ],
  },
];

/** The last place a slot had at or before `variant`, for the ones it skips. */
function placeFor(places: (Place | null)[], variant: number): Place {
  for (let k = 0; k < places.length; k += 1) {
    const place = places[(variant - k + places.length) % places.length];
    if (place) return place;
  }
  return { cx: 0, cy: 0, r: 0, size: BLOB, alpha: 0 };
}

const DRIFT = { duration: 1800, easing: Easing.inOut(Easing.cubic) };

function Blob({
  color,
  place,
  shown,
  seconds,
  reverse,
  still,
  sx,
  sy,
  id,
}: {
  color: string;
  place: Place;
  shown: boolean;
  seconds: number;
  reverse: boolean;
  still: boolean;
  sx: number;
  sy: number;
  id: string;
}) {
  const turn = useSharedValue(0);
  const cx = useSharedValue(place.cx * sx);
  const cy = useSharedValue(place.cy * sy);
  const r = useSharedValue(place.r);
  const scale = useSharedValue(place.size / BLOB);
  const alpha = useSharedValue(shown ? place.alpha : 0);

  // The orbit itself: started once, never restarted while the player lives.
  useEffect(() => {
    if (still) return;
    turn.value = withRepeat(
      withTiming(reverse ? -360 : 360, {
        duration: seconds * 1000,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
    return () => cancelAnimation(turn);
  }, [still, seconds, reverse, turn]);

  // A new story moves the blob, smoothly, from wherever it is in its orbit.
  const { cx: px, cy: py, r: pr, size: psize, alpha: palpha } = place;
  useEffect(() => {
    const go = (value: number) => (still ? value : withTiming(value, DRIFT));
    cx.value = go(px * sx);
    cy.value = go(py * sy);
    r.value = go(pr);
    scale.value = go(psize / BLOB);
    alpha.value = go(shown ? palpha : 0);
  }, [px, py, pr, psize, palpha, shown, still, sx, sy, cx, cy, r, scale, alpha]);

  const pivot = useAnimatedStyle(() => ({
    opacity: alpha.value,
    transform: [
      { translateX: cx.value },
      { translateY: cy.value },
      { rotate: `${turn.value}deg` },
    ],
  }));
  const body = useAnimatedStyle(() => ({
    transform: [{ translateX: r.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }, pivot]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: -BLOB / 2,
            top: -BLOB / 2,
            width: BLOB,
            height: BLOB,
          },
          body,
        ]}
      >
        <Svg width={BLOB} height={BLOB}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={1} />
              <Stop offset="0.66" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={BLOB / 2} cy={BLOB / 2} r={BLOB / 2} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The stories' background: violet light that orbits slowly behind everything —
 * the one thing on screen that does NOT restart with each story. It lives above
 * the slides in the tree (one instance for the whole player) and only drifts to a
 * new arrangement when the story changes.
 *
 * The boards add film grain on top; react-native-svg has no turbulence filter,
 * so the grain is left out.
 */
export function AuroraOrbit({
  variant,
  still = false,
}: {
  variant: number;
  still?: boolean;
}) {
  const { theme } = useTheme();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const sx = width / BOARD_W;
  const sy = height / BOARD_H;
  // Paper is light: the same blobs at full strength would stain it.
  const strength = theme.mode === 'dark' ? 1 : 0.55;
  const tones = {
    violet: theme.palette.orb3,
    magenta: theme.palette.au2,
    blue: theme.palette.au3,
  };

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {SLOTS.map((slot, k) => {
        const place = placeFor(slot.places, variant);
        return (
          <Blob
            key={slot.tone}
            id={`aurora-orbit-${k}`}
            color={tones[slot.tone]}
            place={{ ...place, alpha: place.alpha * strength }}
            shown={slot.places[variant] !== null}
            seconds={slot.seconds}
            reverse={slot.reverse}
            still={still || reduced}
            sx={sx}
            sy={sy}
          />
        );
      })}
    </View>
  );
}
