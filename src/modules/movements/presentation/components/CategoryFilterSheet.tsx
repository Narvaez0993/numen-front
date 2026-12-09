import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, ScrollView, type TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  PickerDivider,
  PickerLit,
  PickerSearchField,
  PickerSection,
  PickerTile,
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

import type { ResolvedCategory } from '../hooks/useMovementCatalogs';
import type { CategoryCounts } from '../utils/countByCategory';

type Props = {
  visible: boolean;
  categories: Record<string, ResolvedCategory>;
  counts: CategoryCounts;
  /** The chosen category, or `null` for all of them. */
  value: string | null;
  onChange: (categoryId: string | null) => void;
  onClose: () => void;
  /** Under the title: «Movimientos de diciembre». */
  subtitle: string;
};

/** One row the filter can be set to. */
type Choice = {
  id: string | null;
  name: string;
  icon: string;
  count: number;
  /** Under the name in a search: whether it is an expense or an income. */
  group?: string;
};

/**
 * The «Categoría» filter in Movements, drawn like the «Cuenta» one: «Todas» on top,
 * then expenses and income in a card each. Every category wears its own icon and
 * says how many of the month's movements it has. The used ones lead, most used
 * first; the ones with nothing this month step back to the end.
 *
 * It always has a search, accents and capitals aside, over expenses and income
 * alike; each result says which it is, and the keyboard's «Elegir» takes the first.
 */
export function CategoryFilterSheet({
  visible,
  categories,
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

  const { expenses, income, all } = useMemo(() => {
    const groups = {
      expense: t('movements.categoryFilter.expenses'),
      income: t('movements.categoryFilter.income'),
    };
    const choices = Object.values(categories).map((category) => ({
      flow: category.flow,
      choice: {
        id: category.id,
        name: category.name,
        icon: category.icon,
        count: counts.byCategory[category.id] ?? 0,
        group: groups[category.flow],
      } satisfies Choice,
    }));
    // Most used first; a tie keeps the order the user gave them.
    const byUse = (flow: ResolvedCategory['flow']) =>
      choices
        .filter((entry) => entry.flow === flow)
        .map((entry) => entry.choice)
        .sort((a, b) => b.count - a.count);
    return {
      expenses: byUse('expense'),
      income: byUse('income'),
      all: choices.map((entry) => entry.choice),
    };
  }, [categories, counts, t]);

  const typed = query.trim();
  const results = useMemo(() => (typed ? matchCategories(typed, all) : []), [typed, all]);

  const pick = (next: string | null) => {
    void Haptics.selectionAsync();
    onChange(next);
    onClose();
  };

  const submit = () => {
    const first = results[0];
    if (first !== undefined) pick(first.item.id);
    else Keyboard.dismiss();
  };

  const section = (title: string, rows: Choice[]) =>
    rows.length > 0 ? (
      <>
        <PickerSection text={title} />
        <View accessibilityRole="radiogroup" accessibilityLabel={title} style={cardStyle}>
          {rows.map((choice, index) => (
            <ChoiceRow
              key={choice.id}
              choice={choice}
              on={choice.id === value}
              divider={index < rows.length - 1}
              onPress={() => pick(choice.id)}
            />
          ))}
        </View>
      </>
    ) : null;

  const list = () => (
    <>
      <View style={cardStyle}>
        <ChoiceRow
          choice={{
            id: null,
            name: t('movements.categoryFilter.all'),
            icon: 'layout-grid',
            count: counts.total,
          }}
          on={value === null}
          strong
          onPress={() => pick(null)}
        />
      </View>
      {section(t('movements.categoryFilter.expenses'), expenses)}
      {section(t('movements.categoryFilter.income'), income)}
    </>
  );

  const found = () =>
    results.length > 0 ? (
      <>
        <PickerSection
          text={t('movements.accountFilter.results', { count: results.length })}
        />
        <View style={cardStyle}>
          {results.map(({ item, start, end }, index) => (
            <ChoiceRow
              key={item.id}
              choice={item}
              on={item.id === value}
              lit={index === 0}
              hit={{ start, end }}
              divider={index < results.length - 1}
              onPress={() => pick(item.id)}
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
        {t('movements.categoryFilter.noResults', { name: typed })}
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
              {t('movements.filters.category')}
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
          placeholder={t('movements.categoryFilter.search')}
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

function ChoiceRow({
  choice,
  on,
  hit,
  strong = false,
  lit = false,
  divider = false,
  onPress,
}: {
  choice: Choice;
  on: boolean;
  /** In a search: what was typed, lit in the name, with the group underneath. */
  hit?: { start: number; end: number };
  /** «Todas las categorías» reads like an account row: bolder. */
  strong?: boolean;
  /** The first search result: what «Elegir» takes. */
  lit?: boolean;
  divider?: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const used = choice.count > 0 || strong;
  const group = hit !== undefined ? choice.group : undefined;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${choice.name}, ${t('movements.accountFilter.count', {
        count: choice.count,
      })}`}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: group ? 58 : strong ? 54 : 50,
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
      <PickerTile icon={choice.icon} on={on} dim={!used && !on} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <PickerLit
          text={choice.name}
          hit={hit}
          size={strong ? 15.5 : 15}
          weight={strong ? '600' : on ? '500' : '400'}
          color={used || on ? undefined : theme.colors.textSecondary}
        />
        {group ? (
          <Text
            numberOfLines={1}
            color={theme.colors.textTertiary}
            style={{ fontSize: 12.5 }}
          >
            {group}
          </Text>
        ) : null}
      </View>
      <Text
        tabular
        color={
          on
            ? theme.colors.textPrimary
            : choice.count === 0
              ? withAlpha(theme.colors.textPrimary, 0.38)
              : theme.colors.textTertiary
        }
        style={{ fontSize: 14 }}
      >
        {choice.count}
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
