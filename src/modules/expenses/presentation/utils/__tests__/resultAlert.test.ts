import { pickResultAlert } from '../resultAlert';

describe('pickResultAlert', () => {
  it('says nothing when every cap is fine', () => {
    expect(pickResultAlert([{ name: 'Comida', tone: 'ok' }])).toBeNull();
    expect(pickResultAlert([])).toBeNull();
  });

  it('names a cap running fast', () => {
    expect(
      pickResultAlert([
        { name: 'Comida', tone: 'ok' },
        { name: 'Salidas', tone: 'fast' },
      ]),
    ).toEqual({ tone: 'fast', name: 'Salidas', more: 0 });
  });

  it('puts a cap that went over before one running fast, and counts the rest', () => {
    expect(
      pickResultAlert([
        { name: 'Salidas', tone: 'fast' },
        { name: 'Domicilios', tone: 'over' },
        { name: 'Comida', tone: 'ok' },
        { name: 'Ropa', tone: 'fast' },
      ]),
    ).toEqual({ tone: 'over', name: 'Domicilios', more: 2 });
  });
});
