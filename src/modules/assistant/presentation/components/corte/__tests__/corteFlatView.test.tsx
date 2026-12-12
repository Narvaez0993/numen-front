/**
 * The list: the same ten stories, still, one under the other — and a way back
 * that a thumb can hit. The first month says it is the first month ONCE (the old
 * list printed a «Tu primer mes» label over a sentence that already said so).
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import {
  corteV2,
  firstMonthCorte,
} from '../../../../infrastructure/__fixtures__/corteV2';
import type { AgentOutput } from '../../../../domain/types/AgentFeed';
import { CorteFlatView } from '../CorteFlatView';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(corte: AgentOutput, onBack = jest.fn()) {
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <CorteFlatView corte={corte} onBack={onBack} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return onBack;
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

describe('CorteFlatView', () => {
  it('renders every story of the Corte, in order', () => {
    const corte = corteV2();
    show(corte);

    for (const slide of corte.slides) {
      expect(screen.getByTestId(`corte-list-${slide.type}`)).toBeTruthy();
    }
    expect(screen.getByText('El Corte · Noviembre 2026')).toBeTruthy();
    // Still: the quiz shows the week, the numbers are already counted.
    expect(screen.queryByText('¿Qué día de la semana crees que gastas más?')).toBeNull();
    expect(screen.getByText('$797.750')).toBeTruthy();
    expect(screen.getByText('Diciembre ya tiene $412.600 comprometidos.')).toBeTruthy();
  });

  it('says «Es tu primer mes» once, with no label repeating it', () => {
    show(firstMonthCorte());

    expect(screen.getAllByText(/Es tu primer mes/)).toHaveLength(1);
    expect(screen.queryByText(/Tu primer mes/)).toBeNull();
  });

  it('goes back with a 44-point button under the status bar', () => {
    const onBack = show(corteV2());
    const back = screen.getByLabelText('Volver a las historias');

    const style = StyleSheet.flatten(
      typeof back.props.style === 'function'
        ? back.props.style({ pressed: false })
        : back.props.style,
    );
    expect(style).toMatchObject({ width: 44, height: 44 });

    fireEvent.press(back);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('a Corte without stories says so instead of an empty page', () => {
    show({ ...corteV2(), slides: [] });
    expect(screen.getByText('Este Corte no tiene historias.')).toBeTruthy();
  });
});
