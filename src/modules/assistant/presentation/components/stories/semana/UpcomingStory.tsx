import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { UpcomingItem, UpcomingSlide } from '../../../../domain/types/AgentFeed';
import { dayOfMonth, splitHeadline } from '../../../utils/storyFormat';
import { Kicker, StoryBody } from '../corte/parts';
import { CountUp, Enter } from '../motion';
import { MoneyTitle } from './MoneyTitle';
import { useWeekCalendar } from './useWeekCalendar';

/** Three charges fit as rows; the rest are counted. */
const MAX_ROWS = 3;

/**
 * 5 · What comes next. The week's charges as calendar tiles turning in, one per
 * row, and then what is left for every day after them — the big figure counting
 * up, «al día», until the date it stretches to. The server's second sentence is
 * that card, so it is not printed twice.
 */
export function UpcomingStory({ slide }: { slide: UpcomingSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useWeekCalendar();
  const { title } = splitHeadline(slide.text);
  const rows = slide.items.slice(0, MAX_ROWS);
  const hidden = slide.items.length - rows.length;
  const cardAt = 1.2 + rows.length * 0.3 + 0.4;
  const accent = theme.palette.acc;

  return (
    <StoryBody gap={16}>
      <Kicker icon="calendar">{t('assistant.weekly.stories.upcoming.kicker')}</Kicker>
      <MoneyTitle text={title} />
      {rows.length > 0 ? (
        <View>
          {rows.map((item, k) => (
            <ChargeRow key={`${item.name}-${k}`} item={item} at={1.2 + k * 0.3} />
          ))}
          {hidden > 0 ? (
            <Enter kind="fade" at={cardAt - 0.2}>
              <Text
                color={theme.colors.textTertiary}
                style={{ fontSize: 13, marginTop: 10 }}
              >
                {t('assistant.weekly.stories.upcoming.more', { count: hidden })}
              </Text>
            </Enter>
          ) : null}
        </View>
      ) : null}

      <Enter kind="rise" at={cardAt}>
        <View
          style={{
            gap: 6,
            padding: 18,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: withAlpha(accent, 0.3),
            backgroundColor: withAlpha(theme.palette.orb3, 0.2),
          }}
        >
          <Text color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
            {t(
              slide.items.length > 0
                ? 'assistant.weekly.stories.upcoming.after'
                : 'assistant.weekly.stories.upcoming.until',
              {
                date: cal.longDate(slide.until),
              },
            )}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <CountUp
              to={slide.perDay}
              at={cardAt + 0.3}
              dur={1.2}
              haptic
              style={{ fontSize: 40, fontWeight: '600', letterSpacing: -1.4 }}
            />
            <Text color={theme.colors.textSecondary} style={{ fontSize: 15 }}>
              {t('assistant.weekly.stories.upcoming.perDay')}
            </Text>
          </View>
          <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
            {t('assistant.weekly.stories.upcoming.free', {
              amount: formatMoney(slide.freeBalance),
            })}
          </Text>
        </View>
      </Enter>
    </StoryBody>
  );
}

function ChargeRow({ item, at }: { item: UpcomingItem; at: number }) {
  const { theme } = useTheme();
  const cal = useWeekCalendar();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderSubtle,
      }}
    >
      <Enter kind="flip" at={at}>
        <View
          style={{
            width: 40,
            height: 44,
            borderRadius: 11,
            borderWidth: 1,
            borderColor: theme.colors.borderSubtle,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.06),
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 9.5, letterSpacing: 0.6 }}
          >
            {cal.tileDay(item.dueOn)}
          </Text>
          <Text style={{ fontSize: 16, fontWeight: '600' }}>
            {dayOfMonth(item.dueOn)}
          </Text>
        </View>
      </Enter>
      <Enter kind="slide" at={at + 0.15} style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 16 }}>
          {item.name}
        </Text>
      </Enter>
      <Enter kind="fade" at={at + 0.3}>
        <Text tabular style={{ fontSize: 16 }}>
          {formatMoney(item.amount)}
        </Text>
      </Enter>
    </View>
  );
}
