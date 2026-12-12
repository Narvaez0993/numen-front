import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon, RiseIn, Text } from '@/shared/presentation/components';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';

import { CaptureBar } from './CaptureBar';
import { DetectedCard, type DetectedChip } from './DetectedCard';
import { SkeletonCard } from './SkeletonCard';

/** Listening to a first capture, typing one, or reading back what was saved. */
export type CaptureMode = 'listen' | 'type' | 'review';

export type DetectedCardModel = {
  id: string;
  title: string;
  amount: string;
  sign: string;
  income?: boolean;
  chips: DetectedChip[];
  note?: string | null;
  problem?: string | null;
  fresh?: boolean;
  onEdit: () => void;
  /** Drawn instead of the card: a debt that still has questions brings its own. */
  replacement?: React.ReactNode;
};

export type ReviewHeadline = { tone: 'saved' | 'incomplete'; label: string };

type Props = {
  visible: boolean;
  mode: CaptureMode;
  onClose: () => void;
  /** Once the screen has fully left — iOS's own report, after the slide. The
   *  manual sheet waits for it before presenting; see `SheetShell`. */
  onClosed?: () => void;
  onFillByHand: () => void;

  /** Asked for the mic, not open yet. */
  warming: boolean;
  /** The recognizer's live output. */
  transcript: string;
  level: number;
  elapsed: number;
  onDone: () => void;
  onCancelListening: () => void;

  text: string;
  onChangeText: (next: string) => void;
  onSend: (typed?: string) => void;
  onStartRecording: () => void;
  error: string | null;

  headline: ReviewHeadline | null;
  /** What was said, quoted over the cards. */
  phrase: string | null;
  notice: string | null;
  cards: DetectedCardModel[];
  /** A capture from «¿Algo más?» is being read. */
  busy: boolean;
  /** The review's own recorder is open in the bar. */
  recordingInReview: boolean;
  undoLabel: string;
  onUndoAll: () => void;

  /** Pickers opened from the cards. Rendered inside this Modal, because a
   *  sibling one never presents on iOS — see AmountSheet. */
  overlays?: React.ReactNode;
  /** One of those pickers is up: the list steps back, so its bright «Listo»
   *  does not glow through the sheet's glass. */
  covered?: boolean;
};

/** The three the bundle offers, as keys into the locale file. */
const EXAMPLES = ['one', 'two', 'three'] as const;

/**
 * The capture, when it needs a screen.
 *
 * Mostly it does not: holding the + never opens it. It opens on a tap — already
 * listening, because tapping the + means «I am about to say something» — and
 * «Listo» sends it away. It opens to type when the ✕ says the words are better
 * written. And it opens to read back what was saved, from the result card,
 * where every chip corrects the saved movement in place and «¿Algo más?» adds
 * to the list without leaving it.
 */
export function CaptureScreen({
  visible,
  mode,
  onClose,
  onClosed,
  onFillByHand,
  warming,
  transcript,
  level,
  elapsed,
  onDone,
  onCancelListening,
  text,
  onChangeText,
  onSend,
  onStartRecording,
  error,
  headline,
  phrase,
  notice,
  cards,
  busy,
  recordingInReview,
  undoLabel,
  onUndoAll,
  overlays,
  covered = false,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const scroll = useRef<ScrollView>(null);

  // A card added from «¿Algo más?» lands at the bottom: follow it there.
  const count = cards.length;
  useEffect(() => {
    if (mode === 'review' && count > 0) {
      const timer = setTimeout(
        () => scroll.current?.scrollToEnd({ animated: true }),
        120,
      );
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [count, mode, busy]);

  const recording = mode === 'listen' || recordingInReview;

  const recede = useSharedValue(1);
  useEffect(() => {
    recede.value = withTiming(covered ? 0.18 : 1, { duration: 220 });
  }, [covered, recede]);
  const recededStyle = useAnimatedStyle(() => ({ opacity: recede.value }));

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={onClosed}
    >
      <View style={{ flex: 1, backgroundColor: theme.colors.bgBase }}>
        {/* The one light on this screen: a bloom low and centred, under where
            the thumb and the bar are. Stronger while it listens. */}
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <RadialGradient id="captureGlow" cx="0.5" cy="0.62" rx="0.8" ry="0.46">
              <Stop
                offset="0"
                stopColor={theme.palette.orb3}
                stopOpacity={mode === 'listen' ? 0.32 : 0.22}
              />
              <Stop offset="0.62" stopColor={theme.palette.orb3} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#captureGlow)" />
        </Svg>

        {/* Both insets by hand: inside a statusBarTranslucent Modal the top one
            does not arrive. With the keyboard up the whole of it is cleared here,
            and the bar below only keeps a little air over it. */}
        <View
          style={{ flex: 1, paddingBottom: keyboard.inset }}
          onLayout={keyboard.onLayout}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: mode === 'review' ? 'flex-end' : 'space-between',
              paddingHorizontal: 20,
              paddingTop: Math.max(insets.top, 44) + 8,
            }}
          >
            {mode !== 'review' ? (
              <Pressable
                accessibilityRole="button"
                onPress={onFillByHand}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  minHeight: 44,
                  paddingHorizontal: 15,
                  borderRadius: 22,
                  backgroundColor: theme.colors.bgFloat,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Icon
                  name="note-lines"
                  size={14}
                  stroke={1.8}
                  color={theme.colors.textSecondary}
                />
                <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                  {t('expenses.capture.byHand')}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.bgFloat,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Icon name="x" size={15} stroke={2} color={theme.colors.textTertiary} />
            </Pressable>
          </View>

          <Animated.View style={[{ flex: 1 }, recededStyle]}>
            <ScrollView
              ref={scroll}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 16 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
            >
              {mode === 'listen' ? (
                <Listening warming={warming} transcript={transcript} />
              ) : mode === 'type' ? (
                <Invitation error={error} onExample={onChangeText} />
              ) : (
                <Review
                  headline={headline}
                  phrase={phrase}
                  notice={notice}
                  cards={cards}
                  busy={busy}
                  error={error}
                  undoLabel={undoLabel}
                  onDone={onClose}
                  onUndoAll={onUndoAll}
                />
              )}
            </ScrollView>
          </Animated.View>

          <View
            style={{
              paddingHorizontal: 18,
              paddingTop: 6,
              paddingBottom: keyboard.raised ? 10 : Math.max(insets.bottom, 20),
            }}
          >
            <CaptureBar
              text={text}
              onChangeText={onChangeText}
              placeholder={
                mode === 'review'
                  ? t('expenses.quick.review.more')
                  : t('expenses.capture.placeholder')
              }
              autoFocus={mode === 'type'}
              recording={recording}
              level={level}
              elapsed={elapsed}
              busy={busy}
              onSend={onSend}
              onStartRecording={onStartRecording}
              onDone={onDone}
              onCancelRecording={onCancelListening}
            />
            {mode === 'listen' ? (
              <Text
                color={theme.colors.textTertiary}
                style={{ fontSize: 11.5, textAlign: 'center', marginTop: 12 }}
              >
                {t('expenses.quick.listenFoot')}
              </Text>
            ) : null}
          </View>
        </View>

        {overlays}
      </View>
    </Modal>
  );
}

/** The mic is open (or about to be) and the words land as they are said. */
function Listening({ warming, transcript }: { warming: boolean; transcript: string }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const heard = transcript.length > 0;

  return (
    <View style={{ paddingHorizontal: 30, paddingTop: 40 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: warming
              ? theme.colors.textTertiary
              : theme.colors.accentCoral,
          }}
        />
        <Text
          variant="micro"
          uppercase
          color={theme.colors.textSecondary}
          style={{ letterSpacing: 2.6 }}
        >
          {warming ? t('expenses.quick.warming') : t('expenses.quick.listening')}
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          marginTop: 18,
        }}
      >
        <Text
          color={heard ? theme.colors.textPrimary : theme.colors.textTertiary}
          style={{ fontSize: 28, lineHeight: 37, fontWeight: '300', letterSpacing: -0.8 }}
        >
          {heard ? transcript : t('expenses.quick.listenPrompt')}
        </Text>
        {heard ? (
          <View
            style={{
              width: 2,
              height: 24,
              marginLeft: 3,
              marginBottom: 6,
              borderRadius: 1,
              backgroundColor: theme.palette.acc2,
            }}
          />
        ) : null}
      </View>

      <Text
        color={theme.colors.textSecondary}
        style={{ fontSize: 13.5, lineHeight: 21, marginTop: 22 }}
      >
        {t('expenses.quick.listenHint')}
      </Text>
    </View>
  );
}

/** Writing instead of saying: what to write, and three ways to start. */
function Invitation({
  error,
  onExample,
}: {
  error: string | null;
  onExample: (text: string) => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      style={{ paddingHorizontal: 30, paddingTop: 34 }}
    >
      <Text
        style={{ fontSize: 29, lineHeight: 37, fontWeight: '300', letterSpacing: -0.9 }}
      >
        {t('expenses.capture.title')}
      </Text>
      <Text
        color={theme.colors.textSecondary}
        style={{ fontSize: 13.5, lineHeight: 21.6, marginTop: 14 }}
      >
        {t('expenses.capture.subtitle')}
      </Text>

      {error !== null ? (
        <Text
          color={theme.colors.accentCoral}
          style={{ fontSize: 12.5, lineHeight: 18, marginTop: 18 }}
        >
          {error}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 }}>
        {EXAMPLES.map((key) => {
          const example = t(`expenses.capture.examples.${key}`);
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => onExample(example)}
              style={({ pressed }) => ({
                minHeight: 38,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: 19,
                backgroundColor: theme.colors.bgSurface,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
                {example}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

/** What was saved, still correctable. */
function Review({
  headline,
  phrase,
  notice,
  cards,
  busy,
  error,
  undoLabel,
  onDone,
  onUndoAll,
}: {
  headline: ReviewHeadline | null;
  phrase: string | null;
  notice: string | null;
  cards: DetectedCardModel[];
  busy: boolean;
  error: string | null;
  undoLabel: string;
  onDone: () => void;
  onUndoAll: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const tone =
    headline?.tone === 'incomplete' ? theme.colors.accentAmber : theme.colors.accentMint;

  return (
    <View style={{ paddingHorizontal: 22, paddingTop: 18 }}>
      <View style={{ paddingHorizontal: 8 }}>
        {headline !== null ? (
          <Animated.View
            key={headline.label}
            entering={FadeInDown.duration(200)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            <Icon
              name={headline.tone === 'saved' ? 'check' : 'alert-circle'}
              size={14}
              stroke={2.2}
              color={tone}
            />
            <Text variant="micro" uppercase color={tone} style={{ letterSpacing: 2.6 }}>
              {headline.label}
            </Text>
          </Animated.View>
        ) : null}
        {phrase !== null ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 13.5, lineHeight: 21, marginTop: 10 }}
          >
            «{phrase}»
          </Text>
        ) : null}
        {cards.length > 0 ? (
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 11.5, marginTop: 6 }}
          >
            {t('expenses.capture.tapToFix')}
          </Text>
        ) : null}
      </View>

      {notice !== null ? (
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            marginTop: 14,
            padding: 14,
            borderRadius: 18,
            backgroundColor: theme.colors.accentAmberBg,
          }}
        >
          <Icon
            name="alert-circle"
            size={16}
            stroke={1.9}
            color={theme.colors.accentAmber}
          />
          <Text
            color={theme.colors.textSecondary}
            style={{ flex: 1, fontSize: 12.5, lineHeight: 18 }}
          >
            {notice}
          </Text>
        </View>
      ) : null}

      <View style={{ gap: 10, marginTop: 18 }}>
        {cards.map((card) => {
          const body = card.replacement ?? <DetectedCard {...card} />;
          // A card added to a list already on screen lands rather than blinks.
          return card.fresh ? (
            <RiseIn key={card.id} duration={220}>
              {body}
            </RiseIn>
          ) : (
            <View key={card.id}>{body}</View>
          );
        })}
        {busy ? (
          <RiseIn duration={220}>
            <SkeletonCard />
          </RiseIn>
        ) : null}
      </View>

      {error !== null ? (
        <Text
          color={theme.colors.accentCoral}
          style={{ fontSize: 12, lineHeight: 17, marginTop: 12 }}
        >
          {error}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onDone}
        style={({ pressed }) => ({
          minHeight: 54,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 18,
          marginTop: 16,
          backgroundColor: theme.colors.textPrimary,
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        })}
      >
        <Text color={theme.colors.bgBase} style={{ fontSize: 14.5, fontWeight: '600' }}>
          {t('expenses.quick.done')}
        </Text>
      </Pressable>

      {cards.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={onUndoAll}
          style={({ pressed }) => ({
            minHeight: 44,
            marginTop: 4,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text color={theme.colors.accentCoral} style={{ fontSize: 12.5 }}>
            {undoLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
