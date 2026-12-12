import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type {
  CapScope,
  WeekCapItem,
  WeekCapsSlide,
} from '../../../../domain/types/AgentFeed';
import { dayOfMonth, splitHeadline } from '../../../utils/storyFormat';
import { capBar, dayInMonth } from '../../../utils/weekStory';
import { GlassCard, Kicker, Lead, StoryBody, Well } from '../corte/parts';
import { Enter, GrowBar } from '../motion';
import { MoneyTitle } from './MoneyTitle';
import { useWeekCalendar } from './useWeekCalendar';

/** Three cards is what fits under the title; the rest are counted. */
const MAX_ROWS = 3;

const SCOPE_ICON: Record<CapScope, string> = {
  category: 'tag',
  pocket: 'pig-money',
  account: 'wallet',
};

/**
 * 4 · Your caps, at this week's pace. Each bar fills to what the month has spent
 * so far, with a white mark on the week's last day; a cap that runs out before
 * the month ends keeps going in dashes — «a este ritmo» — and says on which day,
 * with what it allows per day to make it. A cap that one big expense already
 * filled is «ya está hecho»: no projection, it was not a pace.
 */
export function WeekCapsStory({ slide }: { slide: WeekCapsSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useWeekCalendar();
  const { title, lead } = splitHeadline(slide.text);
  const weekEnd = cal.bounds?.to ?? null;
  const shown = slide.items.slice(0, MAX_ROWS);
  const hidden = slide.items.length - shown.length;
  const paced = shown.some((item) => item.runsOutOn !== null && !item.oneOff);
  const endAt = 1.4 + shown.length * 0.3 + 2.4;

  return (
    <StoryBody gap={14}>
      <Kicker>{t('assistant.weekly.stories.caps.kicker')}</Kicker>
      <MoneyTitle text={title} size={31} />
      {lead ? <Lead text={lead} at={1} /> : null}
      <View style={{ gap: 10 }}>
        {shown.map((item, k) => (
          <CapRow
            key={`${item.name}-${k}`}
            item={item}
            weekEnd={weekEnd}
            at={1.4 + k * 0.3}
          />
        ))}
      </View>
      {hidden > 0 ? (
        <Enter kind="fade" at={endAt - 0.4}>
          <Text color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
            {t('assistant.weekly.stories.caps.more', { count: hidden })}
          </Text>
        </Enter>
      ) : null}
      {weekEnd ? (
        <Enter kind="fade" at={endAt} dur={0.5}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 2,
                height: 13,
                borderRadius: 1,
                backgroundColor: theme.colors.textPrimary,
              }}
            />
            <Text color={theme.colors.textTertiary} style={{ flex: 1, fontSize: 12.5 }}>
              {t(
                paced
                  ? 'assistant.weekly.stories.caps.legendPace'
                  : 'assistant.weekly.stories.caps.legend',
                dayInMonth(weekEnd),
              )}
            </Text>
          </View>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function CapRow({
  item,
  weekEnd,
  at,
}: {
  item: WeekCapItem;
  weekEnd: string | null;
  at: number;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [trackWidth, setTrackWidth] = useState(0);
  const over = item.target > 0 && item.spent > item.target;
  const runsOut = !over && item.runsOutOn !== null && !item.oneOff;
  // Running out before the month ends is spending said gently, not an alarm:
  // nothing broke yet. Everything else wears the accent.
  const color = over || runsOut ? theme.colors.accentCoralSoft : theme.palette.acc;
  const bar = weekEnd
    ? capBar(item, weekEnd)
    : {
        used: item.target > 0 ? Math.min(1, item.spent / item.target) : 1,
        now: null,
        projects: false,
      };
  const verdictAt = runsOut ? at + 2.3 : at + 1;

  const tip =
    runsOut && item.perDay !== null
      ? t('assistant.weekly.stories.caps.perDay', { amount: formatMoney(item.perDay) })
      : item.oneOff
        ? t('assistant.weekly.stories.caps.oneOff')
        : null;

  return (
    <Enter kind="rise" at={at}>
      <GlassCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Well icon={SCOPE_ICON[item.scope] ?? 'target'} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
              {item.name}
            </Text>
            <Text
              tabular
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ fontSize: 13 }}
            >
              {t('assistant.weekly.stories.caps.of', {
                spent: formatMoney(item.spent),
                target: formatMoney(item.target),
              })}
            </Text>
          </View>
          <Enter kind="pop" at={verdictAt}>
            <Text color={color} style={{ fontSize: 13.5, fontWeight: '600' }}>
              {over
                ? t('assistant.weekly.stories.caps.over', {
                    amount: formatMoney(item.spent - item.target),
                  })
                : runsOut && item.runsOutOn
                  ? t('assistant.weekly.stories.caps.runsOut', {
                      day: dayOfMonth(item.runsOutOn),
                    })
                  : t('assistant.weekly.stories.caps.fine')}
            </Text>
          </Enter>
        </View>

        <View
          onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.07),
          }}
        >
          <GrowBar fraction={bar.used} at={at + 0.3} color={color} radius={3} />
          {bar.projects ? (
            <GrowBar
              fraction={1 - bar.used}
              at={at + 1.2}
              dur={1.2}
              style={{ left: `${bar.used * 100}%` }}
            >
              <Dashes width={trackWidth * (1 - bar.used)} color={color} />
            </GrowBar>
          ) : null}
          {bar.now !== null ? (
            <Enter
              kind="fade"
              at={at + 0.6}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: `${bar.now * 100}%`,
                top: -4,
                width: 2,
                height: 14,
                borderRadius: 1,
                backgroundColor: theme.colors.textPrimary,
              }}
            />
          ) : null}
        </View>

        {tip ? (
          <Enter kind="fade" at={verdictAt + 0.2} dur={0.5}>
            <Text tabular color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
              {tip}
            </Text>
          </Enter>
        ) : null}
      </GlassCard>
    </Enter>
  );
}

/** The «a este ritmo» stretch: 4-point dashes with 4-point gaps, at a fixed
 *  width so they stay put while the stretch that clips them grows. */
function Dashes({ width, color }: { width: number; color: string }) {
  const count = Math.max(0, Math.ceil(width / 8));
  return (
    <View style={{ width, height: '100%', flexDirection: 'row', gap: 4, opacity: 0.55 }}>
      {Array.from({ length: count }, (_, k) => (
        <View key={k} style={{ width: 4, height: '100%', backgroundColor: color }} />
      ))}
    </View>
  );
}
