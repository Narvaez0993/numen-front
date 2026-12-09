/**
 * The «Cuenta» filter in Movements: each account is a card with its pockets inside,
 * every row says how many of the month's movements it has, and a search (always
 * there) finds accounts and pockets — a pocket also by its account's name.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { MovementCatalogs } from '../../hooks/useMovementCatalogs';
import type { PlaceCounts } from '../../utils/countByPlace';
import { AccountFilterSheet, type AccountFilterValue } from '../AccountFilterSheet';

const CATALOGS: MovementCatalogs = {
  categoryById: {},
  sourceById: {
    efectivo: {
      id: 'efectivo',
      type: 'account',
      name: 'Efectivo',
      icon: 'cash',
      color: 'mint',
    },
    banco: {
      id: 'banco',
      type: 'account',
      name: 'Bancolombia',
      icon: 'building-bank',
      color: 'purple',
    },
    nequi: { id: 'nequi', type: 'account', name: 'Nequi', icon: 'wallet', color: 'pink' },
    visa: {
      id: 'visa',
      type: 'credit_card',
      name: 'Visa',
      icon: 'credit-card',
      color: 'coral',
    },
  },
  pocketNameById: { 'p-1': 'Gastos del mes', 'p-2': 'Viaje', 'p-3': 'Viaje a Japón' },
  pocketsByAccountId: {
    efectivo: [],
    banco: [
      { id: 'p-1', name: 'Gastos del mes' },
      { id: 'p-2', name: 'Viaje' },
    ],
    nequi: [{ id: 'p-3', name: 'Viaje a Japón' }],
  },
  isLoading: false,
  isError: false,
};

const COUNTS: PlaceCounts = {
  total: 27,
  bySource: { efectivo: 3, banco: 19, nequi: 2, visa: 3 },
  byPocket: { 'p-1': 13, 'p-2': 2, 'p-3': 1 },
};

const NONE: AccountFilterValue = { sourceId: null, pocketId: null };

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function setup(value: AccountFilterValue = NONE) {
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
        <AccountFilterSheet
          visible
          catalogs={CATALOGS}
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
  fireEvent.changeText(screen.getByLabelText('Busca una cuenta o un bolsillo'), text);

describe('AccountFilterSheet', () => {
  it('lists every account with its count, pockets inside, and cards apart', () => {
    setup();
    expect(screen.getByLabelText('Todas las cuentas, 27 movimientos')).toBeTruthy();
    expect(screen.getByLabelText('Bancolombia, 19 movimientos')).toBeTruthy();
    expect(screen.getByLabelText('Gastos del mes, 13 movimientos')).toBeTruthy();
    expect(screen.getByLabelText('Efectivo, 3 movimientos')).toBeTruthy();
    expect(screen.getAllByText('Toda la cuenta')).toHaveLength(2); // Bancolombia y Nequi
    expect(screen.getByText('Tarjetas')).toBeTruthy();
    expect(screen.getByLabelText('Visa, 3 movimientos')).toBeTruthy();
  });

  it('marks what is chosen', () => {
    setup({ sourceId: null, pocketId: 'p-1' });
    expect(
      screen.getByLabelText('Gastos del mes, 13 movimientos').props.accessibilityState,
    ).toMatchObject({ checked: true });
    expect(
      screen.getByLabelText('Todas las cuentas, 27 movimientos').props.accessibilityState,
    ).toMatchObject({ checked: false });
  });

  it('chooses a pocket alone, or the whole account', () => {
    const { onChange, onClose } = setup();
    fireEvent.press(screen.getByText('Gastos del mes'));
    expect(onChange).toHaveBeenLastCalledWith({ sourceId: null, pocketId: 'p-1' });
    expect(onClose).toHaveBeenCalled();
    fireEvent.press(screen.getByText('Bancolombia'));
    expect(onChange).toHaveBeenLastCalledWith({ sourceId: 'banco', pocketId: null });
  });

  it('clears the filter with «Todas las cuentas»', () => {
    const { onChange } = setup({ sourceId: 'banco', pocketId: null });
    fireEvent.press(screen.getByText('Todas las cuentas'));
    expect(onChange).toHaveBeenCalledWith(NONE);
  });

  it('finds pockets by name, accents aside, and says whose they are', () => {
    setup();
    search('via');
    expect(screen.getByText('2 resultados')).toBeTruthy();
    expect(screen.getByLabelText('Viaje, Bancolombia, 2 movimientos')).toBeTruthy();
    expect(screen.getByLabelText('Viaje a Japón, Nequi, 1 movimiento')).toBeTruthy();
    expect(screen.queryByText('Todas las cuentas')).toBeNull();
  });

  it('finds an account and then its pockets by the account name', () => {
    setup();
    search('banco');
    expect(screen.getByLabelText('Bancolombia, 19 movimientos')).toBeTruthy();
    expect(
      screen.getByLabelText('Gastos del mes, Bancolombia, 13 movimientos'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Viaje a Japón, Nequi, 1 movimiento')).toBeNull();
  });

  it('takes the first result on «Elegir», and nothing when nothing answers', () => {
    const { onChange } = setup();
    search('zzz');
    expect(screen.getByText('Ninguna cuenta ni bolsillo se llama «zzz»')).toBeTruthy();
    fireEvent(screen.getByLabelText('Busca una cuenta o un bolsillo'), 'submitEditing');
    expect(onChange).not.toHaveBeenCalled();
    search('japon');
    fireEvent(screen.getByLabelText('Busca una cuenta o un bolsillo'), 'submitEditing');
    expect(onChange).toHaveBeenCalledWith({ sourceId: null, pocketId: 'p-3' });
  });
});
