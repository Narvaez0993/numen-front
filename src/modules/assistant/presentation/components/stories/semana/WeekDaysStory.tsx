import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { WeekDaysSlide, WeekTopMovement } from '../../../../domain/types/AgentFeed';
import { formatMoneyShort, splitHeadline } from '../../../utils/storyFormat';
import { GlassCard, Kicker, Lead, StoryBody, Well } from '../corte/parts';
import { useStory } from '../StoryContext';
import { Enter, GrowBar } from '../motion';
import { MoneyTitle } from './MoneyTitle';
import { useWeekCalendar } from './useWeekCalendar';

/** When the ordinary days start growing, and how far apart. */
const BARS_AT = 1.2;
const BARS_STEP = 0.07;

/**
 * 2 · Day by day. «El miércoles se llevó el 39 %.» The seven days grow one after
 * the other, Monday first — except the heaviest one, which waits and rises last,
 * in the accent. Under them, the movement that made that day: what it was, what
 * it cost, and how many more the day had.
 */
export function WeekDaysStory({ slide }: { slide: WeekDaysSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { layout } = useStory();
  const cal = useWeekCalendar();
  const { title, lead } = splitHeadline(slide.text);
  const barsHeight = layout === 'story' ? 220 : 150;
  const max = Math.max(1, ...slide.byDay);
  const topAt = BARS_AT + slide.byDay.length * BARS_STEP + 0.2;

  return (
    <StoryBody>
      <Kicker>{t('assistant.weekly.stories.days.kicker')}</Kicker>
      <MoneyTitle text={title} />
      {lead ? <Lead text={lead} at={0.9} /> : null}
      <View
        style={{
          height: barsHeight + 50,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
        }}
      >
        {slide.byDay.map((value, day) => {
          const top = day === slide.topDay;
          const at = top ? topAt : BARS_AT + day * BARS_STEP;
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
              <Enter kind="fade" at={at + 0.5} dur={0.4}>
                <Text
                  tabular
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  color={top ? theme.colors.textPrimary : theme.colors.textTertiary}
                  style={{ fontSize: 11.5, fontWeight: top ? '600' : '400' }}
                >
                  {formatMoneyShort(value, cal.language)}
                </Text>
              </Enter>
              <View
                style={{
                  width: '100%',
                  height: Math.max(barsHeight * (value / max), 10),
                }}
              >
                <GrowBar
                  fraction={1}
                  axis="y"
                  at={at}
                  radius={10}
                  color={top ? undefined : withAlpha(theme.colors.textPrimary, 0.14)}
                  gradient={top ? [theme.palette.acc2, theme.palette.orb3] : undefined}
                />
              </View>
              <Text
                color={top ? theme.colors.textPrimary : theme.colors.textTertiary}
                style={{ fontSize: 13, fontWeight: top ? '600' : '400' }}
              >
                {cal.dayShort(day)}
              </Text>
            </View>
          );
        })}
      </View>
      {slide.topMovement ? (
        <Enter kind="rise" at={topAt + 1.1}>
          <TopMovement movement={slide.topMovement} day={cal.Day(slide.topDay)} />
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function TopMovement({ movement, day }: { movement: WeekTopMovement; day: string }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const sub =
    movement.more > 0
      ? `${day} · ${t('assistant.weekly.stories.days.more', { count: movement.more })}`
      : day;
  return (
    <GlassCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Well icon="tag" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1} style={{ fontSize: 15 }}>
          {movement.label}
        </Text>
        <Text
          numberOfLines={1}
          color={theme.colors.textTertiary}
          style={{ fontSize: 12.5 }}
        >
          {sub}
        </Text>
      </View>
      <Text tabular style={{ fontSize: 15, fontWeight: '600' }}>
        {formatMoney(movement.amount)}
      </Text>
    </GlassCard>
  );
}
