import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { palettes, withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { IncomeVsSpendSlide } from '../../../../domain/types/AgentFeed';
import { formatPct, withoutLeadIn } from '../../../utils/storyFormat';
import { CountUp, Enter, GrowBar } from '../motion';
import { GlassCard, Kicker, Lead, StoryBody, Track } from './parts';
import { useCorteCalendar } from './useCorteCalendar';

/**
 * 2 · What came in and what went out. The figure that matters is what was LEFT,
 * so it is the one that counts up; under it, one bar the width of the income,
 * the spending growing across it and the part that stayed striped in the accent.
 * When last month is known, a small card sets the two shares side by side.
 */
export function IncomeVsSpendStory({ slide }: { slide: IncomeVsSpendSlide }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const cal = useCorteCalendar();

  const short = slide.left < 0;
  const spent = slide.income > 0 ? Math.min(1, slide.expense / slide.income) : 1;
  const accent = theme.palette.acc;

  return (
    <StoryBody>
      <Kicker>{t('assistant.corte.stories.income.kicker')}</Kicker>

      <View style={{ gap: 4, marginTop: 6 }}>
        <Enter kind="fade" at={0.3} dur={0.5}>
          <Text color={theme.colors.textTertiary} style={{ fontSize: 15 }}>
            {short
              ? t('assistant.corte.stories.income.short')
              : t('assistant.corte.stories.income.left')}
          </Text>
        </Enter>
        <Enter kind="blur" at={0.4} dur={0.6}>
          <CountUp
            to={Math.abs(slide.left)}
            at={0.4}
            dur={1.4}
            haptic
            style={{ fontSize: 60, fontWeight: '600', letterSpacing: -2.4 }}
          />
        </Enter>
      </View>

      <Lead text={withoutLeadIn(slide.text)} at={1.2} />

      <Enter kind="fade" at={1.4} dur={0.4} style={{ gap: 10, marginTop: 6 }}>
        <View
          style={{
            height: 54,
            borderRadius: 16,
            overflow: 'hidden',
            flexDirection: 'row',
            backgroundColor: theme.colors.bgSurface,
          }}
        >
          {/* What stayed: the whole track, striped — the spending grows over it. */}
          {!short ? (
            <Enter kind="pop" at={2.6} style={StyleSheet.absoluteFill}>
              {/* A plain tint: a rotated stripe pattern rendered as jagged triangles on iOS. */}
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: withAlpha(accent, 0.22) },
                ]}
              />
              <View
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 9,
                  width: `${Math.max(0, (1 - spent) * 100)}%`,
                  alignItems: 'center',
                }}
              >
                <Text color={accent} style={{ fontSize: 12.5, fontWeight: '600' }}>
                  {formatPct(slide.leftPct, cal.language)}
                </Text>
              </View>
            </Enter>
          ) : null}
          <GrowBar
            fraction={spent}
            at={1.5}
            dur={1.2}
            gradient={[palettes.light.acc3, palettes.dark.orb3]}
            style={{ justifyContent: 'flex-end', paddingLeft: 12, paddingBottom: 9 }}
          >
            <Text
              tabular
              numberOfLines={1}
              color={withAlpha(theme.palette.orbInk, 0.86)}
              style={{ fontSize: 12.5 }}
            >
              {t('assistant.corte.stories.income.out', {
                amount: formatMoney(slide.expense),
              })}
            </Text>
          </GrowBar>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 13 }}>
            {t('assistant.corte.stories.income.in', {
              amount: formatMoney(slide.income),
            })}
          </Text>
          {!short ? (
            <Enter kind="fade" at={2.8} dur={0.5}>
              <Text color={accent} style={{ fontSize: 13 }}>
                {t('assistant.corte.stories.income.kept')}
              </Text>
            </Enter>
          ) : null}
        </View>
      </Enter>

      {slide.previousLeftPct !== null ? (
        <Enter kind="rise" at={3.3}>
          <GlassCard style={{ gap: 10, borderRadius: 18 }}>
            <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
              {t('assistant.corte.stories.income.compare')}
            </Text>
            <Compared
              rows={[
                { label: cal.previous, value: slide.previousLeftPct, now: false },
                { label: cal.month, value: slide.leftPct, now: true },
              ]}
              language={cal.language}
            />
          </GlassCard>
        </Enter>
      ) : null}
    </StoryBody>
  );
}

/**
 * Last month's share next to this month's: two labelled bars. The sentence
 * comparing them is the server's (in the lead); this only lets it be seen.
 */
function Compared({
  rows,
  language,
}: {
  rows: { label: string; value: number; now: boolean }[];
  language: string;
}) {
  const { theme } = useTheme();
  const top = Math.max(0.0001, ...rows.map((row) => Math.max(0, row.value)));
  return (
    <View style={{ gap: 8 }}>
      {rows.map((row, k) => (
        <View
          key={row.label}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <Text
            numberOfLines={1}
            color={row.now ? theme.colors.textPrimary : theme.colors.textSecondary}
            style={{ width: 84, fontSize: 13, fontWeight: row.now ? '600' : '400' }}
          >
            {row.label}
          </Text>
          <Track height={6} radius={3} style={{ flex: 1 }}>
            <GrowBar
              fraction={Math.max(0, row.value) / top}
              at={3.6 + k * 0.2}
              color={
                row.now ? theme.palette.acc : withAlpha(theme.colors.textPrimary, 0.3)
              }
              radius={3}
            />
          </Track>
          <Text
            color={row.now ? theme.colors.textPrimary : theme.colors.textSecondary}
            style={{
              width: 44,
              textAlign: 'right',
              fontSize: 13,
              fontWeight: row.now ? '600' : '400',
            }}
          >
            {formatPct(row.value, language)}
          </Text>
        </View>
      ))}
    </View>
  );
}
