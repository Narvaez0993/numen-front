import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import {
  Icon,
  InkButton,
  SymbolOrder,
  Text,
  type IconName,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { amountDigits, currencySymbol } from '@/shared/presentation/utils/formatMoney';

type Props = {
  icon: string;
  name: string;
  onName: (next: string) => void;
  /** «Hoy · 1:12 p. m.»: tapping it changes the day. */
  when: string;
  onWhen: () => void;
  amount: number;
  /** Cards still behind this one: drawn as slivers, so the pile shows. */
  behind: number;
  /** Between the amount and the pills: what the app is unsure about. */
  middle?: ReactNode;
  pills: {
    label: string;
    value: string | null;
    placeholder: string;
    onPress: () => void;
  }[];
  primary: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean };
  secondary: { label: string; onPress: () => void };
  error?: string | null;
};

/**
 * One payment, whole, on one card: what, when, how much, where it goes.
 *
 * Everything on it that could be wrong is changed by touching it — the name,
 * the day, the category, the account — so correcting never opens a form. The
 * amount is the one thing that cannot be edited: it is the bank's figure.
 */
export function PaymentCard({
  icon,
  name,
  onName,
  when,
  onWhen,
  amount,
  behind,
  middle,
  pills,
  primary,
  secondary,
  error,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View>
          {[2, 1].map((depth) =>
            behind >= depth ? (
              <View
                key={depth}
                style={{
                  position: 'absolute',
                  top: -depth * 9,
                  left: depth * 12,
                  right: depth * 12,
                  height: 40,
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 28,
                  backgroundColor: theme.colors.bgSurface,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                  opacity: depth === 1 ? 0.8 : 0.5,
                }}
              />
            ) : null,
          )}
          <View
            style={{
              borderRadius: 28,
              paddingHorizontal: 20,
              paddingTop: 32,
              paddingBottom: 22,
              alignItems: 'center',
              backgroundColor: theme.colors.bgElevated,
              borderWidth: 1,
              borderColor: theme.colors.borderDefault,
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: withAlpha(theme.palette.acc, 0.14),
              }}
            >
              <Icon
                name={icon as IconName}
                size={24}
                stroke={1.8}
                color={theme.palette.acc}
              />
            </View>

            <TextInput
              testID="payment-name"
              value={name}
              onChangeText={onName}
              placeholder={t('detected.card.namePlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
              accessibilityLabel={t('detected.card.name')}
              maxLength={40}
              returnKeyType="done"
              selectTextOnFocus
              style={{
                marginTop: 14,
                minHeight: 44,
                alignSelf: 'stretch',
                textAlign: 'center',
                fontSize: 21,
                fontWeight: '600',
                color: theme.colors.textPrimary,
                padding: 0,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('detected.card.when', { when })}
              onPress={onWhen}
              hitSlop={12}
            >
              <Text color={theme.colors.textSecondary} style={{ fontSize: 13.5 }}>
                {when}
              </Text>
            </Pressable>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 4,
                marginTop: 22,
              }}
            >
              <SymbolOrder
                symbol={
                  <Text
                    color={theme.colors.textTertiary}
                    style={{ fontSize: 22, marginTop: 6 }}
                  >
                    {currencySymbol()}
                  </Text>
                }
              >
                <Text
                  style={{
                    fontSize: 52,
                    fontWeight: '600',
                    letterSpacing: -2,
                    color: theme.colors.textPrimary,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {amountDigits(amount)}
                </Text>
              </SymbolOrder>
            </View>

            {middle ? (
              <View style={{ alignSelf: 'stretch', marginTop: 20 }}>{middle}</View>
            ) : null}

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 8,
                marginTop: 26,
              }}
            >
              {pills.map((pill) => (
                <Pressable
                  key={pill.label}
                  accessibilityRole="button"
                  accessibilityLabel={`${pill.label}: ${pill.value ?? pill.placeholder}`}
                  onPress={pill.onPress}
                  style={({ pressed }) => ({
                    height: 48,
                    paddingLeft: 18,
                    paddingRight: 14,
                    borderRadius: 24,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: theme.colors.bgSurface,
                    borderWidth: 1,
                    borderColor:
                      pill.value === null
                        ? withAlpha(theme.palette.acc, 0.6)
                        : theme.colors.borderDefault,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <Text
                    numberOfLines={1}
                    color={
                      pill.value === null ? theme.palette.acc : theme.colors.textPrimary
                    }
                    style={{ fontSize: 15, maxWidth: 130 }}
                  >
                    {pill.value ?? pill.placeholder}
                  </Text>
                  <Icon
                    name="chevron-down"
                    size={16}
                    stroke={2}
                    color={theme.colors.textSecondary}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>

      {error ? (
        <Text
          color={theme.colors.accentCoral}
          style={{ fontSize: 13, textAlign: 'center', marginBottom: 10 }}
        >
          {error}
        </Text>
      ) : null}
      <InkButton
        label={primary.label}
        onPress={primary.onPress}
        disabled={primary.disabled}
        loading={primary.loading}
      />
      <Pressable
        accessibilityRole="button"
        onPress={secondary.onPress}
        style={({ pressed }) => ({
          minHeight: 48,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
          {secondary.label}
        </Text>
      </Pressable>
    </View>
  );
}
