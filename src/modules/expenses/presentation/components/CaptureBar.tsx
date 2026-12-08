import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import { formatElapsed } from './HoldOverlay';
import { VoiceWave } from './VoiceWave';

/** The bundle's `orbBreath`: its one idle motion, for the wait it cannot time. */
const BREATH_MS = 1400;

type Props = {
  /** What has been typed so far. Empty means the round button is a microphone. */
  text: string;
  onChangeText: (next: string) => void;
  placeholder: string;
  /** Raise the keyboard when the field appears — the screen opened to type. */
  autoFocus?: boolean;
  recording: boolean;
  /** 0..1 input volume — moves the wave while recording. */
  level: number;
  /** Seconds elapsed, shown next to the wave. */
  elapsed: number;
  busy: boolean;
  /** The keyboard passes the field's text; the button sends what state holds. */
  onSend: (typed?: string) => void;
  onStartRecording: () => void;
  /** «Listo»: the words are complete. */
  onDone: () => void;
  onCancelRecording: () => void;
};

/**
 * The bar the capture stands on, like a chat's: type, or tap the mic and talk.
 *
 * While recording it becomes the recorder — cancel, the wave, the clock, and
 * «Listo». Listo is a word and not an arrow on purpose: it is the one tap that
 * saves, and it should say so.
 */
export function CaptureBar({
  text,
  onChangeText,
  placeholder,
  autoFocus = false,
  recording,
  level,
  elapsed,
  busy,
  onSend,
  onStartRecording,
  onDone,
  onCancelRecording,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const typed = text.trim().length > 0;

  if (recording) {
    return (
      <Animated.View
        entering={FadeIn.duration(160)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 62,
          paddingVertical: 9,
          paddingLeft: 6,
          paddingRight: 9,
          borderRadius: 31,
          backgroundColor: theme.colors.bgFloat,
          borderWidth: 1,
          borderColor: withAlpha(theme.palette.acc, 0.3),
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('expenses.quick.cancelAndType')}
          onPress={onCancelRecording}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="x" size={17} stroke={2} color={theme.colors.textTertiary} />
        </Pressable>

        <VoiceWave level={level} />

        <Text tabular color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
          {formatElapsed(elapsed)}
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={onDone}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            height: 44,
            paddingHorizontal: 18,
            borderRadius: 22,
            backgroundColor: theme.palette.acc,
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <Icon name="check" size={16} stroke={2.2} color="#14101F" />
          <Text color="#14101F" style={{ fontSize: 14, fontWeight: '600' }}>
            {t('expenses.quick.done')}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 9,
        paddingVertical: 9,
        paddingLeft: 18,
        paddingRight: 9,
        borderRadius: 30,
        backgroundColor: theme.colors.bgFloat,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
      }}
    >
      <TextInput
        value={text}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        autoFocus={autoFocus}
        multiline
        submitBehavior="submit"
        returnKeyType="send"
        enablesReturnKeyAutomatically
        editable={!busy}
        onSubmitEditing={typed ? (event) => onSend(event.nativeEvent.text) : undefined}
        style={{
          flex: 1,
          minHeight: 42,
          maxHeight: 110,
          paddingTop: 11,
          paddingBottom: 11,
          fontSize: 16,
          lineHeight: 21,
          color: theme.colors.textPrimary,
          fontFamily: 'Geist_400Regular',
        }}
      />

      {busy ? (
        // Not a greyed-out button: it breathes. Something moving is the
        // difference between «working» and «stuck».
        <Breathing>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.palette.acc,
            }}
          >
            <Icon name="sparkles" size={19} stroke={1.9} color="#FFFFFF" />
          </View>
        </Breathing>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            typed ? t('expenses.capture.send') : t('expenses.voice.mic')
          }
          onPress={typed ? () => onSend() : onStartRecording}
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: 'center',
            justifyContent: 'center',
            // Filled once there is something to send: the accent marks the
            // action that commits, and an empty field has nothing to commit.
            backgroundColor: typed
              ? theme.palette.acc
              : withAlpha(theme.palette.acc, 0.18),
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Icon
            name={typed ? 'arrow-up' : 'microphone'}
            size={19}
            stroke={1.9}
            color={typed ? '#FFFFFF' : theme.palette.acc2}
          />
        </Pressable>
      )}
    </View>
  );
}

function Breathing({ children }: { children: React.ReactNode }) {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.045, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return <Animated.View style={style}>{children}</Animated.View>;
}
