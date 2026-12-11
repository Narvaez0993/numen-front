import { Fragment, isValidElement, type ReactElement } from 'react';
import { type StyleProp, type TextStyle, View } from 'react-native';

import { Text } from '@/shared/presentation/components';

import { useMotionOn } from '../StoryContext';
import { Enter } from './Enter';

/** A sentence piece: words, or an element that travels as one word (a CountUp). */
export type WordSegment = string | ReactElement;

type Props = {
  /** The sentence; or `segments` when a number counts up inside it. */
  text?: string;
  segments?: WordSegment[];
  at?: number;
  /** Seconds between one word and the next — the boards use 0.06. */
  step?: number;
  textStyle?: StyleProp<TextStyle>;
  color?: string;
  /** Read aloud as one sentence, whatever the animation splits it into. */
  accessibilityLabel?: string;
};

/**
 * Only ordinary spaces separate words: «12 %» is joined by a non-breaking space
 * on purpose and must arrive as one word.
 */
function words(text: string): string[] {
  return text.match(/[^ \n]+[ \n]*|[ \n]+/g) ?? [];
}

/**
 * A title told word by word, each one arriving out of a soft blur, the way
 * somebody says it. Still (in the list, or with reduce motion on) it is the plain
 * sentence — one `Text`, wrapping like any other.
 */
export function WordsIn({
  text,
  segments,
  at = 0.3,
  step = 0.06,
  textStyle,
  color,
  accessibilityLabel,
}: Props) {
  const on = useMotionOn();
  const parts: WordSegment[] = segments ?? (text !== undefined ? [text] : []);

  if (!on) {
    return (
      <Text color={color} style={textStyle} accessibilityRole="header">
        {parts.map((part, k) => (
          <Fragment key={k}>{part}</Fragment>
        ))}
      </Text>
    );
  }

  const tokens: WordSegment[] = parts.flatMap((part): WordSegment[] =>
    typeof part === 'string' ? words(part) : [part],
  );
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={accessibilityLabel ?? text}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' }}
    >
      {tokens.map((token, k) => (
        <Enter key={k} kind="blur" at={at + k * step}>
          {typeof token !== 'string' && isValidElement(token) ? (
            token
          ) : (
            <Text color={color} style={textStyle}>
              {token}
            </Text>
          )}
        </Enter>
      ))}
    </View>
  );
}
