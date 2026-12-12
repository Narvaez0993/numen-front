/**
 * The detail of one movement — the design's `DETALLE`.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Movement } from '../../../domain';
import type { MovementCatalogs } from '../../hooks/useMovementCatalogs';
import { MovementDetailSheet } from '../MovementDetailSheet';

jest.mock('@/modules/accounts/presentation/hooks/useAccounts', () => ({
  useAccounts: () => ({ data: undefined }),
}));

jest.mock('@/modules/categories/presentation/hooks/useCategories', () => ({
  useCategories: () => ({ data: [] }),
}));

const CATALOGS: MovementCatalogs = {
  categoryById: {},
  pocketNameById: {},
  pocketsByAccountId: {},
  sourceById: {
    'acc-1': {
      id: 'acc-1',
      type: 'account',
      name: 'Bancolombia',
      icon: 'building-bank',
      color: 'purple',
    },
  },
  isLoading: false,
  isError: false,
};

const INCOME: Movement = {
  id: 'mov-1',
  type: 'income',
  description: 'Reembolso',
  amount: 80_000,
  currency: 'COP',
  source: { type: 'account', id: 'acc-1' },
  destination: null,
  categoryId: null,
  occurredOn: '2026-11-10',
  capturedVia: 'manual',
  pocketId: null,
  countsIn: null,
  subscriptionId: null,
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function mountDetail(
  movement: Movement,
  handlers: { onDelete?: () => void; onSave?: () => void } = {},
) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <MovementDetailSheet
          visible
          movement={movement}
          catalogs={CATALOGS}
          onClose={jest.fn()}
          onSave={handlers.onSave ?? jest.fn()}
          onDelete={handlers.onDelete ?? jest.fn()}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('HU-14 · La categoría de ingreso es opcional', () => {
  it('shows an income without a category as «Ingreso sin categoría»', () => {
    mountDetail(INCOME);

    expect(screen.getByText('Ingreso sin categoría')).toBeTruthy();
    expect(screen.getByText('Bancolombia')).toBeTruthy();
  });
});

describe('HU-24 · Confirmación antes de borrar', () => {
  const LUNCH: Movement = {
    ...INCOME,
    id: 'mov-2',
    type: 'expense',
    description: 'Almuerzo',
    amount: 25_000,
  };

  it('asks by name first, and only the confirmation deletes', () => {
    const onDelete = jest.fn();
    mountDetail(LUNCH, { onDelete });

    fireEvent.press(screen.getByText('Borrar movimiento'));

    expect(screen.getByText('¿Borro «Almuerzo»?')).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Sí, bórralo'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('deletes nothing when the answer is «Mejor no»', () => {
    const onDelete = jest.fn();
    mountDetail(LUNCH, { onDelete });

    fireEvent.press(screen.getByText('Borrar movimiento'));
    fireEvent.press(screen.getByText('Mejor no'));

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByText('¿Borro «Almuerzo»?')).toBeNull();
    expect(screen.getByText('Borrar movimiento')).toBeTruthy();
  });
});

describe('Cuenta en el mes siguiente · al editar un ingreso', () => {
  const PAYDAY: Movement = {
    ...INCOME,
    description: 'Nómina',
    occurredOn: '2026-11-28',
  };
  const pill = (label: string) => screen.getByRole('button', { name: label });

  it('offers to move an income at the end of the month to the next one', () => {
    const onSave = jest.fn();
    mountDetail(PAYDAY, { onSave });

    expect(
      screen.getByText(
        'Es fin de mes. Si es tu pago, toca «Cuenta en noviembre» para pasarlo a diciembre.',
      ),
    ).toBeTruthy();
    fireEvent.press(pill('Cuenta en noviembre'));
    expect(pill('Cuenta en diciembre').props.accessibilityState).toEqual({
      selected: true,
    });

    fireEvent.press(screen.getByText('Guardar cambios'));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ occurredOn: '2026-11-28', countsIn: '2026-12' }),
    );
  });

  it('takes the mark off a marked income', () => {
    const onSave = jest.fn();
    mountDetail({ ...PAYDAY, countsIn: '2026-12' }, { onSave });

    expect(
      screen.getByText(
        'Se suma a diciembre aunque la fecha diga 28 de noviembre. La próxima «Nómina» llegará marcada.',
      ),
    ).toBeTruthy();
    fireEvent.press(pill('Cuenta en diciembre'));
    fireEvent.press(screen.getByText('Guardar cambios'));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ countsIn: null }));
  });

  it('leaves the mark alone when nothing about it changed', () => {
    const onSave = jest.fn();
    mountDetail({ ...PAYDAY, countsIn: '2026-12' }, { onSave });

    fireEvent.press(screen.getByText('Guardar cambios'));

    expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty('countsIn');
  });

  it('still shows the mark outside the last days, so it can be taken off', () => {
    const onSave = jest.fn();
    mountDetail({ ...PAYDAY, occurredOn: '2026-11-10', countsIn: '2026-12' }, { onSave });

    fireEvent.press(pill('Cuenta en diciembre'));

    // The switch stays where the thumb is; «es fin de mes» would not be true here.
    expect(pill('Cuenta en noviembre')).toBeTruthy();
    expect(screen.queryByText(/Es fin de mes/)).toBeNull();
    fireEvent.press(screen.getByText('Guardar cambios'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ countsIn: null }));
  });

  it('offers nothing mid-month', () => {
    mountDetail({ ...PAYDAY, occurredOn: '2026-11-10' });
    expect(screen.queryByText(/Cuenta en/)).toBeNull();
  });

  it('offers nothing on an expense at the end of the month', () => {
    mountDetail({ ...PAYDAY, type: 'expense', description: 'Arriendo' });
    expect(screen.queryByText(/Cuenta en/)).toBeNull();
  });
});
