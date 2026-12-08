import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { matchCategories } from '@/modules/categories/presentation/utils/matchCategories';
import type { SourceRef } from '@/modules/movements/domain';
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

import type { Account, CreditCard } from '../../domain';

/** What the picker is set to: where the money leaves, and the pocket if there is one. */
export type FromValue = { source: SourceRef | null; pocketId: string | null };

type Props = {
  visible: boolean;
  accounts: readonly Account[];
  /** Only an expense can leave a card; an income never offers them. */
  cards?: readonly CreditCard[];
  value: FromValue;
  onChange: (next: FromValue) => void;
  onClose: () => void;
  /** What is being paid, under the title: «Para $25.000 · Comida fuera». */
  context?: string | null;
};

/** One place the money can leave from: a pocket, an account's «Libre», a card. */
type Target = {
  key: string;
  kind: 'pocket' | 'free' | 'account' | 'card';
  name: string;
  /** The account it lives in — what a search shows under the name. */
  account: Account | null;
  dot?: string;
  icon?: string;
  amount?: string;
  value: FromValue;
};

/** Where the typed part is, and whether it is in the name or in the account's name. */
type Hit = { in: 'name' | 'account'; start: number; end: number };

type Found = Target & { hit: Hit };

/**
 * «¿De dónde sale?»: every account as a card, its name on top and its pockets inside,
 * plus «Libre» — what is in no pocket. An account with no pockets is a single row.
 * The cards (credit cards) go in a section of their own.
 *
 * Choosing a pocket sends the account as the source AND the pocket's id: a pocket is
 * never a source by itself. Choosing «Libre» is the plain account, with no pocket,
 * which is also what every expense did before pockets existed.
 *
 * With many accounts and pockets the list gets long, so it has a search on top. It
 * finds a pocket by its name or by its account's («banco» lists every pocket of
 * Bancolombia), accents and capitals aside, and the keyboard's «Elegir» takes the
 * first result. It does not open with the keyboard up: most of the time the pocket
 * is right there.
 */
export function FromPickerSheet({
  visible,
  accounts,
  cards = [],
  value,
  onChange,
  onClose,
  context,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const lift = useKeyboardInset();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');

  // Every opening starts empty — the sheet stays mounted between them.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) setQuery('');
  }
  // Leaving with the keyboard up would leave it up over the form below.
  useEffect(() => {
    if (!visible) inputRef.current?.blur();
  }, [visible]);

  const targets = useMemo(() => {
    const dots = [
      theme.palette.acc,
      theme.colors.accentMint,
      theme.colors.accentAmber,
      theme.colors.accentPink,
      theme.colors.accentCoralSoft,
    ];
    const all: Target[] = [];
    for (const account of accounts) {
      const plain: FromValue = {
        source: { type: 'account', id: account.id },
        pocketId: null,
      };
      if (account.pockets.length === 0) {
        all.push({
          key: account.id,
          kind: 'account',
          name: account.name,
          account,
          icon: account.icon,
          amount: formatMoney(account.free, account.currency),
          value: plain,
        });
        continue;
      }
      account.pockets.forEach((pocket, index) => {
        all.push({
          key: pocket.id,
          kind: 'pocket',
          name: pocket.name,
          account,
          dot: dots[index % dots.length],
          amount: formatMoney(pocket.balance, account.currency),
          value: { source: plain.source, pocketId: pocket.id },
        });
      });
      all.push({
        key: `${account.id}:free`,
        kind: 'free',
        name: t('pockets.free'),
        account,
        dot: withAlpha(theme.colors.textPrimary, 0.3),
        amount: formatMoney(account.free, account.currency),
        value: plain,
      });
    }
    for (const card of cards) {
      all.push({
        key: card.id,
        kind: 'card',
        name: card.name,
        account: null,
        icon: 'credit-card',
        value: { source: { type: 'credit_card', id: card.id }, pocketId: null },
      });
    }
    return all;
  }, [accounts, cards, theme, t]);

  const typed = query.trim();
  const results: Found[] = useMemo(() => {
    if (!typed) return [];
    const byName = matchCategories(typed, targets);
    const named = new Set(byName.map(({ item }) => item.key));
    // Then by the account they live in: «banco» is every pocket of Bancolombia.
    const byAccount = matchCategories(
      typed,
      targets.flatMap((target) =>
        target.account !== null && target.kind !== 'account' && !named.has(target.key)
          ? [{ target, name: target.account.name }]
          : [],
      ),
    );
    return [
      ...byName.map(({ item, start, end }) => ({
        ...item,
        hit: { in: 'name' as const, start, end },
      })),
      ...byAccount.map(({ item, start, end }) => ({
        ...item.target,
        hit: { in: 'account' as const, start, end },
      })),
    ];
  }, [typed, targets]);

  const pick = (next: FromValue) => {
    void Haptics.selectionAsync();
    onChange(next);
    onClose();
  };

  const submit = () => {
    const first = results[0];
    if (first !== undefined) pick(first.value);
    else Keyboard.dismiss();
  };

  const isOn = (target: Target) =>
    target.value.source !== null &&
    value.source?.type === target.value.source.type &&
    value.source.id === target.value.source.id &&
    value.pocketId === target.value.pocketId;

  const cardStyle = {
    borderRadius: 18,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: withAlpha(
      theme.colors.textPrimary,
      theme.mode === 'dark' ? 0.05 : 0.035,
    ),
  };

  const section = (text: string) => (
    <Text
      uppercase
      color={theme.colors.textTertiary}
      style={{ fontSize: 10.5, letterSpacing: 2, paddingHorizontal: 4, marginTop: 6 }}
    >
      {text}
    </Text>
  );

  const list = () => {
    const cardTargets = targets.filter((target) => target.kind === 'card');
    return (
      <>
        {accounts.map((account) => {
          const own = targets.filter((target) => target.account === account);
          const whole = own[0]?.kind === 'account' ? own[0] : null;
          if (whole) {
            return (
              <View key={account.id} style={cardStyle}>
                <OptionRow
                  target={whole}
                  on={isOn(whole)}
                  sub={t('pockets.from.withoutPockets')}
                  bold
                  onPress={() => pick(whole.value)}
                />
              </View>
            );
          }
          return (
            <View
              key={account.id}
              accessibilityRole="radiogroup"
              accessibilityLabel={account.name}
              style={cardStyle}
            >
              <View
                style={{
                  height: 52,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.colors.borderSubtle,
                }}
              >
                <Tile icon={account.icon} />
                <Text
                  numberOfLines={1}
                  style={{ flex: 1, fontSize: 15.5, fontWeight: '600' }}
                >
                  {account.name}
                </Text>
                <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
                  {formatMoney(account.balance, account.currency)}
                </Text>
                <View style={{ width: 17 }} />
              </View>
              {own.map((target, index) => (
                <OptionRow
                  key={target.key}
                  target={target}
                  on={isOn(target)}
                  hint={target.kind === 'free' ? t('pockets.from.freeHint') : undefined}
                  divider={index < own.length - 1}
                  onPress={() => pick(target.value)}
                />
              ))}
            </View>
          );
        })}
        {cardTargets.length > 0 ? (
          <>
            {section(t('pockets.from.cards'))}
            <View style={cardStyle}>
              {cardTargets.map((target, index) => (
                <OptionRow
                  key={target.key}
                  target={target}
                  on={isOn(target)}
                  sub={t('pockets.from.cardSub')}
                  bold
                  divider={index < cardTargets.length - 1}
                  onPress={() => pick(target.value)}
                />
              ))}
            </View>
          </>
        ) : null}
        <View
          style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 4, paddingTop: 6 }}
        >
          <Icon name="info-circle" size={16} stroke={1.8} color={theme.palette.acc2} />
          <Text
            color={theme.colors.textSecondary}
            style={{ flex: 1, fontSize: 12.5, lineHeight: 18 }}
          >
            {t('pockets.from.info')}
          </Text>
        </View>
      </>
    );
  };

  const found = () =>
    results.length > 0 ? (
      <>
        {section(t('pockets.from.results', { count: results.length }))}
        <View style={cardStyle}>
          {results.map((target, index) => (
            <OptionRow
              key={target.key}
              target={target}
              on={isOn(target)}
              lit={index === 0}
              hit={target.hit}
              sub={
                target.kind === 'account'
                  ? t('pockets.from.withoutPockets')
                  : target.kind === 'card'
                    ? t('pockets.from.cardSub')
                    : undefined
              }
              divider={index < results.length - 1}
              onPress={() => pick(target.value)}
            />
          ))}
        </View>
      </>
    ) : (
      <Text
        color={theme.colors.textTertiary}
        style={{
          fontSize: 14,
          textAlign: 'center',
          marginTop: 28,
          paddingHorizontal: 12,
        }}
      >
        {t('pockets.from.noResults', { name: typed })}
      </Text>
    );

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      top={insets.top + 8}
      header={
        <>
          <View style={{ flex: 1, gap: 3, paddingLeft: 4 }}>
            <Text style={{ fontSize: 19, fontWeight: '600', letterSpacing: -0.2 }}>
              {t('pockets.from.title')}
            </Text>
            {context ? (
              <Text
                numberOfLines={1}
                color={theme.colors.textTertiary}
                style={{ fontSize: 13 }}
              >
                {context}
              </Text>
            ) : null}
          </View>
          <SheetHeaderButton
            icon="x"
            label={t('common.close')}
            onPress={onClose}
            size={36}
          />
        </>
      }
    >
      <View
        onLayout={lift.onLayout}
        // Leaving, it is no longer a list: a tap on its way out picked a row.
        pointerEvents={visible ? 'auto' : 'none'}
        style={{ flex: 1, paddingBottom: lift.paddingBottom }}
      >
        <View
          style={{
            marginTop: 14,
            marginHorizontal: 16,
            height: 48,
            paddingLeft: 16,
            paddingRight: 8,
            borderRadius: 24,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
          }}
        >
          <Icon name="search" size={17} stroke={2.1} color={theme.colors.textTertiary} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            returnKeyType="done"
            // Android lets the key say what it does.
            returnKeyLabel={
              Platform.OS === 'android' ? t('pockets.from.choose') : undefined
            }
            onSubmitEditing={submit}
            submitBehavior="submit"
            placeholder={t('pockets.from.search')}
            placeholderTextColor={withAlpha(theme.colors.textPrimary, 0.45)}
            accessibilityLabel={t('pockets.from.search')}
            selectionColor={theme.palette.acc}
            style={{
              flex: 1,
              height: 46,
              padding: 0,
              color: theme.colors.textPrimary,
              fontSize: 16,
              fontFamily: 'Geist_400Regular',
            }}
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('pockets.from.clear')}
              onPress={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              hitSlop={6}
              style={({ pressed }) => ({
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: withAlpha(theme.colors.textPrimary, 0.32),
                }}
              >
                <Icon name="x" size={10} stroke={2.6} color={theme.colors.bgBase} />
              </View>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: 28,
            gap: 12,
          }}
        >
          {typed ? found() : list()}
        </ScrollView>
      </View>
    </SheetShell>
  );
}

function Tile({ icon }: { icon: string }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
      }}
    >
      <Icon name={icon} size={17} stroke={1.8} color={theme.colors.textPrimary} />
    </View>
  );
}

/** A name with what was typed lit in the accent — the way categories show it. */
function Lit({
  text,
  hit,
  size,
  weight,
  color,
}: {
  text: string;
  hit?: { start: number; end: number };
  size: number;
  weight?: '400' | '500' | '600';
  color?: string;
}) {
  const { theme } = useTheme();
  return (
    <Text
      numberOfLines={1}
      color={color}
      style={{ flexShrink: 1, fontSize: size, fontWeight: weight }}
    >
      {hit ? (
        <>
          {text.slice(0, hit.start)}
          <Text color={theme.palette.acc2} style={{ fontSize: size, fontWeight: '600' }}>
            {text.slice(hit.start, hit.end)}
          </Text>
          {text.slice(hit.end)}
        </>
      ) : (
        text
      )}
    </Text>
  );
}

function OptionRow({
  target,
  on,
  sub,
  hint,
  hit,
  bold = false,
  lit = false,
  divider = false,
  onPress,
}: {
  target: Target;
  on: boolean;
  /** A second line under the name. Search results show the account there instead. */
  sub?: string;
  /** A word after the name, on the same line: «Libre · sin bolsillo». */
  hint?: string;
  hit?: Hit;
  /** The name in bold — a row that is a whole account or card, not a pocket. */
  bold?: boolean;
  /** The first search result: what «Elegir» takes. */
  lit?: boolean;
  divider?: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const owner = hit !== undefined && target.kind !== 'account' ? target.account : null;
  const tall = sub !== undefined || owner !== null;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={owner ? `${target.name}, ${owner.name}` : target.name}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tall ? 58 : 46,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: on
          ? withAlpha(theme.palette.acc, 0.13)
          : pressed
            ? withAlpha(theme.colors.textPrimary, 0.08)
            : lit
              ? withAlpha(theme.colors.textPrimary, 0.06)
              : 'transparent',
      })}
    >
      {target.icon ? (
        <Tile icon={target.icon} />
      ) : (
        <View style={{ width: 34, alignItems: 'center' }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: target.dot,
            }}
          />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Lit
            text={target.name}
            hit={hit?.in === 'name' ? hit : undefined}
            size={bold ? 15.5 : 15}
            weight={bold ? '600' : on ? '500' : '400'}
          />
          {hint ? (
            <Text
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ fontSize: 13 }}
            >
              {` · ${hint}`}
            </Text>
          ) : null}
        </View>
        {owner ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon
              name={owner.icon}
              size={12}
              stroke={2}
              color={theme.colors.textTertiary}
            />
            <Lit
              text={owner.name}
              hit={hit?.in === 'account' ? hit : undefined}
              size={12.5}
              color={theme.colors.textTertiary}
            />
          </View>
        ) : sub ? (
          <Text
            numberOfLines={1}
            color={theme.colors.textTertiary}
            style={{ fontSize: 12.5 }}
          >
            {sub}
          </Text>
        ) : null}
      </View>
      {target.amount ? (
        <Text
          tabular
          color={on || bold ? theme.colors.textPrimary : theme.colors.textSecondary}
          style={{ fontSize: 14.5 }}
        >
          {target.amount}
        </Text>
      ) : null}
      <View style={{ width: 17, alignItems: 'center' }}>
        {on ? (
          <Icon name="check" size={16} stroke={2.4} color={theme.palette.acc} />
        ) : null}
      </View>
      {divider ? (
        <View
          style={{
            position: 'absolute',
            left: 60,
            right: 0,
            bottom: 0,
            height: 1,
            backgroundColor: theme.colors.borderSubtle,
          }}
        />
      ) : null}
    </Pressable>
  );
}
