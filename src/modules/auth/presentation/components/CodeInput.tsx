import { TextInput, View } from 'react-native';

import { CodeBoxes } from '@/modules/onboarding/presentation/components/CodeBoxes';

type Props = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  /** The code was wrong: every box says so until it is edited. */
  error?: boolean;
  /** Raise the keyboard on arrival: the first box already draws as the active one. */
  autoFocus?: boolean;
  accessibilityLabel: string;
};

/**
 * The code boxes, typed on the system keyboard.
 *
 * The verify screen feeds the same boxes from the app's own keypad, but a screen
 * that also has a password field cannot pin a keypad and raise a keyboard at once.
 * An invisible input over the boxes keeps them as the thing you tap, and lets the
 * phone offer the emailed code from the notification (`oneTimeCode`).
 */
export function CodeInput({
  value,
  onChange,
  length = 6,
  error = false,
  autoFocus = false,
  accessibilityLabel,
}: Props) {
  return (
    <View>
      <CodeBoxes value={value} length={length} error={error} />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        value={value}
        // Digits only: a pasted «123 456» keeps its numbers.
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length + 2}
        autoFocus={autoFocus}
        caretHidden
        selectionColor="transparent"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          // Not zero: iOS stops sending touches to a view it considers hidden. The
          // text itself is what must not show, or the digits ghost beside the boxes.
          opacity: 0.02,
          color: 'transparent',
        }}
      />
    </View>
  );
}
