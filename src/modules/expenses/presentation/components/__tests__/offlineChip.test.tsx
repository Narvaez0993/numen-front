/**
 * The chip that says «Sin conexión», and the sheet of what is waiting. It speaks
 * only when there is something to say, and what it says depends on two things:
 * whether the app can reach the API and what is in the outbox.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '@/modules/auth/presentation/stores/useAuthStore';
import { i18n } from '@/shared/infrastructure/i18n';
import {
  reportReachable,
  reportUnreachable,
} from '@/shared/infrastructure/network/connectivity';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { useExpenseSheetStore } from '../../stores/useExpenseSheetStore';
import { useOutboxStore, type OutboxEntry } from '../../stores/useOutboxStore';
import { OfflineChip } from '../OfflineChip';
import { PendingSheet } from '../PendingSheet';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

const entry = (id: string, overrides: object = {}): OutboxEntry =>
  ({
    id,
    userId: 'ana',
    kind: 'phrase',
    text: `almuerzo ${id}`,
    source: 'text',
    capturedOn: '2026-12-13',
    capturedAt: new Date().toISOString(),
    parsed: null,
    attempts: 0,
    blocked: null,
    ...overrides,
  }) as OutboxEntry;

function mount() {
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 800 },
        insets: { top: 24, left: 0, right: 0, bottom: 16 },
      }}
    >
      <ThemeProvider>
        <OfflineChip />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  // The sheet starts its leaving animation on mount; let it end inside act.
  act(() => {
    jest.advanceTimersByTime(400);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  reportReachable();
  useAuthStore.setState({ session: { userId: 'ana' } as never });
  useOutboxStore.setState({ entries: [], hydrated: true, sending: false });
  useExpenseSheetStore.setState({ result: null });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the connection chip', () => {
  it('is not there when online with nothing waiting', () => {
    mount();

    expect(screen.queryByText(/Sin conexión/)).toBeNull();
    expect(screen.queryByText(/sin anotar/)).toBeNull();
  });

  it('says only «Sin conexión» when offline with nothing waiting', () => {
    reportUnreachable();
    mount();

    expect(screen.getByText('Sin conexión')).toBeTruthy();
  });

  it('counts what is waiting while offline', () => {
    reportUnreachable();
    useOutboxStore.setState({ entries: [entry('a'), entry('b')] });
    mount();

    expect(screen.getByText('Sin conexión · 2 por anotar')).toBeTruthy();
  });

  it('says it is saving once online with something waiting', () => {
    useOutboxStore.setState({ entries: [entry('a'), entry('b')] });
    mount();

    expect(screen.getByText('Anotando 2 pendientes…')).toBeTruthy();
  });

  it('asks for a review when what is left was refused', () => {
    useOutboxStore.setState({
      entries: [entry('a', { blocked: { reason: 'quota', message: null } })],
    });
    mount();

    expect(screen.getByText('1 sin anotar · Revisar')).toBeTruthy();
  });

  it('steps aside while a result card is showing', () => {
    reportUnreachable();
    useExpenseSheetStore.setState({ result: { id: 1, phase: 'saved' } });
    mount();

    expect(screen.queryByText('Sin conexión')).toBeNull();
  });

  it('opens the list of what is waiting, and Borrar takes one out', () => {
    reportUnreachable();
    useOutboxStore.setState({
      entries: [entry('a'), entry('b', { blocked: { reason: 'quota', message: null } })],
    });
    mount();

    fireEvent.press(screen.getByText('Sin conexión · 1 por anotar'));

    expect(screen.getByText('Por anotar')).toBeTruthy();
    expect(screen.getByText('almuerzo a')).toBeTruthy();
    expect(screen.getByText('Llegaste al límite del mes. Anótalo a mano.')).toBeTruthy();
    expect(screen.getByText('Se anotan solos cuando vuelva la señal.')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Borrar almuerzo a'));

    expect(useOutboxStore.getState().entries.map((e) => e.id)).toEqual(['b']);
  });

  it('closes the list when the last entry is deleted', async () => {
    reportUnreachable();
    useOutboxStore.setState({ entries: [entry('a')] });
    mount();
    fireEvent.press(screen.getByText('Sin conexión · 1 por anotar'));

    await act(async () => useOutboxStore.getState().remove('a'));

    // The sheet outlives `visible` by its leaving animation, so ask it, not the tree.
    expect(screen.UNSAFE_getByType(PendingSheet).props.visible).toBe(false);
  });
});
