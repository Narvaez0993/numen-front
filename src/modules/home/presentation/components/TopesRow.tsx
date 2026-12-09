import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { TopesLine } from '@/modules/budgets/presentation/utils/caps';
import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { toneColor } from '@/modules/budgets/presentation/components/capTone';

type Props = {
  line: TopesLine;
  /** How many caps there are, shown at the right edge. */
  count: number;
  onPress: () => void;
};

/**
 * All the caps in ONE row: «Topes», one status line and how many there are.
 *
 * Home does not list them — the caps screen does. This answers the only question Home
 * has about them, «is anything wrong?», in a line: the cap that went over (or how many),
 * how many are running fast, or that all is well. With no caps it is the invitation to
 * set the first one.
 */
export function TopesRow({ line, count, onPress }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const parts: { key: string; color: string; text: string }[] = [];
  if (line.kind === 'issues') {
    if (line.over.count === 1 && line.over.name) {
      parts.push({
        key: 'over',
        color: theme.colors.accentCoral,
        text: t('topes.home.overOne', { name: line.over.name }),
      });
    } else if (line.over.count > 1) {
      parts.push({
        key: 'over',
        color: theme.colors.accentCoral,
        text: t('topes.home.overMany', { count: line.over.count }),
      });
    }
    if (line.fast > 0) {
      parts.push({
        key: 'fast',
        color: toneColor(theme, 'fast'),
        text: t('topes.home.fast', { count: line.fast }),
      });
    }
  } else if (line.kind === 'calm') {
    parts.push({ key: 'calm', color: theme.palette.acc, text: t('topes.home.calm') });
  } else {
    parts.push({ key: 'none', color: theme.palette.acc, text: t('topes.home.none') });
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('topes.home.title')}. ${parts.map((part) => part.text).join(', ')}`}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(theme.palette.acc, 0.14),
        }}
      >
        <Icon name="tab-presupuesto" size={16} stroke={2} color={theme.palette.acc2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={{ fontSize: 15 }}>{t('topes.home.title')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {parts.map((part, index) => (
            <View
              key={part.key}
              style={{
                flexShrink: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                marginLeft: index === 0 ? 0 : 6,
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: part.color,
                }}
              />
              <Text
                numberOfLines={1}
                color={theme.colors.textSecondary}
                style={{ flexShrink: 1, fontSize: 12.5 }}
              >
                {part.text}
              </Text>
            </View>
          ))}
        </View>
      </View>
      {count > 0 ? (
        <Text tabular color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
          {count}
        </Text>
      ) : null}
      <Icon
        name="chevron-right"
        size={13}
        stroke={2.2}
        color={theme.colors.textTertiary}
      />
    </Pressable>
  );
}
