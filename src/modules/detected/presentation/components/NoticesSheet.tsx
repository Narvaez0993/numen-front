import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, dayLabel } from '@/shared/presentation/utils/dates';

import type { Notice } from '../../domain';

type Props = {
  visible: boolean;
  notices: readonly Notice[];
  /** Ids already seen: the rest carry the dot. */
  seen: readonly string[];
  today: string;
  onReview: () => void;
  onOpen: (notice: Notice) => void;
  onClose: () => void;
};

/**
 * What the bell opens: a sheet over Home, never a screen of its own.
 *
 * Every row has the same shape — what happened, a quieter line under it, the day
 * at the right — so the eye reads one column. The payments row is a row like any
 * other; it only carries a button where the others carry the day.
 */
export function NoticesSheet({
  visible,
  notices,
  seen,
  today,
  onReview,
  onOpen,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();

  const title = (notice: Notice): string => {
    switch (notice.kind) {
      case 'payments':
        return t('detected.notices.payments', { count: notice.count });
      case 'cap_over':
        return t('detected.notices.capOver', { name: notice.name });
      case 'cap_fast':
        return t('detected.notices.capFast', { name: notice.name });
      case 'charge':
        return t(
          notice.chargeOn === today
            ? 'detected.notices.chargeToday'
            : 'detected.notices.chargeTomorrow',
          { name: notice.name },
        );
      case 'summary':
        return t(
          notice.outputKind === 'weekly_review'
            ? 'detected.notices.week'
            : 'detected.notices.month',
        );
    }
  };

  const sub = (notice: Notice): string | null => {
    if (notice.kind !== 'payments' || notice.names.length === 0) return null;
    const [first, second, ...rest] = notice.names;
    if (second === undefined) return first ?? null;
    if (rest.length === 0) return t('detected.notices.two', { first, second });
    return t('detected.notices.more', { first, second, count: rest.length });
  };

  const empty = notices.length === 0;

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="78%">
      {/* The shared sheet has no padding of its own: every row hangs from this
          one left edge, and the last one clears the system's gesture bar. */}
      <View
        style={{
          flexShrink: 1,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 12) + 10,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '600', marginBottom: 8 }}>
          {t('detected.notices.title')}
        </Text>
        {empty ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 14.5, paddingVertical: 24 }}
          >
            {t('detected.notices.empty')}
          </Text>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            {notices.map((notice, index) => (
              <Row
                key={notice.id}
                title={title(notice)}
                sub={sub(notice)}
                when={
                  notice.kind === 'payments'
                    ? undefined
                    : capitalized(dayLabel(notice.day, today, i18n.language))
                }
                action={
                  notice.kind === 'payments' ? t('detected.notices.review') : undefined
                }
                onAction={notice.kind === 'payments' ? onReview : undefined}
                onPress={notice.kind === 'payments' ? onReview : () => onOpen(notice)}
                unread={notice.kind !== 'payments' && !seen.includes(notice.id)}
                last={index === notices.length - 1}
              />
            ))}
          </ScrollView>
        )}
      </View>
    </BottomSheet>
  );
}

function Row({
  title,
  sub,
  when,
  action,
  onAction,
  onPress,
  unread,
  last,
}: {
  title: string;
  sub?: string | null;
  when?: string;
  action?: string;
  onAction?: () => void;
  onPress?: () => void;
  unread: boolean;
  last: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress ?? onAction}
      style={({ pressed }) => ({
        minHeight: 60,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          color={theme.colors.textPrimary}
          style={{ fontSize: 15, fontWeight: unread || action ? '500' : '400' }}
        >
          {title}
        </Text>
        {sub ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 13 }}
            numberOfLines={1}
          >
            {sub}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={6}
          style={({ pressed }) => ({
            height: 36,
            paddingHorizontal: 16,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.textPrimary,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text color={theme.colors.bgBase} style={{ fontSize: 13.5, fontWeight: '600' }}>
            {action}
          </Text>
        </Pressable>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          {unread ? (
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: theme.palette.acc,
              }}
            />
          ) : null}
          <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
            {when}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
