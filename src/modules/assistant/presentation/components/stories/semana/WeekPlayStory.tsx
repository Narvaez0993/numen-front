import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg from 'react-native-svg';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type {
  AgentPlay,
  PreviousPlay,
  WeekPlaySlide,
} from '../../../../domain/types/AgentFeed';
import { dayOfMonth, tidyText } from '../../../utils/storyFormat';
import { nextWeekArrives } from '../../../utils/weekStory';
import { PlayCard } from '../corte/NextMonthStory';
import { GlassCard, Kicker, StoryBody } from '../corte/parts';
import { useStory } from '../StoryContext';
import { DrawPath, Enter } from '../motion';
import { MoneyTitle } from './MoneyTitle';
import { useWeekCalendar } from './useWeekCalendar';

/** The check's two strokes, in the icon's 24-unit box — about 20 units long. */
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const CHECK_LENGTH = 20;

/**
 * 6 · Your play. Last week's first — done (its check draws itself) or still
 * pending — because a plan nobody checks is not a plan; then this week's, with
 * the same `PlayAction` the app uses everywhere, so applying it here is applying
 * it for real. Touching the card stops the clock, like the Corte's play.
 */
export function WeekPlayStory({
  slide,
  playAction,
}: {
  slide: WeekPlaySlide;
  playAction?: (play: AgentPlay) => ReactNode;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const story = useStory();
  const cal = useWeekCalendar();
  const play = slide.playId
    ? story.corte.plays.find((p) => p.id === slide.playId)
    : undefined;
  const playAt = slide.previous ? 2 : 1;

  return (
    <StoryBody gap={16}>
      <Kicker icon="target">{t('assistant.weekly.stories.play.kicker')}</Kicker>
      <MoneyTitle text={tidyText(slide.text.trim())} size={31} />
      {slide.previous ? (
        <Enter kind="rise" at={0.9}>
          <Previous previous={slide.previous} />
        </Enter>
      ) : null}
      {play ? (
        <Enter kind="rise" at={playAt}>
          {/* Any touch inside the card means the user is using it. */}
          <View onTouchStart={story.block}>
            <PlayCard
              play={play}
              playAction={playAction}
              onNotNow={story.next}
              label={t('assistant.weekly.stories.play.label')}
            />
          </View>
        </Enter>
      ) : null}
      {cal.bounds ? (
        <Enter kind="fade" at={playAt + 1} dur={0.6}>
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 13.5, textAlign: 'center' }}
          >
            {t('assistant.weekly.stories.play.next', {
              day: dayOfMonth(nextWeekArrives(cal.bounds)),
            })}
          </Text>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function Previous({ previous }: { previous: PreviousPlay }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const done = previous.status === 'applied';
  const accent = theme.palette.acc;
  return (
    <GlassCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Enter kind="pop" at={1.1}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: done
              ? withAlpha(accent, 0.16)
              : withAlpha(theme.colors.textPrimary, 0.08),
          }}
        >
          {done ? (
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <DrawPath
                d={CHECK}
                length={CHECK_LENGTH}
                at={1.3}
                dur={0.6}
                stroke={theme.palette.acc2}
                strokeWidth={2.4}
              />
            </Svg>
          ) : (
            <Icon name="dots" size={16} stroke={2} color={theme.colors.textTertiary} />
          )}
        </View>
      </Enter>
      <View style={{ flex: 1, gap: 2 }}>
        <Text color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
          {done
            ? t('assistant.weekly.stories.play.previous')
            : t('assistant.weekly.stories.play.previousPending')}
        </Text>
        <Text style={{ fontSize: 15, lineHeight: 20 }}>{previous.text}</Text>
      </View>
    </GlassCard>
  );
}
