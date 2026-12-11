import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type {
  CapScope,
  CapsSlide,
  CapStoryItem,
} from '../../../../domain/types/AgentFeed';
import { formatPct, splitHeadline } from '../../../utils/storyFormat';
import { Enter, GrowBar, Shake } from '../motion';
import { GlassCard, Kicker, Lead, StoryBody, Title, Track, Well } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

/** Four rows is what fits under the title; the rest are counted, not drawn. */
const MAX_ROWS = 4;

const SCOPE_ICON: Record<CapScope, string> = {
  category: 'tag',
  pocket: 'pig-money',
  account: 'wallet',
};

/**
 * 6 · Your caps — only when there were caps. The score first («Aguantaron 2 de
 * 3.», a little stamp per cap), then each cap with how much of it was used. The
 * one that broke is the only coral thing on the screen, and it shakes once.
 */
export function CapsStory({ slide }: { slide: CapsSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const total = slide.items.length;
  // «Aguantaron 2 de 3. Domicilios se pasó $77.750.» — the score is the title.
  const { title, lead } = splitHeadline(slide.text);

  const shown = slide.items.slice(0, MAX_ROWS);
  const hidden = total - shown.length;

  return (
    <StoryBody gap={14}>
      <Kicker>{t('assistant.corte.stories.caps.kicker')}</Kicker>
      <Title text={title} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {slide.items.map((item, j) => (
          <Enter key={`${item.name}-${j}`} kind="tick" at={0.9 + j * 0.22}>
            <View
              style={{
                width: 28,
                height: 8,
                borderRadius: 4,
                backgroundColor: item.held ? theme.palette.acc : theme.colors.accentCoral,
              }}
            />
          </Enter>
        ))}
      </View>
      {lead ? <Lead text={lead} at={1.2} /> : null}
      <View style={{ gap: 10 }}>
        {shown.map((item, k) => (
          <CapRow key={`${item.name}-${k}`} item={item} at={1.6 + k * 0.25} />
        ))}
      </View>
      {hidden > 0 ? (
        <Enter kind="fade" at={1.6 + shown.length * 0.25 + 0.4}>
          <Text color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
            {t('assistant.corte.stories.caps.more', { count: hidden })}
          </Text>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

function CapRow({ item, at }: { item: CapStoryItem; at: number }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const over = !item.held;
  const color = over ? theme.colors.accentCoral : theme.palette.acc;
  const used = item.target > 0 ? item.spent / item.target : 1;

  const target = t('assistant.corte.stories.caps.target', {
    amount: formatMoney(item.target),
  });
  const sub = over
    ? target
    : `${target} · ${t('assistant.corte.stories.caps.used', { pct: formatPct(used, cal.language) })}`;

  return (
    <Enter kind="rise" at={at}>
      <Shake at={over ? at + 1.3 : null}>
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
                {sub}
              </Text>
            </View>
            <Enter kind="pop" at={at + 1.1}>
              <Text
                tabular={over}
                color={color}
                style={{ fontSize: 13.5, fontWeight: '600' }}
              >
                {!over
                  ? t('assistant.corte.stories.caps.held')
                  : item.overBy
                    ? t('assistant.corte.stories.caps.over', {
                        amount: formatMoney(item.overBy),
                      })
                    : t('assistant.corte.stories.caps.overPlain')}
              </Text>
            </Enter>
          </View>
          <Track height={6} radius={3}>
            <GrowBar
              fraction={Math.min(used, 1)}
              at={at + 0.3}
              color={color}
              radius={3}
            />
          </Track>
        </GlassCard>
      </Shake>
    </Enter>
  );
}
