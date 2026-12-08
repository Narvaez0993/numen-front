/**
 * The «Cuenta» filter lists each account's pockets right under it, indented, and
 * a pocket can be found by searching its account's name.
 */

import type { MovementCatalogs } from '../../hooks/useMovementCatalogs';
import { accountFilterOptions } from '../accountFilterOptions';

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
      icon: 'bank',
      color: 'purple',
    },
    visa: { id: 'visa', type: 'credit_card', name: 'Visa', icon: 'card', color: 'coral' },
  },
  pocketNameById: { 'p-1': 'Gastos del mes', 'p-2': 'Salidas' },
  pocketsByAccountId: {
    efectivo: [],
    banco: [
      { id: 'p-1', name: 'Gastos del mes' },
      { id: 'p-2', name: 'Salidas' },
    ],
  },
  isLoading: false,
  isError: false,
};

describe('accountFilterOptions', () => {
  it('puts each account’s pockets right under it, nested', () => {
    expect(accountFilterOptions(CATALOGS)).toEqual([
      { value: 'efectivo', label: 'Efectivo' },
      { value: 'banco', label: 'Bancolombia' },
      { value: 'p-1', label: 'Gastos del mes', nested: true, keywords: 'Bancolombia' },
      { value: 'p-2', label: 'Salidas', nested: true, keywords: 'Bancolombia' },
      { value: 'visa', label: 'Visa' },
    ]);
  });
});
