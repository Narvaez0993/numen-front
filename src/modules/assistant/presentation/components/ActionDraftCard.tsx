import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { type CurrencyCode, MINOR_UNIT_EXPONENT } from '@/shared/domain';
import { Pill, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { toIsoDate } from '@/shared/presentation/utils/dates';
import {
  currencySymbol,
  formatAmountDigits,
} from '@/shared/presentation/utils/formatMoney';

import type { ActionDraft, ActionDraftOverrides } from '../../domain/types/Assistant';
import {
  buildActionDraftView,
  isAskable,
  offersAmount,
  type AskableField,
} from '../utils/actionDraftView';

import {
  AskLabel,
  ConfirmButton,
  DraftShell,
  PickChip,
  QuietAction,
} from './draftChrome';

type Props = {
  actionDraft: ActionDraft;
  /** The device's local day; defaults to now for the callers that have none. */
  today?: string;
  /** Carries what the card asked: the account picked, the amount typed. */
  onConfirm?: (overrides?: ActionDraftOverrides) => void;
  onDiscard?: () => void;
  busy?: boolean;
};

/** Past this many options chips stop being a glance, so a search box joins them. */
const SEARCH_FROM = 6;

type Option = { id: string; name: string };

/**
 * Anything the app can do, waiting for a human yes.
 *
 * One card for every entity and action, because the question is always the
 * same one — «is this what you meant?» — and eleven cards would drift apart the
 * way the first two did. The name of the thing leads, like the amount does on a
 * movement; what changes is drawn as before → after, and what merely describes
 * the thing folds into a line under its name.
 *
 * It asks only what the agent is not allowed to decide: which account the money
 * leaves from. A recurring payment may honestly have no amount yet — the bill
 * changes every month — so that field is offered, never required.
 */
export function ActionDraftCard({
  actionDraft,
  today,
  onConfirm,
  onDiscard,
  busy = false,
}: Props) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const accounts = useAccounts();
  const day = useMemo(() => today ?? toIsoDate(new Date()), [today]);

  const [picked, setPicked] = useState<Partial<Record<AskableField, Option>>>({});
  const [digits, setDigits] = useState('');
  const [query, setQuery] = useState('');

  const pending = actionDraft.status === 'pending';
  const asks = pending ? actionDraft.missing.filter(isAskable) : [];
  // Something the card has no control for: it cannot be answered here, so the
  // card says so instead of offering a yes the server would refuse.
  const unanswerable = pending ? actionDraft.missing.filter((f) => !isAskable(f)) : [];
  const asksAmount = offersAmount(actionDraft);
  const amount = Number(digits || '0');

  const currency =
    actionDraft.currency in MINOR_UNIT_EXPONENT
      ? (actionDraft.currency as CurrencyCode)
      : undefined;

  const optionsFor = (field: AskableField): Option[] => [
    ...(accounts.data?.accounts ?? []).map(({ id, name }) => ({ id, name })),
    // Only a recurring payment can be charged to a card.
    ...(field === 'source_id'
      ? (accounts.data?.creditCards ?? []).map(({ id, name }) => ({ id, name }))
      : []),
  ];

  const view = buildActionDraftView(actionDraft, t, i18n.language, day, {
    sourceName: picked.source_id?.name ?? null,
    amount: amount > 0 ? amount : null,
  });

  const handleConfirm = () => {
    const overrides: ActionDraftOverrides = {};
    for (const field of asks) {
      const option = picked[field];
      if (option) overrides[field] = option.id;
    }
    if (asksAmount && amount > 0) overrides.amount = amount;
    onConfirm?.(Object.keys(overrides).length > 0 ? overrides : undefined);
  };

  const ready = asks.every((field) => picked[field] !== undefined);

  return (
    <DraftShell>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            variant="micro"
            uppercase
            color={theme.palette.acc2}
            style={{ letterSpacing: 2 }}
          >
            {view.kind}
          </Text>
          {view.statusLabel !== null ? (
            <Pill variant="neutral" uppercase>
              {view.statusLabel}
            </Pill>
          ) : null}
        </View>
        <Text
          numberOfLines={2}
          style={{ fontSize: 29, lineHeight: 34, fontWeight: '300', letterSpacing: -0.9 }}
        >
          {view.title}
        </Text>
        {view.lines[0] ? (
          <Text tabular numberOfLines={2} style={{ fontSize: 14.5 }}>
            {view.lines[0]}
          </Text>
        ) : null}
        {view.lines[1] ? (
          <Text
            tabular
            numberOfLines={2}
            color={theme.colors.textTertiary}
            style={{ fontSize: 11.5 }}
          >
            {view.lines[1]}
          </Text>
        ) : null}
        {view.note !== null ? (
          <Text color={theme.colors.textTertiary} style={{ fontSize: 11.5 }}>
            {view.note}
          </Text>
        ) : null}
      </View>

      {view.changes.length > 0 ? (
        <View>
          {view.changes.map((change) => (
            <View
              key={change.field}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: 34,
                gap: 10,
              }}
            >
              <Text
                numberOfLines={1}
                color={theme.colors.textSecondary}
                style={{ flex: 1, fontSize: 14 }}
              >
                {change.label}
              </Text>
              {change.before !== null ? (
                <Text
                  tabular
                  numberOfLines={1}
                  color={theme.colors.textTertiary}
                  style={{
                    flexShrink: 1,
                    fontSize: 14,
                    textDecorationLine: 'line-through',
                  }}
                >
                  {change.before}
                </Text>
              ) : null}
              <Text tabular numberOfLines={1} style={{ flexShrink: 1, fontSize: 14 }}>
                {change.after}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {asksAmount ? (
        <View style={{ gap: 10 }}>
          <AskLabel>{t('assistant.action.amount.label')}</AskLabel>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              minHeight: 46,
              paddingHorizontal: 16,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: theme.colors.borderSubtle,
              backgroundColor: theme.colors.bgFloat,
            }}
          >
            {digits ? (
              <Text color={theme.colors.textSecondary} style={{ fontSize: 14 }}>
                {currencySymbol(currency)}
              </Text>
            ) : null}
            <TextInput
              accessibilityLabel={t('assistant.action.amount.placeholder')}
              value={formatAmountDigits(digits, currency)}
              onChangeText={(text) => setDigits(text.replace(/\D/g, '').slice(0, 12))}
              placeholder={t('assistant.action.amount.placeholder')}
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="number-pad"
              editable={!busy}
              selectionColor={theme.palette.acc}
              style={{
                flex: 1,
                fontSize: 14,
                color: theme.colors.textPrimary,
                fontFamily: 'Geist_400Regular',
                fontVariant: ['tabular-nums'],
                padding: 0,
              }}
            />
          </View>
        </View>
      ) : null}

      {asks.map((field) => {
        const options = optionsFor(field);
        const searchable = options.length >= SEARCH_FROM;
        const needle = query.trim().toLowerCase();
        const visible =
          searchable && needle
            ? options.filter((option) => option.name.toLowerCase().includes(needle))
            : options;
        return (
          <View key={field} style={{ gap: 10 }}>
            <AskLabel>
              {field === 'source_id'
                ? t('assistant.action.ask.source')
                : t(`assistant.action.ask.account.${actionDraft.action}`, {
                    defaultValue: t('assistant.action.ask.account.create'),
                  })}
            </AskLabel>
            {searchable ? (
              <TextInput
                accessibilityLabel={t('common.search')}
                value={query}
                onChangeText={setQuery}
                placeholder={t('common.search')}
                placeholderTextColor={theme.colors.textTertiary}
                autoCorrect={false}
                selectionColor={theme.palette.acc}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 14,
                  paddingVertical: 0,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                  backgroundColor: theme.colors.bgFloat,
                  fontSize: 13,
                  color: theme.colors.textPrimary,
                  fontFamily: 'Geist_400Regular',
                }}
              />
            ) : null}
            {options.length === 0 && accounts.data !== undefined ? (
              <Text
                color={theme.colors.textTertiary}
                style={{ fontSize: 11.5, lineHeight: 16 }}
              >
                {t('assistant.action.noAccounts')}
              </Text>
            ) : visible.length === 0 && options.length > 0 ? (
              <Text color={theme.colors.textTertiary} style={{ fontSize: 11.5 }}>
                {t('common.noMatches')}
              </Text>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {visible.map((option) => (
                  <PickChip
                    key={option.id}
                    label={option.name}
                    active={picked[field]?.id === option.id}
                    disabled={busy}
                    onPress={() =>
                      setPicked((current) => ({ ...current, [field]: option }))
                    }
                  />
                ))}
              </View>
            )}
          </View>
        );
      })}

      {unanswerable.length > 0 ? (
        <Text
          color={theme.colors.textTertiary}
          style={{ fontSize: 11.5, lineHeight: 16 }}
        >
          {t('assistant.action.missingOther')}
        </Text>
      ) : null}

      {pending ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <ConfirmButton
            label={view.confirmLabel}
            onPress={handleConfirm}
            disabled={busy || !onConfirm || !ready || unanswerable.length > 0}
          />
          <QuietAction
            label={t('assistant.draft.discard')}
            onPress={onDiscard}
            disabled={busy}
          />
        </View>
      ) : null}
    </DraftShell>
  );
}
