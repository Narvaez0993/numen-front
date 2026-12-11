/**
 * «Resúmenes», design B: two lists, «Meses» and «Semanas», rows like the phone's
 * Settings — a neutral calendar tile, the name, what it cost, a small «Nuevo»
 * while unopened — and on top the month or week in progress. A row plays its
 * story.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { corteV2, wireSlide } from '../../../infrastructure/__fixtures__/corteV2';
import { weekV2 } from '../../../infrastructure/__fixtures__/weekV2';
import type { AgentOutput } from '../../../domain/types/AgentFeed';
import { SummariesScreen } from '../SummariesScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

let mockSummaries: AgentOutput[] = [];
jest.mock('../../hooks/useCortes', () => ({
  useSummaries: () => ({
    data: mockSummaries,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

const NBSP = ' ';
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show() {
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <SummariesScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 8, 12) });
  (router.push as jest.Mock).mockClear();
  const october = corteV2((response) => {
    response.id = 'corte-2026-10';
    response.period = '2026-10';
    response.read_at = '2026-11-01T09:00:00Z';
    // October's own cover: September and October on its line.
    const line = wireSlide(response, 'month_line');
    line.months = (line.months as unknown[]).slice(0, 2);
    line.deltas = (line.deltas as unknown[]).slice(0, 1);
  });
  const lastWeek = weekV2((response) => {
    response.id = 'week-2026-W48';
    response.period = '2026-W48';
    response.read_at = '2026-11-30T09:00:00Z';
  });
  mockSummaries = [corteV2(), weekV2(), october, lastWeek];
});

afterEach(() => jest.useRealTimers());

describe('Resúmenes', () => {
  it('opens on the months: the one in progress, then each Corte as a row', () => {
    show();

    expect(screen.getByText('Resúmenes')).toBeTruthy();
    expect(
      screen.getByText('Cada lunes, tu semana. El 1 de cada mes, tu Corte.'),
    ).toBeTruthy();
    expect(screen.getByText('Meses')).toBeTruthy();
    expect(screen.getByText('Semanas')).toBeTruthy();

    // December, in progress.
    expect(screen.getByText('Diciembre')).toBeTruthy();
    expect(screen.getByText('En curso')).toBeTruthy();
    expect(screen.getByText('Día 8 de 31')).toBeTruthy();
    expect(screen.getByText('Tu Corte sale el 1 de enero')).toBeTruthy();

    // November: its calendar leaf (decoration — the row reads its own label),
    // what it cost, new, and against October.
    const leaf = { includeHiddenElements: true };
    expect(screen.getByText('NOV', leaf)).toBeTruthy();
    expect(screen.getByText('Noviembre')).toBeTruthy();
    expect(screen.getByText('$2.702.250')).toBeTruthy();
    expect(screen.getByText(`13${NBSP}% más que octubre`)).toBeTruthy();
    // October was opened already: one «Nuevo», November's.
    expect(screen.getByText('OCT', leaf)).toBeTruthy();
    expect(screen.getByText('Octubre')).toBeTruthy();
    expect(screen.getByText('$2.396.300')).toBeTruthy();
    expect(screen.getByText(`8${NBSP}% más que septiembre`)).toBeTruthy();
    expect(screen.getAllByText('Nuevo')).toHaveLength(1);
    // No weeks on this tab.
    expect(screen.queryByText('30 nov – 6 dic')).toBeNull();
  });

  it('a month row plays its Corte', () => {
    show();
    fireEvent.press(screen.getByLabelText('Abrir El Corte de Noviembre, sin ver'));
    expect(router.push).toHaveBeenCalledWith('/corte/corte-v2-2026-11');
  });

  it('«Semanas» lists the weeks under their month, each opening its stories', () => {
    show();
    fireEvent.press(screen.getByText('Semanas'));

    expect(screen.getByText('Esta semana')).toBeTruthy();
    expect(screen.getByText('Día 2 de 7')).toBeTruthy();
    expect(screen.getByText('7–13 dic · llega el lunes 14')).toBeTruthy();

    expect(screen.getByText('diciembre')).toBeTruthy();
    expect(screen.getByText('noviembre')).toBeTruthy();
    expect(screen.getByText('30 nov – 6 dic')).toBeTruthy();
    expect(screen.getByText('30', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('23–29 nov')).toBeTruthy();
    expect(screen.getAllByText('Nueva')).toHaveLength(1);
    expect(screen.getAllByText('$728.000')).toHaveLength(2);
    expect(screen.queryByText('Noviembre')).toBeNull();

    fireEvent.press(screen.getByLabelText('Abrir la semana del 30 nov – 6 dic, sin ver'));
    expect(router.push).toHaveBeenCalledWith('/weekly/week-v2-2026-W49');
  });

  it('an empty tab says when its first one arrives', () => {
    mockSummaries = [];
    show();
    expect(screen.getByText('Aún no hay resúmenes')).toBeTruthy();
  });
});
