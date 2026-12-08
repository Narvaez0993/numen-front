import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { useSpeechRecognition } from '@/shared/presentation/voice/useSpeechRecognition';

type Options = {
  /** The words, once the user taps that they are done. */
  onHeard: (text: string) => void;
  /** Something to tell the user instead: no recognizer, no permission, silence. */
  onProblem: (message: string) => void;
};

/**
 * Speaking to the assistant: the mic in the composer.
 *
 * The words fill the composer while you talk, so you can see what it heard, and
 * «Listo» sends them — the same deal as the capture screen, where «Listo» saves.
 * Silence is a pause, not a send: the recognizer runs continuous and only the
 * tap ends it. Leaving the chat throws the words away.
 */
export function useChatDictation({ onHeard, onProblem }: Options) {
  const { t } = useTranslation();

  const onFinal = useCallback(
    (transcript: string, errorCode: string | null) => {
      if (transcript) {
        onHeard(transcript);
        return;
      }
      // A recognizer that failed is not «you were quiet» — say which.
      onProblem(
        errorCode !== null && errorCode !== 'no-speech'
          ? t('assistant.composer.voiceUnavailable')
          : t('assistant.composer.nothingHeard'),
      );
    },
    [onHeard, onProblem, t],
  );

  const speech = useSpeechRecognition({ onFinal });
  const speechRef = useRef(speech);
  speechRef.current = speech;

  const start = useCallback(async () => {
    if (speechRef.current.status !== 'idle') return;
    Keyboard.dismiss();
    const started = await speechRef.current.start();
    if (started) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    onProblem(
      speechRef.current.permission === 'denied'
        ? t('assistant.composer.micDenied')
        : t('assistant.composer.voiceUnavailable'),
    );
  }, [onProblem, t]);

  /** «Listo». Warming up is not listening yet: a tap there would end nothing. */
  const finish = useCallback(() => {
    if (speechRef.current.status !== 'listening') return;
    speechRef.current.stop();
  }, []);

  const cancel = useCallback(() => {
    speechRef.current.abort();
  }, []);

  // The tab stays mounted when you leave it; the mic must not.
  useFocusEffect(
    useCallback(
      () => () => {
        speechRef.current.abort();
      },
      [],
    ),
  );

  return {
    status: speech.status,
    level: speech.level,
    transcript: speech.transcript,
    start,
    finish,
    cancel,
  };
}
