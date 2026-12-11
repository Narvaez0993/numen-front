import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

type Props = {
  count: number;
  index: number;
  /** 0..1 of the CURRENT story — animated on the UI thread by the player. */
  progress: SharedValue<number>;
};

/** The segments on top: done ones full, future ones empty, the live one fed by
 *  the player's clock without a single JS frame. */
export function StoryProgress({ count, index, progress }: Props) {
  const { theme } = useTheme();
  const track = withAlpha(theme.colors.textPrimary, 0.2);
  const fill = theme.colors.textPrimary;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: count, now: index + 1 }}
      style={{ flexDirection: 'row', gap: 4 }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 3,
            borderRadius: 2,
            backgroundColor: track,
            overflow: 'hidden',
          }}
        >
          {i < index ? <View style={{ flex: 1, backgroundColor: fill }} /> : null}
          {i === index ? <LiveFill progress={progress} color={fill} /> : null}
        </View>
      ))}
    </View>
  );
}

function LiveFill({ progress, color }: { progress: SharedValue<number>; color: string }) {
  const animated = useAnimatedStyle(() => ({
    width: `${Math.min(1, Math.max(0, progress.value)) * 100}%`,
  }));
  return <Animated.View style={[{ height: '100%', backgroundColor: color }, animated]} />;
}
