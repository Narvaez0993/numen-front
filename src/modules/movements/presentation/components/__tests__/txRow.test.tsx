/**
 * One row of the history, and what it has to say about the movement on it.
 */

import { render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Movement } from '../../../domain';
import type { ResolvedSource } from '../../hooks/useMovementCatalogs';
import { TxRow } from '../TxRow';

const BANCOLOMBIA: ResolvedSource = {
  id: 'acc-1',
  type: 'account',
  name: 'Bancolombia',
  icon: 'building-bank',
  color: 'purple',
};

const movement = (overrides: Partial<Movement>): Movement => ({
  id: 'mov-1',
  type: 'expense',
  description: 'Almuerzo',
  amount: 25_000,
  currency: 'COP',
  source: { type: 'account', id: 'acc-1' },
  destination: null,
  categoryId: null,
  occurredOn: '2026-11-10',
  capturedVia: 'manual',
  pocketId: null,
  countsIn: null,
  subscriptionId: null,
  ...overrides,
});

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function renderRow(row: Movement, from?: ResolvedSource) {
  return render(
    <ThemeProvider>
      <TxRow movement={row} category={undefined} source={BANCOLOMBIA} from={from} last />
    </ThemeProvider>,
  );
}

describe('HU-14 · La categoría de ingreso es opcional', () => {
  it('presents an income saved without a category as such', () => {
    renderRow(movement({ type: 'income', description: 'Reembolso', categoryId: null }));

    expect(screen.getByText('Ingreso sin categoría · Bancolombia')).toBeTruthy();
    expect(screen.getByText('+$25.000')).toBeTruthy();
  });

  it('says it in English too', async () => {
    await i18n.changeLanguage('en');
    const view = renderRow(
      movement({ type: 'income', description: 'Refund', categoryId: null }),
    );

    expect(screen.getByText('Uncategorized income · Bancolombia')).toBeTruthy();
    view.unmount();
    await i18n.changeLanguage('es');
  });

  it('does not call an expense without a category an income', () => {
    renderRow(movement({ type: 'expense', categoryId: null }));

    expect(screen.queryByText(/sin categoría/i)).toBeNull();
    expect(screen.getByText('Bancolombia')).toBeTruthy();
  });
});

describe('HU-23 · Los movimientos especiales quedan señalados', () => {
  const NEQUI: ResolvedSource = {
    id: 'acc-2',
    type: 'account',
    name: 'Nequi',
    icon: 'wallet',
    color: 'mint',
  };

  it('marks a transfer as a transfer that does not count as spending', () => {
    renderRow(
      movement({
        type: 'transfer',
        description: 'Bancolombia → Nequi',
        source: { type: 'account', id: 'acc-1' },
        destination: { type: 'account', id: 'acc-2' },
      }),
      NEQUI,
    );

    expect(screen.getByText('Transferencia')).toBeTruthy();
    expect(screen.getByText('No cuenta como gasto')).toBeTruthy();
    // Neither sign: it moved money between the user's own sources.
    expect(screen.getByText('$25.000')).toBeTruthy();
    expect(screen.queryByText('recurrente')).toBeNull();
  });

  it('marks an expense a subscription charged as recurring', () => {
    renderRow(
      movement({
        description: 'Netflix',
        capturedVia: 'recurring',
        subscriptionId: 'sub-netflix',
      }),
    );

    expect(screen.getByText('recurrente')).toBeTruthy();
    expect(screen.getByText('−$25.000')).toBeTruthy();
    expect(screen.queryByText('Transferencia')).toBeNull();
  });

  it('marks neither on an ordinary expense', () => {
    renderRow(movement({ description: 'Almuerzo' }));

    expect(screen.queryByText('recurrente')).toBeNull();
    expect(screen.queryByText('Transferencia')).toBeNull();
  });
});

describe('Bolsillos · un gasto de un bolsillo dice de cuál salió', () => {
  it('names the pocket instead of the bank', () => {
    render(
      <ThemeProvider>
        <TxRow
          movement={movement({ pocketId: 'pk-1' })}
          category={undefined}
          source={BANCOLOMBIA}
          pocketName="Gastos del mes"
          last
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Gastos del mes')).toBeTruthy();
    expect(screen.queryByText(/Bancolombia/)).toBeNull();
  });
});

describe('Cuenta en el mes siguiente · el ingreso marcado lo dice en la lista', () => {
  const salary = movement({
    type: 'income',
    description: 'Nómina',
    amount: 3_200_000,
    occurredOn: '2026-11-28',
    countsIn: '2026-12',
  });

  it('tags a marked income with the month it counts in', () => {
    renderRow(salary);

    expect(screen.getByText('Cuenta en diciembre')).toBeTruthy();
    // Its line under the title is still the usual one.
    expect(screen.getByText('Ingreso sin categoría · Bancolombia')).toBeTruthy();
  });

  it('says nothing on an income that counts in its own month', () => {
    renderRow(movement({ type: 'income', occurredOn: '2026-11-28' }));

    expect(screen.queryByText(/Cuenta en/)).toBeNull();
  });

  it('needs no tag in the list of the month it counts in', () => {
    render(
      <ThemeProvider>
        <TxRow
          movement={salary}
          category={undefined}
          source={BANCOLOMBIA}
          listMonth="2026-12"
          subtitle="Salario · 28 de noviembre"
          last
        />
      </ThemeProvider>,
    );

    expect(screen.queryByText(/Cuenta en/)).toBeNull();
    expect(screen.getByText('Salario · 28 de noviembre')).toBeTruthy();
  });

  it('says it in English too', async () => {
    await i18n.changeLanguage('en');
    const view = renderRow(salary);

    expect(screen.getByText('Counts in December')).toBeTruthy();
    view.unmount();
    await i18n.changeLanguage('es');
  });
});
