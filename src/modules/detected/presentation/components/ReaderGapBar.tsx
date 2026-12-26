import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

/**
 * Home's one line when the phone had Deshka closed for a long stretch.
 *
 * It is the same plain line as the payments one, because it is about the same
 * thing: a payment may be missing. Tapping it goes to where it is fixed; the
 * cross puts it away until it happens again.
 */
export function ReaderGapBar({
  onPress,
  onDismiss,
}: {
  onPress: () => void;
  onDismiss: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        testID="reader-gap-bar"
        accessibilityRole="button"
        onPress={onPress}
        hitSlop={{ top: 4, bottom: 4 }}
        style={({ pressed }) => ({
          flexShrink: 1,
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
        <Text
          style={{ flexShrink: 1, fontSize: 14, fontWeight: '500' }}
          color={theme.palette.acc3}
        >
          {t('detected.gap.bar')}
        </Text>
        <Icon name="chevron-right" size={13} stroke={2} color={theme.palette.acc3} />
      </Pressable>
      <Pressable
        testID="reader-gap-dismiss"
        accessibilityRole="button"
        accessibilityLabel={t('detected.gap.dismiss')}
        onPress={onDismiss}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="x" size={14} stroke={2} color={theme.colors.textTertiary} />
      </Pressable>
    </View>
  );
}
