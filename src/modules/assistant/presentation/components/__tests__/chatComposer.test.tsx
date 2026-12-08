/**
 * The chat's bar says «habla o escribe», so the round button has to be the mic
 * when there is nothing to send — and send once there is. While it listens the
 * words show in the bar, ✓ sends them and ✕ throws them away.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';
import type { SpeechStatus } from '@/shared/presentation/voice/useSpeechRecognition';

import { ChatComposer } from '../ChatComposer';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function setup({
  value = '',
  status = 'idle',
  transcript = '',
  notice = null,
}: {
  value?: string;
  status?: SpeechStatus;
  transcript?: string;
  notice?: string | null;
} = {}) {
  const handlers = {
    onSend: jest.fn(),
    onAttach: jest.fn(),
    onStart: jest.fn(),
    onFinish: jest.fn(),
    onCancel: jest.fn(),
  };
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <ChatComposer
          value={value}
          onChangeText={jest.fn()}
          onSend={handlers.onSend}
          onAttach={handlers.onAttach}
          notice={notice}
          voice={{
            status,
            level: 0,
            transcript,
            onStart: handlers.onStart,
            onFinish: handlers.onFinish,
            onCancel: handlers.onCancel,
          }}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return handlers;
}

describe('ChatComposer', () => {
  it('offers the mic when there is nothing to send', () => {
    const handlers = setup();

    fireEvent.press(screen.getByLabelText('Hablar'));

    expect(handlers.onStart).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Enviar')).toBeNull();
  });

  it('turns the mic into send once something is typed', () => {
    const handlers = setup({ value: '¿cómo voy?' });

    fireEvent.press(screen.getByLabelText('Enviar'));

    expect(handlers.onSend).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Hablar')).toBeNull();
  });

  it('shows the words while listening; ✓ sends them and ✕ throws them away', () => {
    const handlers = setup({ status: 'listening', transcript: 'cuánto llevo en comida' });

    expect(screen.getByDisplayValue('cuánto llevo en comida')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Listo, enviar'));
    fireEvent.press(screen.getByLabelText('Cancelar'));

    expect(handlers.onFinish).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onAttach).not.toHaveBeenCalled();
  });

  it('does not take ✓ before the mic is really open', () => {
    const handlers = setup({ status: 'starting' });

    expect(screen.getByPlaceholderText('Abriendo el micrófono…')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Listo, enviar'));

    expect(handlers.onFinish).not.toHaveBeenCalled();
  });

  it('says what went wrong in place of the hint', () => {
    setup({ notice: 'El dictado no está disponible aquí — escríbelo' });

    expect(
      screen.getByText('El dictado no está disponible aquí — escríbelo'),
    ).toBeTruthy();
    expect(screen.queryByText(/Habla o escribe/)).toBeNull();
  });
});
