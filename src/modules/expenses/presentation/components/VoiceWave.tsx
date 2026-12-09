import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

/** Resting heights, from the design. Silence still looks like the mockup. */
const RESTS = [0.36, 0.8, 1, 0.62, 0.92, 0.44, 0.74, 0.3, 0.58, 0.4, 0.7, 0.34];

type Props = {
  /** 0..1 input volume. */
  level: number;
  /** Bars drawn in the coral of «suelta para cancelar». */
  tone?: 'accent' | 'cancel';
  height?: number;
};

/**
 * The wave of a recording, driven by real input volume.
 *
 * Thin bars with air between them, centred: it is what a voice memo looks like
 * in every messaging app, so it reads as «I am recording you» without a word.
 * A looping animation would say the same whether or not anything was heard;
 * this one only moves when you speak.
 */
export function VoiceWave({ level, tone = 'accent', height = 26 }: Props) {
  return (
    <View
      style={{
        flex: 1,
        height,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
      }}
    >
      {RESTS.map((rest, index) => (
        <Bar key={index} rest={rest} index={index} level={level} tone={tone} />
      ))}
    </View>
  );
}

function Bar({
  rest,
  index,
  level,
  tone,
}: {
  rest: number;
  index: number;
  level: number;
  tone: 'accent' | 'cancel';
}) {
  const { theme } = useTheme();
  const scale = useSharedValue(rest);

  // Neighbours must not move as one block: offsetting each by its position
  // turns a single volume reading into something that looks like sound.
  const swing = 0.35 + 0.65 * Math.abs(Math.sin(index * 1.7));
  scale.value = withTiming(Math.min(rest * 0.55 + level * swing + 0.12, 1), {
    duration: 110,
  });

  const style = useAnimatedStyle(() => ({ height: `${scale.value * 100}%` }));
  const color = tone === 'cancel' ? theme.colors.accentCoral : theme.palette.acc;

  return (
    <Animated.View
      style={[
        {
          width: 3,
          borderRadius: 2,
          backgroundColor: withAlpha(color, 0.6 + rest * 0.3),
        },
        style,
      ]}
    />
  );
}
