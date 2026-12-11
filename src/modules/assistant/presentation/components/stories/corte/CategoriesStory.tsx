import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type {
  CategoriesSlide,
  CategoryStoryItem,
} from '../../../../domain/types/AgentFeed';
import { formatPct, pctNumber, splitHeadline } from '../../../utils/storyFormat';
import { Enter, GrowBar, Shake } from '../motion';
import { GlassCard, Kicker, Lead, StoryBody, Title, Track, Well } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

/**
 * 3 · Where it went. The top categories as cards: what each cost, a bar, and a
 * white mark where its own three-month average sits — so «more than usual» is
 * something you see, not a number you compare. The one that grew is washed in
 * coral (money out, the app's one other colour) and shakes once.
 */
export function CategoriesStory({ slide }: { slide: CategoriesSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { title, lead } = splitHeadline(slide.text);
  const top =
    Math.max(1, ...slide.items.map((item) => Math.max(item.amount, item.avg3m ?? 0))) *
    1.1;
  const hasAverage = slide.items.some((item) => item.avg3m !== null);
  const legendAt = 1.2 + slide.items.length * 0.35 + 1.4;

  return (
    <StoryBody gap={16}>
      <Kicker>{t('assistant.corte.stories.categories.kicker')}</Kicker>
      <Title text={title} />
      {lead ? <Lead text={lead} at={0.8} /> : null}
      <View style={{ gap: 12 }}>
        {slide.items.map((item, k) => (
          <CategoryRow key={item.categoryId} item={item} top={top} at={1.2 + k * 0.35} />
        ))}
      </View>
      {hasAverage ? (
        <Enter kind="fade" at={legendAt} dur={0.5}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 2,
                height: 13,
                borderRadius: 1,
                backgroundColor: theme.colors.textPrimary,
              }}
            />
            <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5, flex: 1 }}>
              {t('assistant.corte.stories.categories.legend')}
            </Text>
          </View>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function CategoryRow({
  item,
  top,
  at,
}: {
  item: CategoryStoryItem;
  top: number;
  at: number;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const delta = item.deltaPct;
  const grew = delta !== null && delta > 0 && pctNumber(delta) > 0;
  const hot = grew ? theme.colors.accentCoral : undefined;
  const color = hot ?? theme.palette.acc;

  const deltaLine =
    delta === null
      ? null
      : pctNumber(delta) === 0
        ? t('assistant.corte.stories.categories.same')
        : t(
            delta > 0
              ? 'assistant.corte.stories.categories.more'
              : 'assistant.corte.stories.categories.less',
            { pct: formatPct(delta, cal.language) },
          );

  return (
    <Enter kind="rise" at={at}>
      <Shake at={grew ? at + 1.6 : null}>
        <GlassCard tone={hot}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Well icon={item.icon || 'tag'} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
                {item.name}
              </Text>
              {deltaLine ? (
                <Enter kind="fade" at={at + 1.1} dur={0.5}>
                  <Text color={color} style={{ fontSize: 13 }}>
                    {deltaLine}
                  </Text>
                </Enter>
              ) : null}
            </View>
            <Text tabular style={{ fontSize: 17, fontWeight: '600' }}>
              {formatMoney(item.amount)}
            </Text>
          </View>
          <Track height={8} radius={4}>
            <GrowBar
              fraction={item.amount / top}
              at={at + 0.3}
              color={color}
              radius={4}
            />
            {item.avg3m !== null ? (
              <Enter
                kind="drop"
                at={at + 0.9}
                style={{
                  position: 'absolute',
                  left: `${Math.min(99, (item.avg3m / top) * 100)}%`,
                  top: -4,
                  width: 2,
                  height: 16,
                  borderRadius: 1,
                  backgroundColor: theme.colors.textPrimary,
                }}
              />
            ) : null}
          </Track>
        </GlassCard>
      </Shake>
    </Enter>
  );
}
