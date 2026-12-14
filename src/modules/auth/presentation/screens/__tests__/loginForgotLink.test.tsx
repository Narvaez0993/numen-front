/** «¿Olvidaste tu contraseña?» belongs to coming back, not to creating an account. */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SignupScreen } from '@/modules/onboarding/presentation/screens/SignupScreen';
import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { LoginScreen } from '../LoginScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), canGoBack: () => true },
}));
jest.mock('@/core/di/container', () => ({
  loginUseCase: { execute: jest.fn() },
  registerUseCase: { execute: jest.fn() },
}));

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function renderInApp(children: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider>{children}</ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

describe('the forgot-password link', () => {
  it('is on login and carries the typed address to the recovery screen', () => {
    renderInApp(<LoginScreen />);

    fireEvent.changeText(
      screen.getByPlaceholderText('tu@correo.com'),
      ' ana@deshka.app ',
    );
    fireEvent.press(screen.getByRole('button', { name: '¿Olvidaste tu contraseña?' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(auth)/forgot',
      params: { email: 'ana@deshka.app' },
    });
  });

  it('is not on signup', () => {
    renderInApp(<SignupScreen onBack={jest.fn()} onRegistered={jest.fn()} />);

    expect(screen.queryByText('¿Olvidaste tu contraseña?')).toBeNull();
  });
});
