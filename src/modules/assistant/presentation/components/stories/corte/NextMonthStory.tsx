import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { AgentPlay, NextMonthSlide } from '../../../../domain/types/AgentFeed';
import {
  dayOfMonth,
  leadAfterHeadline,
  nodeMarker,
  splitMarkers,
} from '../../../utils/storyFormat';
import { playAmountLine } from '../../corte/PlayRow';
import { useStory } from '../StoryContext';
import { CountUp, Enter } from '../motion';
import { Kicker, Lead, StoryBody, Title, Well } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

/** Two rows, as on the board, then the play — the play is the point of this
 *  story; the rest of what is owed is counted. */
const MAX_ROWS = 2;

/**
 * 9 · For next month. What December already owes, counted up, and the play the
 * server proposed for it — with the same `PlayAction` the app uses everywhere,
 * so applying it here is applying it for real. Touching the play card stops the
 * clock: nobody should lose the account sheet to the next story.
 */
export function NextMonthStory({
  slide,
  playAction,
}: {
  slide: NextMonthSlide;
  playAction?: (play: AgentPlay) => ReactNode;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const story = useStory();
  const cal = useCorteCalendar();
  const play = slide.playId
    ? story.corte.plays.find((p) => p.id === slide.playId)
    : undefined;

  const titleStyle = {
    fontSize: 31,
    fontWeight: '600' as const,
    letterSpacing: -1.1,
  };
  const sentence = t('assistant.corte.stories.next.title', {
    month: cal.Next,
    totalNode: nodeMarker(0),
  });
  const segments = splitMarkers(sentence).map((part) =>
    typeof part === 'number' ? (
      <CountUp
        key="total"
        to={slide.committedTotal}
        at={0.4}
        dur={1.4}
        haptic
        style={titleStyle}
      />
    ) : (
      part
    ),
  );
  const spoken = t('assistant.corte.stories.next.title', {
    month: cal.Next,
    totalNode: formatMoney(slide.committedTotal),
  });
  const rows = slide.items.slice(0, MAX_ROWS);
  const hidden = slide.items.length - rows.length;
  // Nothing committed yet: «Enero ya tiene $0 comprometidos» says nothing, so the
  // server's own sentence («Enero empieza con una jugada») is the title instead.
  const nothingCommitted = slide.committedTotal === 0;
  // The server's sentence is usually this very headline; then there is no lead.
  const lead = nothingCommitted
    ? null
    : leadAfterHeadline(slide.text, [formatMoney(slide.committedTotal)]);

  return (
    <StoryBody gap={16}>
      <Kicker icon="calendar">
        {t('assistant.corte.stories.next.kicker', { month: cal.next })}
      </Kicker>
      {nothingCommitted ? (
        <Title segments={[slide.text]} size={31} label={slide.text} />
      ) : (
        <Title segments={segments} size={31} label={spoken} />
      )}
      {lead ? <Lead text={lead} at={1} /> : null}

      <View>
        {rows.map((item, k) => (
          <Enter key={`${item.name}-${k}`} kind="slide" at={1.4 + k * 0.2}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderSubtle,
              }}
            >
              <Well icon={item.dueOn ? 'credit-card' : 'calendar'} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontSize: 15 }}>
                  {item.name}
                </Text>
                {item.dueOn ? (
                  <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
                    {t('assistant.corte.stories.next.due', {
                      day: dayOfMonth(item.dueOn),
                    })}
                  </Text>
                ) : null}
              </View>
              <Text tabular style={{ fontSize: 15 }}>
                {formatMoney(item.amount)}
              </Text>
            </View>
          </Enter>
        ))}
        {hidden > 0 ? (
          <Enter kind="fade" at={1.4 + rows.length * 0.2}>
            <Text
              color={theme.colors.textTertiary}
              style={{ fontSize: 13, marginTop: 10 }}
            >
              {t('assistant.corte.stories.next.more', { count: hidden })}
            </Text>
          </Enter>
        ) : null}
      </View>

      {play ? (
        <Enter kind="rise" at={2.3}>
          {/* Any touch inside the card means the user is using it. */}
          <View onTouchStart={story.block}>
            <PlayCard play={play} playAction={playAction} onNotNow={story.next} />
          </View>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

/**
 * The play's card, the Corte's and the week's: what to do, the one solid button
 * that does it (`PlayAction`), and «Ahora no» in the player. Once applied it says
 * so, with the play's concrete numbers.
 */
export function PlayCard({
  play,
  playAction,
  onNotNow,
  label,
}: {
  play: AgentPlay;
  playAction?: (play: AgentPlay) => ReactNode;
  onNotNow: () => void;
  /** The card's caption — «Tu jugada» unless the story names it. */
  label?: string;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { layout } = useStory();
  const accent = theme.palette.acc;
  const applied = play.status === 'applied';

  return (
    <View
      style={{
        gap: 14,
        padding: 18,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: withAlpha(accent, 0.3),
        backgroundColor: withAlpha(theme.palette.orb3, 0.2),
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Well icon="target" tint={theme.palette.acc2} />
        <Text uppercase color={accent} style={{ fontSize: 12, letterSpacing: 1.4 }}>
          {label ?? t('assistant.corte.stories.next.play')}
        </Text>
      </View>
      <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '500' }}>{play.text}</Text>

      {applied ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: withAlpha(accent, 0.16),
            }}
          >
            <Icon name="check" size={15} stroke={2.4} color={theme.palette.acc2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '500' }}>
              {t('assistant.corte.stories.next.applied')}
            </Text>
            <Text
              tabular
              color={theme.colors.textSecondary}
              style={{ fontSize: 11.5, marginTop: 2 }}
            >
              {playAmountLine(play, t)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>{playAction?.(play)}</View>
          {layout === 'story' && play.action !== 'treat' ? (
            <Pressable
              accessibilityRole="button"
              onPress={onNotNow}
              style={({ pressed }) => ({
                minHeight: 44,
                paddingHorizontal: 18,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text style={{ fontSize: 13.5 }}>
                {t('assistant.corte.stories.next.notNow')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
