import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { ShareSlide } from '../../../../domain/types/AgentFeed';
import { nextCard } from '../../../utils/storyEngine';
import { useStory } from '../StoryContext';
import { Enter } from '../motion';
import { RichText, StoryBody } from './parts';
import { CARD_H, CARD_W, SHARE_CARDS, ShareCard, type ShareCardKind } from './ShareCards';

export type ShareAction = 'share' | 'save';

/**
 * 10 · Share. Three cards — the line, the top 3, the poster — switched with the
 * dots or by tapping the card itself, and the two ways out: «Compartir» opens the
 * phone's sheet, «Guardar» saves to Photos. In this phase the buttons are drawn
 * and handed to `onShare`; the image export arrives with Phase 4.
 */
export function ShareStory({
  slide,
  onShare,
}: {
  slide: ShareSlide;
  onShare?: (card: ShareCardKind, action: ShareAction) => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const story = useStory();
  const { height: screenH, width: screenW } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const kind = SHARE_CARDS[index] ?? 'line';
  const line = story.corte.slides.find((s) => s.type === 'month_line') ?? null;

  // The card is 262 wide where it fits; on a short phone it shrinks to leave
  // room for the dots and the buttons under it.
  const room = story.layout === 'story' ? screenH - 330 : CARD_H;
  const width = Math.min(CARD_W, screenW - 48, (room * CARD_W) / CARD_H);

  const pick = (next: number) => {
    story.haptic('select');
    setIndex(next);
  };
  const act = (action: ShareAction) => {
    story.haptic('tick');
    onShare?.(kind, action);
  };

  return (
    <StoryBody gap={16}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('assistant.corte.stories.share.change')}
        onPress={() => pick(nextCard(index, SHARE_CARDS.length))}
        style={{ alignSelf: 'center' }}
      >
        <ShareCard
          key={kind}
          kind={kind}
          slide={slide}
          line={line && line.type === 'month_line' ? line : null}
          width={width}
        />
      </Pressable>

      <Enter kind="fade" at={1.2} dur={0.6}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          {SHARE_CARDS.map((card, k) => {
            const on = k === index;
            return (
              <Pressable
                key={card}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t('assistant.corte.stories.share.pick', {
                  name: t(`assistant.corte.stories.share.cards.${card}`),
                })}
                onPress={() => pick(k)}
                hitSlop={10}
                style={{ height: 22, paddingHorizontal: 2, justifyContent: 'center' }}
              >
                <View
                  style={{
                    height: 6,
                    width: on ? 18 : 8,
                    borderRadius: 3,
                    backgroundColor: on
                      ? theme.colors.textPrimary
                      : withAlpha(theme.colors.textPrimary, 0.25),
                  }}
                />
              </Pressable>
            );
          })}
          <Text
            color={theme.colors.textTertiary}
            style={{ marginLeft: 8, fontSize: 12.5 }}
          >
            {t(`assistant.corte.stories.share.cards.${kind}`)}
          </Text>
        </View>
      </Enter>

      <Enter kind="rise" at={1.4}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => act('share')}
            style={({ pressed }) => ({
              flex: 1.4,
              height: 48,
              borderRadius: 24,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: theme.colors.textPrimary,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Icon name="upload" size={18} stroke={2} color={theme.colors.bgBase} />
            <Text
              color={theme.colors.bgBase}
              style={{ fontSize: 14.5, fontWeight: '600' }}
            >
              {t('assistant.corte.stories.share.share')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => act('save')}
            style={({ pressed }) => ({
              flex: 1,
              height: 48,
              borderRadius: 24,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: withAlpha(theme.colors.textPrimary, 0.1),
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Icon name="download" size={18} stroke={2} color={theme.colors.textPrimary} />
            <Text style={{ fontSize: 14.5, fontWeight: '600' }}>
              {t('assistant.corte.stories.share.save')}
            </Text>
          </Pressable>
        </View>
      </Enter>

      {story.layout === 'list' ? (
        <RichText text={slide.text} style={{ fontSize: 13, lineHeight: 19 }} />
      ) : null}
    </StoryBody>
  );
}
