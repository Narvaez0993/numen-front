/**
 * «Eliminar tu cuenta»: the button waits for a password, and a wrong one says so
 * without closing the sheet.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { WrongPasswordError } from '@/modules/auth/domain';
import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { DeleteAccountSheet } from '../DeleteAccountSheet';

const mockExecute = jest.fn();

jest.mock('@/core/di/container', () => ({
  deleteUserAccountUseCase: { execute: (input: unknown) => mockExecute(input) },
}));

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function renderSheet() {
  const onClose = jest.fn();
  const onDeleted = jest.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider>
          <DeleteAccountSheet visible onClose={onClose} onDeleted={onDeleted} />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { onClose, onDeleted };
}

const disabled = () =>
  screen.getByRole('button', { name: 'Eliminar mi cuenta' }).props.accessibilityState
    .disabled;

describe('DeleteAccountSheet', () => {
  it('enables the button once a password is typed', () => {
    renderSheet();

    expect(disabled()).toBe(true);
    fireEvent.changeText(
      screen.getByLabelText('Escribe tu contraseña para confirmar'),
      'demo1234',
    );
    expect(disabled()).toBe(false);
  });

  it('answers a wrong password inline and stays open', async () => {
    mockExecute.mockResolvedValue({ ok: false, error: new WrongPasswordError() });
    const { onClose, onDeleted } = renderSheet();

    fireEvent.changeText(
      screen.getByLabelText('Escribe tu contraseña para confirmar'),
      'otra-clave',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));

    expect(await screen.findByText('Esa no es tu contraseña.')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
