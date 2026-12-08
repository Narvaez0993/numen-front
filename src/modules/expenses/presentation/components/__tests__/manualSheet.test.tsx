/**
 * The manual form's two alternative flows.
 *
 * HU-13 «Monto inválido»: an amount of zero is refused when the user tries to
 * save it, and the amount itself is marked — the save button used to stay grey
 * and never say why. HU-14 «La categoría de ingreso es opcional»: an income can
 * leave without a category, where the form used to pick «Salario» for it.
 *
 * The amount is typed on the phone's keyboard, into the field named «Monto».
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Movement } from '@/modules/movements/domain';

import { ManualSheet, type ManualPrefill } from '../ManualSheet';

// No history unless a test writes one: the chips keep the catalog's order and
// nothing is recalled.
let mockHistory: Movement[] = [];
jest.mock('../../hooks/useCaptureMemory', () => {
  const { buildCaptureMemory } = jest.requireActual('../../utils/captureMemory');
  return { useCaptureMemory: () => buildCaptureMemory(mockHistory) };
});
afterEach(() => {
  mockHistory = [];
});

jest.mock('@/modules/accounts/presentation/hooks/useAccounts', () => ({
  useAccounts: () => ({
    data: {
      currency: 'COP',
      accounts: [
        {
          id: 'acc-1',
          kind: 'debit',
          name: 'Bancolombia',
          sub: '',
          icon: 'building-bank',
          color: 'purple',
          currency: 'COP',
          balance: 1_200_000,
        },
      ],
      creditCards: [],
    },
  }),
}));

jest.mock('@/modules/categories/presentation/hooks/useCategories', () => ({
  useCategories: () => ({
    data: [
      {
        id: 'transporte',
        name: 'Transporte',
        icon: 'car',
        color: 'purple',
        flow: 'expense',
        isStandard: true,
      },
      {
        id: 'comida',
        name: 'Comida',
        icon: 'tools-kitchen-2',
        color: 'coral',
        flow: 'expense',
        isStandard: true,
      },
      {
        id: 'salario',
        name: 'Salario',
        icon: 'cash',
        color: 'mint',
        flow: 'income',
        isStandard: true,
      },
    ],
  }),
}));

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

type Options = {
  type?: 'expense' | 'income';
  values?: ManualPrefill;
  rejectedField?: 'amount' | null;
};

function mount({ type = 'expense', values, rejectedField = null }: Options = {}) {
  const onSave = jest.fn();
  const ui = (field: 'amount' | null) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <ManualSheet
          visible
          initialType={type}
          initialValues={values}
          onSave={onSave}
          onSpeak={jest.fn()}
          onClose={jest.fn()}
          rejectedField={field}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
  const view = render(ui(rejectedField));
  return { onSave, reject: (field: 'amount') => view.rerender(ui(field)) };
}

/** With nothing typed, the amount reads «0». */
const amountColor = () =>
  StyleSheet.flatten(screen.getByText('0').props.style).color as string;

const typeAmount = (text: string) =>
  fireEvent.changeText(screen.getByLabelText('Monto'), text);

/** A chip is the button around its name; `selected` is what lights it. */
const chipSelected = (name: string) =>
  screen.getByRole('button', { name }).props.accessibilityState?.selected === true;

describe('HU-13 · Monto inválido', () => {
  it('refuses to save a zero amount and marks the amount field', () => {
    const { onSave } = mount({ values: { description: 'Taxi al trabajo' } });
    const before = amountColor();

    fireEvent.press(screen.getByText('Guardar gasto'));

    expect(onSave).not.toHaveBeenCalled();
    const message = screen.getByText('Escribe un monto mayor que cero.');
    // The number itself turns the colour of the message under it.
    const coral = StyleSheet.flatten(message.props.style).color;
    expect(amountColor()).toBe(coral);
    expect(amountColor()).not.toBe(before);
  });

  it('clears the mark once an amount is typed, and then saves it', () => {
    const { onSave } = mount({ values: { description: 'Taxi al trabajo' } });
    fireEvent.press(screen.getByText('Guardar gasto'));

    typeAmount('5000');

    expect(screen.queryByText('Escribe un monto mayor que cero.')).toBeNull();
    fireEvent.press(screen.getByText('Guardar gasto'));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'expense',
        amount: 5000,
        categoryId: 'transporte',
      }),
    );
  });

  it('marks the amount when the API refuses it', () => {
    const { reject } = mount({ values: { description: 'Taxi', amount: 5000 } });
    expect(screen.queryByText('Escribe un monto mayor que cero.')).toBeNull();

    act(() => reject('amount'));

    expect(screen.getByText('Escribe un monto mayor que cero.')).toBeTruthy();
  });
});

describe('HU-14 · La categoría de ingreso es opcional', () => {
  it('opens an income without a category and saves it that way', () => {
    const { onSave } = mount({
      type: 'income',
      values: { description: 'Reembolso', amount: 80_000 },
    });

    // The «Sin categoría» chip is the one lit, instead of a guessed «Salario».
    expect(chipSelected('Sin categoría')).toBe(true);
    expect(chipSelected('Salario')).toBe(false);
    fireEvent.press(screen.getByText('Guardar ingreso'));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', amount: 80_000, categoryId: null }),
    );
  });

  it('offers a «Sin categoría» chip to undo a chosen one', () => {
    const { onSave } = mount({
      type: 'income',
      values: { description: 'Quincena', amount: 1_500_000, categoryId: 'salario' },
    });
    expect(chipSelected('Salario')).toBe(true);

    fireEvent.press(screen.getByText('Sin categoría'));
    fireEvent.press(screen.getByText('Guardar ingreso'));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ categoryId: null }));
  });

  it('keeps preselecting a category for an expense', () => {
    mount({ values: { description: 'Bus', amount: 3_000 } });
    expect(chipSelected('Transporte')).toBe(true);
    expect(screen.queryByText('Sin categoría')).toBeNull();
  });
});

describe('Without a keypad', () => {
  it('keeps only digits, also from a paste', () => {
    const { onSave } = mount({ values: { description: 'Taxi' } });

    typeAmount('$ 12.500');
    expect(screen.getByText('12.500')).toBeTruthy();

    fireEvent.press(screen.getByText('Guardar gasto'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ amount: 12_500 }));
  });

  it('saves without words, named after its category', () => {
    const { onSave } = mount();
    typeAmount('8000');

    fireEvent.press(screen.getByText('Guardar gasto'));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Transporte', categoryId: 'transporte' }),
    );
  });
});

const spent = (
  description: string,
  categoryId: string,
  occurredOn: string,
): Movement => ({
  id: `${description}-${occurredOn}`,
  type: 'expense',
  description,
  amount: 10_000,
  currency: 'COP',
  source: { type: 'account', id: 'acc-1' },
  destination: null,
  categoryId,
  occurredOn,
  capturedVia: 'manual',
  subscriptionId: null,
});

describe('It remembers', () => {
  it('lights the most used category first', () => {
    mockHistory = [
      spent('Almuerzo', 'comida', '2026-12-01'),
      spent('Pan', 'comida', '2026-12-02'),
      spent('Taxi', 'transporte', '2026-12-03'),
    ];
    const { onSave } = mount();
    expect(chipSelected('Comida')).toBe(true);

    typeAmount('3000');
    fireEvent.press(screen.getByText('Guardar gasto'));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 'comida' }),
    );
  });

  it('brings back last time for the same words, and says so', () => {
    mockHistory = [
      spent('Taxi', 'transporte', '2026-12-01'),
      spent('Taxi', 'transporte', '2026-12-02'),
      spent('Almuerzo', 'comida', '2026-12-03'),
    ];
    mount();
    expect(chipSelected('Transporte')).toBe(true);

    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'almuerzo');

    expect(chipSelected('Comida')).toBe(true);
    expect(screen.getByText('Como la última vez que escribiste «almuerzo»')).toBeTruthy();

    // Words it has never seen: the note goes, the choice stays where it was.
    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'xy');
    expect(screen.queryByText(/Como la última vez/)).toBeNull();
  });

  it('never overrides a category picked by hand', () => {
    mockHistory = [spent('Taxi', 'transporte', '2026-12-01')];
    mount();

    fireEvent.press(screen.getByText('Comida'));
    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'Taxi');

    expect(chipSelected('Comida')).toBe(true);
  });
});
