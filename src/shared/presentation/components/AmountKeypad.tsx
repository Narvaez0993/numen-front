import { Pressable, View } from 'react-native';

import { type CurrencyCode, MINOR_UNIT_EXPONENT } from '@/shared/domain';

import { useCurrencyStore } from '../currency/useCurrencyStore';
import { useTheme } from '../theme';

import { Icon } from './Icon';
import { Text } from './Text';

/** `000` earns its own key because money here is counted in thousands: "veinte
 *  mil" is three taps with it and five without, every single time. */
const TRIPLE = '000';
/** The same shortcut where money has cents: `00` closes a round amount —
 *  "veinte" is `2`, `0`, `00` — and three zeros would overshoot it tenfold. */
const DOUBLE = '00';
const BACK = 'back';

/**
 * The zeros key of a currency: `000` where there is no minor unit (COP, CLP,
 * PYG), `00` where amounts are typed down to the cent.
 */
export function zerosKey(currency: CurrencyCode): string {
  return MINOR_UNIT_EXPONENT[currency] === 0 ? TRIPLE : DOUBLE;
}

const keysFor = (zeros: string) => [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  zeros,
  '0',
  BACK,
];

/** Past this an amount is a mis-tap rather than a purchase. */
const MAX_DIGITS = 12;

/** Amounts are held as a digit string all the way through the form layer, so the
 *  keypad only ever appends and trims — no parsing, no float.
 *
 *  `max` exists because the same pad types things that are not money: a day of
 *  the month is two digits, and letting it reach twelve would accept the 4th of
 *  never. */
export function pressAmountKey(digits: string, key: string, max = MAX_DIGITS): string {
  if (key === BACK) return digits.slice(0, -1);
  // The zeros keys (`000`, `00`) type themselves, like any digit.
  const next = `${digits}${key}`;
  // Leading zeros would let "007" happen.
  const trimmed = next.replace(/^0+/, '');
  return trimmed.length > max ? digits : trimmed;
}

type Props = {
  onKey: (key: string) => void;
  /** The zeros key (`000`, or `00` in a currency with cents). Off for what is
   *  not money — a six-digit code — where the design leaves that corner empty
   *  rather than offering a key that types half the code at once. */
  triple?: boolean;
  /** Decides which zeros key is drawn. Defaults to the home currency. */
  currency?: CurrencyCode;
};

/**
 * The number pad the sheets are built around.
 *
 * The app draws its own rather than raising the system keyboard, and the reason
 * is the layout above it: the amount is 50px and the fields sit under it, which
 * only works if the bottom third of the screen is a known, fixed height. A
 * system keyboard is a different height on every device and covers whatever it
 * lands on, so the sheet would have to scroll — and a form you scroll to reach
 * the save button is a form, not a capture.
 *
 * Twelve keys, two of which are not digits: the zeros key for the way money is
 * spoken, and backspace. No decimal point — digits fill the amount from the
 * right, so the cents of a currency that has them are typed like any other digit.
 */
export function AmountKeypad({ onKey, triple = true, currency }: Props) {
  const { theme } = useTheme();
  const homeCurrency = useCurrencyStore((s) => s.currency);
  const zeros = zerosKey(currency ?? homeCurrency);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
      }}
    >
      {keysFor(zeros).map((key) => {
        if (key === zeros && !triple) {
          return (
            <View key={key} style={{ width: '31.5%', flexGrow: 1, minHeight: 46 }} />
          );
        }
        const plain = key === zeros || key === BACK;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={key === BACK ? 'borrar' : key}
            onPress={() => onKey(key)}
            style={({ pressed }) => ({
              // Three per row with two 8px gaps between them.
              width: '31.5%',
              flexGrow: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 11,
              minHeight: 46,
              borderRadius: 14,
              backgroundColor: plain ? 'transparent' : theme.colors.bgSurface,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            {key === BACK ? (
              <Icon
                name="backspace"
                size={20}
                stroke={1.8}
                color={theme.colors.textTertiary}
              />
            ) : (
              <Text
                color={plain ? theme.colors.textTertiary : theme.colors.textPrimary}
                style={{ fontSize: plain ? 14 : 20 }}
              >
                {key}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
