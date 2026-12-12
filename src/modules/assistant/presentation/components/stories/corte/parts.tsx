import { Fragment, type ReactNode } from 'react';
import { type StyleProp, type TextStyle, View, type ViewStyle } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import { highlightRuns } from '../../../utils/storyFormat';
import { useStory } from '../StoryContext';
import { Enter, WordsIn, type WordSegment } from '../motion';

/**
 * The pieces every Corte story is built from, styled after the boards: the pill
 * kicker, the big title told word by word, the lead sentence with its figures in
 * ink, the icon well and the glass card.
 */

/** The story's column. Full height in the player (so a story can push its title
 *  to the bottom or centre itself); just a stack in the list. */
export function StoryBody({
  children,
  justify = 'flex-start',
  gap = 18,
}: {
  children: ReactNode;
  justify?: ViewStyle['justifyContent'];
  gap?: number;
}) {
  const { layout } = useStory();
  return (
    <View
      style={
        layout === 'story'
          ? { flex: 1, justifyContent: justify, gap }
          : { gap: Math.min(gap, 14) }
      }
    >
      {children}
    </View>
  );
}

/** «✦ LO HORMIGA» — what the story is about, in a pill of the accent. */
export function Kicker({
  children,
  at = 0.1,
  icon = 'sparkles',
}: {
  children: string;
  at?: number;
  icon?: string;
}) {
  const { theme } = useTheme();
  const accent = theme.palette.acc;
  return (
    <Enter kind="blur" at={at} dur={0.6} style={{ alignSelf: 'flex-start' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
          paddingVertical: 6,
          paddingLeft: 9,
          paddingRight: 11,
          borderRadius: 999,
          backgroundColor: withAlpha(accent, 0.12),
        }}
      >
        <Icon name={icon} size={13} stroke={1.8} color={accent} />
        <Text
          uppercase
          color={accent}
          style={{ fontSize: 11.5, fontWeight: '500', letterSpacing: 1.6 }}
        >
          {children}
        </Text>
      </View>
    </Enter>
  );
}

export const TITLE_STYLE: TextStyle = {
  fontSize: 34,
  fontWeight: '600',
  letterSpacing: -1.2,
};

/** The story's headline, word by word. `size` follows the boards (31–34). */
export function Title({
  text,
  segments,
  at = 0.3,
  size = 34,
  label,
}: {
  text?: string;
  segments?: WordSegment[];
  at?: number;
  size?: number;
  /** For a headline built from segments, the sentence read aloud. */
  label?: string;
}) {
  const style: TextStyle = {
    ...TITLE_STYLE,
    fontSize: size,
    letterSpacing: -size * 0.035,
  };
  return (
    <WordsIn
      text={text}
      segments={segments}
      at={at}
      textStyle={style}
      accessibilityLabel={label}
    />
  );
}

/**
 * A sentence with its figures set in ink: the amounts and the percents are what
 * the eye should find. Amounts are `tabular`, so privacy mode masks them as it
 * masks every amount in the app; percents and counts are not money and stay.
 */
export function RichText({
  text,
  color,
  style,
  strong,
}: {
  text: string;
  color?: string;
  style?: StyleProp<TextStyle>;
  /** The colour the figures take — ink by default. */
  strong?: string;
}) {
  const { theme } = useTheme();
  const ink = strong ?? theme.colors.textPrimary;
  return (
    <Text color={color ?? theme.colors.textSecondary} style={style}>
      {highlightRuns(text).map((run, k) =>
        run.kind === 'plain' ? (
          <Fragment key={k}>{run.text}</Fragment>
        ) : (
          <Text
            key={k}
            tabular={run.kind === 'money'}
            color={ink}
            style={[style, { fontWeight: '600' }]}
          >
            {run.text}
          </Text>
        ),
      )}
    </Text>
  );
}

/** The lead under a title: 16px, secondary ink, entering out of the blur. */
export function Lead({ text, at = 0.9 }: { text: string; at?: number }) {
  return (
    <Enter kind="blur" at={at} dur={0.8}>
      <RichText text={text} style={{ fontSize: 16, lineHeight: 23 }} />
    </Enter>
  );
}

/** The 36px rounded square an icon sits in. */
export function Well({
  icon,
  size = 36,
  tint,
}: {
  icon: string;
  size?: number;
  tint?: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        flex: 0,
        borderRadius: size * 0.3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: withAlpha(theme.palette.acc, 0.12),
      }}
    >
      <Icon
        name={icon}
        size={size * 0.5}
        stroke={1.8}
        color={tint ?? theme.palette.acc}
      />
    </View>
  );
}

/** The glass card the rows sit on. */
export function GlassCard({
  children,
  style,
  tone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** A colour that washes the card — for the one row that went wrong. */
  tone?: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        {
          gap: 10,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 20,
          borderWidth: 1,
          backgroundColor: tone ? withAlpha(tone, 0.07) : theme.colors.bgSurface,
          borderColor: tone ? withAlpha(tone, 0.28) : theme.colors.borderSubtle,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A thin track a `GrowBar` grows inside. */
export function Track({
  height,
  radius,
  children,
  style,
}: {
  height: number;
  radius?: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        {
          height,
          borderRadius: radius ?? height / 2,
          backgroundColor: withAlpha(theme.colors.textPrimary, 0.07),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
