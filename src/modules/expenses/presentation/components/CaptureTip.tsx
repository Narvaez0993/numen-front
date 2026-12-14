import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { Text } from '@/shared/presentation/components';
import { useCaptureFabTip } from '@/shared/presentation/hooks/useCaptureFab';
import { useTheme } from '@/shared/presentation/theme';

import { FAB_SIZE } from './CaptureFab';

type Props = {
  fabBottom: number;
};

/**
 * What the button does, said once.
 *
 * A tap and a hold are two different things on the same control, and nothing on
 * screen can show a hold. So the first time the button is there, this says it;
 * after «Entendido», or after the button is used, it never comes back.
 */
export function CaptureTip({ fabBottom }: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const visible = useCaptureFabTip((state) => state.ready && !state.seen);
  const markSeen = useCaptureFabTip((state) => state.markSeen);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(140)}
      style={{
        position: 'absolute',
        right: 14,
        bottom: fabBottom + FAB_SIZE + 12,
        width: 236,
        paddingTop: 14,
        paddingHorizontal: 16,
        paddingBottom: 4,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.borderDefault,
        backgroundColor: theme.colors.bgSheet,
        shadowColor: '#000',
        shadowOpacity: mode === 'dark' ? 0.5 : 0.14,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
        elevation: 8,
        zIndex: 6,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: '500' }}>
        {t('expenses.quick.tip.title')}
      </Text>
      <Text
        color={theme.colors.textSecondary}
        style={{ marginTop: 4, fontSize: 12.5, lineHeight: 18 }}
      >
        {t('expenses.quick.tip.body')}
      </Text>
      <Pressable
        onPress={markSeen}
        accessibilityRole="button"
        hitSlop={8}
        style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
      >
        <Text color={theme.palette.acc} style={{ fontSize: 13.5 }}>
          {t('expenses.quick.tip.dismiss')}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
