import { forwardRef } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme, type Theme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

/**
 * The pieces every account-and-pocket list draws the same way: «¿De dónde sale?»
 * and the account filter in Movements. One look, so a pocket reads the same
 * wherever it shows up.
 */

/** A pocket's dot, by its place in its account. Both lists colour them alike. */
export function pocketDot(theme: Theme, index: number): string {
  const dots = [
    theme.palette.acc,
    theme.colors.accentMint,
    theme.colors.accentAmber,
    theme.colors.accentPink,
    theme.colors.accentCoralSoft,
  ];
  return dots[index % dots.length] ?? theme.palette.acc;
}

/** The card an account and its pockets sit in. */
export function usePickerCardStyle() {
  const { theme } = useTheme();
  return {
    borderRadius: 18,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: withAlpha(
      theme.colors.textPrimary,
      theme.mode === 'dark' ? 0.05 : 0.035,
    ),
  };
}

/** A small capitals label over a group of cards: «CUENTAS», «TARJETAS». */
export function PickerSection({ text }: { text: string }) {
  const { theme } = useTheme();
  return (
    <Text
      uppercase
      color={theme.colors.textTertiary}
      style={{ fontSize: 10.5, letterSpacing: 2, paddingHorizontal: 4, marginTop: 6 }}
    >
      {text}
    </Text>
  );
}

/** An account's or a card's icon in its rounded square. */
export function PickerTile({
  icon,
  on = false,
  dim = false,
}: {
  icon: string;
  on?: boolean;
  /** Nothing in it this month: the tile steps back so the used ones lead. */
  dim?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on
          ? withAlpha(theme.palette.acc, 0.22)
          : withAlpha(theme.colors.textPrimary, dim ? 0.05 : 0.08),
      }}
    >
      <Icon
        name={icon}
        size={17}
        stroke={1.8}
        color={
          on
            ? theme.palette.acc2
            : dim
              ? theme.colors.textTertiary
              : theme.colors.textPrimary
        }
      />
    </View>
  );
}

/** A pocket's coloured dot, centred where an account has its icon. */
export function PickerDot({ color }: { color: string }) {
  return (
    <View style={{ width: 34, alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
    </View>
  );
}

/** A name with what was typed lit in the accent — the way categories show it. */
export function PickerLit({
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

/** The line under a row's last-but-one item, starting where the name starts. */
export function PickerDivider() {
  const { theme } = useTheme();
  return (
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
  );
}

type SearchFieldProps = {
  value: string;
  onChangeText: (next: string) => void;
  /** The keyboard's key: takes the first result. */
  onSubmit: () => void;
  placeholder: string;
  clearLabel: string;
  /** What the keyboard's key says on Android, where it can say it: «Elegir». */
  submitLabel: string;
};

/** The round search field on top of the list, with its clear button. */
export const PickerSearchField = forwardRef<TextInput, SearchFieldProps>(
  function PickerSearchField(
    { value, onChangeText, onSubmit, placeholder, clearLabel, submitLabel },
    ref,
  ) {
    const { theme } = useTheme();
    const focus = () => {
      if (ref && typeof ref !== 'function') ref.current?.focus();
    };
    return (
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
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          returnKeyType="done"
          // Android lets the key say what it does.
          returnKeyLabel={Platform.OS === 'android' ? submitLabel : undefined}
          onSubmitEditing={onSubmit}
          submitBehavior="submit"
          placeholder={placeholder}
          placeholderTextColor={withAlpha(theme.colors.textPrimary, 0.45)}
          accessibilityLabel={placeholder}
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
        {value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            onPress={() => {
              onChangeText('');
              focus();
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
    );
  },
);
