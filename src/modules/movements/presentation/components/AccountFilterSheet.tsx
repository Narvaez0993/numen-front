import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, ScrollView, type TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  PickerDivider,
  PickerDot,
  PickerLit,
  PickerSearchField,
  PickerSection,
  PickerTile,
  pocketDot,
  usePickerCardStyle,
} from '@/modules/accounts/presentation/components/PickerParts';
import { matchCategories } from '@/modules/categories/presentation/utils/matchCategories';
import {
  Icon,
  SheetHeaderButton,
  SheetShell,
  Text,
} from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { MovementCatalogs, ResolvedSource } from '../hooks/useMovementCatalogs';
import type { PlaceCounts } from '../utils/countByPlace';

/** What the filter is set to: a whole account (card, goal) or one pocket, or neither. */
export type AccountFilterValue = { sourceId: string | null; pocketId: string | null };

type Props = {
  visible: boolean;
  catalogs: MovementCatalogs;
  counts: PlaceCounts;
  value: AccountFilterValue;
  onChange: (next: AccountFilterValue) => void;
  onClose: () => void;
  /** Under the title: «Movimientos de diciembre». */
  subtitle: string;
};

/** One row the filter can be set to. */
type Place = {
  key: string;
  kind: 'account' | 'pocket' | 'card' | 'goal';
  name: string;
  /** For a pocket, the account it lives in — what a search shows under the name. */
  account: ResolvedSource | null;
  icon?: string;
  dot?: string;
  count: number;
  /** An account split into pockets: its row is «Toda la cuenta». */
  split?: boolean;
  value: AccountFilterValue;
};

type Found = Place & { hit: { in: 'name' | 'account'; start: number; end: number } };

const ALL: AccountFilterValue = { sourceId: null, pocketId: null };

/**
 * The «Cuenta» filter in Movements, drawn like «¿De dónde sale?»: every account is a
 * card, the whole account on top («Toda la cuenta») and its pockets inside. Cards and
 * goals go in sections of their own. Each row says how many of the month's movements
 * it has, so you see where they are before choosing.
 *
 * It always has a search: it finds accounts and pockets, a pocket also by its
 * account's name, accents and capitals aside, and the keyboard's «Elegir» takes the
 * first result.
 */
export function AccountFilterSheet({
  visible,
  catalogs,
  counts,
  value,
  onChange,
  onClose,
  subtitle,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const lift = useKeyboardInset();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const cardStyle = usePickerCardStyle();

  // Every opening starts empty — the sheet stays mounted between them.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) setQuery('');
  }
  useEffect(() => {
    if (!visible) inputRef.current?.blur();
  }, [visible]);

  const { accounts, cards, goals, places } = useMemo(() => {
    const accountRows: { whole: Place; pockets: Place[] }[] = [];
    const cardRows: Place[] = [];
    const goalRows: Place[] = [];
    for (const source of Object.values(catalogs.sourceById)) {
      const whole: Place = {
        key: source.id,
        kind:
          source.type === 'credit_card'
            ? 'card'
            : source.type === 'goal'
              ? 'goal'
              : 'account',
        name: source.name,
        account: null,
        icon: source.icon,
        count: counts.bySource[source.id] ?? 0,
        value: { sourceId: source.id, pocketId: null },
      };
      if (whole.kind === 'card') {
        cardRows.push(whole);
        continue;
      }
      if (whole.kind === 'goal') {
        goalRows.push(whole);
        continue;
      }
      const pockets = (catalogs.pocketsByAccountId[source.id] ?? []).map(
        (pocket, index): Place => ({
          key: pocket.id,
          kind: 'pocket',
          name: pocket.name,
          account: source,
          dot: pocketDot(theme, index),
          count: counts.byPocket[pocket.id] ?? 0,
          value: { sourceId: null, pocketId: pocket.id },
        }),
      );
      accountRows.push({ whole: { ...whole, split: pockets.length > 0 }, pockets });
    }
    return {
      accounts: accountRows,
      cards: cardRows,
      goals: goalRows,
      places: [
        ...accountRows.flatMap(({ whole, pockets }) => [whole, ...pockets]),
        ...cardRows,
        ...goalRows,
      ],
    };
  }, [catalogs, counts, theme]);

  const typed = query.trim();
  const results: Found[] = useMemo(() => {
    if (!typed) return [];
    const byName = matchCategories(typed, places);
    const named = new Set(byName.map(({ item }) => item.key));
    // Then by the account they live in: «banco» is every pocket of Bancolombia.
    const byAccount = matchCategories(
      typed,
      places.flatMap((place) =>
        place.account !== null && !named.has(place.key)
          ? [{ place, name: place.account.name }]
          : [],
      ),
    );
    return [
      ...byName.map(({ item, start, end }) => ({
        ...item,
        hit: { in: 'name' as const, start, end },
      })),
      ...byAccount.map(({ item, start, end }) => ({
        ...item.place,
        hit: { in: 'account' as const, start, end },
      })),
    ];
  }, [typed, places]);

  const pick = (next: AccountFilterValue) => {
    void Haptics.selectionAsync();
    onChange(next);
    onClose();
  };

  const submit = () => {
    const first = results[0];
    if (first !== undefined) pick(first.value);
    else Keyboard.dismiss();
  };

  const isOn = (place: AccountFilterValue) =>
    place.sourceId === value.sourceId && place.pocketId === value.pocketId;

  const plainSection = (title: string, rows: Place[]) =>
    rows.length > 0 ? (
      <>
        <PickerSection text={title} />
        <View style={cardStyle}>
          {rows.map((place, index) => (
            <PlaceRow
              key={place.key}
              place={place}
              on={isOn(place.value)}
              divider={index < rows.length - 1}
              onPress={() => pick(place.value)}
            />
          ))}
        </View>
      </>
    ) : null;

  const list = () => (
    <>
      <View style={cardStyle}>
        <PlaceRow
          place={{
            key: 'all',
            kind: 'account',
            name: t('movements.accountFilter.all'),
            account: null,
            icon: 'layout-grid',
            count: counts.total,
            value: ALL,
          }}
          on={isOn(ALL)}
          onPress={() => pick(ALL)}
        />
      </View>
      {accounts.length > 0 ? (
        <PickerSection text={t('movements.accountFilter.accounts')} />
      ) : null}
      {accounts.map(({ whole, pockets }) => (
        <View
          key={whole.key}
          accessibilityRole="radiogroup"
          accessibilityLabel={whole.name}
          style={cardStyle}
        >
          <PlaceRow
            place={whole}
            on={isOn(whole.value)}
            sub={whole.split ? t('movements.accountFilter.whole') : undefined}
            divider={pockets.length > 0}
            onPress={() => pick(whole.value)}
          />
          {pockets.map((pocket, index) => (
            <PlaceRow
              key={pocket.key}
              place={pocket}
              on={isOn(pocket.value)}
              divider={index < pockets.length - 1}
              onPress={() => pick(pocket.value)}
            />
          ))}
        </View>
      ))}
      {plainSection(t('movements.accountFilter.cards'), cards)}
      {plainSection(t('movements.accountFilter.goals'), goals)}
    </>
  );

  const found = () =>
    results.length > 0 ? (
      <>
        <PickerSection
          text={t('movements.accountFilter.results', { count: results.length })}
        />
        <View style={cardStyle}>
          {results.map((place, index) => (
            <PlaceRow
              key={place.key}
              place={place}
              on={isOn(place.value)}
              lit={index === 0}
              hit={place.hit}
              sub={place.split ? t('movements.accountFilter.whole') : undefined}
              divider={index < results.length - 1}
              onPress={() => pick(place.value)}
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
        {t('movements.accountFilter.noResults', { name: typed })}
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
              {t('movements.filters.account')}
            </Text>
            <Text
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ fontSize: 13 }}
            >
              {subtitle}
            </Text>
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
        <PickerSearchField
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          onSubmit={submit}
          placeholder={t('movements.accountFilter.search')}
          clearLabel={t('movements.accountFilter.clear')}
          submitLabel={t('movements.accountFilter.choose')}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: 28,
            gap: 10,
          }}
        >
          {typed ? found() : list()}
        </ScrollView>
      </View>
    </SheetShell>
  );
}

function PlaceRow({
  place,
  on,
  sub,
  hit,
  lit = false,
  divider = false,
  onPress,
}: {
  place: Place;
  on: boolean;
  /** A second line under the name: «Toda la cuenta». Search results show the account there instead. */
  sub?: string;
  hit?: Found['hit'];
  /** The first search result: what «Elegir» takes. */
  lit?: boolean;
  divider?: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const owner = hit !== undefined ? place.account : null;
  const tall = sub !== undefined || owner !== null;
  const whole = place.kind !== 'pocket';

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${owner ? `${place.name}, ${owner.name}` : place.name}, ${t(
        'movements.accountFilter.count',
        { count: place.count },
      )}`}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tall ? 58 : whole ? 54 : 46,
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
      {place.icon ? (
        <PickerTile icon={place.icon} on={on} />
      ) : (
        <PickerDot color={place.dot ?? theme.palette.acc} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <PickerLit
          text={place.name}
          hit={hit?.in === 'name' ? hit : undefined}
          size={whole ? 15.5 : 15}
          weight={whole ? '600' : on ? '500' : '400'}
        />
        {owner ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon
              name={owner.icon}
              size={12}
              stroke={2}
              color={theme.colors.textTertiary}
            />
            <Text
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ flexShrink: 1, fontSize: 12.5 }}
            >
              {hit?.in === 'account' ? (
                <>
                  {t('movements.accountFilter.pocketOfPrefix')}
                  <PickerLit
                    text={owner.name}
                    hit={hit}
                    size={12.5}
                    color={theme.colors.textTertiary}
                  />
                </>
              ) : (
                t('movements.accountFilter.pocketOf', { account: owner.name })
              )}
            </Text>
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
      <Text
        tabular
        color={
          on
            ? theme.colors.textPrimary
            : place.count === 0
              ? withAlpha(theme.colors.textPrimary, 0.38)
              : theme.colors.textTertiary
        }
        style={{ fontSize: 14 }}
      >
        {place.count}
      </Text>
      <View style={{ width: 17, alignItems: 'center' }}>
        {on ? (
          <Icon name="check" size={16} stroke={2.4} color={theme.palette.acc} />
        ) : null}
      </View>
      {divider ? <PickerDivider /> : null}
    </Pressable>
  );
}
