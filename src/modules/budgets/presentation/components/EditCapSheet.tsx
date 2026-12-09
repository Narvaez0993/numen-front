import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import {
  AmountInput,
  EntryFooter,
} from '@/modules/expenses/presentation/components/EntryParts';
import type { CurrencyCode } from '@/shared/domain';
import { SheetHeaderButton, SheetShell, Text } from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';

type Props = {
  visible: boolean;
  name: string;
  /** What the cap is today: the sheet opens with it typed in. */
  current: number;
  currency: CurrencyCode;
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (target: number) => void;
};

/**
 * «Cambiar tope»: the number, on the phone's own number keyboard, and nothing else.
 *
 * What a cap watches never changes (that would silently retarget it into a different
 * cap); only how much per month does, and it applies to the month in progress.
 */
export function EditCapSheet({
  visible,
  name,
  current,
  currency,
  saving = false,
  error,
  onClose,
  onSave,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const lift = useKeyboardInset();
  const amountRef = useRef<TextInput>(null);
  const [digits, setDigits] = useState(String(current));

  // Every opening starts from the cap's value — done while rendering so the first frame
  // never shows the last opening's number.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) setDigits(String(current));
  }

  const amount = Number(digits || '0');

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
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
              {t('topes.edit.title')}
            </Text>
            <Text
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ fontSize: 12, marginTop: 1 }}
            >
              {name}
            </Text>
          </View>
        </>
      }
    >
      <View style={{ paddingTop: 22, paddingHorizontal: 12 }}>
        <Text
          uppercase
          color={theme.colors.textTertiary}
          style={{ fontSize: 10.5, letterSpacing: 2.2, textAlign: 'center' }}
        >
          {t('topes.edit.label')}
        </Text>
        <AmountInput
          digits={digits}
          onChangeDigits={setDigits}
          currency={currency}
          autoFocus
          inputRef={amountRef}
          onSubmit={() => amount > 0 && onSave(amount)}
        />
        <View style={{ minHeight: 28, justifyContent: 'center' }}>
          {error ? (
            <Text
              color={theme.colors.accentCoral}
              style={{ fontSize: 12, textAlign: 'center' }}
            >
              {error}
            </Text>
          ) : null}
        </View>
      </View>
      <EntryFooter
        primaryLabel={t('topes.edit.save')}
        onPrimary={() => onSave(amount)}
        primaryDisabled={saving || amount <= 0}
        raised={lift.raised}
      />
    </SheetShell>
  );
}
