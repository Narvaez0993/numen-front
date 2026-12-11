import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aurora, Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, monthName } from '@/shared/presentation/utils/dates';

import type { AgentOutput, AgentPlay } from '../../../domain/types/AgentFeed';
import { weekLabel } from '../../utils/weekStory';
import type { ShareCardKind } from '../stories/corte/ShareCards';
import type { ShareAction } from '../stories/corte/ShareStory';
import { Story } from '../stories/Story';
import { StoryProvider, useListStoryContext } from '../stories/StoryContext';

type Props = {
  /** A Corte or a weekly review. */
  corte: AgentOutput;
  /** Back to the stories, at the story the list was opened from. */
  onBack: () => void;
  playAction?: (play: AgentPlay) => ReactNode;
  onShare?: (card: ShareCardKind, action: ShareAction) => void;
};

export function corteTitle(period: string, language: string): string {
  return `${monthName(`${period}-01`, language)} ${period.slice(0, 4)}`;
}

/**
 * The reading mode: the same stories, one under the other, still — the Corte's
 * ten or the week's six. Every
 * story here IS the story component of the player with its motion off — no
 * second renderer to drift from the first. Nothing is added around them either:
 * the first month says it is the first month once, in its own sentence.
 */
export function CorteFlatView({ corte, onBack, playAction, onShare }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const context = useListStoryContext(corte);
  const weekly = corte.kind === 'weekly_review';
  const title = weekly
    ? t('assistant.weekly.list.title', { range: weekLabel(corte.period, i18n.language) })
    : t('assistant.corte.list.title', {
        month: capitalized(corteTitle(corte.period, i18n.language)),
      });

  return (
    <Aurora>
      <View
        style={{
          paddingTop: insets.top + 4,
          paddingHorizontal: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('assistant.corte.list.back')}
          onPress={onBack}
          hitSlop={4}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.bgSurface,
              borderWidth: 1,
              borderColor: theme.colors.borderSubtle,
            }}
          >
            <Icon name="chevron-left" size={18} color={theme.colors.textPrimary} />
          </View>
        </Pressable>
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            textAlign: 'center',
            fontSize: 15,
            fontWeight: '500',
            letterSpacing: -0.3,
          }}
        >
          {title}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insets.bottom + 40,
        }}
      >
        {corte.slides.length === 0 ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ textAlign: 'center', marginTop: 40 }}
          >
            {weekly ? t('assistant.weekly.list.empty') : t('assistant.corte.list.empty')}
          </Text>
        ) : (
          <StoryProvider value={context}>
            {corte.slides.map((slide, k) => (
              <View
                key={slide.id}
                testID={`corte-list-${slide.type}`}
                style={{
                  paddingVertical: 24,
                  borderTopWidth: k === 0 ? 0 : 1,
                  borderTopColor: theme.colors.borderSubtle,
                }}
              >
                <Story slide={slide} playAction={playAction} onShare={onShare} />
              </View>
            ))}
          </StoryProvider>
        )}
      </ScrollView>
    </Aurora>
  );
}
