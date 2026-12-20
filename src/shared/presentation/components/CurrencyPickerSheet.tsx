import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { CURRENCIES } from '@/shared/domain';

import { sampleAmount, searchCurrencies } from '../currency/currencyList';
import {
  type CurrencyCode,
  SUPPORTED_CURRENCIES,
  useCurrencyStore,
} from '../currency/useCurrencyStore';
import { useTheme } from '../theme';
import { formatMoney } from '../utils/formatMoney';

import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Fired after the local switch so the host can persist the choice. */
  onChange?: (currency: CurrencyCode) => void;
};

/**
 * «¿Cuál es tu moneda?» — every currency the app writes, searchable like every
 * list in the app.
 *
 * Each row shows an amount written the way that currency writes it, because that
 * is what the choice changes on every screen: where the symbol goes and which
 * mark separates the thousands. Picking one is the whole gesture — the sheet
 * closes on the tap, like the other pickers.
 */
export function CurrencyPickerSheet({ visible, onClose, onChange }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const currency = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const [query, setQuery] = useState('');

  const options = useMemo(
    () =>
      SUPPORTED_CURRENCIES.map((code) => ({ code, name: t(`currency.names.${code}`) })),
    [t],
  );
  const shown = useMemo(() => searchCurrencies(options, query), [options, query]);

  const close = () => {
    // The next open starts clean: a filter still typed into from last time would
    // look like a list that lost half its currencies.
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View style={{ paddingHorizontal: 24, paddingTop: 22, paddingRight: 56 }}>
        <Text style={{ fontSize: 20, fontWeight: '500', letterSpacing: -0.4 }}>
          {t('currency.title')}
        </Text>
        <Text
          color={theme.colors.textSecondary}
          style={{ fontSize: 13, lineHeight: 19, marginTop: 6 }}
        >
          {t('currency.subtitle')}
        </Text>
      </View>

      <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 2 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 9,
            minHeight: 44,
            paddingHorizontal: 13,
            borderRadius: 14,
            backgroundColor: theme.colors.bgFloat,
            borderWidth: 1,
            borderColor: theme.colors.borderSubtle,
          }}
        >
          <Icon name="search" size={15} stroke={1.9} color={theme.colors.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('currency.search')}
            placeholderTextColor={theme.colors.textTertiary}
            autoCorrect={false}
            style={{
              flex: 1,
              fontSize: 14,
              color: theme.colors.textPrimary,
              fontFamily: 'Geist_400Regular',
              padding: 0,
            }}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {shown.map(({ code, name }) => {
          const selected = code === currency;
          return (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${name}, ${code}`}
              onPress={() => {
                setCurrency(code);
                onChange?.(code);
                close();
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 60,
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderSubtle,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.bgFloat,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                }}
              >
                <Text style={{ fontSize: 18 }}>{CURRENCIES[code].flag}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 14.5, fontWeight: '500' }}>
                  {name}
                </Text>
                <Text
                  color={theme.colors.textTertiary}
                  style={{ fontSize: 12, marginTop: 2 }}
                >
                  {code}
                </Text>
              </View>
              {/* A sample, not the person's money: the privacy eye leaves it alone,
                  so it is not a `tabular` text. */}
              <Text
                color={selected ? theme.colors.accentMint : theme.colors.textSecondary}
                style={{ fontSize: 13.5, fontVariant: ['tabular-nums'] }}
              >
                {formatMoney(sampleAmount(code), code)}
              </Text>
              {selected ? (
                <Icon
                  name="check"
                  size={17}
                  stroke={2.2}
                  color={theme.colors.accentMint}
                />
              ) : null}
            </Pressable>
          );
        })}
        {shown.length === 0 ? (
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 13, paddingVertical: 22, textAlign: 'center' }}
          >
            {t('common.noMatches')}
          </Text>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
