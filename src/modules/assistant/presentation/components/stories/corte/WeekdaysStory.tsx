import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { WeekdaysSlide } from '../../../../domain/types/AgentFeed';
import { splitHeadline } from '../../../utils/storyFormat';
import { quizVerdict } from '../../../utils/weekdayQuiz';
import { useStory } from '../StoryContext';
import { Enter, GrowBar, WordsIn } from '../motion';
import { Kicker, Lead, StoryBody, Title } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

const BARS_H = 220;

/**
 * 5 · Your days — the story that asks first. «¿Qué día de la semana crees que
 * gastas más?» and seven days to tap; the clock waits for the answer (nothing is
 * picked for you), then the bars rise and a line says how close you were.
 * «Saltar» skips the game and just shows the week.
 *
 * In the list there is nothing to guess: it shows the week directly.
 */
export function WeekdaysStory({ slide }: { slide: WeekdaysSlide }) {
  const story = useStory();
  const quiz = story.layout === 'story';
  const [phase, setPhase] = useState<'ask' | 'reveal'>(quiz ? 'ask' : 'reveal');
  const [guess, setGuess] = useState<number | null>(null);
  const blocked = useRef(false);

  // The clock stands still while the question is open.
  useEffect(() => {
    if (phase === 'ask' && !blocked.current) {
      blocked.current = true;
      story.block();
    }
  }, [phase, story]);

  const answer = (day: number | null) => {
    setGuess(day);
    setPhase('reveal');
    story.haptic(
      day === null
        ? 'select'
        : quizVerdict(day, slide.avg, slide.topDay) === 'hit'
          ? 'success'
          : 'reveal',
    );
    if (blocked.current) {
      blocked.current = false;
      story.release(true);
    }
  };

  return phase === 'ask' ? (
    <Ask onAnswer={answer} />
  ) : (
    <Reveal slide={slide} guess={guess} />
  );
}

function Ask({ onAnswer }: { onAnswer: (day: number | null) => void }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();

  return (
    <StoryBody gap={22}>
      <View style={{ height: 52 }} />
      <WordsIn
        text={t('assistant.corte.stories.weekdays.ask')}
        at={0.2}
        textStyle={{
          fontSize: 32,
          fontWeight: '600',
          letterSpacing: -1.1,
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {Array.from({ length: 7 }, (_, day) => (
          <Enter key={day} kind="pop" at={0.8 + day * 0.06}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('assistant.corte.stories.weekdays.guess', {
                day: cal.day(day),
              })}
              onPress={() => onAnswer(day)}
              style={({ pressed }) => ({
                width: 42,
                height: 52,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed
                  ? theme.colors.textPrimary
                  : withAlpha(theme.colors.textPrimary, 0.08),
                transform: [{ scale: pressed ? 1.08 : 1 }],
              })}
            >
              {({ pressed }) => (
                <Text
                  color={pressed ? theme.colors.bgBase : theme.colors.textPrimary}
                  style={{ fontSize: 17, fontWeight: '600' }}
                >
                  {cal.dayShort(day)}
                </Text>
              )}
            </Pressable>
          </Enter>
        ))}
      </View>
      <Enter kind="fade" at={1.4} dur={0.5}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text color={theme.colors.textTertiary} style={{ fontSize: 14 }}>
            {t('assistant.corte.stories.weekdays.askHint')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => onAnswer(null)}
            hitSlop={8}
            style={({ pressed }) => ({
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: 4,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text color={theme.palette.acc} style={{ fontSize: 14, fontWeight: '500' }}>
              {t('assistant.corte.stories.weekdays.skip')}
            </Text>
          </Pressable>
        </View>
      </Enter>
    </StoryBody>
  );
}

function Reveal({ slide, guess }: { slide: WeekdaysSlide; guess: number | null }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const { title, lead } = splitHeadline(slide.text);
  const verdict = quizVerdict(guess, slide.avg, slide.topDay);

  const line =
    verdict === 'hit'
      ? t('assistant.corte.stories.weekdays.hit', {
          amount: formatMoney(slide.avg[slide.topDay] ?? 0),
        })
      : verdict === 'close'
        ? t('assistant.corte.stories.weekdays.close', { day: cal.day(guess ?? 0) })
        : verdict === 'miss'
          ? t('assistant.corte.stories.weekdays.miss', {
              day: cal.day(guess ?? 0),
              top: cal.day(slide.topDay),
            })
          : (lead ?? t('assistant.corte.stories.weekdays.skipped'));

  const top = Math.max(1, ...slide.avg) * 1.1;

  return (
    <StoryBody>
      <Kicker at={0}>{t('assistant.corte.stories.weekdays.kicker')}</Kicker>
      <Title text={title} at={0.1} size={32} />
      <Lead text={line} at={0.9} />
      <View
        style={{
          height: BARS_H + 44,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
        }}
      >
        {slide.avg.map((value, day) => {
          const isTop = day === slide.topDay;
          const isLow = day === slide.lowDay;
          const fill = isTop
            ? undefined
            : withAlpha(theme.colors.textPrimary, isLow ? 0.3 : 0.13);
          return (
            <View
              key={day}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 8,
              }}
            >
              {isTop || isLow ? (
                <Enter kind={isTop ? 'pop' : 'fade'} at={1.9}>
                  <Text
                    tabular
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    color={isTop ? theme.colors.textPrimary : theme.colors.textTertiary}
                    style={{ fontSize: 12.5, fontWeight: isTop ? '600' : '400' }}
                  >
                    {formatMoney(value)}
                  </Text>
                </Enter>
              ) : (
                <View style={{ height: 16 }} />
              )}
              <View style={{ width: '100%', height: BARS_H * (value / top) }}>
                <GrowBar
                  fraction={1}
                  axis="y"
                  at={isTop ? 1.35 : 0.45 + day * 0.08}
                  radius={10}
                  color={fill}
                  gradient={isTop ? [theme.palette.acc2, theme.palette.orb3] : undefined}
                />
              </View>
              <Text
                color={
                  isTop
                    ? theme.colors.textPrimary
                    : day === guess
                      ? theme.palette.acc
                      : theme.colors.textTertiary
                }
                style={{
                  fontSize: 13,
                  fontWeight: isTop || day === guess ? '600' : '400',
                }}
              >
                {cal.dayShort(day)}
              </Text>
            </View>
          );
        })}
      </View>
    </StoryBody>
  );
}
