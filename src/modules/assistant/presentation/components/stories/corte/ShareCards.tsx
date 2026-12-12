import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Text } from '@/shared/presentation/components';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { monthShort } from '@/shared/presentation/utils/dates';

import type { MonthLineSlide, ShareSlide } from '../../../../domain/types/AgentFeed';
import { monthLineGeometry } from '../../../utils/monthLine';
import { formatPct, pctNumber } from '../../../utils/storyFormat';
import { DrawPath, Enter, Float3D, PopDots, Shine } from '../motion';
import { EASE_DRAW_NOW } from '../motion/presets';
import { CARD_TONES, CardPaint } from './cardArt';
import { modeName } from './modeCopy';
import { useCorteCalendar } from './useCorteCalendar';

export type ShareCardKind = 'line' | 'top' | 'poster';

export const SHARE_CARDS: ShareCardKind[] = ['line', 'top', 'poster'];

/** The boards' card: 262 × 448. Smaller phones get a smaller card, same shape. */
export const CARD_W = 262;
export const CARD_H = 448;

type CardProps = { slide: ShareSlide; line: MonthLineSlide | null; width: number };

/**
 * The three cards a Corte can be shared as. They never carry money — shares,
 * counts, a day and a mode — which is why privacy mode has nothing to hide on
 * them. Phase 4 captures these exact views as images.
 */
export function ShareCard({ kind, ...props }: CardProps & { kind: ShareCardKind }) {
  const height = (props.width / CARD_W) * CARD_H;
  const poster = kind === 'poster';
  return (
    <Enter kind="rise" at={0.15}>
      <Float3D at={1.4} period={7}>
        <View
          style={{
            width: props.width,
            height,
            padding: 22,
            borderRadius: 30,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: withAlpha(CARD_TONES.ink, 0.18),
          }}
        >
          {kind === 'line' ? (
            <CardPaint
              stops={CARD_TONES.line.stops}
              blooms={[
                {
                  color: CARD_TONES.line.blooms[0],
                  cx: 0,
                  cy: 0,
                  rx: 1.2,
                  ry: 0.7,
                  strength: 0.9,
                },
                {
                  color: CARD_TONES.line.blooms[1],
                  cx: 1,
                  cy: 1,
                  rx: 0.9,
                  ry: 0.6,
                  strength: 0.8,
                },
              ]}
            />
          ) : kind === 'top' ? (
            <CardPaint
              stops={CARD_TONES.top.stops}
              slant={-0.2}
              blooms={[
                {
                  color: CARD_TONES.top.blooms[0],
                  cx: 1,
                  cy: 0,
                  rx: 1,
                  ry: 0.6,
                  strength: 0.9,
                },
                {
                  color: CARD_TONES.top.blooms[1],
                  cx: 0,
                  cy: 1,
                  rx: 0.8,
                  ry: 0.6,
                  strength: 0.9,
                },
              ]}
            />
          ) : (
            <CardPaint
              stops={CARD_TONES.poster.stops}
              slant={0}
              blooms={[
                {
                  color: CARD_TONES.poster.blooms[0],
                  cx: 1,
                  cy: 0,
                  rx: 0.9,
                  ry: 0.6,
                  strength: 0.9,
                },
                {
                  color: CARD_TONES.poster.blooms[1],
                  cx: 0,
                  cy: 1,
                  rx: 0.9,
                  ry: 0.7,
                  strength: 0.9,
                },
              ]}
            />
          )}
          <Shine at={2.2} period={3.8} strength={0.22} color={CARD_TONES.ink} />
          <Logo ink={poster ? CARD_TONES.poster.ink : CARD_TONES.ink} />
          {kind === 'line' ? <LineCard {...props} /> : null}
          {kind === 'top' ? <TopCard {...props} /> : null}
          {kind === 'poster' ? <PosterCard {...props} /> : null}
        </View>
      </Float3D>
    </Enter>
  );
}

function Logo({ ink }: { ink: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Svg width={16} height={16}>
        <Defs>
          <LinearGradient id="share-orb" x1="0.2" y1="0.1" x2="0.9" y2="1">
            <Stop offset="0" stopColor={CARD_TONES.orb[0]} />
            <Stop offset="0.55" stopColor={CARD_TONES.orb[1]} />
            <Stop offset="1" stopColor={CARD_TONES.orb[2]} />
          </LinearGradient>
        </Defs>
        <Circle cx={8} cy={8} r={8} fill="url(#share-orb)" />
      </Svg>
      <Text color={ink} style={{ fontSize: 13, fontWeight: '600' }}>
        deshka
      </Text>
    </View>
  );
}

function Overline({ children, ink }: { children: string; ink: string }) {
  return (
    <Text
      uppercase
      color={withAlpha(ink, 0.75)}
      style={{ fontSize: 12, letterSpacing: 2 }}
    >
      {children}
    </Text>
  );
}

/** A: «−12 % que octubre», the line of the three months, the mode and two facts. */
function LineCard({ slide, line, width }: CardProps) {
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const ink = CARD_TONES.ink;
  const artW = width - 44;
  const geometry = useMemo(
    () =>
      line
        ? monthLineGeometry(line.months, artW, 96, { window: 31, scale: 'fit' })
        : null,
    [line, artW],
  );

  return (
    <View style={{ flex: 1, marginTop: 22 }}>
      <Overline ink={ink}>
        {t('assistant.corte.stories.share.mine', { month: cal.month })}
      </Overline>
      {slide.headlinePct !== null ? (
        <>
          <Text
            color={ink}
            style={{ fontSize: 60, fontWeight: '600', letterSpacing: -3 }}
          >
            {formatPct(slide.headlinePct, cal.language, { signed: true })}
          </Text>
          <Text color={withAlpha(ink, 0.85)} style={{ fontSize: 15 }}>
            {t('assistant.corte.stories.share.than', { month: cal.previous })}
          </Text>
        </>
      ) : (
        <Text
          color={ink}
          style={{ fontSize: 38, fontWeight: '600', letterSpacing: -1.4 }}
        >
          {slide.modeKey ? modeName(slide.modeKey, t) : cal.Month}
        </Text>
      )}

      {geometry && line ? (
        <View style={{ marginTop: 22 }}>
          <Svg width={artW} height={96} style={{ overflow: 'visible' }}>
            {geometry.before ? (
              <DrawPath
                d={geometry.before}
                length={geometry.beforeLength}
                at={0.6}
                dur={1}
                stroke={withAlpha(ink, 0.45)}
                strokeWidth={2}
              />
            ) : null}
            <DrawPath
              d={geometry.now}
              length={geometry.nowLength}
              at={1.6}
              dur={0.9}
              easing={EASE_DRAW_NOW}
              stroke={ink}
              strokeWidth={3.2}
            />
          </Svg>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 8,
            }}
          >
            {line.months.map((month, k) => {
              const last = k === line.months.length - 1;
              return (
                <Text
                  key={month.period}
                  color={last ? ink : withAlpha(ink, 0.6)}
                  style={{ fontSize: 11, fontWeight: last ? '600' : '400' }}
                >
                  {monthShort(`${month.period}-01`, cal.language)}
                </Text>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={{ marginTop: 'auto', gap: 12 }}>
        {slide.modeKey ? <ModePill label={modeName(slide.modeKey, t)} ink={ink} /> : null}
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {slide.smallCount > 0 ? (
            <Fact
              value={String(slide.smallCount)}
              label={t('assistant.corte.stories.share.smallCount')}
              ink={ink}
            />
          ) : null}
          {slide.topDay !== null ? (
            <Fact
              value={capital(cal.day(slide.topDay))}
              label={t('assistant.corte.stories.share.topDay')}
              ink={ink}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** B: the top three categories by share of the month, as a chart of a podium. */
function TopCard({ slide }: CardProps) {
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const ink = CARD_TONES.ink;
  const sizes = [54, 40, 34];

  return (
    <View style={{ flex: 1, marginTop: 24 }}>
      <Overline ink={ink}>
        {t('assistant.corte.stories.share.mineIn', { month: cal.month })}
      </Overline>
      <Text color={ink} style={{ fontSize: 46, fontWeight: '600', letterSpacing: -2 }}>
        {t('assistant.corte.stories.share.top3')}
      </Text>
      <View style={{ marginTop: 10 }}>
        {slide.top3.slice(0, 3).map((item, k) => {
          const size = sizes[k] ?? 34;
          return (
            <Enter key={item.name} kind="slide" at={0.9 + k * 0.25}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  borderBottomWidth: k < 2 ? 1 : 0,
                  borderBottomColor: withAlpha(ink, 0.16),
                }}
              >
                <Text
                  color={withAlpha(ink, 0.7)}
                  style={{ width: 22, fontSize: 15, fontWeight: '600' }}
                >
                  {k + 1}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    color={ink}
                    style={{ fontSize: k === 0 ? 19 : 16, fontWeight: '600' }}
                  >
                    {item.name}
                  </Text>
                  <Text color={withAlpha(ink, 0.7)} style={{ fontSize: 11.5 }}>
                    {t('assistant.corte.stories.share.ofMonth')}
                  </Text>
                </View>
                <Text
                  color={ink}
                  style={{
                    fontSize: size,
                    fontWeight: '600',
                    letterSpacing: -2,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {pctNumber(item.pct)}
                  <Text color={ink} style={{ fontSize: size / 2, fontWeight: '600' }}>
                    %
                  </Text>
                </Text>
              </View>
            </Enter>
          );
        })}
      </View>
      <View
        style={{
          marginTop: 'auto',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        {slide.modeKey ? (
          <ModePill label={modeName(slide.modeKey, t)} ink={ink} dark />
        ) : (
          <View />
        )}
        {slide.headlinePct !== null ? (
          <Text
            numberOfLines={1}
            color={withAlpha(ink, 0.8)}
            style={{ fontSize: 13, flexShrink: 1 }}
          >
            {t('assistant.corte.stories.share.vs', {
              pct: formatPct(slide.headlinePct, cal.language, { signed: true }),
              month: cal.previous,
            })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** C: the mode, big, on light lavender — with its small purchases as a texture. */
function PosterCard({ slide }: CardProps) {
  const { t } = useTranslation();
  const cal = useCorteCalendar();
  const ink = CARD_TONES.poster.ink;
  const dots = Array.from({ length: Math.min(slide.smallCount, 60) }, (_, k) =>
    withAlpha(ink, 0.22 + 0.06 * (k % 5)),
  );
  // Without a mode story there is no mode to print: the month itself is the title.
  const name = slide.modeKey ? modeName(slide.modeKey, t) : cal.Month;
  const space = name.indexOf(' ');
  const poster = space > 0 ? `${name.slice(0, space)}\n${name.slice(space + 1)}` : name;

  const count = slide.smallCount;
  const headline = slide.headlinePct;
  const sentence =
    count > 0 && headline !== null && pctNumber(headline) > 0
      ? t(
          headline < 0
            ? 'assistant.corte.stories.share.posterLess'
            : 'assistant.corte.stories.share.posterMore',
          { count, pct: formatPct(headline, cal.language), month: cal.previous },
        )
      : count > 0
        ? t('assistant.corte.stories.share.posterCount', { count })
        : t('assistant.corte.stories.share.posterPlain');

  return (
    <View style={{ flex: 1 }}>
      {dots.length > 0 ? (
        <View style={{ marginTop: 18, width: 200 }}>
          <PopDots colors={dots} size={14} gap={7} at={0.5} step={0.03} />
        </View>
      ) : null}
      <View style={{ marginTop: 'auto', gap: 4 }}>
        <Overline ink={ink}>
          {slide.modeKey
            ? t('assistant.corte.stories.share.mineWas', { month: cal.month })
            : t('assistant.corte.stories.share.mine', { month: cal.month })}
        </Overline>
        <Enter kind="blur" at={1.9} dur={0.9}>
          <Text
            color={ink}
            style={{ fontSize: 56, fontWeight: '600', letterSpacing: -3 }}
          >
            {poster}
          </Text>
        </Enter>
        <Text
          color={withAlpha(ink, 0.85)}
          style={{ marginTop: 10, fontSize: 14, lineHeight: 19.5 }}
        >
          {sentence}
        </Text>
      </View>
    </View>
  );
}

function ModePill({
  label,
  ink,
  dark = false,
}: {
  label: string;
  ink: string;
  dark?: boolean;
}) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingVertical: 7,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: dark ? 0 : 1,
        borderColor: withAlpha(ink, 0.22),
        backgroundColor: dark
          ? withAlpha(CARD_TONES.poster.ink, 0.35)
          : withAlpha(ink, 0.16),
      }}
    >
      <Text numberOfLines={1} color={ink} style={{ fontSize: 13.5, fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}

function Fact({ value, label, ink }: { value: string; label: string; ink: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text color={ink} style={{ fontSize: 26, fontWeight: '600', letterSpacing: -1 }}>
        {value}
      </Text>
      <Text color={withAlpha(ink, 0.75)} style={{ fontSize: 11.5 }}>
        {label}
      </Text>
    </View>
  );
}

function capital(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
