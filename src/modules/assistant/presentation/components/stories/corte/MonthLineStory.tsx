import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { capitalized } from '@/shared/presentation/utils/dates';

import type { MonthLineSlide } from '../../../../domain/types/AgentFeed';
import { monthLineGeometry } from '../../../utils/monthLine';
import { formatMoneyShort } from '../../../utils/storyFormat';
import { useStory } from '../StoryContext';
import { DrawPath, Enter, Ping, WordsIn } from '../motion';
import { EASE_DRAW_NOW } from '../motion/presets';
import { RichText, StoryBody } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

const AT = 0.4;

/**
 * 1 · The cover. One continuous line through the months there are — three, two,
 * or just this one — the earlier ones in grey drawing first, then the Corte's
 * month in the accent, ending on a dot that keeps rippling. Only after the line
 * lands does the title arrive: «Noviembre, contado.»
 */
export function MonthLineStory({ slide }: { slide: MonthLineSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { layout } = useStory();
  const cal = useCorteCalendar();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(screen - 48);
  const height = layout === 'story' ? 170 : 120;

  const geometry = useMemo(
    () => monthLineGeometry(slide.months, width, height),
    [slide.months, width, height],
  );

  const many = slide.months.length > 1;
  const drawBefore = 0.8 * (slide.months.length - 1);
  const nowAt = AT + drawBefore;
  const nowDur = many ? 1.2 : 2;
  const landed = nowAt + nowDur;
  const highlight = theme.palette.acc2;
  const grey = withAlpha(theme.colors.textPrimary, 0.42);

  return (
    <StoryBody>
      <Enter kind="fade" at={0.2} dur={0.8}>
        <Text
          uppercase
          color={theme.colors.textTertiary}
          style={{ fontSize: 12, letterSpacing: 2.4 }}
        >
          {t('assistant.corte.stories.monthLine.kicker', {
            month: cal.month,
            year: cal.year,
          })}
        </Text>
      </Enter>

      {layout === 'story' ? <View style={{ flex: 1 }} /> : null}

      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={{ height }}>
          <Svg width={width} height={height} style={{ overflow: 'visible' }}>
            {geometry.separators.map((x, k) => (
              <Line
                key={`sep-${k}`}
                x1={x}
                x2={x}
                y1={0}
                y2={height}
                stroke={withAlpha(theme.colors.textPrimary, 0.08)}
                strokeWidth={1}
              />
            ))}
            {geometry.before ? (
              <DrawPath
                d={geometry.before}
                length={geometry.beforeLength}
                at={AT}
                dur={drawBefore}
                stroke={grey}
                strokeWidth={1.8}
              />
            ) : null}
            <DrawPath
              d={geometry.now}
              length={geometry.nowLength}
              at={nowAt}
              dur={nowDur}
              easing={EASE_DRAW_NOW}
              stroke={highlight}
              strokeWidth={2.6}
            />
          </Svg>
          {/* Each month's average arrives once the line has landed — its own
              layer, since an SVG element cannot take a View's entrance. */}
          <Enter
            kind="fade"
            at={landed + 0.2}
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: 0 }}
          >
            <Svg width={width} height={height} style={{ overflow: 'visible' }}>
              {geometry.averages.map((avg, k) => {
                const strong = k === geometry.averages.length - 1;
                return (
                  <Line
                    key={`avg-${k}`}
                    x1={avg.x1}
                    x2={Math.max(avg.x1, avg.x2)}
                    y1={avg.y}
                    y2={avg.y}
                    stroke={
                      strong ? highlight : withAlpha(theme.colors.textPrimary, 0.45)
                    }
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeDasharray={[1, 5]}
                  />
                );
              })}
            </Svg>
          </Enter>
          <Enter
            kind="pop"
            at={landed - 0.1}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: geometry.end.x - 4.5,
              top: geometry.end.y - 4.5,
              width: 9,
              height: 9,
            }}
          >
            <Svg width={9} height={9}>
              <Circle cx={4.5} cy={4.5} r={4.5} fill={highlight} />
            </Svg>
          </Enter>
          <Ping
            at={landed + 0.3}
            size={9}
            color={highlight}
            style={{ left: geometry.end.x - 4.5, top: geometry.end.y - 4.5 }}
          />
        </View>

        <View style={{ flexDirection: 'row', marginTop: 12, height: 44 }}>
          {slide.months.map((month, k) => {
            const strong = k === slide.months.length - 1;
            const span = geometry.spans[k];
            return (
              <Enter
                key={month.period}
                kind="rise"
                at={AT + 0.4 + k * 0.6}
                style={{
                  position: 'absolute',
                  left: span?.x ?? 0,
                  width: Math.max(span?.width ?? 0, 72),
                  alignItems: many ? 'center' : 'flex-start',
                  gap: 3,
                }}
              >
                <Text
                  color={strong ? highlight : theme.colors.textTertiary}
                  style={{ fontSize: 12.5, fontWeight: strong ? '600' : '400' }}
                >
                  {capitalized(cal.nameOf(month.period))}
                </Text>
                <Text
                  tabular
                  color={strong ? theme.colors.textPrimary : theme.colors.textSecondary}
                  style={{
                    fontSize: strong ? 19 : 16,
                    fontWeight: strong ? '600' : '500',
                    letterSpacing: -0.4,
                  }}
                >
                  {formatMoneyShort(month.total, cal.language)}
                </Text>
              </Enter>
            );
          })}
        </View>

        <Enter kind="fade" at={landed + 0.4} dur={0.6} style={{ marginTop: 10 }}>
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 12.5, lineHeight: 17 }}
          >
            {many
              ? t('assistant.corte.stories.monthLine.captionMany')
              : t('assistant.corte.stories.monthLine.captionOne')}
          </Text>
        </Enter>
      </View>

      <View style={{ marginTop: layout === 'story' ? 8 : 4 }}>
        <WordsIn
          text={t('assistant.corte.stories.monthLine.title', { month: cal.Month })}
          at={landed + 0.3}
          step={0}
          textStyle={{
            fontSize: layout === 'story' ? 50 : 38,
            fontWeight: '600',
            letterSpacing: -2,
          }}
        />
        <WordsIn
          text={t('assistant.corte.stories.monthLine.titleEnd')}
          at={landed + 0.7}
          step={0}
          color={theme.colors.textSecondary}
          textStyle={{
            fontSize: layout === 'story' ? 50 : 38,
            fontWeight: '600',
            letterSpacing: -2,
          }}
        />
      </View>

      <Enter kind="blur" at={landed + 1.2} dur={0.8}>
        <RichText text={slide.text} style={{ fontSize: 16, lineHeight: 23 }} />
      </Enter>
    </StoryBody>
  );
}
