/**
 * «Llegó antes para diciembre»: at the top of a month, the incomes dated in the
 * month before that were marked to count in this one — each with its own date.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Movement } from '../../../domain';
import type { MovementCatalogs } from '../../hooks/useMovementCatalogs';
import { EarlyIncomes } from '../EarlyIncomes';

const CATALOGS: MovementCatalogs = {
  categoryById: {
    salario: {
      id: 'salario',
      name: 'Salario',
      icon: 'cash',
      color: 'mint',
      flow: 'income',
    },
  },
  sourceById: {
    'acc-1': {
      id: 'acc-1',
      type: 'account',
      name: 'Bancolombia',
      icon: 'building-bank',
      color: 'purple',
    },
  },
  pocketNameById: {},
  pocketsByAccountId: {},
  isLoading: false,
  isError: false,
};

const SALARY: Movement = {
  id: 'mov-1',
  type: 'income',
  description: 'Nómina',
  amount: 3_200_000,
  currency: 'COP',
  source: { type: 'account', id: 'acc-1' },
  destination: null,
  categoryId: 'salario',
  pocketId: null,
  occurredOn: '2026-11-28',
  countsIn: '2026-12',
  capturedVia: 'manual',
  subscriptionId: null,
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function mount(items: Movement[], onItemPress?: (movement: Movement) => void) {
  return render(
    <ThemeProvider>
      <EarlyIncomes
        month="2026-12-01"
        items={items}
        catalogs={CATALOGS}
        onItemPress={onItemPress}
      />
    </ThemeProvider>,
  );
}

describe('Llegó antes', () => {
  it('lists what arrived early for the month, with its original date', () => {
    const onItemPress = jest.fn();
    mount([SALARY], onItemPress);

    expect(screen.getByText('Llegó antes para diciembre')).toBeTruthy();
    expect(screen.getByText('Nómina')).toBeTruthy();
    expect(screen.getByText('28 de noviembre · Salario')).toBeTruthy();
    expect(screen.getByText('+$3.200.000')).toBeTruthy();
    // The card already says which month: no tag repeating it on the row.
    expect(screen.queryByText('Cuenta en diciembre')).toBeNull();

    // A tap opens it, where it can be moved back to its own month.
    fireEvent.press(screen.getByText('Nómina'));
    expect(onItemPress).toHaveBeenCalledWith(SALARY);
  });

  it('shows nothing when nothing arrived early', () => {
    const view = mount([]);

    expect(view.toJSON()).toBeNull();
    expect(screen.queryByText(/Llegó antes/)).toBeNull();
  });

  it('says it in English too', async () => {
    await i18n.changeLanguage('en');
    const view = mount([SALARY]);

    expect(screen.getByText('Arrived early for December')).toBeTruthy();
    expect(screen.getByText('November 28 · Salario')).toBeTruthy();
    view.unmount();
    await i18n.changeLanguage('es');
  });
});
