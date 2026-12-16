import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

type Props = {
  name: string;
  /** How many notices wait unread; the bell carries the number. */
  notices: number;
  onBellPress: () => void;
  onAvatarPress?: () => void;
  /** A Corte or a week nobody has opened yet: the Resúmenes ring lights up. */
  unseenSummaries: boolean;
  onSummariesPress: () => void;
};

/**
 * Wordmark, the notices, the stories, the way out.
 *
 * The runway («quedan 12 días») and the switch that hides the figures moved down
 * beside the figure they are about; what took their place is the bell, because a
 * payment the app read on its own and nobody checked is a wrong total waiting to
 * happen.
 */
export function HomeHeader({
  name,
  notices,
  onBellPress,
  onAvatarPress,
  unseenSummaries,
  onSummariesPress,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 22,
        paddingTop: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: theme.palette.acc,
            shadowColor: theme.palette.acc,
            shadowOpacity: 0.6,
            shadowRadius: 5,
            shadowOffset: { width: 0, height: 0 },
          }}
        />
        <Text
          uppercase
          color={theme.colors.textSecondary}
          style={{ fontSize: 12, letterSpacing: 3.4, fontWeight: '500' }}
        >
          deshka
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          testID="home-bell"
          accessibilityRole="button"
          accessibilityLabel={
            notices > 0
              ? t('detected.bell.some', { count: notices })
              : t('detected.bell.none')
          }
          onPress={onBellPress}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.bgFloat,
            borderColor: theme.colors.borderSubtle,
            borderWidth: 1,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon
            name="bell"
            size={18}
            stroke={1.8}
            color={notices > 0 ? theme.colors.textPrimary : theme.colors.textSecondary}
          />
          {notices > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                minWidth: 18,
                height: 18,
                paddingHorizontal: 5,
                borderRadius: 9,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.palette.acc,
                borderWidth: 2,
                borderColor: theme.colors.bgBase,
              }}
            >
              <Text
                color={theme.colors.bgBase}
                style={{ fontSize: 10, fontWeight: '700' }}
              >
                {notices > 9 ? '9+' : notices}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <SummariesRing unseen={unseenSummaries} onPress={onSummariesPress} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.profile')}
          onPress={onAvatarPress}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: withAlpha(theme.palette.acc, 0.16),
            borderWidth: 1,
            borderColor: withAlpha(theme.palette.acc, 0.22),
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text color={theme.palette.acc3} style={{ fontSize: 13, fontWeight: '600' }}>
            {initial}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const RING = 44;

/**
 * The door to «Resúmenes», by the avatar: two stacked cards in a ring. While a
 * Corte or a week is waiting unopened the ring is the accent's light, the way a
 * story you have not watched glows; once everything is seen it goes grey and
 * thin. Dismissing Home's notice does not dim it — only opening does.
 */
export function SummariesRing({
  unseen,
  onPress,
}: {
  unseen: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { palette } = theme;
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = unseen ? 2 : 1.5;
  const radius = (RING - stroke) / 2;

  return (
    <Pressable
      testID={unseen ? 'summaries-ring-unseen' : 'summaries-ring-seen'}
      accessibilityRole="button"
      accessibilityLabel={
        unseen ? t('assistant.summaries.ringUnseen') : t('assistant.summaries.ring')
      }
      onPress={onPress}
      style={({ pressed }) => ({
        width: RING,
        height: RING,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
        {unseen ? (
          <Defs>
            {/* A conic sweep, as near as SVG gets: the palette's violets into
                its magenta and blue, corner to corner. */}
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.orb3} />
              <Stop offset="0.3" stopColor={palette.acc} />
              <Stop offset="0.55" stopColor={palette.au2} />
              <Stop offset="0.8" stopColor={palette.au1} />
              <Stop offset="1" stopColor={palette.au3} />
            </LinearGradient>
          </Defs>
        ) : null}
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          fill={theme.colors.bgBase}
          stroke={
            unseen ? `url(#${gradientId})` : withAlpha(theme.colors.textPrimary, 0.16)
          }
          strokeWidth={stroke}
        />
      </Svg>
      <Icon
        name="stories"
        size={17}
        stroke={1.9}
        color={unseen ? theme.colors.textPrimary : theme.colors.textSecondary}
      />
    </Pressable>
  );
}
