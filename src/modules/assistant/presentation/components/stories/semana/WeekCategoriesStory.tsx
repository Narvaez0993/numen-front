import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type {
  WeekCategoriesSlide,
  WeekCategoryItem,
} from '../../../../domain/types/AgentFeed';
import { nodeMarker, splitHeadline, splitMarkers } from '../../../utils/storyFormat';
import { GlassCard, Kicker, Lead, StoryBody, Track, Well } from '../corte/parts';
import { Enter, GrowBar } from '../motion';
import { MoneyTitle } from './MoneyTitle';

/**
 * 3 · What weighed the most. The headline names them and their share; each one
 * then gets its row — how many purchases, what it cost, a bar against the
 * heaviest. The small purchases, which no category shows, get their own card at
 * the end; it says what the server's second sentence says, so that sentence is
 * not repeated above it.
 */
export function WeekCategoriesStory({ slide }: { slide: WeekCategoriesSlide }) {
  const { t } = useTranslation();
  const { title, lead } = splitHeadline(slide.text);
  const small = slide.smallCount > 0;
  const heaviest = Math.max(0.0001, ...slide.items.map((item) => item.pct));

  return (
    <StoryBody gap={16}>
      <Kicker>{t('assistant.weekly.stories.categories.kicker')}</Kicker>
      <MoneyTitle text={title} size={30} />
      {lead && !small ? <Lead text={lead} at={0.9} /> : null}
      <View>
        {slide.items.map((item, k) => (
          <CategoryRow
            key={`${item.categoryId ?? 'none'}-${k}`}
            item={item}
            fraction={item.pct / heaviest}
            at={1.3 + k * 0.3}
            last={k === slide.items.length - 1 && !small}
          />
        ))}
      </View>
      {small ? (
        <Enter kind="rise" at={1.3 + slide.items.length * 0.3 + 0.4}>
          <SmallCard count={slide.smallCount} total={slide.smallTotal} />
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function CategoryRow({
  item,
  fraction,
  at,
  last,
}: {
  item: WeekCategoryItem;
  fraction: number;
  at: number;
  last: boolean;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <Enter kind="rise" at={at}>
      <View
        style={{
          gap: 9,
          paddingVertical: 13,
          borderBottomWidth: last ? 0 : 1,
          borderBottomColor: theme.colors.borderSubtle,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Well icon={item.icon || 'tag'} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
              {item.name}
            </Text>
            <Text color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
              {t('assistant.weekly.stories.categories.count', { count: item.count })}
            </Text>
          </View>
          <Text tabular style={{ fontSize: 16, fontWeight: '600' }}>
            {formatMoney(item.amount)}
          </Text>
        </View>
        <Track height={6} radius={3}>
          <GrowBar
            fraction={fraction}
            at={at + 0.3}
            color={theme.palette.acc}
            radius={3}
          />
        </Track>
      </View>
    </Enter>
  );
}

/** «Además, 8 compras pequeñas que sumaron $44.900.» — the count in ink, the
 *  amount masked in privacy mode like every amount. */
function SmallCard({ count, total }: { count: number; total: number }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const sentence = t('assistant.weekly.stories.categories.small', {
    countNode: nodeMarker(0),
    totalNode: nodeMarker(1),
  });
  const strong = { fontSize: 14, fontWeight: '600' as const };
  return (
    <GlassCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Well icon="coffee" />
      <Text
        color={theme.colors.textSecondary}
        style={{ flex: 1, fontSize: 14, lineHeight: 20 }}
      >
        {splitMarkers(sentence).map((part, k) =>
          part === 0 ? (
            <Text key={k} color={theme.colors.textPrimary} style={strong}>
              {t('assistant.weekly.stories.categories.smallCount', { count })}
            </Text>
          ) : part === 1 ? (
            <Text key={k} tabular color={theme.colors.textPrimary} style={strong}>
              {formatMoney(total)}
            </Text>
          ) : (
            part
          ),
        )}
      </Text>
    </GlassCard>
  );
}
