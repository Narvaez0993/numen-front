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

// No history unless a test writes one: the categories keep the catalog's order
// and nothing is recalled.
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
          pockets: [],
          free: 1_200_000,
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

// Creating a category from the search is its own test's business.
jest.mock('@/modules/categories/presentation/hooks/useCreateCategory', () => ({
  useCreateCategory: () => ({ mutate: jest.fn(), isPending: false }),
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

/** The category on the pill under the words — its label names it. */
const pillShows = (name: string) =>
  screen.queryByLabelText(`Categoría: ${name}. Toca para buscar otra`) !== null;

const openSearch = () => fireEvent.press(screen.getByLabelText(/^Categoría: /));

/** Opens the search from the pill and taps a category in it. */
const chooseCategory = (name: string) => {
  openSearch();
  fireEvent.press(screen.getByRole('button', { name }));
};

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

    // The pill says «Sin categoría», instead of a guessed «Salario».
    expect(pillShows('Sin categoría')).toBe(true);
    expect(pillShows('Salario')).toBe(false);
    fireEvent.press(screen.getByText('Guardar ingreso'));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', amount: 80_000, categoryId: null }),
    );
  });

  it('offers «Sin categoría» in the search to undo a chosen one', () => {
    const { onSave } = mount({
      type: 'income',
      values: { description: 'Quincena', amount: 1_500_000, categoryId: 'salario' },
    });
    expect(pillShows('Salario')).toBe(true);

    chooseCategory('Sin categoría');
    expect(pillShows('Sin categoría')).toBe(true);
    fireEvent.press(screen.getByText('Guardar ingreso'));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ categoryId: null }));
  });

  it('keeps preselecting a category for an expense', () => {
    mount({ values: { description: 'Bus', amount: 3_000 } });
    expect(pillShows('Transporte')).toBe(true);

    openSearch();
    expect(screen.queryByRole('button', { name: 'Sin categoría' })).toBeNull();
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
  pocketId: null,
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
    expect(pillShows('Comida')).toBe(true);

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
    expect(pillShows('Transporte')).toBe(true);

    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'almuerzo');

    expect(pillShows('Comida')).toBe(true);
    expect(screen.getByText('Como la última vez que escribiste «almuerzo»')).toBeTruthy();

    // Words it has never seen: the note goes, the choice stays where it was.
    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'xy');
    expect(screen.queryByText(/Como la última vez/)).toBeNull();
  });

  it('never overrides a category picked by hand', () => {
    mockHistory = [spent('Taxi', 'transporte', '2026-12-01')];
    mount();

    chooseCategory('Comida');
    fireEvent.changeText(screen.getByLabelText('En qué fue'), 'Taxi');

    expect(pillShows('Comida')).toBe(true);
  });
});

describe('Finding the category', () => {
  it('is typed in the search, and «Elegir» takes the first match', () => {
    const { onSave } = mount({ values: { description: 'Almuerzo', amount: 25_000 } });
    expect(pillShows('Transporte')).toBe(true);

    openSearch();
    // The search says what it is filing.
    expect(screen.getByText('Para $25.000 · Almuerzo')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Buscar categoría…'), 'com');
    fireEvent(screen.getByLabelText('Buscar categoría…'), 'submitEditing');

    expect(pillShows('Comida')).toBe(true);
    fireEvent.press(screen.getByText('Guardar gasto'));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 'comida' }),
    );
  });

  it('hands the search what was typed while it was still opening', () => {
    mount({ values: { description: 'Almuerzo', amount: 25_000 } });
    openSearch();

    // The words field still had the keyboard for a moment.
    const words = screen.getByLabelText('En qué fue');
    fireEvent(words, 'keyPress', { nativeEvent: { key: 'c' } });
    fireEvent(words, 'keyPress', { nativeEvent: { key: 'o' } });

    expect(screen.getByLabelText('Buscar categoría…').props.value).toBe('co');
    // It refuses the letters itself, so they never show up there.
    expect(words.props.maxLength).toBe('Almuerzo'.length);
    expect(words.props.value).toBe('Almuerzo');
  });

  it('lists only the categories of what is being written', () => {
    mount();
    openSearch();

    expect(screen.getByRole('button', { name: 'Comida' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salario' })).toBeNull();
  });
});
