import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { mixColors } from '@/shared/presentation/theme/mixColors';
import { modeColors, palettes } from '@/shared/presentation/theme/tokens';

/**
 * The violet of the cards — the mode card and the three share cards. They are
 * objects, not screens: the same in night and day, so their tones are fixed, and
 * every one of them comes from the palette (deepened toward the night's ink where
 * the boards go darker than the palette has).
 */
const NIGHT = modeColors.dark.bgBase;
const deep = (hex: string, amount: number) => mixColors(hex, NIGHT, amount);

export const CARD_TONES = {
  /** What reads on the violet: the orb's ink. */
  ink: palettes.dark.orbInk,
  mode: {
    stops: [
      palettes.dark.au1,
      palettes.light.acc,
      deep(palettes.light.acc3, 0.75),
    ] as const,
    glow: palettes.dark.au2,
  },
  line: {
    stops: [palettes.light.acc, deep(palettes.light.acc3, 0.55)] as const,
    blooms: [
      mixColors(palettes.dark.au1, palettes.dark.orb2, 0.6),
      palettes.dark.au3,
    ] as const,
  },
  top: {
    stops: [
      mixColors(palettes.light.acc, palettes.dark.au2, 0.6),
      deep(palettes.light.acc3, 0.7),
    ] as const,
    blooms: [palettes.dark.au2, palettes.dark.orb3] as const,
  },
  poster: {
    stops: [palettes.dark.acc3, palettes.dark.acc] as const,
    blooms: [palettes.dark.orbInk, palettes.dark.orb2] as const,
    ink: deep(palettes.light.acc3, 0.55),
  },
  /** The little orb beside «deshka». */
  orb: [palettes.dark.orbInk, palettes.dark.acc, palettes.dark.orb3] as const,
};

export type Bloom = {
  color: string;
  /** Centre and radii as fractions of the card, like CSS `at 0% 0%`. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  strength?: number;
};

/**
 * A card's paint: a linear gradient top-to-bottom (slightly slanted, as the
 * boards' 160–200deg) with soft radial blooms over it. Laid under the content.
 */
export function CardPaint({
  stops,
  blooms = [],
  slant = 0.2,
}: {
  stops: readonly string[];
  blooms?: Bloom[];
  slant?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    // The canvas sits in an absolute wrapper and fills it by percentage. A percentage
    // on the Svg itself resolves against the card's content box, so with the card's
    // 22 px padding the paint stopped short of its right and bottom edges.
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient
            id={`paint-${id}`}
            x1={0.5 - slant}
            y1="0"
            x2={0.5 + slant}
            y2="1"
          >
            {stops.map((color, k) => (
              <Stop
                key={k}
                offset={stops.length === 1 ? 0 : k / (stops.length - 1)}
                stopColor={color}
              />
            ))}
          </LinearGradient>
          {blooms.map((bloom, k) => (
            <RadialGradient
              key={k}
              id={`bloom-${id}-${k}`}
              cx={bloom.cx}
              cy={bloom.cy}
              rx={bloom.rx}
              ry={bloom.ry}
              fx={bloom.cx}
              fy={bloom.cy}
            >
              <Stop
                offset="0"
                stopColor={bloom.color}
                stopOpacity={bloom.strength ?? 1}
              />
              <Stop offset="1" stopColor={bloom.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#paint-${id})`} />
        {blooms.map((_, k) => (
          <Rect
            key={k}
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill={`url(#bloom-${id}-${k})`}
          />
        ))}
      </Svg>
    </View>
  );
}
