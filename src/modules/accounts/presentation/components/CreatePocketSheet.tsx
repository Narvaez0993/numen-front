import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import {
  AmountInput,
  EntryFooter,
} from '@/modules/expenses/presentation/components/EntryParts';
import type { CurrencyCode } from '@/shared/domain';
import {
  Icon,
  SheetHeaderButton,
  SheetShell,
  Text,
} from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { PocketOverFreeError } from '../../domain';
import { useCreatePocket } from '../hooks/usePocketMutations';

type Props = {
  visible: boolean;
  accountId: string;
  accountName: string;
  accountIcon: string;
  /** What is in the account and in no pocket: the most a new pocket can take. */
  free: number;
  currency: CurrencyCode;
  onClose: () => void;
};

/**
 * «Nuevo bolsillo»: a name and how much of the account's free money goes in.
 *
 * Nothing moves at the bank — the help line says so, because that is the question a
 * first-time user has. The number is on the phone's own number keyboard.
 */
export function CreatePocketSheet({
  visible,
  accountId,
  accountName,
  accountIcon,
  free,
  currency,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const lift = useKeyboardInset();
  const nameRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);
  const create = useCreatePocket();
  const [name, setName] = useState('');
  const [digits, setDigits] = useState('');
  const [failed, setFailed] = useState<string | null>(null);

  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setName('');
      setDigits('');
      setFailed(null);
    }
  }

  const amount = Number(digits || '0');
  const over = amount > free;
  const ready = name.trim().length > 0 && !over && !create.isPending;

  const save = () => {
    if (!ready) return;
    setFailed(null);
    create.mutate(
      { accountId, name: name.trim(), amount },
      {
        onSuccess: onClose,
        onError: (error) =>
          setFailed(
            error instanceof PocketOverFreeError
              ? t('pockets.new.over', { free: formatMoney(free, currency) })
              : t('pockets.new.failed'),
          ),
      },
    );
  };

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      fitContent
      paddingBottom={lift.paddingBottom}
      onLayout={lift.onLayout}
      header={
        <>
          <SheetHeaderButton icon="x" label={t('common.close')} onPress={onClose} />
          <Text style={{ flex: 1, fontSize: 16, fontWeight: '500' }}>
            {t('pockets.new.title')}
          </Text>
        </>
      }
    >
      <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
        <Text
          uppercase
          color={theme.colors.textTertiary}
          style={{ fontSize: 10.5, letterSpacing: 2.2, marginBottom: 8 }}
        >
          {t('pockets.new.name')}
        </Text>
        <TextInput
          ref={nameRef}
          value={name}
          onChangeText={setName}
          maxLength={40}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={() => amountRef.current?.focus()}
          placeholder={t('pockets.new.placeholder')}
          placeholderTextColor={theme.colors.textTertiary}
          style={{
            height: 48,
            borderRadius: 14,
            paddingHorizontal: 16,
            fontSize: 16,
            color: theme.colors.textPrimary,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.05),
            borderWidth: 1,
            borderColor: theme.colors.borderSubtle,
          }}
        />
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}
        >
          <Text color={theme.colors.textSecondary} style={{ fontSize: 14 }}>
            {t('pockets.new.within')}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 6,
              paddingLeft: 8,
              paddingRight: 14,
              borderRadius: 999,
              backgroundColor: withAlpha(theme.colors.textPrimary, 0.06),
            }}
          >
            <Icon name={accountIcon} size={16} stroke={1.8} color={theme.palette.acc2} />
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '500' }}>
              {accountName}
            </Text>
          </View>
        </View>
      </View>
      <View style={{ paddingTop: 6, paddingHorizontal: 12 }}>
        <AmountInput
          digits={digits}
          onChangeDigits={setDigits}
          currency={currency}
          inputRef={amountRef}
          flagged={over}
          onSubmit={save}
        />
        <View style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
          <Text
            tabular
            color={over || failed ? theme.colors.accentCoral : theme.colors.textSecondary}
            style={{ fontSize: 12.5, textAlign: 'center', lineHeight: 18 }}
          >
            {failed ??
              (over
                ? t('pockets.new.over', { free: formatMoney(free, currency) })
                : t('pockets.new.help', { free: formatMoney(free - amount, currency) }))}
          </Text>
        </View>
      </View>
      <EntryFooter
        primaryLabel={t('pockets.new.create')}
        onPrimary={save}
        primaryDisabled={!ready}
        raised={lift.raised}
      />
    </SheetShell>
  );
}
