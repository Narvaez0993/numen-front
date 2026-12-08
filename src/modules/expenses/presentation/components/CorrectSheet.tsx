import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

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

import {
  AmountInput,
  DescriptionInput,
  EntryFooter,
  useCompactEntry,
} from './EntryParts';

type Props = {
  visible: boolean;
  /** Digits, not a number — the string the amount field types into. */
  digits: string;
  description: string;
  currency?: CurrencyCode;
  sign: string;
  income?: boolean;
  onClose: () => void;
  onRemove: () => void;
  onDone: (next: { digits: string; description: string }) => void;
};

/**
 * Correcting one detected thing.
 *
 * A sheet rather than a screen because it is a step inside a capture, not a
 * departure from it: the cards stay visible behind the scrim, so the thing being
 * fixed keeps its place in the list of three.
 *
 * It is the manual sheet's first two lines and nothing else — the amount on the
 * phone's own keyboard, the words under it, Listo riding on the keyboard — so
 * fixing a number the agent misheard is: tap, type, Listo.
 *
 * "Quitar" sits in the header next to the title, which looks unbalanced until
 * you notice what it prevents: without it, deleting something the agent got
 * wrong means backing out, finding the card, and hitting its ×. The correction
 * sheet is exactly where you find out something should not exist.
 */
export function CorrectSheet({
  visible,
  digits,
  description,
  currency,
  sign,
  income = false,
  onClose,
  onRemove,
  onDone,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const compact = useCompactEntry();
  const lift = useKeyboardInset();
  const [draftDigits, setDraftDigits] = useState(digits);
  const [draftDescription, setDraftDescription] = useState(description);
  const descriptionRef = useRef<TextInput>(null);

  // The sheet stays mounted between cards; each opening starts from the card it
  // was opened for. Done while rendering, so the first frame is already that card.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setDraftDigits(digits);
      setDraftDescription(description);
    }
  }

  const done = () =>
    onDone({ digits: draftDigits, description: draftDescription.trim() });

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
            {t('expenses.correct.title')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRemove}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
              minHeight: 40,
              paddingHorizontal: 14,
              borderRadius: 14,
              backgroundColor: withAlpha(theme.colors.accentCoral, 0.12),
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Icon name="trash" size={14} stroke={1.9} color={theme.colors.accentCoral} />
            <Text
              color={theme.colors.accentCoral}
              style={{ fontSize: 12.5, fontWeight: '500' }}
            >
              {t('expenses.correct.remove')}
            </Text>
          </Pressable>
        </>
      }
    >
      <View
        style={{
          paddingTop: compact ? 10 : 22,
          paddingBottom: compact ? 10 : 16,
          gap: 2,
        }}
      >
        <View style={{ paddingHorizontal: 12 }}>
          <AmountInput
            digits={draftDigits}
            onChangeDigits={setDraftDigits}
            currency={currency}
            sign={sign}
            color={income ? theme.colors.accentMint : undefined}
            autoFocus
            onSubmit={() => descriptionRef.current?.focus()}
          />
        </View>
        <View style={{ paddingHorizontal: 24 }}>
          <DescriptionInput
            value={draftDescription}
            onChangeText={setDraftDescription}
            inputRef={descriptionRef}
            onSubmit={done}
          />
        </View>
      </View>

      <EntryFooter
        primaryLabel={t('common.done')}
        onPrimary={done}
        raised={lift.raised}
      />
    </SheetShell>
  );
}
