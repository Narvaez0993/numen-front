import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

/**
 * Home's one line about payments the app read and nobody checked.
 *
 * It is plain text under the month's sentence, with no box around it: the bell
 * carries the count for whoever misses it, and a box here pushed the month off
 * the screen.
 */
export function DetectedBar({ count, onPress }: { count: number; onPress: () => void }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  if (count === 0) return null;

  return (
    <Pressable
      testID="detected-bar"
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4, right: 12 }}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.palette.acc,
        }}
      />
      <Text style={{ fontSize: 14, fontWeight: '500' }} color={theme.palette.acc3}>
        {t('detected.bar', { count })}
      </Text>
      <Icon name="chevron-right" size={13} stroke={2} color={theme.palette.acc3} />
    </Pressable>
  );
}
