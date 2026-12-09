import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Icon, Text } from '@/shared/presentation/components';
import type { IconName } from '@/shared/presentation/components/Icon';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import type { SpeechStatus } from '@/shared/presentation/voice/useSpeechRecognition';

type Voice = {
  status: SpeechStatus;
  /** 0..1, how loud the mic hears you. */
  level: number;
  transcript: string;
  onStart: () => void;
  onFinish: () => void;
  onCancel: () => void;
};

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onAttach?: () => void;
  voice: Voice;
  /** Said in place of the hint for a moment — a mic that could not open. */
  notice?: string | null;
  disabled?: boolean;
};

/**
 * The bar you ask from: a pill, a button on each side.
 *
 * **The round action is the mic until there is something to send.** The hint
 * below says «habla o escribe», so speaking has to be one tap away here — the
 * chat hides the tab bar and the +, and nothing else on the screen listens. An
 * empty bar offers the mic; the first letter typed turns it into send. While it
 * listens the words fill the bar as you say them, the round button becomes ✓
 * (send them) and the photo button becomes ✕ (throw them away).
 *
 * Attaching a photo of a receipt is drawn too and is a feature rather than a
 * skin, so it keeps its place and says "pronto" — the shape of the bar is final
 * even where what is behind a button is not.
 */
export function ChatComposer({
  value,
  onChangeText,
  onSend,
  onAttach,
  voice,
  notice = null,
  disabled = false,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const listening = voice.status !== 'idle';
  const ready = value.trim().length > 0 && !disabled && !listening;
  const opening = voice.status === 'starting';

  // The ring around ✓ breathes with your voice: proof it hears you, not just
  // that it is on.
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = withTiming(voice.status === 'listening' ? voice.level : 0, {
      duration: 120,
    });
  }, [voice.status, voice.level, ring]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + ring.value * 0.32,
    transform: [{ scale: 1 + ring.value * 0.32 }],
  }));

  let action: {
    icon: IconName;
    label: string;
    onPress: () => void;
    solid: boolean;
    enabled: boolean;
  };
  if (listening) {
    action = {
      icon: 'check',
      label: t('assistant.composer.done'),
      onPress: voice.onFinish,
      solid: true,
      enabled: voice.status === 'listening',
    };
  } else if (value.trim().length > 0) {
    action = {
      icon: 'arrow-up',
      label: t('assistant.composer.send'),
      onPress: onSend,
      solid: ready,
      enabled: ready,
    };
  } else {
    action = {
      icon: 'microphone',
      label: t('assistant.composer.talk'),
      onPress: voice.onStart,
      solid: false,
      enabled: !disabled,
    };
  }
  const isMic = action.icon === 'microphone';

  return (
    <View style={{ paddingHorizontal: 20 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          padding: 7,
          paddingLeft: 8,
          borderRadius: 27,
          backgroundColor: theme.colors.bgFloat,
          borderWidth: 1,
          borderColor:
            ready || listening
              ? withAlpha(theme.palette.acc, 0.3)
              : theme.colors.borderSubtle,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            listening ? t('assistant.composer.cancel') : t('assistant.composer.attach')
          }
          onPress={listening ? voice.onCancel : onAttach}
          style={({ pressed }) => ({
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.bgSurface,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icon
            name={listening ? 'x' : 'photo'}
            size={listening ? 17 : 19}
            stroke={listening ? 2 : 1.8}
            color={theme.colors.textSecondary}
          />
        </Pressable>

        <TextInput
          value={listening ? voice.transcript : value}
          onChangeText={onChangeText}
          onSubmitEditing={() => ready && onSend()}
          editable={!disabled && !listening}
          placeholder={
            listening
              ? t(opening ? 'assistant.composer.opening' : 'assistant.composer.listening')
              : t('assistant.composer.placeholder')
          }
          placeholderTextColor={
            listening ? theme.palette.acc2 : theme.colors.textTertiary
          }
          selectionColor={theme.palette.acc}
          returnKeyType="send"
          multiline
          style={{
            flex: 1,
            minWidth: 0,
            maxHeight: 96,
            fontSize: 13.5,
            color: theme.colors.textPrimary,
            fontFamily: 'Geist_400Regular',
            padding: 0,
          }}
        />

        <View style={{ width: 44, height: 44, flexShrink: 0 }}>
          {listening ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: theme.palette.acc,
                },
                ringStyle,
              ]}
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.label}
            accessibilityState={{ disabled: !action.enabled }}
            onPress={action.onPress}
            disabled={!action.enabled}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: action.solid
                ? theme.palette.acc
                : isMic && action.enabled
                  ? withAlpha(theme.palette.acc, 0.16)
                  : theme.colors.bgSurface,
              opacity: pressed ? 0.85 : opening ? 0.6 : 1,
            })}
          >
            <Icon
              name={action.icon}
              size={action.icon === 'check' ? 19 : 20}
              stroke={2}
              color={
                action.solid
                  ? theme.colors.bgBase
                  : isMic && action.enabled
                    ? theme.palette.acc2
                    : theme.colors.textTertiary
              }
            />
          </Pressable>
        </View>
      </View>

      <Text
        color={notice !== null ? theme.colors.accentCoral : theme.colors.textTertiary}
        style={{ fontSize: 10.5, textAlign: 'center', marginTop: 9 }}
      >
        {notice ?? t('assistant.composer.hint')}
      </Text>
    </View>
  );
}
