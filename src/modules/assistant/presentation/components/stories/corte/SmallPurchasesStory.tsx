import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { mixColors } from '@/shared/presentation/theme/mixColors';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { SmallPurchasesSlide } from '../../../../domain/types/AgentFeed';
import {
  dotGroups,
  leadAfterHeadline,
  nodeMarker,
  splitMarkers,
} from '../../../utils/storyFormat';
import { CountUp, Enter, PopDots } from '../motion';
import { GlassCard, Lead, Kicker, StoryBody, Title, TITLE_STYLE, Well } from './parts';

/** More dots than this and the grid stops fitting the story; they scale down. */
const MAX_DOTS = 60;

/**
 * 4 · The small purchases. One dot per purchase, popping in one after another
 * while the count and the total climb in the headline — the pile you never
 * notice, made visible. The legend names the groups; «La que más repetiste»
 * appears only when the server found one.
 */
export function SmallPurchasesStory({ slide }: { slide: SmallPurchasesSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const tones = useDotTones();
  const dots = dotGroups(
    slide.groups.map((group) => group.count),
    MAX_DOTS,
  ).map((group) => tones[group % tones.length]!);
  const countAt = 1.2;
  const countDur = Math.max(0.6, dots.length * 0.045);

  const sentence = t('assistant.corte.stories.small.title', {
    count: slide.count,
    countNode: nodeMarker(0),
    totalNode: nodeMarker(1),
  });
  const numberStyle = { ...TITLE_STYLE };
  const nodes = [
    <CountUp
      key="count"
      to={slide.count}
      at={countAt}
      dur={countDur}
      format="int"
      style={numberStyle}
    />,
    <CountUp
      key="total"
      to={slide.total}
      at={countAt}
      dur={countDur}
      haptic
      style={numberStyle}
    />,
  ];
  const segments = splitMarkers(sentence).map((part) =>
    typeof part === 'number' ? nodes[part]! : part,
  );
  const spoken = t('assistant.corte.stories.small.title', {
    count: slide.count,
    countNode: String(slide.count),
    totalNode: formatMoney(slide.total),
  });
  const legendAt = countAt + countDur + 0.3;
  // The server's sentence opens with this same headline; the rest is the lead.
  const lead = leadAfterHeadline(slide.text, [String(slide.count)]);

  return (
    <StoryBody gap={16}>
      <Kicker>{t('assistant.corte.stories.small.kicker')}</Kicker>
      <Title segments={segments} label={spoken} />
      {lead ? <Lead text={lead} at={legendAt - 0.2} /> : null}
      <PopDots colors={dots} at={countAt} />
      <View style={{ gap: 9 }}>
        {slide.groups.map((group, j) => (
          <Enter key={group.name} kind="slide" at={legendAt + 0.3 + j * 0.12}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: tones[j % tones.length],
                }}
              />
              <Text
                numberOfLines={1}
                color={theme.colors.textSecondary}
                style={{ flex: 1, fontSize: 14 }}
              >
                {group.name}
                <Text color={theme.colors.textTertiary} style={{ fontSize: 14 }}>
                  {` · ${group.count}`}
                </Text>
              </Text>
              <Text tabular style={{ fontSize: 14 }}>
                {formatMoney(group.total)}
              </Text>
            </View>
          </Enter>
        ))}
      </View>
      {slide.topRepeated ? (
        <Enter kind="rise" at={legendAt + 1}>
          <GlassCard
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 18,
            }}
          >
            <Well icon="coffee" tint={theme.palette.acc2} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
                {t('assistant.corte.stories.small.repeated')}
              </Text>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
                {t('assistant.corte.stories.small.repeatedTimes', {
                  label: slide.topRepeated.label,
                  count: slide.topRepeated.count,
                })}
              </Text>
            </View>
            <Text tabular style={{ fontSize: 15 }}>
              {formatMoney(slide.topRepeated.total)}
            </Text>
          </GlassCard>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

/** Four violets from light to deep, one per group, from the theme's palette. */
function useDotTones(): string[] {
  const { theme } = useTheme();
  const { acc, acc2, acc3, orb2, orb3 } = theme.palette;
  // Night reads from light to deep; on paper the deepest are the readable ones.
  return theme.mode === 'dark'
    ? [acc2, acc, mixColors(acc, orb3, 0.5), mixColors(orb3, theme.surfaces.bgBase, 0.8)]
    : [orb2, acc2, acc, acc3];
}
