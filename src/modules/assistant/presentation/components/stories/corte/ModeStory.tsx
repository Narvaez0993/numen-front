import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { ModeSlide } from '../../../../domain/types/AgentFeed';
import { Breathe, Enter, FlipIn, March, Shine } from '../motion';
import { CARD_TONES, CardPaint } from './cardArt';
import { MODE_ICON, modeName } from './modeCopy';
import { RichText, StoryBody } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

const ANTS = 12;

/**
 * 8 · Your mode of the month. A beat of suspense («Después de todo lo que viste,
 * tu modo de noviembre es…»), then the card turns toward you: the mode's name,
 * the server's sentence, light sweeping across. The facts behind it pop in under
 * it as chips.
 */
export function ModeStory({ slide }: { slide: ModeSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const key = slide.key;
  const ink = CARD_TONES.ink;
  // The facts arrive worded; one without words is not a chip.
  const chips = slide.traits
    .map((trait) => trait.text)
    .filter((text) => text.trim() !== '');

  return (
    <StoryBody justify="center" gap={20}>
      <Enter kind="blur" at={0.3} dur={0.8}>
        <Text color={theme.colors.textSecondary} style={{ fontSize: 17, lineHeight: 24 }}>
          {t('assistant.corte.stories.mode.intro', { month: cal.month })}
        </Text>
      </Enter>

      <FlipIn at={1.9}>
        <View
          style={{
            borderRadius: 28,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: withAlpha(ink, 0.18),
            paddingTop: 24,
            paddingHorizontal: 22,
            paddingBottom: 22,
            gap: 14,
          }}
        >
          <CardPaint stops={CARD_TONES.mode.stops} />
          <Breathe
            period={5}
            style={{
              position: 'absolute',
              right: -40,
              top: -40,
              width: 200,
              height: 200,
            }}
          >
            <Svg width={200} height={200}>
              <Defs>
                <RadialGradient id="mode-glow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={CARD_TONES.mode.glow} stopOpacity={0.55} />
                  <Stop offset="0.7" stopColor={CARD_TONES.mode.glow} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={100} cy={100} r={100} fill="url(#mode-glow)" />
            </Svg>
          </Breathe>
          <Shine at={3} period={3.4} color={ink} />

          <View
            style={{
              height: 80,
              width: 200,
              overflow: 'hidden',
              justifyContent: 'center',
            }}
          >
            {key === 'hormiga' ? (
              <March distance={48}>
                <Svg width={300} height={80}>
                  {Array.from({ length: ANTS }, (_, k) => (
                    <Circle
                      key={k}
                      cx={14 + k * 24}
                      cy={40 + (k % 2 ? 9 : -9)}
                      r={k % 3 ? 5 : 7}
                      fill={withAlpha(ink, 0.5 + 0.1 * (k % 4))}
                    />
                  ))}
                </Svg>
              </March>
            ) : (
              <Icon
                name={MODE_ICON[key] ?? 'sparkles'}
                size={56}
                stroke={1.5}
                color={withAlpha(ink, 0.9)}
              />
            )}
          </View>
          <Text
            uppercase
            color={withAlpha(ink, 0.8)}
            style={{ fontSize: 13, letterSpacing: 1.6 }}
          >
            {t('assistant.corte.stories.mode.label', { month: cal.month })}
          </Text>
          <Text
            color={ink}
            style={{
              fontSize: 46,
              fontWeight: '600',
              letterSpacing: -1.8,
            }}
          >
            {modeName(slide.key, t)}
          </Text>
          <RichText
            text={slide.text}
            color={withAlpha(ink, 0.88)}
            strong={ink}
            style={{ fontSize: 15.5, lineHeight: 22 }}
          />
        </View>
      </FlipIn>

      {chips.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {chips.map((label, j) => (
            <Enter key={label} kind="pop" at={3.1 + j * 0.15}>
              <View
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 999,
                  borderWidth: 1,
                  backgroundColor: theme.colors.bgSurface,
                  borderColor: theme.colors.borderSubtle,
                }}
              >
                <Text color={theme.colors.textSecondary} style={{ fontSize: 13.5 }}>
                  {label}
                </Text>
              </View>
            </Enter>
          ))}
        </View>
      ) : null}
    </StoryBody>
  );
}
