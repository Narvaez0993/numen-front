/**
 * «¿De dónde sale?»: a pocket is chosen as its account plus the pocket's id, «Libre»
 * as the bare account.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Account } from '../../../domain';
import { FromPickerSheet } from '../FromPickerSheet';

const ACCOUNT: Account = {
  id: 'acc-1',
  kind: 'debit',
  name: 'Bancolombia',
  sub: '',
  icon: 'building-bank',
  color: 'purple',
  currency: 'COP',
  balance: 1_000_000,
  free: 700_000,
  pockets: [
    {
      id: 'p-1',
      accountId: 'acc-1',
      name: 'Gastos del mes',
      allocated: 300_000,
      spent: 0,
      balance: 300_000,
    },
  ],
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function setup() {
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
        <FromPickerSheet
          visible
          accounts={[ACCOUNT]}
          value={{ source: null, pocketId: null }}
          onChange={onChange}
          onClose={onClose}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return { onChange, onClose };
}

describe('FromPickerSheet', () => {
  it('sends the account and the pocket when a pocket is chosen', () => {
    const { onChange, onClose } = setup();
    fireEvent.press(screen.getByText('Gastos del mes'));
    expect(onChange).toHaveBeenCalledWith({
      source: { type: 'account', id: 'acc-1' },
      pocketId: 'p-1',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('sends the bare account for «Libre»', () => {
    const { onChange } = setup();
    fireEvent.press(screen.getByText('Libre'));
    expect(onChange).toHaveBeenCalledWith({
      source: { type: 'account', id: 'acc-1' },
      pocketId: null,
    });
  });
});
