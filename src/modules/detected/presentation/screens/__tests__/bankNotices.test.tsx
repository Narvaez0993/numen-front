/**
 * Keeping the reader alive: the second step on the screen where the reading is
 * turned on, and Home's line when the phone had Deshka closed.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { ReaderGapBar } from '../../components/ReaderGapBar';
import { useKeepAlive } from '../../hooks/useKeepAlive';
import { useDetectedStore } from '../../stores/useDetectedStore';
import { BankNoticesScreen } from '../BankNoticesScreen';

const mockPhone = {
  granted: true,
  manufacturer: 'Xiaomi',
  gap: null as { ms: number; endedAt: number } | null,
};
const mockOpenAutostart = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));
jest.mock('@/core/di/container', () => ({
  noticesSource: {
    supported: true,
    hasAccess: () => mockPhone.granted,
    openAccessSettings: jest.fn(),
    pending: () => [],
    acknowledge: jest.fn(),
    manufacturer: () => mockPhone.manufacturer,
    openAutostartSettings: () => mockOpenAutostart(),
    lastGap: () => mockPhone.gap,
  },
}));
jest.mock('@/modules/auth/presentation', () => {
  const state = { session: { userId: 'u1' } };
  const useAuthStore = (selector: (s: typeof state) => unknown) => selector(state);
  useAuthStore.getState = () => state;
  return { useAuthStore };
});

const sixHours = { ms: 6 * 60 * 60_000, endedAt: 1_000_000 };

const renderScreen = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <BankNoticesScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  mockPhone.granted = true;
  mockPhone.manufacturer = 'Xiaomi';
  mockPhone.gap = null;
  mockOpenAutostart.mockClear();
  useDetectedStore.setState({
    hydrated: true,
    keepAliveConfirmedAt: null,
    dismissedGapAt: 0,
  });
});

describe('BankNoticesScreen, step 2', () => {
  it('is not there before the reading is on', () => {
    mockPhone.granted = false;
    renderScreen();
    expect(screen.getByText('Activar')).toBeTruthy();
    expect(screen.queryByTestId('keep-alive-step')).toBeNull();
  });

  it('asks to keep Deshka attentive on a phone that closes apps', () => {
    renderScreen();
    expect(screen.getByText('Deja que Deshka siga atenta')).toBeTruthy();
    fireEvent.press(screen.getByText('Abrir los ajustes'));
    expect(mockOpenAutostart).toHaveBeenCalledTimes(1);
  });

  it('remembers «ya lo activé» and goes back to the calm state', () => {
    renderScreen();
    fireEvent.press(screen.getByText('Ya lo activé'));
    expect(useDetectedStore.getState().keepAliveConfirmedAt).not.toBeNull();
    expect(screen.queryByText('Abrir los ajustes')).toBeNull();
    expect(screen.getByText('Activado')).toBeTruthy();
  });

  it('is not there on a phone that keeps apps alive', () => {
    mockPhone.manufacturer = 'samsung';
    renderScreen();
    expect(screen.queryByTestId('keep-alive-step')).toBeNull();
    expect(screen.getByText('Activado')).toBeTruthy();
  });

  it('is there on any phone that already had Deshka closed', () => {
    mockPhone.manufacturer = 'samsung';
    mockPhone.gap = sixHours;
    renderScreen();
    expect(screen.getByText('Abrir los ajustes')).toBeTruthy();
  });
});

describe('Home line for a gap', () => {
  function Line() {
    const keepAlive = useKeepAlive();
    if (!keepAlive.gap) return null;
    return <ReaderGapBar onPress={jest.fn()} onDismiss={keepAlive.dismissGap} />;
  }
  const renderLine = () =>
    render(
      <ThemeProvider>
        <Line />
      </ThemeProvider>,
    );

  it('says nothing when the reader was never gone', () => {
    renderLine();
    expect(screen.queryByTestId('reader-gap-bar')).toBeNull();
  });

  it('tells a long gap and stays closed once dismissed', () => {
    mockPhone.gap = sixHours;
    const first = renderLine();
    expect(
      screen.getByText('Tu teléfono tuvo cerrada a Deshka. Pudo perderse algún pago.'),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Cerrar aviso'));
    expect(screen.queryByTestId('reader-gap-bar')).toBeNull();
    first.unmount();

    renderLine();
    expect(screen.queryByTestId('reader-gap-bar')).toBeNull();
  });

  it('comes back when a new gap happens', () => {
    mockPhone.gap = sixHours;
    useDetectedStore.getState().dismissGap(sixHours.endedAt);
    mockPhone.gap = { ms: 2 * 60 * 60_000, endedAt: 2_000_000 };
    renderLine();
    expect(screen.getByTestId('reader-gap-bar')).toBeTruthy();
  });
});
