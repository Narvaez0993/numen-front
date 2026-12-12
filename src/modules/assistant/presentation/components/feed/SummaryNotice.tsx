import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { modeColors, withAlpha } from '@/shared/presentation/theme/tokens';
import { monthName } from '@/shared/presentation/utils/dates';

import type { AgentOutput } from '../../../domain/types/AgentFeed';
import { weekLabel } from '../../utils/weekStory';

type Props = {
  /** The output to announce — `selectAnnouncement` picks it. */
  output: AgentOutput;
  onOpen: () => void;
  /** The ×: it never comes back on Home. */
  onDismiss: () => void;
};

/**
 * The compact notice that takes the place of Home's sentence while a Corte or a
 * week is new: one 64-point row in the accent's light — «EL CORTE · NOVIEMBRE /
 * Tu noviembre, contado.» — with «Verlo» and an × that hides it for good. The
 * ring in the header is the other door, and it stays lit until the story is
 * actually opened.
 *
 * Violet in both modes, with white on it, like the orb: the one moment Home
 * wears the accent as a surface.
 */
export function SummaryNotice({ output, onOpen, onDismiss }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { palette } = theme;
  const ink = palette.orbInk;
  // Night lays the blooms over the sheet's deep violet; day over the accent
  // itself, so white reads on it either way.
  const base = theme.mode === 'dark' ? theme.colors.bgSheet : palette.orb3;
  const pillInk = theme.mode === 'dark' ? theme.surfaces.textOnAccent : palette.orb3;

  const corte = output.kind === 'monthly_summary';
  const month = corte ? monthName(`${output.period}-01`, i18n.language) : '';
  const kicker = corte
    ? t('assistant.notice.corteKicker', { month })
    : t('assistant.notice.weekKicker', {
        range: weekLabel(output.period, i18n.language),
      });
  const title = corte
    ? t('assistant.notice.corteTitle', { month })
    : t('assistant.notice.weekTitle');

  return (
    <View
      testID="summary-notice"
      style={{
        height: 64,
        borderRadius: 20,
        overflow: 'hidden',
        paddingLeft: 16,
        paddingRight: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: base,
      }}
    >
      {/* An absolute wrapper the canvas fills by percentage: a percentage on the Svg
          itself resolves against the padded content box and the paint stopped short. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            {/* The boards' three blooms: violet from the top-left, magenta from the
              top, blue from the bottom-right — as fractions of the card. */}
            <RadialGradient id={`${id}a`} cx="0" cy="0" rx="0.6" ry="1.4">
              <Stop offset="0" stopColor={palette.orb3} stopOpacity={1} />
              <Stop offset="0.7" stopColor={palette.orb3} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`${id}b`} cx="0.72" cy="0" rx="0.45" ry="1.4">
              <Stop offset="0" stopColor={palette.au2} stopOpacity={0.75} />
              <Stop offset="0.7" stopColor={palette.au2} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`${id}c`} cx="1" cy="1" rx="0.5" ry="1.4">
              <Stop offset="0" stopColor={palette.au3} stopOpacity={0.55} />
              <Stop offset="0.7" stopColor={palette.au3} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}a)`} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}b)`} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}c)`} />
        </Svg>
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text
          uppercase
          numberOfLines={1}
          color={withAlpha(ink, 0.8)}
          style={{ fontSize: 9.5, letterSpacing: 2 }}
        >
          {kicker}
        </Text>
        <Text
          numberOfLines={1}
          color={ink}
          style={{ fontSize: 16, fontWeight: '500', letterSpacing: -0.4 }}
        >
          {title}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('assistant.notice.open')}: ${title}`}
        onPress={onOpen}
        hitSlop={5}
        style={({ pressed }) => ({
          height: 34,
          paddingLeft: 15,
          paddingRight: 13,
          borderRadius: 17,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          backgroundColor: ink,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text color={pillInk} style={{ fontSize: 13.5, fontWeight: '600' }}>
          {t('assistant.notice.open')}
        </Text>
        <Icon name="chevron-right" size={11} stroke={3} color={pillInk} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('assistant.notice.dismiss')}
        onPress={onDismiss}
        hitSlop={8}
        style={({ pressed }) => ({
          width: 28,
          height: 28,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(modeColors.dark.bgBase, 0.3),
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="x" size={11} stroke={2.8} color={ink} />
      </Pressable>
    </View>
  );
}
