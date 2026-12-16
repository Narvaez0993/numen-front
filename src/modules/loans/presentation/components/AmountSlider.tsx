import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { useTheme } from '@/shared/presentation/theme';

const THUMB = 28;

/** Drag to pick an amount between 0 and `max`, in steps. */
export function AmountSlider({
  value,
  max,
  step,
  onChange,
  label,
}: {
  value: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  const pick = (x: number) => {
    if (width <= 0) return;
    const raw = (Math.min(width, Math.max(0, x)) / width) * max;
    onChange(Math.round(raw / step) * step);
  };
  const drag = Gesture.Pan()
    .minDistance(0)
    .onBegin((event) => {
      runOnJS(pick)(event.x);
    })
    .onUpdate((event) => {
      runOnJS(pick)(event.x);
    });

  return (
    <GestureDetector gesture={drag}>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max, now: value }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ height: 44, justifyContent: 'center' }}
      >
        <View
          style={{ height: 4, borderRadius: 2, backgroundColor: theme.colors.bgElevated }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            width: share * width,
            height: 4,
            borderRadius: 2,
            backgroundColor: theme.palette.acc,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: Math.min(
              Math.max(0, share * width - THUMB / 2),
              Math.max(0, width - THUMB),
            ),
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: theme.colors.textPrimary,
          }}
        />
      </View>
    </GestureDetector>
  );
}
