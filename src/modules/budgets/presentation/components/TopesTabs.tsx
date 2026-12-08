import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { CapKind } from '../utils/caps';

type Props = {
  value: CapKind;
  counts: Record<CapKind, number>;
  onChange: (next: CapKind) => void;
};

const KINDS: CapKind[] = ['category', 'pocket', 'account'];

/** Categorías · Bolsillos · Cuentas, each with how many caps it holds. */
export function TopesTabs({ value, counts, onChange }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('topes.tabs.label')}
      style={{
        height: 34,
        padding: 2,
        borderRadius: 10,
        flexDirection: 'row',
        backgroundColor: theme.colors.bgFloat,
      }}
    >
      {KINDS.map((kind) => {
        const selected = kind === value;
        return (
          <Pressable
            key={kind}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(kind)}
            style={({ pressed }) => ({
              flex: 1,
              height: 30,
              borderRadius: 8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              backgroundColor: selected
                ? withAlpha(theme.colors.textPrimary, 0.14)
                : 'transparent',
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text
              color={selected ? theme.colors.textPrimary : theme.colors.textSecondary}
              style={{ fontSize: 13, fontWeight: selected ? '500' : '400' }}
            >
              {t(`topes.tabs.${kind}`)}
            </Text>
            <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 12 }}>
              {counts[kind]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
