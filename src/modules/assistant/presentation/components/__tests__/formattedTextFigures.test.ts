import { FIGURE, FIGURES } from '../FormattedText';

const figuresOf = (text: string) =>
  text.split(FIGURES).filter((part) => FIGURE.test(part));

describe('FormattedText · the figures it sets apart', () => {
  it('finds «$» amounts and percents exactly as before', () => {
    expect('Gastaste $1.234.567 este mes, 12% más.'.split(/(\$[\d.]+|\d+%)/g)).toEqual(
      'Gastaste $1.234.567 este mes, 12% más.'.split(FIGURES),
    );
    expect(figuresOf('Gastaste $1.234.567 este mes, 12% más.')).toEqual([
      '$1.234.567',
      '12%',
    ]);
    expect(figuresOf('Fueron $38.900 en Rappi')).toEqual(['$38.900']);
    expect(figuresOf('Nada que contar.')).toEqual([]);
  });

  it('finds «€» amounts with their decimals', () => {
    expect(figuresOf('Gastaste €1.234,50 este mes, 12% más.')).toEqual([
      '€1.234,50',
      '12%',
    ]);
    expect(figuresOf('You spent €1,234.50 and €7.')).toEqual(['€1,234.50', '€7']);
  });

  it('finds amounts the way each currency writes them', () => {
    expect(figuresOf('Gastaste 1.234,50\u00A0€ este mes.')).toEqual(['1.234,50\u00A0€']);
    expect(figuresOf('You spent $1,234.50 and S/ 20.00.')).toEqual([
      '$1,234.50',
      'S/ 20.00',
    ]);
    expect(
      figuresOf('R$ 99,90, Bs 7,00, ₲ 1.234.500, ₡500,00, Q8.50, RD$60.00, £1.50'),
    ).toEqual([
      'R$ 99,90',
      'Bs 7,00',
      '₲ 1.234.500',
      '₡500,00',
      'Q8.50',
      'RD$60.00',
      '£1.50',
    ]);
  });
});
