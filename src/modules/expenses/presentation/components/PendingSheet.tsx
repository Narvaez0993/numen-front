import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { SheetShell, Text } from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, dayLabel, toIsoDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { useOutboxStore, type OutboxEntry } from '../stores/useOutboxStore';

type Props = {
  visible: boolean;
  /** This user's entries, oldest first. */
  entries: readonly OutboxEntry[];
  onClose: () => void;
};

const twoDigits = (n: number) => String(n).padStart(2, '0');

/**
 * What is waiting for signal, and what gave up and needs the person. Each can be
 * deleted before it is sent — the only way to take back a capture made offline.
 */
export function PendingSheet({ visible, entries, onClose }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const currency = useCurrencyStore((s) => s.currency);
  const { height } = useWindowDimensions();
  const language = i18n.language.startsWith('en') ? 'en' : 'es';

  const title = (entry: OutboxEntry) =>
    entry.kind === 'phrase'
      ? entry.text
      : `${entry.movement.description} · ${formatMoney(entry.movement.amount, currency)}`;

  const when = (entry: OutboxEntry) => {
    const at = new Date(entry.capturedAt);
    const day = capitalized(
      dayLabel(toIsoDate(at), toIsoDate(new Date()), language, {
        today: t('movements.days.today'),
        yesterday: t('movements.days.yesterday'),
      }),
    );
    return `${day} · ${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}`;
  };

  const reason = (entry: OutboxEntry) => {
    if (entry.blocked === null) return null;
    if (entry.blocked.reason === 'unclear') {
      return entry.blocked.message ?? t('outbox.blocked.unclear');
    }
    if (entry.blocked.reason === 'incomplete') {
      return t('outbox.blocked.incomplete', { items: entry.blocked.message ?? '' });
    }
    return t(`outbox.blocked.${entry.blocked.reason}`);
  };

  const remove = (id: string) => {
    useOutboxStore.getState().remove(id);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      fitContent
      header={<Text variant="h1">{t('outbox.sheet.title')}</Text>}
    >
      <ScrollView
        style={{ flexGrow: 0, maxHeight: height * 0.55 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8 }}
      >
        {entries.map((entry, index) => {
          const why = reason(entry);
          return (
            <View
              key={entry.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 13,
                borderBottomWidth: index === entries.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.borderSubtle,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyLarge" numberOfLines={2}>
                  {title(entry)}
                </Text>
                <Text variant="caption" muted style={{ marginTop: 2 }}>
                  {when(entry)}
                </Text>
                {why !== null ? (
                  <Text
                    variant="caption"
                    color={theme.colors.accentAmber}
                    style={{ marginTop: 4 }}
                  >
                    {why}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('outbox.sheet.deleteLabel', { name: title(entry) })}
                onPress={() => remove(entry.id)}
                hitSlop={6}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  paddingHorizontal: 6,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  color={theme.palette.acc2}
                  style={{ fontSize: 13.5, fontWeight: '500' }}
                >
                  {t('outbox.sheet.delete')}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      <Text
        variant="caption"
        muted
        // Clear of the home indicator, like the app's other fitted sheets.
        style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 30 }}
      >
        {t('outbox.sheet.footer')}
      </Text>
    </SheetShell>
  );
}
