import { fold, matchCategories } from '../matchCategories';

const named = (...names: string[]) => names.map((name) => ({ id: name, name }));

const CATALOG = named(
  'Café',
  'Comida fuera',
  'Domicilios',
  'Educación',
  'Entretenimiento',
  'Mercado',
  'Salud',
  'Servicios',
  'Suscripciones',
  'Transporte',
);

const names = (query: string, items = CATALOG) =>
  matchCategories(query, items).map((match) => match.item.name);

describe('matchCategories', () => {
  it('ignores accents and capitals, both ways', () => {
    expect(names('cafe')).toEqual(['Café']);
    expect(names('CAFÉ')).toEqual(['Café']);
    expect(names('educacion')).toEqual(['Educación']);
  });

  it('finds a word anywhere in the name', () => {
    expect(names('fu')).toEqual(['Comida fuera']);
  });

  it('puts the start of a word before the middle of one', () => {
    // «Suscripciones» has an «e» inside; «Entretenimiento» starts with one.
    expect(names('e', named('Suscripciones', 'Entretenimiento'))).toEqual([
      'Entretenimiento',
      'Suscripciones',
    ]);
  });

  it('keeps the order it was given among equals', () => {
    expect(names('s')).toEqual([
      'Salud',
      'Servicios',
      'Suscripciones',
      'Domicilios',
      'Transporte',
    ]);
    expect(names('s', named('Suscripciones', 'Salud'))).toEqual([
      'Suscripciones',
      'Salud',
    ]);
  });

  it('says where the typed part is, on the name as shown', () => {
    const [match] = matchCategories('cion', CATALOG);
    expect(match?.item.name.slice(match.start, match.end)).toBe('ción');

    const [fuera] = matchCategories('fu', CATALOG);
    expect(fuera?.item.name.slice(fuera.start, fuera.end)).toBe('fu');
  });

  it('prefers an occurrence at a word start to an earlier one inside', () => {
    // «mer» is inside «Supermercado» and starts «mercado».
    const [match] = matchCategories('mer', named('Supermercado mercado'));
    expect(match?.start).toBe(13);
  });

  it('answers nothing to nothing', () => {
    expect(names('')).toEqual([]);
    expect(names('   ')).toEqual([]);
    expect(names('xyz')).toEqual([]);
  });

  it('treats runs of spaces as one', () => {
    expect(names('comida   fu')).toEqual(['Comida fuera']);
  });
});

describe('fold', () => {
  it('keeps one character for each character', () => {
    for (const text of ['Café', 'Educación', 'Ñandú', 'Pingüino']) {
      expect(fold(text)).toHaveLength(text.length);
    }
    expect(fold('Ñandú')).toBe('nandu');
  });
});
