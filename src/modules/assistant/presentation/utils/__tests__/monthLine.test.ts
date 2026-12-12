import { lengthOf, monthLineGeometry, pathOf, smooth } from '../monthLine';

const month = (days: number, value: number) => ({
  daily: Array.from({ length: days }, () => value),
  avgPerDay: value,
});

describe('smooth', () => {
  it('averages each day with its neighbours, narrower at the edges', () => {
    expect(smooth([0, 30, 0], 3)).toEqual([15, 10, 15]);
  });
});

describe('monthLineGeometry', () => {
  it('draws three months as one line: grey before, the Corte after, hairlines between', () => {
    const geometry = monthLineGeometry(
      [month(30, 100), month(31, 100), month(30, 100)],
      342,
      170,
    );

    expect(geometry.before).not.toBeNull();
    expect(geometry.separators).toHaveLength(2);
    expect(geometry.averages).toHaveLength(3);
    expect(geometry.spans).toHaveLength(3);
    expect(geometry.end.x).toBeCloseTo(342);
    // The Corte's stretch starts exactly where the earlier months end: no gap.
    expect(geometry.now.startsWith(`M${geometry.separators[1]!.toFixed(1)}`)).toBe(true);
  });

  it('a first month is the Corte alone — nothing before, nothing to separate', () => {
    const geometry = monthLineGeometry([month(30, 100)], 342, 170);

    expect(geometry.before).toBeNull();
    expect(geometry.beforeLength).toBe(0);
    expect(geometry.separators).toEqual([]);
    expect(geometry.averages).toHaveLength(1);
  });

  it('leaves a quarter of air over the highest point on the cover', () => {
    const geometry = monthLineGeometry([month(10, 100)], 100, 125);
    // Flat at 100 with a ceiling of 125: the line sits 25 below the top.
    expect(geometry.end.y).toBeCloseTo(25);
  });

  it('a month without spending lies on the floor instead of dividing by zero', () => {
    const geometry = monthLineGeometry([month(5, 0)], 100, 50);
    expect(geometry.end.y).toBe(50);
  });
});

describe('pathOf / lengthOf', () => {
  it('writes the path and measures it, for the line to draw itself', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 3, y: 4 },
    ];
    expect(pathOf(points)).toBe('M0.0,0.0 L3.0,4.0');
    expect(lengthOf(points)).toBe(5);
  });
});
