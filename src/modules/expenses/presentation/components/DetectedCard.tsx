import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

export type DetectedChip = {
  key: string;
  label: string;
  /** A chip with no `onPress` is a statement, not a choice — «Abono» is what
   *  the sentence WAS, not a field. */
  onPress?: () => void;
  fixed?: boolean;
  /** The chip the last correction changed: it keeps the accent so the eye
   *  finds what moved. */
  changed?: boolean;
  /** The answer that is still missing. */
  missing?: boolean;
};

type Props = {
  title: string;
  amount: string;
  /** `−$` or `+$`; income is the only one that also changes colour. */
  sign: string;
  income?: boolean;
  chips: DetectedChip[];
  /** «Cambiado de Café a Comida fuera» — the proof that a tap took. */
  note?: string | null;
  /** Why this one did not save on its own. */
  problem?: string | null;
  /** Landed in a list the user was already reading. */
  fresh?: boolean;
  /** Amount and description: a tap opens the sheet that edits them. */
  onEdit: () => void;
};

/**
 * One thing the capture saved, small enough that three fit on a screen.
 *
 * It is already real money: every chip is an edit of the saved movement, in
 * place — no form, no «guardar». The title row opens the amount and the words.
 */
export function DetectedCard({
  title,
  amount,
  sign,
  income = false,
  chips,
  note = null,
  problem = null,
  fresh = false,
  onEdit,
}: Props) {
  const { theme } = useTheme();

  return (
    <View
      style={{
        paddingVertical: 15,
        paddingHorizontal: 16,
        borderRadius: 22,
        backgroundColor: theme.colors.bgFloat,
        borderWidth: 1,
        borderColor:
          problem !== null
            ? withAlpha(theme.colors.accentAmber, 0.34)
            : fresh
              ? withAlpha(theme.palette.acc, 0.3)
              : theme.colors.borderSubtle,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={onEdit}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
          minHeight: 32,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, fontWeight: '500' }}>
          {title}
        </Text>
        <Text
          tabular
          color={income ? theme.colors.accentMint : theme.colors.textPrimary}
          style={{ fontSize: 17, fontWeight: '500' }}
        >
          {sign}
          {amount}
        </Text>
      </Pressable>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {chips.map((chip) => (
          <Chip key={chip.key} chip={chip} />
        ))}
      </View>

      {problem !== null ? (
        <Text
          color={theme.colors.accentAmber}
          style={{ fontSize: 11.5, lineHeight: 16, marginTop: 10 }}
        >
          {problem}
        </Text>
      ) : note !== null ? (
        <Text color={theme.palette.acc2} style={{ fontSize: 11.5, marginTop: 10 }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

function Chip({ chip }: { chip: DetectedChip }) {
  const { theme } = useTheme();

  if (chip.fixed) {
    return (
      <View
        style={{
          minHeight: 34,
          justifyContent: 'center',
          paddingHorizontal: 11,
          borderRadius: 12,
          backgroundColor: withAlpha(theme.palette.acc, 0.14),
        }}
      >
        <Text color={theme.palette.acc2} style={{ fontSize: 12 }}>
          {chip.label}
        </Text>
      </View>
    );
  }

  const tint = chip.missing
    ? theme.colors.accentAmber
    : chip.changed
      ? theme.palette.acc
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={chip.onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 34,
        paddingHorizontal: 11,
        borderRadius: 12,
        backgroundColor: tint !== null ? withAlpha(tint, 0.16) : theme.colors.bgSurface,
        borderWidth: 1,
        borderColor: tint !== null ? withAlpha(tint, 0.4) : theme.colors.borderSubtle,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        color={
          chip.missing
            ? theme.colors.accentAmber
            : chip.changed
              ? theme.palette.acc2
              : theme.colors.textPrimary
        }
        style={{ fontSize: 12 }}
      >
        {chip.label}
      </Text>
      <Icon
        name="chevron-down"
        size={11}
        stroke={2.4}
        color={chip.changed ? theme.palette.acc2 : theme.colors.textSecondary}
      />
    </Pressable>
  );
}
