/**
 * The «Categoría» filter in Movements: expenses and income in a card each, every
 * category with its icon and how many of the month's movements it has (the used
 * ones first), and a search that is always there.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { ResolvedCategory } from '../../hooks/useMovementCatalogs';
import type { CategoryCounts } from '../../utils/countByCategory';
import { CategoryFilterSheet } from '../CategoryFilterSheet';

const cat = (
  id: string,
  name: string,
  icon: string,
  flow: ResolvedCategory['flow'] = 'expense',
): ResolvedCategory => ({ id, name, icon, color: 'purple', flow });

// In the order the user has them.
const CATEGORIES: Record<string, ResolvedCategory> = {
  mercado: cat('mercado', 'Mercado', 'shopping-cart'),
  suscripciones: cat('suscripciones', 'Suscripciones', 'refresh'),
  comida: cat('comida', 'Comida fuera', 'tools-kitchen-2'),
  salud: cat('salud', 'Salud', 'heart'),
  salario: cat('salario', 'Salario', 'cash', 'income'),
};

const COUNTS: CategoryCounts = {
  total: 27,
  byCategory: { mercado: 3, comida: 15, salud: 1 },
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function setup(value: string | null = null) {
  const onChange = jest.fn();
  const onClose = jest.fn();
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <CategoryFilterSheet
          visible
          categories={CATEGORIES}
          counts={COUNTS}
          value={value}
          onChange={onChange}
          onClose={onClose}
          subtitle="Movimientos de diciembre"
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return { onChange, onClose };
}

const search = (text: string) =>
  fireEvent.changeText(screen.getByLabelText('Busca una categoría'), text);

const names = (group: string) =>
  within(screen.getByLabelText(group))
    .getAllByRole('radio')
    .map((row) => row.props.accessibilityLabel);

describe('CategoryFilterSheet', () => {
  it('lists expenses and income apart, the most used first', () => {
    setup();
    expect(screen.getByLabelText('Todas las categorías, 27 movimientos')).toBeTruthy();
    expect(names('Gastos')).toEqual([
      'Comida fuera, 15 movimientos',
      'Mercado, 3 movimientos',
      'Salud, 1 movimiento',
      'Suscripciones, 0 movimientos',
    ]);
    expect(names('Ingresos')).toEqual(['Salario, 0 movimientos']);
  });

  it('marks what is chosen', () => {
    setup('comida');
    expect(
      screen.getByLabelText('Comida fuera, 15 movimientos').props.accessibilityState,
    ).toMatchObject({ checked: true });
    expect(
      screen.getByLabelText('Todas las categorías, 27 movimientos').props
        .accessibilityState,
    ).toMatchObject({ checked: false });
  });

  it('chooses a category, and clears with «Todas las categorías»', () => {
    const { onChange, onClose } = setup('mercado');
    fireEvent.press(screen.getByText('Comida fuera'));
    expect(onChange).toHaveBeenLastCalledWith('comida');
    expect(onClose).toHaveBeenCalled();
    fireEvent.press(screen.getByText('Todas las categorías'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('finds in expenses and income alike, and says which each is', () => {
    setup();
    search('SA');
    expect(screen.getByText('2 resultados')).toBeTruthy();
    expect(screen.getByLabelText('Salud, 1 movimiento')).toBeTruthy();
    expect(screen.getByLabelText('Salario, 0 movimientos')).toBeTruthy();
    expect(screen.getByText('Gastos')).toBeTruthy();
    expect(screen.getByText('Ingresos')).toBeTruthy();
    expect(screen.queryByText('Todas las categorías')).toBeNull();
  });

  it('takes the first result on «Elegir», and nothing when nothing answers', () => {
    const { onChange } = setup();
    search('zzz');
    expect(screen.getByText('Ninguna categoría se llama «zzz»')).toBeTruthy();
    fireEvent(screen.getByLabelText('Busca una categoría'), 'submitEditing');
    expect(onChange).not.toHaveBeenCalled();
    search('comi');
    fireEvent(screen.getByLabelText('Busca una categoría'), 'submitEditing');
    expect(onChange).toHaveBeenCalledWith('comida');
  });
});
