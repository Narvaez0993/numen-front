/**
 * The recognizer's events reach every mounted copy of the hook. The capture
 * sheet and the chat are mounted together under the tabs, so each copy must
 * only act on the session it opened: the chat's words must never reach the
 * capture (which would save them as an expense), and one copy must not stop or
 * restart the other's session.
 */

import { act, renderHook } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';

import { useSpeechRecognition } from '../useSpeechRecognition';

type Handler = (event: never) => void;

// Built inside the factory: `jest.mock` runs before this file's own constants.
jest.mock('expo-speech-recognition', () => {
  const { useEffect, useRef } = jest.requireActual<typeof import('react')>('react');
  const listeners = new Map<string, Set<Handler>>();
  return {
    listeners,
    ExpoSpeechRecognitionModule: {
      isRecognitionAvailable: jest.fn(() => true),
      getPermissionsAsync: jest.fn(async () => ({ granted: true })),
      requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
      start: jest.fn(),
      stop: jest.fn(),
      abort: jest.fn(),
    },
    useSpeechRecognitionEvent: (name: string, handler: Handler) => {
      const latest = useRef(handler);
      latest.current = handler;
      useEffect(() => {
        const relay: Handler = (event) => latest.current(event);
        const set = listeners.get(name) ?? new Set<Handler>();
        set.add(relay);
        listeners.set(name, set);
        return () => {
          set.delete(relay);
        };
      }, [name]);
    },
  };
});

const speechMock = jest.requireMock<{
  listeners: Map<string, Set<Handler>>;
  ExpoSpeechRecognitionModule: Record<'start' | 'stop' | 'abort', jest.Mock>;
}>('expo-speech-recognition');
const mockNative = speechMock.ExpoSpeechRecognitionModule;

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'es-CO' }],
}));

function emit(name: string, event: unknown = {}) {
  act(() => {
    speechMock.listeners.get(name)?.forEach((handler) => handler(event as never));
  });
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  jest.clearAllMocks();
});

function mountTwo() {
  const captureFinal = jest.fn();
  const chatFinal = jest.fn();
  const capture = renderHook(() => useSpeechRecognition({ onFinal: captureFinal }));
  const chat = renderHook(() => useSpeechRecognition({ onFinal: chatFinal }));
  return { capture, chat, captureFinal, chatFinal };
}

describe('useSpeechRecognition with two copies mounted', () => {
  it('hands the words only to the copy that started listening', async () => {
    const { capture, chat, captureFinal, chatFinal } = mountTwo();

    await act(async () => {
      await chat.result.current.start();
    });
    emit('start');
    emit('result', { results: [{ transcript: 'cuánto llevo' }], isFinal: true });
    emit('end');

    expect(chatFinal).toHaveBeenCalledWith('cuánto llevo', null);
    expect(captureFinal).not.toHaveBeenCalled();
    expect(capture.result.current.status).toBe('idle');
    expect(capture.result.current.transcript).toBe('');
  });

  it('does not let one copy stop or abort the other one’s session', async () => {
    const { capture, chat } = mountTwo();

    await act(async () => {
      await chat.result.current.start();
    });
    emit('start');
    act(() => {
      capture.result.current.stop();
      capture.result.current.abort();
    });

    expect(mockNative.stop).not.toHaveBeenCalled();
    expect(mockNative.abort).not.toHaveBeenCalled();
    expect(chat.result.current.status).toBe('listening');
  });

  it('restarts a rejected language once, not once per copy', async () => {
    const { chat } = mountTwo();

    await act(async () => {
      await chat.result.current.start();
    });
    emit('error', { error: 'language-not-supported', message: '' });
    emit('end');

    expect(mockNative.start).toHaveBeenCalledTimes(2);
  });

  it('gives no final after its own abort', async () => {
    const { chat, chatFinal } = mountTwo();

    await act(async () => {
      await chat.result.current.start();
    });
    emit('start');
    act(() => {
      chat.result.current.abort();
    });
    emit('end');

    expect(mockNative.abort).toHaveBeenCalledTimes(1);
    expect(chatFinal).not.toHaveBeenCalled();
  });
});
