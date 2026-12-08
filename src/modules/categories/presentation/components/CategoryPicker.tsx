import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  CategoryLimitReachedError,
  CategoryNameTakenError,
  type Category,
} from '../../domain';
import { useCreateCategory } from '../hooks/useCreateCategory';
import { matchCategories } from '../utils/matchCategories';

/** What the picker needs of a category. */
export type PickerCategory = { id: string; name: string; icon: string };

/** «Sin categoría» travels through the list like any row; this is its id there. */
const NONE = '__none__';

/** Enough to cover a normal month without turning the top block into the list. */
const FREQUENT_MAX = 5;

type Props = {
  visible: boolean;
  /** Which kind a category created here is. */
  flow: 'expense' | 'income';
  /** This flow's categories. */
  categories: readonly PickerCategory[];
  /** Ids, the most used first. Empty for someone with no history yet. */
  frequent: readonly string[];
  value: string | null;
  /** `null` is «Sin categoría» — only offered with `allowNone`. */
  onChange: (id: string | null) => void;
  onClose: () => void;
  onClosed?: () => void;
  /** The line at the top, «Para $25.000 · Almuerzo»: what is being filed. */
  context?: string | null;
  /** An income may go without a category (HU-14). */
  allowNone?: boolean;
  /**
   * Letters that reached the form's own field while this was still opening —
   * that field keeps the keyboard for a moment. They are the start of the search.
   */
  typedAhead?: string;
};

type Row = { id: string; name: string; icon: string; start?: number; end?: number };

/**
 * Finding a category by typing it, instead of scrolling for it.
 *
 * It opens with the keyboard already up. Before a letter is typed it shows the
 * few this person uses most and, under them, every category from A to Z. Each
 * letter then filters at once — without caring about accents or capitals, and on
 * any word of a name, so «fu» finds Comida fuera. The first result is lit and is
 * what the keyboard's «Elegir» takes, so the common case is two letters and one
 * key. When nothing answers, it offers to create one with what was typed.
 */
export function CategoryPicker({
  visible,
  flow,
  categories,
  frequent,
  value,
  onChange,
  onClose,
  onClosed,
  context,
  allowNone = false,
  typedAhead = '',
}: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const lift = useKeyboardInset();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');

  // Every opening starts empty — the sheet stays mounted between them.
  const [openedFor, setOpenedFor] = useState(visible);
  const [taken, setTaken] = useState(0);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setQuery('');
      setTaken(0);
    }
  }
  if (visible && typedAhead.length > taken) {
    setQuery((current) => current + typedAhead.slice(taken));
    setTaken(typedAhead.length);
  }

  // `autoFocus` alone is not always honoured by a Modal still sliding in.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [visible]);

  const noneRow: Row = useMemo(
    () => ({ id: NONE, name: t('categories.picker.none'), icon: 'tag' }),
    [t],
  );

  const { top, rest } = useMemo(() => {
    const byId = new Map(categories.map((category) => [category.id, category]));
    const ranked = frequent.flatMap((id) => byId.get(id) ?? []);
    const shown = ranked.slice(0, FREQUENT_MAX);
    const seen = new Set(shown.map((category) => category.id));
    const alphabetical = categories
      .filter((category) => !seen.has(category.id))
      .sort((a, b) =>
        a.name.localeCompare(b.name, i18n.language, { sensitivity: 'base' }),
      );
    return { top: shown, rest: alphabetical };
  }, [categories, frequent, i18n.language]);

  const typed = query.trim();
  const results: Row[] = useMemo(() => {
    if (!typed) return [];
    // The ones this person uses come first among equals.
    const pool = [...top, ...rest, ...(allowNone ? [noneRow] : [])];
    return matchCategories(typed, pool).map(({ item, start, end }) => ({
      ...item,
      start,
      end,
    }));
  }, [typed, top, rest, allowNone, noneRow]);

  const pick = (id: string) => {
    void Haptics.selectionAsync();
    onChange(id === NONE ? null : id);
    onClose();
  };

  const createRef = useRef<(() => void) | null>(null);

  const submit = () => {
    if (!typed) {
      onClose();
      return;
    }
    const first = results[0];
    if (first !== undefined) {
      pick(first.id);
      return;
    }
    createRef.current?.();
  };

  const selected = value ?? (allowNone ? NONE : null);
  const label = (text: string, first: boolean) => (
    <Text
      color={theme.colors.textTertiary}
      style={{
        fontSize: 11,
        letterSpacing: 2,
        textTransform: 'uppercase',
        marginTop: first ? 18 : 22,
        marginBottom: 6,
      }}
    >
      {text}
    </Text>
  );

  const renderRow = (row: Row, lit = false) => (
    <CategoryOption
      key={row.id}
      row={row}
      lit={lit}
      selected={row.id === selected}
      onPress={() => pick(row.id)}
    />
  );

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      onClosed={onClosed}
      top={insets.top + 8}
      header={
        <>
          <SheetHeaderButton
            icon="chevron-left"
            label={t('categories.picker.back')}
            onPress={onClose}
            size={36}
          />
          <View style={{ flex: 1, alignItems: 'center' }}>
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
          <View style={{ width: 36 }} />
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
            marginHorizontal: 20,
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
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            returnKeyType="done"
            // Android lets the key say what it does.
            returnKeyLabel={
              Platform.OS === 'android' ? t('categories.picker.choose') : undefined
            }
            onSubmitEditing={submit}
            submitBehavior="submit"
            placeholder={t('categories.searchPlaceholder')}
            placeholderTextColor={withAlpha(theme.colors.textPrimary, 0.45)}
            accessibilityLabel={t('categories.searchPlaceholder')}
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
              accessibilityLabel={t('categories.picker.clear')}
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
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: 24,
          }}
        >
          {typed ? (
            results.length > 0 ? (
              results.map((row, index) => renderRow(row, index === 0))
            ) : (
              <CreateCategoryRow
                name={typed}
                flow={flow}
                registerCreate={(create) => {
                  createRef.current = create;
                }}
                onCreated={(id) => pick(id)}
              />
            )
          ) : (
            <>
              {allowNone ? (
                <View style={{ marginTop: 10 }}>{renderRow(noneRow)}</View>
              ) : null}
              {top.length > 0 ? (
                <>
                  {label(t('categories.picker.frequent'), !allowNone)}
                  {top.map((row) => renderRow(row))}
                  {label(t('categories.picker.all'), false)}
                </>
              ) : (
                <View style={{ height: 10 }} />
              )}
              {rest.map((row) => renderRow(row))}
            </>
          )}
        </ScrollView>
      </View>
    </SheetShell>
  );
}

function CategoryOption({
  row,
  lit,
  selected,
  onPress,
}: {
  row: Row;
  lit: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const accent = lit || selected;
  const hasHit = row.start !== undefined && row.end !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.name}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 54,
        marginHorizontal: -10,
        paddingHorizontal: 10,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: pressed
          ? withAlpha(theme.colors.textPrimary, 0.09)
          : lit
            ? withAlpha(theme.colors.textPrimary, 0.06)
            : 'transparent',
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: accent
            ? withAlpha(theme.palette.acc, 0.2)
            : withAlpha(theme.colors.textPrimary, 0.06),
        }}
      >
        <Icon
          name={row.icon}
          size={17}
          stroke={1.9}
          color={accent ? theme.palette.acc2 : theme.colors.textSecondary}
        />
      </View>
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 15.5 }}>
        {hasHit ? (
          <>
            {row.name.slice(0, row.start)}
            <Text
              color={theme.palette.acc2}
              style={{ fontSize: 15.5, fontWeight: '600' }}
            >
              {row.name.slice(row.start, row.end)}
            </Text>
            {row.name.slice(row.end)}
          </>
        ) : (
          row.name
        )}
      </Text>
      {selected ? (
        <Icon name="check" size={18} stroke={2.4} color={theme.palette.acc} />
      ) : null}
    </Pressable>
  );
}

/**
 * «Crear «Gimnasio»» — what is left when nothing answers.
 *
 * It owns the mutation, so a picker that never reaches this point never needs a
 * query client.
 */
function CreateCategoryRow({
  name,
  flow,
  registerCreate,
  onCreated,
}: {
  name: string;
  flow: 'expense' | 'income';
  registerCreate: (create: () => void) => void;
  onCreated: (id: string) => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const create = useCreateCategory();
  const [failure, setFailure] = useState<string | null>(null);
  const display = name.charAt(0).toLocaleUpperCase() + name.slice(1);

  // A different name is a different attempt: the last one's error no longer applies.
  const [failedFor, setFailedFor] = useState(name);
  if (failedFor !== name) {
    setFailedFor(name);
    setFailure(null);
  }

  const run = () => {
    if (create.isPending) return;
    setFailure(null);
    create.mutate(
      { name: display, icon: 'tag', color: 'purple', flow },
      {
        onSuccess: (created: Category) => {
          // In the list before the refetch lands, so the form shows it at once.
          queryClient.setQueryData<readonly Category[]>(
            ['categories', 'overview'],
            (old) =>
              old && !old.some((item) => item.id === created.id)
                ? [...old, created]
                : old,
          );
          onCreated(created.id);
        },
        onError: (error) => {
          setFailure(
            error instanceof CategoryLimitReachedError
              ? t('categories.limitReached.description')
              : error instanceof CategoryNameTakenError
                ? t('categories.form.errors.nameTaken')
                : t('categories.form.errors.generic'),
          );
        },
      },
    );
  };

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    registerCreate(() => runRef.current());
    return () => registerCreate(() => {});
  }, [registerCreate]);

  return (
    <View style={{ paddingTop: 10 }}>
      <Text
        color={theme.colors.textTertiary}
        style={{ fontSize: 13, marginBottom: 8, paddingHorizontal: 2 }}
      >
        {t('categories.picker.missing', { name: display })}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('categories.picker.create', { name: display })}
        onPress={run}
        disabled={create.isPending}
        style={({ pressed }) => ({
          height: 54,
          marginHorizontal: -10,
          paddingHorizontal: 10,
          borderRadius: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          backgroundColor: withAlpha(theme.colors.textPrimary, pressed ? 0.09 : 0.06),
        })}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: withAlpha(theme.palette.acc, 0.2),
          }}
        >
          {create.isPending ? (
            <ActivityIndicator size="small" color={theme.palette.acc2} />
          ) : (
            <Icon name="plus" size={17} stroke={2.1} color={theme.palette.acc2} />
          )}
        </View>
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 15.5 }}>
          {t('categories.picker.createPrefix')}
          <Text color={theme.palette.acc2} style={{ fontSize: 15.5, fontWeight: '600' }}>
            {t('categories.picker.quoted', { name: display })}
          </Text>
        </Text>
      </Pressable>
      {failure !== null ? (
        <Text
          color={theme.colors.accentCoral}
          style={{ fontSize: 12, lineHeight: 16, marginTop: 10, paddingHorizontal: 2 }}
        >
          {failure}
        </Text>
      ) : null}
    </View>
  );
}
