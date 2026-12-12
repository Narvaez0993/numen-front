import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { WeekCoverSlide, WeekDaysSlide } from '../../../../domain/types/AgentFeed';
import { storiesSeconds } from '../../../utils/storyEngine';
import { tidyText } from '../../../utils/storyFormat';
import { RichText, StoryBody } from '../corte/parts';
import { useStory } from '../StoryContext';
import { CountUp, Enter, GrowBar, WordsIn } from '../motion';

const MINI_H = 64;

/**
 * 1 · The cover. The week in seven little bars — its heaviest day rising last,
 * in the accent — then «Tu semana, contada.» and the server's sentence, its total
 * counting up where the sentence opens with it. The bars are the week's own
 * days (the day-by-day story's); without that story the cover has none.
 */
export function WeekCoverStory({ slide }: { slide: WeekCoverSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const story = useStory();
  const big = story.layout === 'story';
  const days = story.corte.slides.find((s): s is WeekDaysSlide => s.type === 'week_days');
  const count = story.corte.slides.length;
  const seconds = storiesSeconds(story.corte.slides.map((s) => s.type));

  // «$728.000 esta semana: 24 % por encima de lo normal.» — the total counts up
  // in place; a sentence that opens differently is kept whole.
  const sentence = tidyText(slide.text.trim());
  const total = formatMoney(slide.total);
  const rest = sentence.startsWith(total) ? sentence.slice(total.length) : null;

  const titleStyle = {
    fontSize: big ? 60 : 42,
    lineHeight: big ? 60 : 44,
    fontWeight: '600' as const,
    letterSpacing: big ? -2.4 : -1.6,
  };

  return (
    <StoryBody justify="center" gap={18}>
      {days ? <MiniWeek byDay={days.byDay} topDay={days.topDay} /> : null}
      {big && days ? <View style={{ height: 14 }} /> : null}
      <View>
        <WordsIn
          text={t('assistant.weekly.stories.cover.title')}
          at={0.8}
          step={0}
          textStyle={titleStyle}
        />
        <WordsIn
          text={t('assistant.weekly.stories.cover.titleEnd')}
          at={1.2}
          step={0}
          textStyle={titleStyle}
        />
      </View>
      <Enter kind="blur" at={1.9} dur={0.8}>
        {rest !== null ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 16, lineHeight: 23 }}
          >
            <CountUp
              to={slide.total}
              at={1.9}
              dur={1.2}
              haptic
              color={theme.colors.textPrimary}
              style={{ fontSize: 16, fontWeight: '600' }}
            />
            <RichText text={rest} style={{ fontSize: 16, lineHeight: 23 }} />
          </Text>
        ) : (
          <RichText text={sentence} style={{ fontSize: 16, lineHeight: 23 }} />
        )}
      </Enter>
      <Enter kind="fade" at={2.5} dur={0.6}>
        <Text color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
          {t('assistant.weekly.stories.cover.meta', { count, seconds })}
        </Text>
      </Enter>
    </StoryBody>
  );
}

/** The week in miniature: seven bars, the heaviest one last and in the accent. */
function MiniWeek({ byDay, topDay }: { byDay: number[]; topDay: number }) {
  const { theme } = useTheme();
  const max = Math.max(1, ...byDay);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 150,
        height: 70,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 6,
      }}
    >
      {byDay.map((value, day) => {
        const top = day === topDay;
        return (
          <View
            key={day}
            style={{ flex: 1, height: Math.max(MINI_H * (value / max), 12) }}
          >
            <GrowBar
              fraction={1}
              axis="y"
              at={0.1 + day * 0.08 + (top ? 0.4 : 0)}
              radius={6}
              color={top ? undefined : withAlpha(theme.colors.textPrimary, 0.18)}
              gradient={top ? [theme.palette.acc2, theme.palette.orb3] : undefined}
            />
          </View>
        );
      })}
    </View>
  );
}
