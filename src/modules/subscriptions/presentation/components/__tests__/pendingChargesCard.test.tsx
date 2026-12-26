/**
 * «¿Internet ya te cobró?» — a charge without an amount cannot take a bare yes:
 * the card asks how much it was, and «Sí» waits for the answer.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Subscription, SubscriptionCharge } from '../../../domain';
import { PendingChargesCard } from '../PendingChargesCard';

const subscription = (over: Partial<Subscription> = {}): Subscription => ({
  id: 's1',
  name: 'Internet',
  amount: null,
  currency: 'COP',
  frequency: 'monthly',
  firstChargeOn: '2026-12-17',
  nextChargeOn: '2026-12-17',
  source: { type: 'account', id: 'a1' },
  categoryId: null,
  icon: 'wifi',
  color: 'purple',
  active: true,
  remind: 'day_before',
  ...over,
});

const charge = (over: Partial<SubscriptionCharge> = {}): SubscriptionCharge => ({
  id: 'c1',
  subscriptionId: 's1',
  dueOn: '2026-12-17',
  amount: null,
  currency: 'COP',
  status: 'pending',
  movementId: null,
  ...over,
});

function mount(charges: SubscriptionCharge[], subscriptions: Subscription[]) {
  const onConfirm = jest.fn();
  const onSkip = jest.fn();
  render(
    <ThemeProvider>
      <PendingChargesCard
        charges={charges}
        subscriptions={subscriptions}
        sourceName={() => 'Bancolombia'}
        today="2026-12-17"
        onConfirm={onConfirm}
        onSkip={onSkip}
      />
    </ThemeProvider>,
  );
  return { onConfirm, onSkip };
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

describe('PendingChargesCard', () => {
  it('asks how much it was before taking the yes', () => {
    const { onConfirm } = mount([charge()], [subscription()]);
    const yes = screen.getByRole('button', { name: 'Sí, me cobró' });

    expect(screen.getByText('vencía hoy · Bancolombia')).toBeTruthy();
    expect(yes).toBeDisabled();
    fireEvent.press(yes);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByPlaceholderText('¿Cuánto fue?'), '89.000');
    fireEvent.press(yes);

    expect(onConfirm).toHaveBeenCalledWith('c1', 89_000);
  });

  it('lets «Todavía no» through without a figure', () => {
    const { onSkip } = mount([charge()], [subscription()]);

    fireEvent.press(screen.getByText('Todavía no'));

    expect(onSkip).toHaveBeenCalledWith('c1');
  });

  it('confirms a charge that has its amount with one tap', () => {
    const { onConfirm } = mount(
      [charge({ amount: 16_900 })],
      [subscription({ name: 'Netflix', amount: 16_900 })],
    );

    expect(screen.queryByPlaceholderText('¿Cuánto fue?')).toBeNull();
    expect(screen.getByText('$16.900 · vencía hoy · Bancolombia')).toBeTruthy();
    fireEvent.press(screen.getByText('Sí, me cobró'));

    expect(onConfirm).toHaveBeenCalledWith('c1');
  });
});
