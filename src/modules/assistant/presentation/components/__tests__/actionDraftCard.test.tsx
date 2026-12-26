/**
 * One card for everything the agent can stage. What is pinned here is what the
 * card decides on its own: which rows are a change and which only describe the
 * thing, what it has to ask before the yes is allowed, and what it sends back.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { ActionDraft } from '../../../domain/types/Assistant';
import { ActionDraftCard } from '../ActionDraftCard';

const mockAccounts = {
  accounts: [
    { id: 'acc-1', name: 'Bancolombia' },
    { id: 'acc-2', name: 'Nequi' },
  ],
  creditCards: [{ id: 'card-1', name: 'Visa' }],
};
let mockOverview: { accounts: unknown[]; creditCards: unknown[] } = mockAccounts;

jest.mock('@/modules/accounts/presentation/hooks/useAccounts', () => ({
  useAccounts: () => ({ data: mockOverview }),
}));

const draft = (over: Partial<ActionDraft> = {}): ActionDraft => ({
  id: 'ad-1',
  entity: 'subscription',
  action: 'create',
  targetId: null,
  title: 'Internet',
  subtitle: null,
  rows: [
    { field: 'name', before: null, after: 'Internet', format: 'text' },
    { field: 'frequency', before: null, after: 'monthly', format: 'choice' },
    { field: 'first_charge_on', before: null, after: '2027-01-10', format: 'date' },
    { field: 'remind', before: null, after: 'day_before', format: 'choice' },
  ],
  missing: ['source_id'],
  status: 'pending',
  resultId: null,
  currency: 'COP',
  ...over,
});

function mount(actionDraft: ActionDraft) {
  const onConfirm = jest.fn();
  const onDiscard = jest.fn();
  render(
    <ThemeProvider>
      <ActionDraftCard
        actionDraft={actionDraft}
        today="2026-12-17"
        onConfirm={onConfirm}
        onDiscard={onDiscard}
      />
    </ThemeProvider>,
  );
  return { onConfirm, onDiscard };
}

const confirmButton = (label: string) => screen.getByRole('button', { name: label });

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  mockOverview = mockAccounts;
});

describe('ActionDraftCard · creating a recurring payment', () => {
  it('says what it will create, in the words of the design', () => {
    mount(draft());

    expect(screen.getByText('Pago que se repite')).toBeTruthy();
    expect(screen.getByText('Internet')).toBeTruthy();
    expect(screen.getByText('El 10 de cada mes')).toBeTruthy();
    expect(
      screen.getByText('Primero el 10 de enero · te aviso un día antes'),
    ).toBeTruthy();
  });

  it('will not confirm until the account is chosen', () => {
    const { onConfirm } = mount(draft());

    expect(confirmButton('Crear pago')).toBeDisabled();
    fireEvent.press(confirmButton('Crear pago'));
    expect(onConfirm).not.toHaveBeenCalled();

    // A payment can leave from a card too.
    expect(screen.getByText('Visa')).toBeTruthy();
    fireEvent.press(screen.getByText('Nequi'));

    expect(confirmButton('Crear pago')).not.toBeDisabled();
    fireEvent.press(confirmButton('Crear pago'));
    expect(onConfirm).toHaveBeenCalledWith({ source_id: 'acc-2' });
  });

  it('offers the amount without requiring it, and sends it in minor units', () => {
    const { onConfirm } = mount(draft());

    fireEvent.press(screen.getByText('Bancolombia'));
    fireEvent.changeText(screen.getByPlaceholderText('Monto, si lo sabes'), '89.000');
    fireEvent.press(confirmButton('Crear pago'));

    expect(onConfirm).toHaveBeenCalledWith({ source_id: 'acc-1', amount: 89_000 });
  });

  it('does not ask for an amount the agent already has', () => {
    mount(
      draft({
        rows: [
          ...draft().rows,
          { field: 'amount', before: null, after: 89_000, format: 'money' },
        ],
      }),
    );

    expect(screen.queryByPlaceholderText('Monto, si lo sabes')).toBeNull();
  });

  it('adds a search box once the options stop fitting in a glance', () => {
    mockOverview = {
      accounts: ['Bancolombia', 'Nequi', 'Daviplata', 'Efectivo', 'Ahorros'].map(
        (name, index) => ({ id: `a-${index}`, name }),
      ),
      creditCards: [{ id: 'card-1', name: 'Visa' }],
    };
    mount(draft());

    fireEvent.changeText(screen.getByPlaceholderText('Buscar'), 'davi');

    expect(screen.getByText('Daviplata')).toBeTruthy();
    expect(screen.queryByText('Nequi')).toBeNull();
  });

  it('settles into what was created', () => {
    mount(
      draft({
        status: 'confirmed',
        missing: [],
        resultId: 's-1',
        rows: [
          ...draft().rows,
          { field: 'source_id', before: null, after: 'Bancolombia', format: 'text' },
        ],
      }),
    );

    expect(screen.getByText('Creado')).toBeTruthy();
    expect(screen.getByText('El 10 de cada mes · Bancolombia')).toBeTruthy();
    expect(screen.getByText('Sin monto · te aviso un día antes')).toBeTruthy();
    expect(screen.queryByText('Crear pago')).toBeNull();
    expect(screen.queryByText('Descartar')).toBeNull();
    expect(screen.queryByPlaceholderText('Monto, si lo sabes')).toBeNull();
  });
});

describe('ActionDraftCard · changing, pausing, deleting', () => {
  it('draws a change as before → after and leaves the rest as context', () => {
    const { onConfirm } = mount(
      draft({
        action: 'update',
        title: 'Netflix',
        targetId: 's-2',
        missing: [],
        rows: [
          {
            field: 'first_charge_on',
            before: '2026-12-07',
            after: '2026-12-07',
            format: 'date',
          },
          {
            field: 'source_id',
            before: 'Bancolombia',
            after: 'Bancolombia',
            format: 'text',
          },
          { field: 'amount', before: 26_900, after: 32_900, format: 'money' },
          {
            field: 'remind',
            before: 'day_before',
            after: 'three_days',
            format: 'choice',
          },
        ],
      }),
    );

    expect(screen.getByText('Cambio')).toBeTruthy();
    expect(screen.getByText('El 7 de cada mes · Bancolombia')).toBeTruthy();
    expect(screen.getByText('Lo demás queda igual')).toBeTruthy();
    expect(screen.getByText('Monto')).toBeTruthy();
    expect(screen.getByText('$26.900')).toHaveStyle({
      textDecorationLine: 'line-through',
    });
    expect(screen.getByText('$32.900')).toBeTruthy();
    expect(screen.getByText('Un día antes')).toBeTruthy();
    expect(screen.getByText('Tres días antes')).toBeTruthy();

    fireEvent.press(confirmButton('Guardar cambio'));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('says a field is being taken off', () => {
    mount(
      draft({
        action: 'update',
        title: 'Netflix',
        missing: [],
        rows: [{ field: 'amount', before: 26_900, after: null, format: 'money' }],
      }),
    );

    expect(screen.getByText('$26.900')).toBeTruthy();
    expect(screen.getByText('Se quita')).toBeTruthy();
  });

  it('keeps a pause short', () => {
    mount(
      draft({
        action: 'pause',
        title: 'Gimnasio',
        missing: [],
        rows: [
          { field: 'amount', before: 95_000, after: 95_000, format: 'money' },
          {
            field: 'first_charge_on',
            before: '2026-12-05',
            after: '2026-12-05',
            format: 'date',
          },
        ],
      }),
    );

    // The micro label and the button: the verb is the whole card.
    expect(screen.getAllByText('Pausar')).toHaveLength(2);
    expect(screen.getByText('$95.000 · el 5 de cada mes')).toBeTruthy();
    expect(
      screen.getByText('No se cobra ni te aviso mientras esté en pausa'),
    ).toBeTruthy();
    expect(screen.queryByPlaceholderText('Monto, si lo sabes')).toBeNull();
  });

  it('names what it deletes, with what it was', () => {
    const { onConfirm, onDiscard } = mount(
      draft({
        entity: 'category',
        action: 'delete',
        title: 'Mascotas',
        missing: [],
        rows: [
          { field: 'name', before: 'Mascotas', after: null, format: 'text' },
          { field: 'flow', before: 'expense', after: null, format: 'choice' },
        ],
      }),
    );

    expect(screen.getByText('Eliminar · Categoría')).toBeTruthy();
    expect(screen.getByText('Mascotas')).toBeTruthy();
    expect(screen.getByText('Gasto')).toBeTruthy();
    expect(screen.getByText('Esto no se puede deshacer')).toBeTruthy();

    fireEvent.press(confirmButton('Eliminar'));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
    fireEvent.press(screen.getByText('Descartar'));
    expect(onDiscard).toHaveBeenCalled();
  });

  it('formats every kind of value', () => {
    mount(
      draft({
        entity: 'loan',
        action: 'update',
        title: 'Crédito de vivienda',
        missing: [],
        rows: [
          { field: 'rate_ea', before: 0.112, after: 0.105, format: 'percent' },
          { field: 'pay_day', before: 5, after: 15, format: 'number' },
          { field: 'kind', before: 'fixed', after: 'uvr', format: 'choice' },
        ],
      }),
    );

    expect(screen.getByText('11,2 %')).toBeTruthy();
    expect(screen.getByText('10,5 %')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByText('UVR')).toBeTruthy();
  });

  it('asks only for an account when a goal needs one', () => {
    const { onConfirm } = mount(
      draft({
        entity: 'goal',
        action: 'contribute',
        title: 'Viaje',
        missing: ['account_id'],
        rows: [{ field: 'amount', before: null, after: 200_000, format: 'money' }],
      }),
    );

    expect(screen.queryByText('Visa')).toBeNull();
    expect(confirmButton('Aportar')).toBeDisabled();
    fireEvent.press(screen.getByText('Nequi'));
    fireEvent.press(confirmButton('Aportar'));

    expect(onConfirm).toHaveBeenCalledWith({ account_id: 'acc-2' });
  });

  it('does not offer a yes it cannot complete', () => {
    mount(draft({ entity: 'category', missing: ['flow'], rows: [] }));

    expect(confirmButton('Crear')).toBeDisabled();
    expect(
      screen.getByText('Me falta un dato para hacerlo. Dímelo en el chat.'),
    ).toBeTruthy();
  });

  it('shows a discarded draft as discarded', () => {
    mount(draft({ status: 'discarded' }));

    expect(screen.getByText('Descartado')).toBeTruthy();
    expect(screen.queryByText('Crear pago')).toBeNull();
  });
});
