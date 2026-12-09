/**
 * The capture's memory: what a person's own history answers so the form does
 * not have to ask — the categories they use most, what the same words meant last
 * time, and where money usually comes out of.
 */

import type { Movement, MovementType, SourceRef } from '@/modules/movements/domain';

import { buildCaptureMemory, normalizeDescription } from '../captureMemory';

const bank: SourceRef = { type: 'account', id: 'bancolombia' };
const nequi: SourceRef = { type: 'account', id: 'nequi' };
const visa: SourceRef = { type: 'credit_card', id: 'visa' };

let seq = 0;
function movement(
  description: string,
  {
    type = 'expense',
    categoryId = null,
    source = bank,
    occurredOn = '2026-12-01',
  }: {
    type?: MovementType;
    categoryId?: string | null;
    source?: SourceRef;
    occurredOn?: string;
  } = {},
): Movement {
  seq += 1;
  return {
    id: `m-${seq}`,
    type,
    description,
    amount: 10_000,
    currency: 'COP',
    source,
    destination: type === 'transfer' ? nequi : null,
    categoryId,
    occurredOn,
    capturedVia: 'manual',
    pocketId: null,
    subscriptionId: null,
  };
}

describe('normalizeDescription', () => {
  it('ignores accents, case and extra spaces', () => {
    expect(normalizeDescription('  Almuérzo   con  JUAN ')).toBe('almuerzo con juan');
    expect(normalizeDescription('Café')).toBe(normalizeDescription('cafe'));
  });
});

describe('categoryRanking', () => {
  it('lists the most used first, per flow, and leaves transfers out', () => {
    const memory = buildCaptureMemory([
      movement('Taxi', { categoryId: 'transporte' }),
      movement('Almuerzo', { categoryId: 'comida' }),
      movement('Pan', { categoryId: 'comida' }),
      movement('Quincena', { type: 'income', categoryId: 'salario' }),
      movement('Ahorro', { type: 'transfer', categoryId: null }),
      movement('Algo', { categoryId: null }),
    ]);

    expect(memory.categoryRanking('expense')).toEqual(['comida', 'transporte']);
    expect(memory.categoryRanking('income')).toEqual(['salario']);
  });

  it('is empty without history', () => {
    expect(buildCaptureMemory([]).categoryRanking('expense')).toEqual([]);
  });
});

describe('recall', () => {
  const history = [
    movement('Almuerzo con Juan', {
      categoryId: 'comida',
      source: nequi,
      occurredOn: '2026-11-20',
    }),
    movement('Almuerzo', {
      categoryId: 'restaurantes',
      source: visa,
      occurredOn: '2026-12-01',
    }),
    movement('Mercado del mes', { categoryId: 'mercado', occurredOn: '2026-11-28' }),
    movement('Reembolso', { type: 'income', categoryId: null, occurredOn: '2026-11-25' }),
  ];
  const memory = buildCaptureMemory(history);

  it('answers the same words with what they had last time', () => {
    expect(memory.recall('Almuerzo', 'expense')).toEqual({
      categoryId: 'restaurantes',
      source: visa,
    });
  });

  it('does not care about accents or case', () => {
    expect(memory.recall('  ALMUÉRZO ', 'expense')?.categoryId).toBe('restaurantes');
  });

  it('completes a beginning of four letters or more', () => {
    expect(memory.recall('merc', 'expense')?.categoryId).toBe('mercado');
    // Three letters say nothing yet: «mer» could be anything.
    expect(memory.recall('mer', 'expense')).toBeNull();
  });

  it('matches on the first word when the rest is new', () => {
    expect(memory.recall('Mercado semanal', 'expense')?.categoryId).toBe('mercado');
    // Two «almuerzo…» in the history: the newest one answers.
    expect(memory.recall('almuerzo con Ana', 'expense')?.categoryId).toBe('restaurantes');
  });

  it('only looks at movements of the same type', () => {
    expect(memory.recall('Almuerzo', 'income')).toBeNull();
    expect(memory.recall('Reembolso', 'income')).toEqual({
      categoryId: null,
      source: bank,
    });
    expect(memory.recall('Reembolso', 'expense')).toBeNull();
  });

  it('answers nothing to empty words', () => {
    expect(memory.recall('   ', 'expense')).toBeNull();
  });
});

describe('usualSource', () => {
  const memory = buildCaptureMemory([
    movement('Gasolina', {
      categoryId: 'transporte',
      source: visa,
      occurredOn: '2026-11-10',
    }),
    movement('Pan', { categoryId: 'comida', source: nequi, occurredOn: '2026-12-02' }),
    movement('Quincena', {
      type: 'income',
      categoryId: 'salario',
      source: bank,
      occurredOn: '2026-11-30',
    }),
  ]);

  it("prefers the category's own last source", () => {
    expect(memory.usualSource('expense', 'transporte')).toEqual(visa);
  });

  it('falls back to the last one of the type', () => {
    expect(memory.usualSource('expense')).toEqual(nequi);
    expect(memory.usualSource('expense', 'sin-historia')).toEqual(nequi);
    expect(memory.usualSource('income')).toEqual(bank);
  });

  it('knows nothing without history', () => {
    expect(buildCaptureMemory([]).usualSource('expense')).toBeNull();
  });
});
