import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import {
  AmountInput,
  EntryFooter,
} from '@/modules/expenses/presentation/components/EntryParts';
import type { CurrencyCode } from '@/shared/domain';
import { SheetHeaderButton, SheetShell, Text } from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { PocketOverBalanceError, PocketOverFreeError, type Pocket } from '../../domain';
import { useDeletePocket, useUpdatePocket } from '../hooks/usePocketMutations';

type Props = {
  visible: boolean;
  pockets: readonly Pocket[];
  /** The pocket the sheet opens on. */
  initialId: string | null;
  free: number;
  currency: CurrencyCode;
  onClose: () => void;
};

type Direction = 'in' | 'out';

/**
 * «Pasar plata»: move money between the free part of an account and one of its pockets.
 *
 * Like everything about pockets it moves nothing at the bank. The bounds are the ones
 * the server enforces — what is free going in, what the pocket holds coming out — said
 * before the tap, so the 422 is a safety net and not the way the user finds out.
 */
export function MovePocketSheet({
  visible,
  pockets,
  initialId,
  free,
  currency,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const lift = useKeyboardInset();
  const amountRef = useRef<TextInput>(null);
  const update = useUpdatePocket();
  const remove = useDeletePocket();
  const [pocketId, setPocketId] = useState<string | null>(initialId);
  const [direction, setDirection] = useState<Direction>('in');
  const [digits, setDigits] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setPocketId(initialId ?? pockets[0]?.id ?? null);
      setDirection('in');
      setDigits('');
      setFailed(null);
      setAsking(false);
    }
  }

  const pocket = pockets.find((candidate) => candidate.id === pocketId) ?? null;
  const amount = Number(digits || '0');
  // A pocket that went negative has nothing to give back.
  const holds = Math.max(0, pocket?.balance ?? 0);
  const limit = direction === 'in' ? free : holds;
  const over = amount > limit;
  const ready = pocket !== null && amount > 0 && !over && !update.isPending;

  const money = (value: number) => formatMoney(value, currency);
  const overText =
    direction === 'in'
      ? t('pockets.pass.overIn', { free: money(free) })
      : t('pockets.pass.overOut', { balance: money(holds) });

  const save = () => {
    if (!ready || !pocket) return;
    setFailed(null);
    update.mutate(
      { id: pocket.id, patch: { move: direction === 'in' ? amount : -amount } },
      {
        onSuccess: onClose,
        onError: (error) =>
          setFailed(
            error instanceof PocketOverFreeError ||
              error instanceof PocketOverBalanceError
              ? overText
              : t('pockets.pass.failed'),
          ),
      },
    );
  };

  const drop = () => {
    if (!pocket) return;
    remove.mutate(pocket.id, {
      onSuccess: onClose,
      onError: () => setFailed(t('pockets.pass.failed')),
    });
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
            {t('pockets.pass.title')}
          </Text>
        </>
      }
    >
      {pockets.length === 0 ? (
        <Text
          color={theme.colors.textSecondary}
          style={{ padding: 28, textAlign: 'center', fontSize: 14 }}
        >
          {t('pockets.pass.noPockets')}
        </Text>
      ) : (
        <>
          <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 12 }}>
            <Segments
              options={pockets.map((p) => ({ value: p.id, label: p.name }))}
              value={pocketId}
              onChange={(next) => {
                setPocketId(next);
                setAsking(false);
              }}
              scroll
            />
            <Segments
              options={[
                { value: 'in', label: t('pockets.pass.toPocket') },
                { value: 'out', label: t('pockets.pass.toFree') },
              ]}
              value={direction}
              onChange={(next) => setDirection(next as Direction)}
            />
          </View>
          <View style={{ paddingTop: 4, paddingHorizontal: 12 }}>
            <AmountInput
              digits={digits}
              onChangeDigits={setDigits}
              currency={currency}
              autoFocus
              inputRef={amountRef}
              flagged={over}
              onSubmit={save}
            />
            <View
              style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}
            >
              <Text
                tabular
                color={
                  over || failed ? theme.colors.accentCoral : theme.colors.textSecondary
                }
                style={{ fontSize: 12.5, textAlign: 'center', lineHeight: 18 }}
              >
                {failed ??
                  (over
                    ? overText
                    : direction === 'in'
                      ? t('pockets.pass.helpIn', { free: money(free) })
                      : t('pockets.pass.helpOut', { balance: money(holds) }))}
              </Text>
            </View>
          </View>
          <EntryFooter
            primaryLabel={t('pockets.pass.go')}
            onPrimary={save}
            primaryDisabled={!ready}
            raised={lift.raised}
          />
          {pocket && !lift.raised ? (
            <View style={{ alignItems: 'center', paddingBottom: 14 }}>
              {asking ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                    {t('pockets.pass.removeConfirm')}
                  </Text>
                  <Pressable accessibilityRole="button" onPress={drop} hitSlop={8}>
                    <Text
                      color={theme.colors.accentCoral}
                      style={{ fontSize: 13, fontWeight: '500' }}
                    >
                      {t('pockets.pass.remove')}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAsking(true)}
                  hitSlop={8}
                >
                  <Text
                    color={theme.colors.textTertiary}
                    style={{ fontSize: 13, fontWeight: '500' }}
                  >
                    {t('pockets.pass.remove')}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}
        </>
      )}
    </SheetShell>
  );
}

/** A row of pills where exactly one is on; wraps instead of scrolling unless `scroll`. */
function Segments({
  options,
  value,
  onChange,
  scroll = false,
}: {
  options: { value: string; label: string }[];
  value: string | null;
  onChange: (next: string) => void;
  scroll?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: scroll ? 'wrap' : 'nowrap', gap: 8 }}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({
              flex: scroll ? undefined : 1,
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: 999,
              backgroundColor: on
                ? withAlpha(theme.palette.acc, 0.2)
                : withAlpha(theme.colors.textPrimary, 0.06),
              borderWidth: 1,
              borderColor: on ? withAlpha(theme.palette.acc, 0.4) : 'transparent',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text
              numberOfLines={1}
              color={on ? theme.palette.acc2 : theme.colors.textSecondary}
              style={{ fontSize: 13.5, fontWeight: '500' }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
