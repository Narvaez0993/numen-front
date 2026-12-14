/**
 * «Recupera tu contraseña»: what has to be true before each button works, and
 * that the second step only opens once a code has been asked for.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { ForgotPasswordScreen } from '../ForgotPasswordScreen';

jest.mock('@/core/di/container', () => {
  const { InMemoryAuthRepository } = jest.requireActual('@/modules/auth/infrastructure');
  const { ForgotPasswordUseCase, ResetPasswordUseCase } = jest.requireActual(
    '@/modules/auth/application',
  );
  const repo = new InMemoryAuthRepository();
  return {
    forgotPasswordUseCase: new ForgotPasswordUseCase(repo),
    resetPasswordUseCase: new ResetPasswordUseCase(repo),
  };
});

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function renderScreen(props: Partial<React.ComponentProps<typeof ForgotPasswordScreen>>) {
  const onReset = jest.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider>
          <ForgotPasswordScreen onReset={onReset} {...props} />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { onReset };
}

const disabled = (label: string) =>
  screen.getByRole('button', { name: label }).props.accessibilityState.disabled;

describe('ForgotPasswordScreen', () => {
  it('asks for the code only once the address looks like one', () => {
    renderScreen({});

    expect(disabled('Enviar código')).toBe(true);
    fireEvent.changeText(screen.getByPlaceholderText('tu@correo.com'), 'demo@deshka');
    expect(disabled('Enviar código')).toBe(true);
    fireEvent.changeText(screen.getByPlaceholderText('tu@correo.com'), 'demo@deshka.app');
    expect(disabled('Enviar código')).toBe(false);
  });

  it('opens the code step with the address that was passed in, then needs code and a valid password', async () => {
    const { onReset } = renderScreen({ email: 'demo@deshka.app' });

    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await screen.findByText('Cambiar el correo');
    // The address sits inside the small line under the headline.
    expect(screen.getByText(/demo@deshka\.app/)).toBeTruthy();
    expect(disabled('Cambiar contraseña')).toBe(true);

    fireEvent.changeText(screen.getByLabelText('Código de seis números'), '123456');
    expect(disabled('Cambiar contraseña')).toBe(true);
    fireEvent.changeText(
      screen.getByPlaceholderText('Nueva contraseña (mínimo 8)'),
      'corta',
    );
    expect(disabled('Cambiar contraseña')).toBe(true);
    fireEvent.changeText(
      screen.getByPlaceholderText('Nueva contraseña (mínimo 8)'),
      'nueva-clave-1',
    );
    expect(disabled('Cambiar contraseña')).toBe(false);

    fireEvent.press(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await waitFor(() => expect(onReset).toHaveBeenCalledTimes(1));
  });

  it('says so when the code is wrong', async () => {
    renderScreen({ email: 'demo@deshka.app' });
    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await screen.findByText('Cambiar el correo');

    fireEvent.changeText(screen.getByLabelText('Código de seis números'), '000000');
    fireEvent.changeText(
      screen.getByPlaceholderText('Nueva contraseña (mínimo 8)'),
      'nueva-clave-1',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar contraseña' }));

    expect(await screen.findByText('Código incorrecto')).toBeTruthy();
  });
});
