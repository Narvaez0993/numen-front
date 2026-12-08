/**
 * «¿De dónde sale?»: a pocket is chosen as its account plus the pocket's id, «Libre»
 * as the bare account. The search finds a pocket by its name or its account's, and
 * the keyboard's «Elegir» takes the first result.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { Account } from '../../../domain';
import { FromPickerSheet } from '../FromPickerSheet';

const BANCOLOMBIA: Account = {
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

const NEQUI: Account = {
  ...BANCOLOMBIA,
  id: 'acc-2',
  name: 'Nequi',
  icon: 'wallet',
  balance: 2_000_000,
  free: 800_000,
  pockets: [
    {
      id: 'p-2',
      accountId: 'acc-2',
      name: 'Viaje a Japón',
      allocated: 1_200_000,
      spent: 0,
      balance: 1_200_000,
    },
  ],
};

const EFECTIVO: Account = {
  ...BANCOLOMBIA,
  id: 'acc-3',
  kind: 'cash',
  name: 'Efectivo',
  icon: 'cash',
  balance: 50_000,
  free: 50_000,
  pockets: [],
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function setup(accounts: Account[] = [BANCOLOMBIA]) {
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
          accounts={accounts}
          value={{ source: null, pocketId: null }}
          onChange={onChange}
          onClose={onClose}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return { onChange, onClose };
}

const search = (text: string) =>
  fireEvent.changeText(screen.getByLabelText('Busca una cuenta o un bolsillo'), text);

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

  it('chooses an account with no pockets as a whole', () => {
    const { onChange } = setup([BANCOLOMBIA, EFECTIVO]);
    fireEvent.press(screen.getByText('Efectivo'));
    expect(onChange).toHaveBeenCalledWith({
      source: { type: 'account', id: 'acc-3' },
      pocketId: null,
    });
  });

  it('finds a pocket by its name, accents aside, and says its account', () => {
    setup([BANCOLOMBIA, NEQUI, EFECTIVO]);
    search('japon');
    expect(screen.getByText('1 resultado')).toBeTruthy();
    expect(screen.getByLabelText('Viaje a Japón, Nequi')).toBeTruthy();
    expect(screen.queryByText('Gastos del mes')).toBeNull();
  });

  it('finds every pocket of an account by the account name', () => {
    const { onChange } = setup([BANCOLOMBIA, NEQUI]);
    search('banco');
    expect(screen.getByLabelText('Gastos del mes, Bancolombia')).toBeTruthy();
    expect(screen.getByLabelText('Libre, Bancolombia')).toBeTruthy();
    expect(screen.queryByLabelText('Viaje a Japón, Nequi')).toBeNull();
    fireEvent.press(screen.getByLabelText('Libre, Bancolombia'));
    expect(onChange).toHaveBeenCalledWith({
      source: { type: 'account', id: 'acc-1' },
      pocketId: null,
    });
  });

  it('takes the first result on «Elegir»', () => {
    const { onChange, onClose } = setup([BANCOLOMBIA, NEQUI]);
    search('via');
    fireEvent(screen.getByLabelText('Busca una cuenta o un bolsillo'), 'submitEditing');
    expect(onChange).toHaveBeenCalledWith({
      source: { type: 'account', id: 'acc-2' },
      pocketId: 'p-2',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when nothing answers, and «Elegir» then picks nothing', () => {
    const { onChange } = setup([BANCOLOMBIA, NEQUI]);
    search('zzz');
    expect(screen.getByText('Ninguna cuenta ni bolsillo se llama «zzz»')).toBeTruthy();
    fireEvent(screen.getByLabelText('Busca una cuenta o un bolsillo'), 'submitEditing');
    expect(onChange).not.toHaveBeenCalled();
  });
});
