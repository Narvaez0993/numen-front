/**
 * The pill a capture leaves over the tabs. A marked income gets a second line —
 * «Va a diciembre» — and a tap on that line takes it back to its own month.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { ResultCard, type ResultCardModel } from '../ResultCard';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function mount(model: ResultCardModel, onUnmark = jest.fn(), onUndo = jest.fn()) {
  render(
    <ThemeProvider>
      <ResultCard
        id={1}
        model={model}
        bottom={100}
        onOpen={jest.fn()}
        onUndo={onUndo}
        onUnmark={onUnmark}
        onDismiss={jest.fn()}
      />
    </ThemeProvider>,
  );
  return { onUnmark, onUndo };
}

const saved = (nextMonth: string | null): ResultCardModel => ({
  phase: 'saved',
  title: 'Nómina',
  amount: '+$3.200.000',
  income: true,
  nextMonth,
});

describe('Cuenta en el mes siguiente · el ingreso guardado por voz', () => {
  it('says where a marked income went, and a tap there unmarks it', () => {
    const { onUnmark } = mount(saved('Va a diciembre, como el mes pasado'));

    expect(screen.getByText('Nómina')).toBeTruthy();
    expect(screen.getByText('Deshacer')).toBeTruthy();

    fireEvent.press(screen.getByText('Va a diciembre, como el mes pasado'));
    expect(onUnmark).toHaveBeenCalledTimes(1);
  });

  it('stays one line for an income that counts in its own month', () => {
    mount(saved(null));

    expect(screen.queryByText(/Va a /)).toBeNull();
  });
});

describe('Sin conexión · la captura que espera la señal', () => {
  it('says it was kept, with what was said, and Deshacer takes it back', () => {
    const { onUndo } = mount({
      phase: 'queued',
      title: 'Sin conexión',
      detail: '«almuerzo 15 mil»',
      meta: 'Lo anoto apenas vuelva la señal.',
    });

    expect(screen.getByText('Sin conexión')).toBeTruthy();
    expect(screen.getByText('«almuerzo 15 mil»')).toBeTruthy();
    expect(screen.getByText('Lo anoto apenas vuelva la señal.')).toBeTruthy();

    fireEvent.press(screen.getByText('Deshacer'));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });
});
