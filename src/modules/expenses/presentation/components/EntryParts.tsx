import { useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { CurrencyCode } from '@/shared/domain';
import { Icon, SymbolOrder, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import {
  currencySymbol,
  formatAmountDigits,
  symbolTrails,
} from '@/shared/presentation/utils/formatMoney';

/** Past this many digits the number stops being an amount anyone spends. */
const MAX_DIGITS = 12;

/** A phone this short (an iPhone SE) still has to fit the form above its
 *  keyboard, so the figures come down a size. */
const COMPACT_HEIGHT = 700;

export function useCompactEntry(): boolean {
  const { height } = useWindowDimensions();
  return height < COMPACT_HEIGHT;
}

type AmountInputProps = {
  digits: string;
  onChangeDigits: (next: string) => void;
  currency?: CurrencyCode;
  /** `+` on an income. Nothing on an expense: the tab already says «Gasto». */
  sign?: string;
  /** The ink — mint for an income, grey for a transfer. */
  color?: string;
  /** The amount was refused (HU-13): coral, and a short shake to say where. */
  flagged?: boolean;
  autoFocus?: boolean;
  inputRef?: RefObject<TextInput | null>;
  /** Android's number pad has a «next» key; it moves on to the description. */
  onSubmit?: () => void;
};

/**
 * The amount, typed on the phone's own keyboard.
 *
 * What is seen is a `Text`, centred and formatted — `25.000`, never `25000` — and
 * what is typed into is a transparent field laid over it. A real field cannot be
 * centred with its currency symbol beside it and still format as it goes, and
 * an app keypad (the old answer) put a second keyboard on screen the moment the
 * description was touched.
 *
 * The caret is drawn: it blinks only while the field has focus, and stays still
 * for people who asked the phone to reduce motion.
 *
 * Never masked by the privacy eye, unlike every other figure: a number you are
 * typing has to be seen to be typed.
 */
export function AmountInput({
  digits,
  onChangeDigits,
  currency,
  sign = '',
  color,
  flagged = false,
  autoFocus = false,
  inputRef,
  onSubmit,
}: AmountInputProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const compact = useCompactEntry();
  const reduceMotion = useReducedMotion();
  const ownRef = useRef<TextInput>(null);
  const ref = inputRef ?? ownRef;
  const [focused, setFocused] = useState(false);

  const size = compact ? 46 : 56;
  const tint = flagged ? theme.colors.accentCoral : (color ?? theme.colors.textPrimary);
  const shown = formatAmountDigits(digits, currency);

  // A field asked to focus while its Modal is still sliding in is ignored on
  // Android. Waiting out the slide is the one way that holds on both.
  useEffect(() => {
    if (!autoFocus) return;
    const id = setTimeout(() => ref.current?.focus(), Platform.OS === 'ios' ? 150 : 300);
    return () => clearTimeout(id);
  }, [autoFocus, ref]);

  const caret = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(caret);
    if (!focused) {
      caret.value = withTiming(0, { duration: 120 });
      return;
    }
    caret.value = 1;
    if (reduceMotion) return;
    caret.value = withRepeat(
      withSequence(
        withDelay(520, withTiming(0, { duration: 140 })),
        withDelay(340, withTiming(1, { duration: 140 })),
      ),
      -1,
      false,
    );
  }, [focused, reduceMotion, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  // The shake iOS gives a wrong passcode: the number says it is the problem.
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!flagged || reduceMotion) return;
    shake.value = withSequence(
      withTiming(-7, { duration: 50 }),
      withTiming(6, { duration: 70 }),
      withTiming(-4, { duration: 70 }),
      withTiming(0, { duration: 60 }),
    );
  }, [flagged, reduceMotion, shake]);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          alignSelf: 'stretch',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: size + 12,
          paddingHorizontal: 12,
        },
        shakeStyle,
      ]}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, gap: 4 }}
      >
        {/* The sign always leads; the symbol goes where its currency writes it. */}
        {sign && symbolTrails(currency) ? (
          <Text
            color={flagged || color ? tint : theme.colors.textTertiary}
            style={{ fontSize: compact ? 22 : 26, fontWeight: '300' }}
          >
            {sign}
          </Text>
        ) : null}
        <SymbolOrder
          currency={currency}
          symbol={
            <Text
              color={flagged || color ? tint : theme.colors.textTertiary}
              style={{ fontSize: compact ? 22 : 26, fontWeight: '300' }}
            >
              {symbolTrails(currency) ? '' : sign}
              {currencySymbol(currency)}
            </Text>
          }
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            color={digits || flagged ? tint : theme.colors.textTertiary}
            style={{
              flexShrink: 1,
              fontSize: size,
              lineHeight: Math.round(size * 1.18),
              fontWeight: '500',
              letterSpacing: compact ? -2.1 : -2.6,
              fontVariant: ['tabular-nums'],
            }}
          >
            {shown || '0'}
          </Text>
        </SymbolOrder>
      </View>
      <Animated.View
        style={[
          {
            width: 2,
            height: size * 0.78,
            marginLeft: 3,
            borderRadius: 1,
            backgroundColor: theme.palette.acc,
          },
          caretStyle,
        ]}
      />

      <TextInput
        ref={ref}
        value={digits}
        onChangeText={(next) =>
          onChangeDigits(
            next
              .replace(/\D/g, '')
              .replace(/^0+(?=\d)/, '')
              .slice(0, MAX_DIGITS),
          )
        }
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmit}
        keyboardType="number-pad"
        returnKeyType={onSubmit ? 'next' : 'done'}
        caretHidden
        selectionColor="transparent"
        accessibilityLabel={t('expenses.form.amountLabel')}
        accessibilityValue={{ text: shown || '0' }}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          color: 'transparent',
          fontSize: 16,
          padding: 0,
          // Android draws a fully transparent colour as «no colour» and falls back
          // to the theme's black, so the raw digits showed beside the formatted
          // amount. Fading the whole field hides them whatever colour it picks; it
          // still takes the tap and the typing.
          ...(Platform.OS === 'android' ? { opacity: 0.02 } : null),
        }}
      />
    </Animated.View>
  );
}

type DescriptionInputProps = {
  value: string;
  onChangeText: (next: string) => void;
  autoFocus?: boolean;
  inputRef?: RefObject<TextInput | null>;
  /** The keyboard's own return key. Without it, return only closes the keyboard. */
  onSubmit?: () => void;
  /**
   * Another field is about to take the keyboard: keep the text as it is, and
   * hand each key to `onKeyPress` instead. Refused natively, so a fast typist
   * never sees letters land here and vanish.
   */
  locked?: boolean;
  /** Every key pressed, before the field decides to take it. */
  onKeyPress?: (key: string) => void;
};

/** «¿En qué fue?» — one centred line, no box. */
export function DescriptionInput({
  value,
  onChangeText,
  autoFocus = false,
  inputRef,
  onSubmit,
  locked = false,
  onKeyPress,
}: DescriptionInputProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={onChangeText}
      autoFocus={autoFocus}
      placeholder={t('expenses.form.descriptionPlaceholder')}
      placeholderTextColor={theme.colors.textTertiary}
      selectionColor={theme.palette.acc}
      accessibilityLabel={t('expenses.form.descriptionLabel')}
      maxLength={locked ? value.length : 80}
      onKeyPress={onKeyPress ? (event) => onKeyPress(event.nativeEvent.key) : undefined}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      autoCapitalize="sentences"
      style={{
        alignSelf: 'stretch',
        height: 34,
        padding: 0,
        textAlign: 'center',
        fontSize: 17,
        color: theme.colors.textPrimary,
        fontFamily: 'Geist_400Regular',
      }}
    />
  );
}

type CategoryPillProps = {
  icon: string;
  label: string;
  /** «Sin categoría»: drawn quieter, since nothing is filed yet. */
  empty?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

/**
 * The category, already filled in — by memory, or by what is used most — as one
 * pill under the words. Tapping it opens the search instead of a row to scroll:
 * with twenty categories, finding one is two letters, not five swipes.
 */
export function CategoryPill({
  icon,
  label,
  empty = false,
  onPress,
  accessibilityLabel,
}: CategoryPillProps) {
  const { theme } = useTheme();
  const ink = empty ? theme.colors.textSecondary : theme.palette.acc2;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        gap: 10,
        height: 46,
        maxWidth: 300,
        paddingLeft: 7,
        paddingRight: 16,
        borderRadius: 23,
        borderWidth: 1,
        borderColor: empty
          ? theme.colors.borderSubtle
          : withAlpha(theme.palette.acc, 0.4),
        backgroundColor: empty
          ? theme.colors.bgFloat
          : withAlpha(theme.palette.acc, 0.14),
        opacity: pressed ? 0.8 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: empty
            ? withAlpha(theme.colors.textPrimary, 0.06)
            : withAlpha(theme.palette.acc, 0.22),
        }}
      >
        <Icon name={icon} size={16} stroke={1.9} color={ink} />
      </View>
      <Text
        numberOfLines={1}
        color={empty ? theme.colors.textSecondary : theme.colors.textPrimary}
        style={{ flexShrink: 1, fontSize: 15, fontWeight: '500' }}
      >
        {label}
      </Text>
      <Icon
        name="chevron-down"
        size={12}
        stroke={2.4}
        color={empty ? theme.colors.textTertiary : withAlpha(theme.palette.acc2, 0.8)}
      />
    </Pressable>
  );
}

type PillProps = {
  icon: string;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  /** A switch that is on — «Cuenta en diciembre» — wears the category pill's violet. */
  selected?: boolean;
};

/** Account and date: small, tappable, each opening its own picker. */
export function EntryPill({
  icon,
  label,
  onPress,
  accessibilityLabel,
  selected,
}: PillProps) {
  const { theme } = useTheme();
  const on = selected === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        height: 36,
        maxWidth: 220,
        paddingLeft: on ? 11 : 13,
        paddingRight: 12,
        borderRadius: 18,
        borderWidth: on ? 1 : 0,
        borderColor: on ? withAlpha(theme.palette.acc, 0.4) : undefined,
        backgroundColor: on ? withAlpha(theme.palette.acc, 0.14) : theme.colors.bgFloat,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Icon
        name={icon}
        size={15}
        stroke={1.9}
        color={on ? theme.palette.acc2 : theme.colors.textSecondary}
      />
      <Text
        numberOfLines={1}
        style={{ flexShrink: 1, fontSize: 13, fontWeight: on ? '500' : '400' }}
      >
        {label}
      </Text>
      <Icon
        name="chevron-down"
        size={11}
        stroke={2.4}
        color={on ? theme.palette.acc2 : theme.colors.textTertiary}
      />
    </Pressable>
  );
}

/** One quiet line in the accent under the pills: what a pill there means. */
export function EntryHint({ icon, text }: { icon: string; text: string }) {
  const { theme } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        alignSelf: 'center',
        gap: 7,
        maxWidth: 300,
        paddingHorizontal: 4,
      }}
    >
      <View style={{ marginTop: 2 }}>
        <Icon name={icon} size={13} stroke={2.2} color={theme.palette.acc2} />
      </View>
      <Text
        color={theme.palette.acc2}
        style={{ flexShrink: 1, fontSize: 12.5, lineHeight: 17.5 }}
      >
        {text}
      </Text>
    </View>
  );
}

type FooterProps = {
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  onMic?: () => void;
  /** The sheet is being held above the keyboard by hand: sit flush on it. */
  raised?: boolean;
};

/**
 * Save, riding on the keyboard.
 *
 * It is the last thing in the sheet, and the sheet rides the keyboard, so the
 * button is always right above the key the thumb last pressed — on any phone,
 * whatever its keyboard measures.
 */
export function EntryFooter({
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  onMic,
  raised = false,
}: FooterProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingTop: 8,
        // Over the keyboard a little air is enough; at rest, the sheet's bottom
        // edge (or a home indicator) needs more.
        paddingBottom: raised ? 10 : 16,
      }}
    >
      {onMic !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('expenses.voice.mic')}
          onPress={onMic}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: withAlpha(theme.palette.acc, 0.16),
            borderWidth: 1,
            borderColor: withAlpha(theme.palette.acc, 0.22),
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Icon name="microphone" size={20} stroke={1.9} color={theme.palette.acc} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: primaryDisabled }}
        onPress={onPrimary}
        disabled={primaryDisabled}
        style={({ pressed }) => ({
          flex: 1,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.textPrimary,
          opacity: primaryDisabled ? 0.4 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !primaryDisabled ? 0.985 : 1 }],
        })}
      >
        <Text color={theme.colors.bgBase} style={{ fontSize: 14.5, fontWeight: '600' }}>
          {primaryLabel}
        </Text>
      </Pressable>
    </View>
  );
}
