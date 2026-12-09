/**
 * The category search: the most used on top, everything else A–Z, a filter that
 * forgives accents and reads every word, «Elegir» taking the first result, and
 * creating the category when nothing answers.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import {
  CategoryLimitReachedError,
  type Category,
  type NewCategory,
} from '../../../domain';
import { CategoryPicker, type PickerCategory } from '../CategoryPicker';

type MutateOptions = {
  onSuccess?: (created: Category) => void;
  onError?: (error: Error) => void;
};
const mockMutate = jest.fn<void, [NewCategory, MutateOptions]>();
jest.mock('../../hooks/useCreateCategory', () => ({
  useCreateCategory: () => ({ mutate: mockMutate, isPending: false }),
}));

beforeAll(async () => {
  await i18n.changeLanguage('es');
});
afterEach(() => mockMutate.mockReset());

const category = (id: string, name: string): PickerCategory => ({
  id,
  name,
  icon: 'tag',
});

const EXPENSES = [
  category('mercado', 'Mercado'),
  category('comida-fuera', 'Comida fuera'),
  category('transporte', 'Transporte'),
  category('cafe', 'Café'),
  category('salud', 'Salud'),
  category('servicios', 'Servicios'),
];

type Options = {
  frequent?: string[];
  value?: string | null;
  allowNone?: boolean;
};

function mount({ frequent = [], value = null, allowNone = false }: Options = {}) {
  const onChange = jest.fn();
  const onClose = jest.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider>
          <CategoryPicker
            visible
            flow="expense"
            categories={EXPENSES}
            frequent={frequent}
            value={value}
            allowNone={allowNone}
            context="Para $25.000 · Almuerzo"
            onChange={onChange}
            onClose={onClose}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { onChange, onClose };
}

const search = () => screen.getByLabelText('Buscar categoría…');
const type = (text: string) => fireEvent.changeText(search(), text);
/** Every category row on screen, top to bottom. */
const rows = () =>
  screen
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string | undefined)
    .filter((label): label is string => EXPENSES.some((item) => item.name === label));

describe('Before typing', () => {
  it('shows the most used on top and the rest A–Z under them', () => {
    mount({ frequent: ['transporte', 'cafe'] });

    expect(screen.getByText('Las que más usas')).toBeTruthy();
    expect(screen.getByText('Todas')).toBeTruthy();
    expect(rows()).toEqual([
      'Transporte',
      'Café',
      'Comida fuera',
      'Mercado',
      'Salud',
      'Servicios',
    ]);
  });

  it('is just A–Z for someone with no history yet', () => {
    mount();

    expect(screen.queryByText('Las que más usas')).toBeNull();
    expect(rows()).toEqual([
      'Café',
      'Comida fuera',
      'Mercado',
      'Salud',
      'Servicios',
      'Transporte',
    ]);
  });

  it('says what is being filed and marks the current one', () => {
    mount({ value: 'salud' });

    expect(screen.getByText('Para $25.000 · Almuerzo')).toBeTruthy();
    const salud = screen.getByRole('button', { name: 'Salud' });
    expect(salud.props.accessibilityState?.selected).toBe(true);
  });

  it('picks with a tap and goes back', () => {
    const { onChange, onClose } = mount();

    fireEvent.press(screen.getByRole('button', { name: 'Mercado' }));

    expect(onChange).toHaveBeenCalledWith('mercado');
    expect(onClose).toHaveBeenCalled();
  });

  it('offers «Sin categoría» when the movement may go without one', () => {
    const { onChange } = mount({ allowNone: true });

    fireEvent.press(screen.getByRole('button', { name: 'Sin categoría' }));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('Typing', () => {
  it('filters on any word, without accents', () => {
    mount();

    type('fu');
    expect(rows()).toEqual(['Comida fuera']);

    type('cafe');
    expect(rows()).toEqual(['Café']);
  });

  it('lights the typed part of each result', () => {
    mount();
    type('fu');

    const row = screen.getByRole('button', { name: 'Comida fuera' });
    expect(within(row).getByText('fu')).toBeTruthy();
  });

  it('takes the first result on «Elegir»', () => {
    const { onChange, onClose } = mount({ frequent: ['servicios'] });
    type('s');

    // The one used most comes first among those that match as well.
    expect(rows()).toEqual(['Servicios', 'Salud', 'Transporte']);
    fireEvent(search(), 'submitEditing');

    expect(onChange).toHaveBeenCalledWith('servicios');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Nothing answers', () => {
  it('offers to create it, and picks it once created', () => {
    mockMutate.mockImplementation((input, options) =>
      options.onSuccess?.({ id: 'gym', ...input, isStandard: false }),
    );
    const { onChange } = mount();

    type('gimnasio');
    expect(rows()).toEqual([]);
    expect(screen.getByText('No tienes «Gimnasio»')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Crear «Gimnasio»' }));

    expect(mockMutate).toHaveBeenCalledWith(
      { name: 'Gimnasio', icon: 'tag', color: 'purple', flow: 'expense' },
      expect.anything(),
    );
    expect(onChange).toHaveBeenCalledWith('gym');
  });

  it('creates it from the keyboard too', () => {
    mount();
    type('gimnasio');

    fireEvent(search(), 'submitEditing');

    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('says why when the plan has no room for another', () => {
    mockMutate.mockImplementation((_input, options) =>
      options.onError?.(new CategoryLimitReachedError()),
    );
    const { onChange } = mount();
    type('gimnasio');

    fireEvent.press(screen.getByRole('button', { name: 'Crear «Gimnasio»' }));

    expect(
      screen.getByText(
        'El plan gratis incluye 2 categorías personalizadas. Con Plus son ilimitadas.',
      ),
    ).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
});
