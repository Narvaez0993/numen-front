import { BlurView } from 'expo-blur';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import { FAB_HELD_SIZE, FAB_SIZE } from './CaptureFab';
import { VoiceWave } from './VoiceWave';

/** How far the held button grows past its resting edge, on every side. */
const HELD_GROW = (FAB_HELD_SIZE - FAB_SIZE) / 2;

type Props = {
  /** Dragged far enough left that letting go cancels. */
  cancel: boolean;
  /** Asked for the mic, not open yet. */
  warming: boolean;
  transcript: string;
  level: number;
  elapsed: number;
  /** Where the + sits, so the bubble and the hints stand by it. */
  fabBottom: number;
};

/**
 * What holding the + looks like: the app dims, and a bubble over your thumb
 * shows the words as they land.
 *
 * Seeing the sentence while you say it is what makes letting go safe — you know
 * what will be saved before you save it. The two hints beside the thumb are the
 * whole manual: let go to save, slide to cancel.
 */
export function HoldOverlay({
  cancel,
  warming,
  transcript,
  level,
  elapsed,
  fabBottom,
}: Props) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const tone = cancel ? theme.colors.accentCoral : theme.palette.acc;

  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeIn.duration(140)}
      exiting={FadeOut.duration(160)}
      style={[StyleSheet.absoluteFill, { zIndex: 5 }]}
    >
      <BlurView
        intensity={mode === 'dark' ? 18 : 14}
        tint={mode === 'dark' ? 'dark' : 'light'}
        experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: withAlpha(
              theme.colors.bgBase,
              mode === 'dark' ? 0.62 : 0.55,
            ),
          },
        ]}
      />

      <Animated.View
        entering={FadeInDown.duration(200)}
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: fabBottom + 96,
          paddingTop: 22,
          paddingHorizontal: 22,
          paddingBottom: 20,
          borderRadius: 28,
          backgroundColor: theme.colors.bgElevated,
          borderWidth: 1,
          borderColor: withAlpha(tone, 0.32),
          shadowColor: '#000',
          shadowOpacity: mode === 'dark' ? 0.5 : 0.14,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 18 },
          elevation: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: warming
                ? theme.colors.textTertiary
                : theme.colors.accentCoral,
            }}
          />
          <Text
            variant="micro"
            uppercase
            color={cancel ? theme.colors.accentCoral : theme.palette.acc2}
            style={{ letterSpacing: 2.6 }}
          >
            {cancel
              ? t('expenses.quick.hold.cancelTitle')
              : warming
                ? t('expenses.quick.warming')
                : t('expenses.quick.listening')}
          </Text>
          <View style={{ flex: 1 }} />
          <Text tabular color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
            {formatElapsed(elapsed)}
          </Text>
        </View>

        <Text
          numberOfLines={4}
          color={
            transcript.length > 0 ? theme.colors.textPrimary : theme.colors.textTertiary
          }
          style={{
            marginTop: 14,
            fontSize: 25,
            lineHeight: 33,
            fontWeight: '300',
            letterSpacing: -0.7,
          }}
        >
          {transcript.length > 0 ? transcript : t('expenses.quick.hold.example')}
        </Text>
      </Animated.View>

      {/* The button stretched into a capsule: what letting go does, the voice,
          and — at its right end, drawn by the button itself — the microphone. */}
      <View
        style={{
          position: 'absolute',
          left: 16,
          right: 14 - HELD_GROW,
          bottom: fabBottom - HELD_GROW,
          height: FAB_HELD_SIZE,
          paddingLeft: 22,
          paddingRight: FAB_HELD_SIZE + 10,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderRadius: FAB_HELD_SIZE / 2,
          borderWidth: 1,
          borderColor: withAlpha(tone, 0.34),
          backgroundColor: theme.colors.bgSheet,
        }}
      >
        <View style={{ flex: 1, gap: 6 }}>
          <Hint
            icon="arrow-up"
            label={
              cancel
                ? t('expenses.quick.hold.releaseCancel')
                : t('expenses.quick.hold.release')
            }
            color={cancel ? theme.colors.accentCoral : theme.colors.textPrimary}
            iconColor={cancel ? theme.colors.accentCoral : theme.palette.acc}
          />
          {!cancel ? (
            <Hint
              icon="arrow-left"
              label={t('expenses.quick.hold.slide')}
              color={theme.colors.textSecondary}
              iconColor={theme.colors.textSecondary}
            />
          ) : null}
        </View>
        <VoiceWave level={level} tone={cancel ? 'cancel' : 'accent'} />
      </View>
    </Animated.View>
  );
}

function Hint({
  icon,
  label,
  color,
  iconColor,
}: {
  icon: 'arrow-up' | 'arrow-left';
  label: string;
  color: string;
  iconColor: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name={icon} size={15} stroke={2} color={iconColor} />
      <Text color={color} style={{ fontSize: 13 }}>
        {label}
      </Text>
    </View>
  );
}

export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
