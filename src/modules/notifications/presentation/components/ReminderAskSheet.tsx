import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet, InkButton, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

type Props = {
  visible: boolean;
  /** What was just written down, in words: «Netflix quedó para el 15 de cada mes». */
  summary: string;
  busy?: boolean;
  onAccept: () => void;
  onDismiss: () => void;
};

/**
 * The offer, made before the system's own question.
 *
 * The phone asks «allow notifications?» with no reason attached, and gets a no
 * it will not ask about again. So the reason comes first, tied to the payment
 * the person has just saved, and the system is only asked after a yes here.
 */
export function ReminderAskSheet({ visible, summary, busy, onAccept, onDismiss }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <BottomSheet visible={visible} onClose={onDismiss} showClose={false}>
      <View
        style={{
          paddingHorizontal: 24,
          paddingTop: 22,
          paddingBottom: Math.max(insets.bottom, 14) + 6,
        }}
      >
        <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
          {summary}
        </Text>
        <Text
          style={{ fontSize: 24, fontWeight: '600', letterSpacing: -0.6, marginTop: 10 }}
        >
          {t('reminders.ask.title')}
        </Text>
        <Text
          color={theme.colors.textSecondary}
          style={{ fontSize: 14.5, lineHeight: 21, marginTop: 8, marginBottom: 24 }}
        >
          {t('reminders.ask.body')}
        </Text>
        <InkButton label={t('reminders.ask.accept')} loading={busy} onPress={onAccept} />
        <Pressable
          accessibilityRole="button"
          onPress={onDismiss}
          disabled={busy}
          style={({ pressed }) => ({
            minHeight: 48,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
            {t('reminders.ask.dismiss')}
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
