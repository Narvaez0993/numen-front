import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { useAuthStore } from '@/modules/auth/presentation/stores/useAuthStore';
import { Text } from '@/shared/presentation/components';
import { useFloatingTabBarClearance } from '@/shared/presentation/components/GlassTabBar';
import { useIsOnline } from '@/shared/presentation/hooks/useIsOnline';
import { useTheme } from '@/shared/presentation/theme';

import { useExpenseSheetStore } from '../stores/useExpenseSheetStore';
import { useOutboxStore } from '../stores/useOutboxStore';

import { PendingSheet } from './PendingSheet';

type Props = {
  /** The tab bar is away (the chat takes the whole height): so is the chip. */
  hidden?: boolean;
};

/**
 * The one place the app says it has no signal, and what is waiting because of it.
 *
 * It exists only while there is something to say — offline, or captures of this
 * user still unsent — and steps aside for the result card, which is already
 * talking about the capture in front of the person. A tap opens the list of what
 * is waiting, where each one can be deleted.
 */
export function OfflineChip({ hidden = false }: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const online = useIsOnline();
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const entries = useOutboxStore((s) => s.entries);
  const resultShowing = useExpenseSheetStore((s) => s.result !== null);
  const clearance = useFloatingTabBarClearance();
  const [sheetOpen, setSheetOpen] = useState(false);

  const mine = useMemo(
    () =>
      entries
        .filter((entry) => entry.userId === userId)
        .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)),
    [entries, userId],
  );
  const waiting = mine.filter((entry) => entry.blocked === null).length;
  const blocked = mine.length - waiting;

  const label = !online
    ? waiting > 0
      ? t('outbox.chip.offlineWaiting', { count: waiting })
      : t('outbox.chip.offline')
    : waiting > 0
      ? t('outbox.chip.sending', { count: waiting })
      : blocked > 0
        ? t('outbox.chip.blocked', { count: blocked })
        : null;
  const tappable = mine.length > 0;
  const needsPerson = online && waiting === 0 && blocked > 0;

  return (
    <>
      {label !== null && !hidden && !resultShowing ? (
        <Animated.View
          pointerEvents="box-none"
          entering={FadeInDown.duration(220).easing(Easing.out(Easing.cubic))}
          exiting={FadeOutDown.duration(160)}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: clearance - 6,
            alignItems: 'center',
            zIndex: 3,
          }}
        >
          {/* The page colour underneath: the app's surfaces are translucent, and the
              list scrolling behind would show through the chip. */}
          <View style={{ borderRadius: 18, backgroundColor: theme.colors.bgBase }}>
            <Pressable
              accessibilityRole={tappable ? 'button' : 'text'}
              accessibilityLabel={label}
              accessibilityHint={tappable ? t('outbox.chip.hint') : undefined}
              accessibilityLiveRegion="polite"
              disabled={!tappable}
              onPress={() => setSheetOpen(true)}
              style={({ pressed }) => ({
                minHeight: 36,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 14,
                borderRadius: 18,
                backgroundColor: theme.colors.bgElevated,
                borderWidth: 1,
                borderColor: theme.colors.borderDefault,
                shadowColor: '#000',
                shadowOpacity: mode === 'dark' ? 0.4 : 0.08,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 4,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: needsPerson
                    ? theme.colors.accentAmber
                    : theme.colors.textTertiary,
                }}
              />
              <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                {label}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}

      <PendingSheet
        visible={sheetOpen && mine.length > 0}
        entries={mine}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
